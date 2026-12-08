import fs from 'node:fs';
import net from 'node:net';
import { KEY_SOON_MS } from './admin_model.ts';
import type { AdminContext } from './admin_model.ts';
import { FAILURE_LIMIT, FAILURE_WINDOW_MS } from './alerts.ts';
import type { DestinationStatus } from './alerts.ts';
import { DEFAULT_FIXED_TIMEOUT, DEFAULT_SLIDING_TIMEOUT } from './policy.ts';
import { isPrivateIP } from './private_ip.ts';
import { MIN_ADMIN_PASSWORD } from './settings.ts';
import type { PolicyOrigin } from './settings.ts';
import packageJson from '../package.json' with { type: 'json' };

// What the admin Status page shows: how this instance is set up and whether
// its parts work. Nothing here returns a key, a TOTP secret, a token, a
// password, HEADER_SECRET, or the path or query of an alert URL; the page can
// only show what this file hands it.

// The bundled country database is called out of date after this many months.
export const GEOIP_MAX_AGE_MONTHS = 2;
const COMMIT = /^[0-9a-f]{7,64}$/i;

// What only the entry point knows (index.ts), handed to createApp. Everything
// is optional: what is missing is shown as "unknown".
export interface StatusInfo {
    // the git commit the image was built from (NIW_COMMIT)
    commit?: string;
    policy?: PolicyOrigin;
    admin?: { port: number; host: string };
    // where the traffic log listener is bound
    traffic?: { port: number; host: string };
    // "YYYY-MM"; read from dbip-country-lite.version when not given
    geoipMonth?: string;
}

// The commit from the environment, when it looks like one.
export const readCommit = (env: Readonly<Record<string, string | undefined>>): string | undefined => {
    const value = (env['NIW_COMMIT'] ?? '').trim();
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

// Whole months from "YYYY-MM" to the month of `nowMs` (UTC).
export const monthsSince = (month: string, nowMs: number): number => {
    const now = new Date(nowMs);
    return (
        now.getUTCFullYear() * 12 + now.getUTCMonth() - (Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1)
    );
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
    file: string;
    // undefined until the first write
    lastWriteAt: number | undefined;
    failing: boolean;
    // of the file as it is on disk now; undefined when it cannot be read
    size: number | undefined;
    mode: number | undefined;
    entries: number;
    invites: number;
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
    geoip: { month: string | undefined; age: number | undefined; stale: boolean };
    policy: PolicyOrigin | { kind: 'unknown' };
    // undefined when the policy comes with each request
    sites: SiteStatus[] | undefined;
    state: StateStatus | undefined;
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
    admin: { host: string | undefined; port: number | undefined; theme: string };
    checks: Check[];
}

const WILDCARDS = ['', '0.0.0.0', '::', '[::]'];

const adminBindCheck = (admin: StatusInfo['admin']): Check => {
    const title = 'Admin pages on a loopback or private address';
    if (!admin) return { outcome: 'info', title, detail: 'The address the admin pages listen on is not known.' };
    const host = admin.host.trim();
    if (WILDCARDS.includes(host)) {
        return {
            outcome: 'warn',
            title,
            detail:
                `The admin pages listen on every network interface (0.0.0.0), port ${admin.port}: anyone who can reach that port gets the password prompt, and the password is sent unencrypted unless a proxy adds TLS. ` +
                `Inside a container this is usual and fine as long as the port is not published, or is published on a loopback or private address only (for example "127.0.0.1:${admin.port}:${admin.port}"). ` +
                'Outside a container, set ADMIN_HOST to 127.0.0.1 or to a private address.',
        };
    }
    const address = host.replace(/^\[|\]$/g, '');
    if (net.isIP(address) !== 0) {
        return isPrivateIP(address)
            ? { outcome: 'ok', title, detail: `They listen on ${host}, a loopback or private address.` }
            : {
                  outcome: 'warn',
                  title,
                  detail: `They listen on ${host}, a public address: the password prompt is open to the internet. Set ADMIN_HOST to 127.0.0.1 or to a private address.`,
              };
    }
    return host.toLowerCase() === 'localhost'
        ? { outcome: 'ok', title, detail: 'They listen on localhost.' }
        : {
              outcome: 'info',
              title,
              detail: `They listen on the name "${host}"; NIW cannot tell whether that is a private address.`,
          };
};

const policyCheck = (policy: StatusView['policy']): Check => {
    const title = 'Policy source is not legacy headers';
    switch (policy.kind) {
        case 'file':
            return {
                outcome: 'ok',
                title,
                detail: 'The policy comes from a config file, which visitors cannot influence.',
            };
        case 'secret-headers':
            return {
                outcome: 'ok',
                title,
                detail: 'The policy comes from request headers with a secret prefix, which visitors cannot guess.',
            };
        case 'legacy-headers':
            return {
                outcome: 'warn',
                title,
                detail: 'LEGACY_HEADERS is on: visitors can send x-nipw-* headers themselves unless the proxy clears every one of them. Move to CONFIG_FILE or HEADER_SECRET.',
            };
        case 'unknown':
            return { outcome: 'info', title, detail: 'The policy source is not known.' };
    }
};

const octal = (mode: number): string => `0${mode.toString(8).padStart(3, '0')}`;

const stateCheck = (state: StateStatus | undefined): Check => {
    const title = 'State file permissions are 0600';
    if (!state) return { outcome: 'info', title, detail: 'No state file is used (STATE_FILE is not set).' };
    if (state.mode === undefined) {
        return { outcome: 'warn', title, detail: 'The state file could not be examined.' };
    }
    return state.mode === 0o600
        ? {
              outcome: 'ok',
              title,
              detail: 'Only the user NIW runs as can read the file, which lists visitor addresses.',
          }
        : {
              outcome: 'warn',
              title,
              detail: `The file has permissions ${octal(state.mode)}. It lists visitor addresses, so it should be readable by NIW's user only (0600). NIW sets that at its next write.`,
          };
};

const alertsCheck = (destinations: readonly DestinationStatus[]): Check => {
    const title = 'HTTPS for alert destinations';
    if (destinations.length === 0) return { outcome: 'info', title, detail: 'Alerts are off.' };
    const plain = destinations.filter((destination) => !destination.https);
    return plain.length === 0
        ? { outcome: 'ok', title, detail: 'Every alert destination is reached over HTTPS.' }
        : {
              outcome: 'warn',
              title,
              detail: `${plain.map((d) => d.host).join(' and ')} ${plain.length === 1 ? 'is' : 'are'} reached over plain http, which NIW only accepts for private addresses and names without dots. Visitor addresses and labels are sent unencrypted, so make sure the traffic stays on your own network.`,
          };
};

const minutes = FAILURE_WINDOW_MS / 60000;

export const buildStatus = (ctx: AdminContext): StatusView => {
    const nowMs = ctx.now();
    const { info } = ctx.status;
    const provider = ctx.policyProvider;

    const month = info.geoipMonth ?? ctx.status.geoipMonth;
    const age = month === undefined ? undefined : monthsSince(month, nowMs);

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

    let state: StateStatus | undefined;
    const saved = ctx.persistence?.status();
    if (saved) {
        let size: number | undefined;
        let mode: number | undefined;
        try {
            const stat = fs.statSync(saved.file);
            size = stat.size;
            mode = stat.mode & 0o777;
        } catch {
            // shown as unknown
        }
        let entries = 0;
        for (const whitelist of ctx.store.values()) entries += whitelist.size;
        state = {
            file: saved.file,
            lastWriteAt: saved.lastWriteAt > 0 ? saved.lastWriteAt : undefined,
            failing: saved.failing,
            size,
            mode,
            entries,
            invites: ctx.invites?.all().length ?? 0,
        };
    }

    const destinations = ctx.alerts.destinations();
    const passwordOk = ctx.status.passwordLength >= MIN_ADMIN_PASSWORD;

    return {
        version: packageJson.version,
        commit: info.commit,
        node: process.version,
        startedAt: ctx.status.startedAt,
        uptime: Math.max(0, nowMs - ctx.status.startedAt),
        geoip: { month, age, stale: age !== undefined && age > GEOIP_MAX_AGE_MONTHS },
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
        checks: [
            passwordOk
                ? {
                      outcome: 'ok',
                      title: 'Admin password length',
                      detail: `The admin password has at least ${MIN_ADMIN_PASSWORD} characters.`,
                  }
                : {
                      outcome: 'warn',
                      title: 'Admin password length',
                      detail: `The admin password is shorter than ${MIN_ADMIN_PASSWORD} characters.`,
                  },
            adminBindCheck(info.admin),
            policyCheck(policy),
            stateCheck(state),
            alertsCheck(destinations),
            {
                outcome: 'ok',
                title: 'Lockout after wrong guesses',
                detail: `${FAILURE_LIMIT} wrong keys, codes or invite links from one address within ${minutes} minutes lock it out of logging in for the rest of those ${minutes} minutes. The admin sign-in does the same after ${FAILURE_LIMIT} wrong passwords. These numbers are fixed.`,
            },
        ],
    };
};
