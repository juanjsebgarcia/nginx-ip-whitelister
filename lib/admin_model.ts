import crypto from 'node:crypto';
import type { ActivityLog } from './activity.ts';
import { siteOf } from './activity.ts';
import { colourFromText, resolveColours } from './colours.ts';
import type { Colour } from './colours.ts';
import type { WhitelistEntry, WhitelistStore } from './context.ts';
import { entryExpired, fixedEnd } from './expiry.ts';
import type { CountryLookup } from './geo.ts';
import { BUCKET_MS, condense, sumSince } from './history.ts';
import type { History, SeriesView } from './history.ts';
import { inviteStatus } from './invites.ts';
import type { Invite, InviteStore } from './invites.ts';
import { keyHint } from './keys.ts';
import type { KeyHasher } from './keys.ts';
import { DEFAULT_FIXED_TIMEOUT, DEFAULT_SLIDING_TIMEOUT } from './policy.ts';
import type { AccessKey, Policy, PolicyProvider } from './policy.ts';
import type { ProbeStore } from './probes.ts';
import type { ProxyFacts } from './snippets.ts';
import type { Clock } from './time.ts';
import { NO_LABEL } from './traffic.ts';
import type { TrafficCounter } from './traffic.ts';
import type { Theme } from './admin_html.ts';
import type { I18n, Locale } from './i18n.ts';
import type { Alerter } from './alerts.ts';
import type { Store } from './store.ts';
import type { StatusInfo } from './status.ts';

// Everything the admin pages show, worked out once per request from the live
// state, in the language of that request (`i`). It reads
// the policy's keys only to tell which whitelist entries they made (by hash);
// no key or invite token leaves this file.

// buckets are drawn in groups of this many, so 288 buckets become 96 points
const CHART_GROUP = 3;
export const KEY_SOON_MS = 7 * 24 * 60 * 60 * 1000;

export interface AdminDeps {
    now: Clock;
    store: WhitelistStore;
    policyProvider: PolicyProvider;
    invites: InviteStore | undefined;
    // whether anything survives a restart (STATE_FILE is set)
    persistent: boolean;
    traffic: TrafficCounter | undefined;
    history: History;
    activity: ActivityLog;
    // the setup checker, and what the snippets need to know (lib/probes.ts, lib/snippets.ts)
    probes: ProbeStore;
    proxy: ProxyFacts;
    hasher: KeyHasher;
    countryOf: CountryLookup;
    // for the Status page: where alerts go, and the state database
    alerts: Alerter;
    persistence: Store;
    status: {
        info: StatusInfo;
        startedAt: number;
        // only the length is kept, to say whether it is long enough
        passwordLength: number;
        geoipMonth: string | undefined;
    };
}

// What every admin page and action needs: the live state, the token of the
// forms and the default theme.
export interface AdminContext extends AdminDeps {
    csrfToken: string;
    isValidToken: (given: string) => boolean;
    defaultTheme: Theme;
    // the language of a browser that asks for none of ours
    defaultLanguage: Locale;
}

export interface ChartData {
    values: number[];
    // the start of the first point, and how long each point covers (epoch ms)
    start: number;
    step: number;
    total: number;
    peak: number;
}

export interface VisitorView {
    site: string;
    // the whitelist the entry is in ('' is the default one)
    store: string;
    ip: string;
    entry: WhitelistEntry;
    // the key label, or what is shown of an unlabelled key, as the page says it
    who: string;
    // the same as it is kept, which is what the counters are filed under
    whoKey: string;
    colour: Colour;
    isInvite: boolean;
    keyIndex: number | undefined;
    country: string;
    fixedLeft: number;
    // undefined: no idle timeout
    idleLeft: number | undefined;
    keyLeft: number | undefined;
    lastSeen: number;
    requests: number | undefined;
    bytes: number | undefined;
    // what the visitor sent; undefined without upload counting or before any traffic
    up: number | undefined;
    // bytes a second lately, down and up, for the network map; undefined
    // without traffic accounting (see recentRates)
    rate: { down: number; up: number } | undefined;
}

export type KeyStatus = 'none' | 'ok' | 'soon' | 'expired';

export interface KeyView {
    site: string;
    index: number;
    label: string | undefined;
    // "key #2" for an unlabelled key
    name: string;
    // what is shown of an unlabelled key, as on the whitelist
    hint: string | undefined;
    colour: Colour;
    expiresAt: number | undefined;
    status: KeyStatus;
    activeIps: number;
    lastUsed: number | undefined;
    requests: number;
    bytes: number;
    up: number;
}

export interface ByKeyRow {
    name: string;
    colour: Colour;
    requests: number;
    bytes: number;
    up: number;
    activeIps: number;
    isInvite: boolean;
}

export interface SiteView {
    name: string;
    policy: Policy | undefined;
    visitors: VisitorView[];
    keys: KeyView[];
    pendingInvites: number;
    activeInvites: number;
    lastLogin: { at: number; who: string } | undefined;
    requestsToday: number;
    bytesToday: number;
    upToday: number;
    requestsChart: ChartData;
    bytesChart: ChartData;
    upChart: ChartData;
    byKey: ByKeyRow[];
    // traffic of addresses with no entry, when traffic accounting is on
    unattributed: { requests: number; bytes: number; up: number } | undefined;
    fixedTimeout: number | undefined;
    slidingTimeout: number | undefined;
}

export interface Snapshot {
    now: number;
    sites: SiteView[];
    trafficOn: boolean;
    // what visitors send is counted and shown next to what they receive
    uploadOn: boolean;
    invitesAvailable: boolean;
    persistent: boolean;
    // the text of every number that the live refresh keeps up to date
    values: Map<string, string>;
    // changes whenever something is added or removed (not when a number moves)
    rev: string;
}

// ---- ids of the live values: the page and the JSON use the same ones ----

export const liveId = {
    site: (site: string, field: string): string => `s|${site}|${field}`,
    visitor: (site: string, ip: string, field: string): string => `v|${site}|${ip}|${field}`,
    key: (site: string, index: number, field: string): string => `k|${site}|${index}|${field}`,
    chart: (site: string, field: string): string => `c|${site}|${field}`,
};

const colourCache = new WeakMap<readonly AccessKey[], Colour[]>();
const coloursOf = (keys: readonly AccessKey[]): Colour[] => {
    let colours = colourCache.get(keys);
    if (!colours) {
        colours = resolveColours(keys);
        colourCache.set(keys, colours);
    }
    return colours;
};

const chartOf = (view: SeriesView | undefined, field: 'requests' | 'bytes' | 'up', now: number): ChartData => {
    const step = 5 * 60 * 1000 * CHART_GROUP;
    const series = view?.[field];
    if (!view || !series) {
        const points = 96;
        return { values: new Array<number>(points).fill(0), start: now - points * step, step, total: 0, peak: 0 };
    }
    const values = condense(series, CHART_GROUP);
    return {
        values,
        start: view.start,
        step,
        total: values.reduce((a, b) => a + b, 0),
        peak: Math.max(0, ...values),
    };
};

// How fast data has moved for each visitor of a site lately. The history keeps
// bytes per key label in 5-minute buckets, not per address, so the rate of a
// label over the current bucket and the one before is shared equally between
// the addresses of that label that had traffic in that time. With one address
// per key, the usual case, it is exact; otherwise it is an estimate.
const recentRates = (history: History, site: string, visitors: VisitorView[], nowMs: number): void => {
    const windowStart = (Math.floor(nowMs / BUCKET_MS) - 1) * BUCKET_MS;
    const seconds = Math.max(1, (nowMs - windowStart) / 1000);
    const byLabel = new Map<string, VisitorView[]>();
    for (const visitor of visitors) {
        visitor.rate = { down: 0, up: 0 };
        if ((visitor.entry.traffic?.lastSeen ?? 0) < windowStart) continue;
        const label = visitor.entry.label ?? visitor.entry.keyHint ?? NO_LABEL;
        byLabel.set(label, [...(byLabel.get(label) ?? []), visitor]);
    }
    for (const [label, sharing] of byLabel) {
        const series = history.key(site, label);
        if (!series) continue;
        const lastTwo = (values: readonly number[] | undefined) => (values?.at(-1) ?? 0) + (values?.at(-2) ?? 0);
        const rate = {
            down: lastTwo(series.bytes) / seconds / sharing.length,
            up: lastTwo(series.up) / seconds / sharing.length,
        };
        for (const visitor of sharing) visitor.rate = rate;
    }
};

const startOfToday = (nowMs: number): number => {
    const date = new Date(nowMs);
    date.setHours(0, 0, 0, 0);
    return date.getTime();
};

// The sites the pages list: those of the config file in their order, then any
// other whitelist that exists (header modes). "" and "default" are one site.
const siteNames = (deps: AdminDeps): string[] => {
    const names = [...(deps.policyProvider.siteNames ?? [])];
    for (const store of deps.store.keys()) {
        const name = siteOf(store);
        if (!names.includes(name)) names.push(name);
    }
    return names;
};

const lookupPolicy = (deps: AdminDeps, site: string): Policy | undefined =>
    deps.policyProvider.lookup?.(site) ?? undefined;

export const buildSnapshot = (deps: AdminDeps, i: I18n): Snapshot => {
    const nowMs = deps.now();
    deps.invites?.purge();
    const values = new Map<string, string>();
    const structure: string[] = [`activity:${deps.activity.seq}`];
    const sites: SiteView[] = [];
    const midnight = startOfToday(nowMs);
    const uploadOn = deps.traffic?.upload ?? false;

    for (const name of siteNames(deps)) {
        const policy = lookupPolicy(deps, name);
        const accessKeys = policy?.accessKeys ?? [];
        const colours = coloursOf(accessKeys);
        const hashes = accessKeys.map(({ key }) => deps.hasher.hash(key));
        const fixedTimeout = policy?.fixedTimeout ?? DEFAULT_FIXED_TIMEOUT;
        const slidingTimeout = policy?.slidingTimeout ?? DEFAULT_SLIDING_TIMEOUT;

        const visitors: VisitorView[] = [];
        for (const [store, whitelist] of deps.store) {
            if (siteOf(store) !== name) continue;
            for (const [ip, entry] of whitelist) {
                const entryFixed = entry.fixedTimeout ?? fixedTimeout;
                const entrySliding = entry.slidingTimeout ?? slidingTimeout;
                if (entryExpired(entry, nowMs, entryFixed, entrySliding)) continue;
                const isInvite = entry.inviteId !== undefined;
                const keyIndex = isInvite ? -1 : hashes.indexOf(entry.keyHash);
                const whoKey = entry.label ?? entry.keyHint ?? '(hidden)';
                const who = i.who(whoKey);
                const idle = isInvite ? (entry.slidingTimeout ?? Infinity) : entrySliding;
                let country = entry.countryCode;
                if (!country) {
                    try {
                        country = deps.countryOf(ip) ?? '';
                    } catch {
                        country = '';
                    }
                }
                visitors.push({
                    site: name,
                    store,
                    ip,
                    entry,
                    who,
                    whoKey,
                    colour: isInvite ? 'slate' : (colours[keyIndex] ?? colourFromText(whoKey)),
                    isInvite,
                    keyIndex: keyIndex === -1 ? undefined : keyIndex,
                    country,
                    fixedLeft: fixedEnd(entry, entryFixed) - nowMs,
                    idleLeft: idle === Infinity ? undefined : entry.lastModifiedAt + idle - nowMs,
                    keyLeft: entry.keyExpiresAt === undefined ? undefined : entry.keyExpiresAt - nowMs,
                    lastSeen: Math.max(entry.lastModifiedAt, entry.traffic?.lastSeen ?? 0),
                    requests: entry.traffic?.requests,
                    bytes: entry.traffic?.bytes,
                    up: entry.traffic?.up,
                    rate: undefined,
                });
            }
        }
        if (deps.traffic) recentRates(deps.history, name, visitors, nowMs);
        visitors.sort((a, b) => b.lastSeen - a.lastSeen || a.ip.localeCompare(b.ip));

        const siteHistory = deps.history.site(name);
        const today = sumSince(siteHistory, midnight);
        const requestsChart = chartOf(siteHistory, 'requests', nowMs);
        const bytesChart = chartOf(siteHistory, 'bytes', nowMs);
        const upChart = chartOf(siteHistory, 'up', nowMs);

        // keys
        const keys: KeyView[] = accessKeys.map((accessKey, index): KeyView => {
            const label = accessKey.label;
            const hint = label === undefined ? keyHint(accessKey.key) : undefined;
            const series = deps.history.key(name, label ?? hint ?? NO_LABEL);
            const mine = visitors.filter((visitor) => visitor.keyIndex === index);
            const used = [deps.activity.lastKeyUse(name, index), ...mine.map((visitor) => visitor.entry.createdAt)];
            const lastUsed = Math.max(0, ...used.map((at) => at ?? 0));
            let status: KeyStatus = 'none';
            if (accessKey.expiresAt !== undefined) {
                const left = accessKey.expiresAt - nowMs;
                status = left <= 0 ? 'expired' : left <= KEY_SOON_MS ? 'soon' : 'ok';
            }
            return {
                site: name,
                index,
                label,
                name: label ?? i.t('label.keyN', { n: index }),
                hint,
                colour: colours[index] ?? 'slate',
                expiresAt: accessKey.expiresAt,
                status,
                activeIps: mine.length,
                lastUsed: lastUsed === 0 ? undefined : lastUsed,
                requests: series?.totalRequests ?? 0,
                bytes: series?.totalBytes ?? 0,
                up: series?.totalUp ?? 0,
            };
        });

        // by key: every configured key, then whatever else has been counted
        const byKey: ByKeyRow[] = keys.map((key) => ({
            name: key.name,
            colour: key.colour,
            requests: key.requests,
            bytes: key.bytes,
            up: key.up,
            activeIps: key.activeIps,
            isInvite: false,
        }));
        const known = new Set(keys.map((key) => key.label ?? key.hint ?? NO_LABEL));
        const extra = new Set([
            ...deps.history.labelsOf(name),
            ...visitors.filter((visitor) => visitor.keyIndex === undefined).map((visitor) => visitor.whoKey),
        ]);
        for (const label of extra) {
            if (known.has(label)) continue;
            const series = deps.history.key(name, label);
            const isInvite = label.endsWith(' (invite)');
            byKey.push({
                name: i.who(label),
                colour: isInvite ? 'slate' : colourFromText(label),
                requests: series?.totalRequests ?? 0,
                bytes: series?.totalBytes ?? 0,
                up: series?.totalUp ?? 0,
                activeIps: visitors.filter((visitor) => visitor.keyIndex === undefined && visitor.whoKey === label)
                    .length,
                isInvite,
            });
        }
        byKey.sort((a, b) => (deps.traffic ? b.bytes + b.up - (a.bytes + a.up) : b.requests - a.requests));

        let unattributed: SiteView['unattributed'];
        if (deps.traffic) {
            let requestsSum = 0;
            let bytesSum = 0;
            let upSum = 0;
            let any = false;
            // the traffic counter keys the default whitelist as '' (or 'default' when that is a name of its own)
            for (const store of name === 'default' ? ['', 'default'] : [name]) {
                const totals = deps.traffic.unattributedOf(store);
                if (!totals) continue;
                any = true;
                requestsSum += totals.requests;
                bytesSum += totals.bytes;
                upSum += totals.up ?? 0;
            }
            if (any) unattributed = { requests: requestsSum, bytes: bytesSum, up: upSum };
        }

        // invites
        const siteInvites: Invite[] = deps.invites?.forSite(name) ?? [];
        let pending = 0;
        let active = 0;
        for (const invite of siteInvites) {
            const status = inviteStatus(invite, nowMs, deps.store);
            if (status === 'pending') pending++;
            if (status === 'active') active++;
            structure.push(`i:${invite.id}:${status}`);
        }

        // the latest login: from the activity log, or from the entries when
        // the log does not reach back (after a restart)
        const logged = deps.activity.lastLogin(name);
        const newest = visitors.reduce<VisitorView | undefined>(
            (best, visitor) => (best && best.entry.createdAt >= visitor.entry.createdAt ? best : visitor),
            undefined,
        );
        let lastLogin: SiteView['lastLogin'];
        if (newest && (!logged || newest.entry.createdAt > logged.at)) {
            lastLogin = { at: newest.entry.createdAt, who: newest.who };
        } else if (logged) {
            lastLogin = { at: logged.at, who: i.who(logged.label ?? logged.ip ?? '') };
        }

        const view: SiteView = {
            name,
            policy,
            visitors,
            keys,
            pendingInvites: pending,
            activeInvites: active,
            lastLogin,
            requestsToday: today.requests,
            bytesToday: today.bytes,
            upToday: today.up,
            requestsChart,
            bytesChart,
            upChart,
            byKey,
            unattributed,
            fixedTimeout: policy?.fixedTimeout ?? undefined,
            slidingTimeout: policy?.slidingTimeout ?? undefined,
        };
        sites.push(view);
        // traffic counts as news too, so that the page is out of date when requests arrive
        structure.push(
            `t:${name}:${siteHistory?.totalRequests ?? 0}:${siteHistory?.totalBytes ?? 0}:${siteHistory?.totalUp ?? 0}`,
        );
        structure.push(`p:${name}:${deps.probes.revision(name)}`);
        structure.push(`s:${name}:${visitors.map((visitor) => `${visitor.store}/${visitor.ip}`).join(',')}`);
        putSiteValues(values, view, nowMs, deps.traffic !== undefined, uploadOn, i);
    }

    return {
        now: nowMs,
        sites,
        trafficOn: deps.traffic !== undefined,
        uploadOn,
        invitesAvailable: deps.invites !== undefined,
        persistent: deps.persistent,
        values,
        rev: crypto.createHash('sha1').update(structure.join('\n')).digest('hex').slice(0, 12),
    };
};

const putSiteValues = (
    values: Map<string, string>,
    site: SiteView,
    nowMs: number,
    trafficOn: boolean,
    uploadOn: boolean,
    i: I18n,
): void => {
    const set = (id: string, text: string) => values.set(id, text);
    set(liveId.site(site.name, 'visitors'), String(site.visitors.length));
    set(liveId.site(site.name, 'requests-today'), i.number(site.requestsToday));
    set(liveId.site(site.name, 'data-today'), i.bytes(site.bytesToday));
    if (uploadOn) set(liveId.site(site.name, 'up-today'), i.bytes(site.upToday));
    set(liveId.site(site.name, 'pending'), String(site.pendingInvites));
    for (const visitor of site.visitors) {
        const id = (field: string) => liveId.visitor(site.name, visitor.ip, field);
        set(id('seen'), i.ago(visitor.lastSeen, nowMs));
        set(id('fixed'), i.timeLeft(visitor.fixedLeft));
        set(id('idle'), visitor.idleLeft === undefined ? i.t('common.none') : i.timeLeft(visitor.idleLeft));
        set(id('requests'), visitor.requests === undefined ? '-' : i.number(visitor.requests));
        set(id('data'), visitor.bytes === undefined ? '-' : i.bytes(visitor.bytes));
        if (uploadOn) set(id('data-up'), visitor.up === undefined ? '-' : i.bytes(visitor.up));
        set(id('since'), i.approx(nowMs - visitor.entry.createdAt));
    }
    for (const key of site.keys) {
        const id = (field: string) => liveId.key(site.name, key.index, field);
        set(id('active'), String(key.activeIps));
        // the date, and under it the time
        set(id('last'), key.lastUsed === undefined ? i.t('site.notSinceStart') : i.date(key.lastUsed));
        set(id('last-time'), key.lastUsed === undefined ? '' : i.minute(key.lastUsed));
        set(id('requests'), i.number(key.requests));
        set(id('data'), trafficOn ? i.bytes(key.bytes) : '-');
        if (uploadOn) set(id('data-up'), i.bytes(key.up));
    }
};

export const siteByName = (snapshot: Snapshot, name: string): SiteView | undefined =>
    snapshot.sites.find((site) => site.name === name);
