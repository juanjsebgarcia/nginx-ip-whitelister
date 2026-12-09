import fs from 'node:fs';
import net from 'node:net';
import { KEY_SOON_MS } from './admin_model.ts';
import type { Theme } from './admin_html.ts';
import type { AdminContext } from './admin_model.ts';
import { FAILURE_LIMIT, FAILURE_WINDOW_MS } from './alerts.ts';
import type { DestinationStatus } from './alerts.ts';
import { DEFAULT_FIXED_TIMEOUT, DEFAULT_SLIDING_TIMEOUT } from './policy.ts';
import { DEFAULT_LOCALE, i18n } from './i18n.ts';
import type { I18n } from './i18n.ts';
import { isPrivateIP } from './private_ip.ts';
import { MIN_ADMIN_PASSWORD } from './settings.ts';
import type { PolicyOrigin } from './settings.ts';
import packageJson from '../package.json' with { type: 'json' };

// What the admin Status page shows: how this instance is set up and whether
// its parts work. Nothing here returns a key, a TOTP secret, a token, a
// password, HEADER_SECRET, or the path or query of an alert URL; the page can
// only show what this file hands it.

const COMMIT = /^[0-9a-f]{7,64}$/i;

// What only the entry point knows (index.ts), handed to createApp. Everything
// is optional: what is missing is shown as "unknown".
export interface StatusInfo {
    // the git commit the image was built from (PINHOLE_COMMIT)
    commit?: string;
    policy?: PolicyOrigin;
    admin?: { port: number; host: string };
    // where the traffic log listener is bound
    traffic?: { port: number; host: string };
    // "YYYY-MM"; read from dbip-country-lite.version when not given
    geoipMonth?: string;
    // whether the process runs in a container; found out when not given
    container?: boolean;
}

// Docker and Podman each leave a file that says so.
const IN_CONTAINER = ['/.dockerenv', '/run/.containerenv'].some((file) => {
    try {
        return fs.existsSync(file);
    } catch {
        return false;
    }
});

// The commit from the environment, when it looks like one.
export const readCommit = (env: Readonly<Record<string, string | undefined>>): string | undefined => {
    const value = (env['PINHOLE_COMMIT'] ?? '').trim();
    return COMMIT.test(value) ? value.toLowerCase() : undefined;
};

export const readGeoipMonth = (file = './dbip-country-lite.version'): string | undefined => {
    try {
        const month = fs.readFileSync(file, 'utf8').trim();
        return /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : undefined;
    } catch {
        return undefined;
    }
};

export interface SiteStatus {
    name: string;
    publicUrl: string | undefined;
    keys: number;
    labelled: number;
    unlabelled: number;
    expiringSoon: number;
    expired: number;
    keyIsolation: boolean;
    totp: boolean;
    geoAllow: string[];
    geoDeny: string[];
    exclude: string[];
    fixedTimeout: number;
    slidingTimeout: number;
    // pending or in use; undefined when the site cannot have invites
    liveInvites: number | undefined;
}

export interface StateStatus {
    // the database file; undefined when the database is in memory
    file: string | undefined;
    schemaVersion: number;
    // undefined until the first write
    lastWriteAt: number | undefined;
    lastFlushAt: number;
    failing: boolean;
    // of the database as it is on disk now; undefined when it cannot be read
    size: number | undefined;
    mode: number | undefined;
    entries: number;
    invites: number;
    // how many rows each table of the database holds
    tables: { name: string; rows: number }[];
    // the start of the oldest day with traffic in the database
    oldestTraffic: number | undefined;
}

export type Outcome = 'ok' | 'warn' | 'info';

export interface Check {
    outcome: Outcome;
    title: string;
    detail: string;
}

export interface StatusView {
    version: string;
    commit: string | undefined;
    node: string;
    startedAt: number;
    uptime: number;
    // "YYYY-MM" of the bundled country database; undefined when it is not known
    geoipMonth: string | undefined;
    policy: PolicyOrigin | { kind: 'unknown' };
    // undefined when the policy comes with each request
    sites: SiteStatus[] | undefined;
    state: StateStatus;
    destinations: DestinationStatus[];
    traffic: {
        on: boolean;
        host: string | undefined;
        port: number | undefined;
        // whether what visitors send is counted too (TRAFFIC_UPLOAD)
        upload: boolean;
        accepted: number;
        ignored: number;
    };
    admin: { host: string | undefined; port: number | undefined; theme: Theme };
    checks: Check[];
}

const WILDCARDS = ['', '0.0.0.0', '::', '[::]'];

// The checks of the security checklist, worded in the language of the page.

// In a container, listening on every interface is the only way the port can be
// published at all, and what the image does: who reaches it is decided by the
// port mapping, which cannot be seen from inside. So there it is a note, with
// the same words about what to check, and a correct Docker install is not told
// to fix something it cannot change. Outside a container it is a setting to
// change, and stays a "Check".
const adminBindCheck = ({ t }: I18n, admin: StatusInfo['admin'], container: boolean): Check => {
    const title = t('status.check.bind.title');
    if (!admin) return { outcome: 'info', title, detail: t('status.check.bind.unknown') };
    const host = admin.host.trim();
    if (WILDCARDS.includes(host)) {
        return {
            outcome: container ? 'info' : 'warn',
            title,
            detail: t('status.check.bind.wildcard', { port: String(admin.port) }),
        };
    }
    const address = host.replace(/^\[|\]$/g, '');
    if (net.isIP(address) !== 0) {
        return isPrivateIP(address)
            ? { outcome: 'ok', title, detail: t('status.check.bind.private', { host }) }
            : { outcome: 'warn', title, detail: t('status.check.bind.public', { host }) };
    }
    return host.toLowerCase() === 'localhost'
        ? { outcome: 'ok', title, detail: t('status.check.bind.localhost') }
        : { outcome: 'info', title, detail: t('status.check.bind.name', { host }) };
};

const policyCheck = ({ t }: I18n, policy: StatusView['policy']): Check => {
    const title = t('status.check.policy.title');
    switch (policy.kind) {
        case 'file':
            return { outcome: 'ok', title, detail: t('status.check.policy.file') };
        case 'secret-headers':
            return { outcome: 'ok', title, detail: t('status.check.policy.secret') };
        case 'legacy-headers':
            return { outcome: 'warn', title, detail: t('status.policy.legacyWarning') };
        case 'unknown':
            return { outcome: 'info', title, detail: t('status.check.policy.unknown') };
    }
};

const octal = (mode: number): string => `0${mode.toString(8).padStart(3, '0')}`;

const stateCheck = ({ t }: I18n, state: Pick<StateStatus, 'file' | 'mode'>): Check => {
    const title = t('status.check.state.title');
    if (state.file === undefined) return { outcome: 'info', title, detail: t('status.check.state.none') };
    if (state.mode === undefined) {
        return { outcome: 'warn', title, detail: t('status.check.state.unreadable') };
    }
    return state.mode === 0o600
        ? { outcome: 'ok', title, detail: t('status.check.state.ok') }
        : { outcome: 'warn', title, detail: t('status.check.state.wrong', { mode: octal(state.mode) }) };
};

const alertsCheck = (i: I18n, destinations: readonly DestinationStatus[]): Check => {
    const { t } = i;
    const title = t('status.check.alerts.title');
    if (destinations.length === 0) return { outcome: 'info', title, detail: t('status.check.alerts.off') };
    const plain = destinations.filter((destination) => !destination.https);
    return plain.length === 0
        ? { outcome: 'ok', title, detail: t('status.check.alerts.ok') }
        : {
              outcome: 'warn',
              title,
              detail: t('status.check.alerts.plain', {
                  hosts: i.list(plain.map((destination) => destination.host)),
                  count: plain.length,
              }),
          };
};

const minutes = FAILURE_WINDOW_MS / 60000;

// The security checklist: what the Status page lists, and what the padlock of
// the header counts. `state` is the database file and its permissions, which
// the Status page has read already.
export const securityChecks = (
    ctx: AdminContext,
    i: I18n,
    state: Pick<StateStatus, 'file' | 'mode'> = ctx.persistence.permissions(),
): Check[] => {
    const { t } = i;
    const { info } = ctx.status;
    const passwordOk = ctx.status.passwordLength >= MIN_ADMIN_PASSWORD;
    return [
        {
            outcome: passwordOk ? 'ok' : 'warn',
            title: t('status.check.password.title'),
            detail: t(passwordOk ? 'status.check.password.ok' : 'status.check.password.short', {
                min: MIN_ADMIN_PASSWORD,
            }),
        },
        adminBindCheck(i, info.admin, info.container ?? IN_CONTAINER),
        policyCheck(i, info.policy ?? { kind: 'unknown' }),
        stateCheck(i, state),
        alertsCheck(i, ctx.alerts.destinations()),
        {
            outcome: 'ok',
            title: t('status.check.lockout.title'),
            detail: t('status.check.lockout.detail', { limit: FAILURE_LIMIT, minutes }),
        },
    ];
};

// How many lines of the checklist are at "Check": the number on the padlock.
export const attentionOf = (ctx: AdminContext): number =>
    securityChecks(ctx, i18n(DEFAULT_LOCALE)).filter((check) => check.outcome === 'warn').length;

export const buildStatus = (ctx: AdminContext, i: I18n): StatusView => {
    const nowMs = ctx.now();
    const { info } = ctx.status;
    const provider = ctx.policyProvider;

    const policy: StatusView['policy'] = info.policy ?? { kind: 'unknown' };

    const sites = provider.siteNames?.flatMap((name): SiteStatus[] => {
        const site = provider.lookup?.(name);
        if (!site) return [];
        const keys = site.accessKeys;
        const expired = keys.filter((key) => key.expiresAt !== undefined && key.expiresAt <= nowMs).length;
        const soon = keys.filter(
            (key) => key.expiresAt !== undefined && key.expiresAt > nowMs && key.expiresAt - nowMs <= KEY_SOON_MS,
        ).length;
        const labelled = keys.filter((key) => key.label !== undefined).length;
        return [
            {
                name,
                publicUrl: site.publicUrl,
                keys: keys.length,
                labelled,
                unlabelled: keys.length - labelled,
                expiringSoon: soon,
                expired,
                keyIsolation: site.keyIsolation,
                totp: site.totpSecrets.length > 0,
                geoAllow: [...site.goodCountries],
                geoDeny: [...site.badCountries],
                exclude: [...site.excludeRanges],
                fixedTimeout: site.fixedTimeout ?? DEFAULT_FIXED_TIMEOUT,
                slidingTimeout: site.slidingTimeout ?? DEFAULT_SLIDING_TIMEOUT,
                liveInvites: ctx.invites && keys.length > 0 ? ctx.invites.liveCount(name, ctx.store) : undefined,
            },
        ];
    });

    const saved = ctx.persistence.status();
    let entries = 0;
    for (const whitelist of ctx.store.values()) entries += whitelist.size;
    const state: StateStatus = {
        file: saved.file,
        schemaVersion: saved.schemaVersion,
        lastWriteAt: saved.lastWriteAt > 0 ? saved.lastWriteAt : undefined,
        lastFlushAt: saved.lastFlushAt,
        failing: saved.failing,
        size: saved.size,
        mode: saved.mode,
        entries,
        invites: ctx.invites?.all().length ?? 0,
        tables: saved.tables,
        oldestTraffic: saved.oldestTraffic,
    };

    const destinations = ctx.alerts.destinations();

    return {
        version: packageJson.version,
        commit: info.commit,
        node: process.version,
        startedAt: ctx.status.startedAt,
        uptime: Math.max(0, nowMs - ctx.status.startedAt),
        geoipMonth: info.geoipMonth ?? ctx.status.geoipMonth,
        policy,
        sites,
        state,
        destinations,
        traffic: {
            on: ctx.traffic !== undefined,
            host: info.traffic?.host,
            port: info.traffic?.port,
            upload: ctx.traffic?.upload ?? false,
            accepted: ctx.traffic?.accepted ?? 0,
            ignored: ctx.traffic?.ignored ?? 0,
        },
        admin: { host: info.admin?.host, port: info.admin?.port, theme: ctx.defaultTheme },
        checks: securityChecks(ctx, i, state),
    };
};
