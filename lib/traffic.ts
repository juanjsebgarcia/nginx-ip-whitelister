import dgram from 'node:dgram';
import net from 'node:net';
import type { IPRange } from './cidr.ts';
import type { TrafficTotals, WhitelistStore } from './context.ts';
import { normaliseIP } from './ip.ts';
import { isPrivateIP } from './private_ip.ts';
import type { RangeParser } from './policy.ts';

// Optional traffic accounting (see docs/traffic.md). Nginx Pinhole
// only sees nginx's auth subrequests, so the byte counts come from nginx's
// access log, which nginx can send to Nginx Pinhole as syslog over UDP. "bytes" is what
// nginx sent to the visitor; "up", counted only on request, is what it
// received from the visitor. UDP can be
// spoofed, so these numbers are for information only: nothing in Nginx Pinhole decides
// anything by them.

const MINUTE = 60 * 1000;
// A datagram that is longer than this is not one of ours.
const MAX_MESSAGE_LENGTH = 2048;
// bounds, so that spoofed or misconfigured senders cannot grow memory
const MAX_SITES = 100;
const MAX_LABELS = 1000;
// the same alphabet as a whitelist name (see verify_get_policy), '' allowed for the default one
const SITE_NAME = /^[a-zA-Z0-9]{0,64}$/;
// shown for entries made with a key that has no label
export const NO_LABEL = '(no label)';

// ---- settings ----

export interface TrafficSettings {
    port: number;
    host: string;
    // null: private and loopback addresses only
    allow: IPRange[] | null;
    // also count what visitors send (TRAFFIC_UPLOAD)
    upload: boolean;
}

const ON = ['true', 'yes', '1', 'on'];
const OFF = ['', 'false', 'no', '0', 'off'];

type Env = Readonly<Record<string, string | undefined>>;

// Returns null when the feature is off. Throws a message for the operator on a
// malformed value, so the app refuses to start.
export const readTrafficSettings = (env: Env, parseRange: RangeParser, defaultHost: string): TrafficSettings | null => {
    const portText = (env['TRAFFIC_SYSLOG_PORT'] ?? '').trim();
    const hostText = (env['TRAFFIC_SYSLOG_HOST'] ?? '').trim();
    const allowText = (env['TRAFFIC_SYSLOG_ALLOW'] ?? '').trim();
    const uploadText = (env['TRAFFIC_UPLOAD'] ?? '').trim().toLowerCase();
    if (!ON.includes(uploadText) && !OFF.includes(uploadText)) {
        throw new Error('TRAFFIC_UPLOAD must be true or false.');
    }
    const upload = ON.includes(uploadText);
    if (!portText) {
        if (hostText || allowText) {
            throw new Error('TRAFFIC_SYSLOG_HOST and TRAFFIC_SYSLOG_ALLOW need TRAFFIC_SYSLOG_PORT to be set too.');
        }
        if (upload) throw new Error('TRAFFIC_UPLOAD needs TRAFFIC_SYSLOG_PORT to be set too.');
        return null;
    }
    const port = /^\d{1,5}$/.test(portText) ? Number(portText) : 0;
    if (port < 1 || port > 65535) throw new Error('TRAFFIC_SYSLOG_PORT must be a port number from 1 to 65535.');
    if (/\s/.test(hostText)) throw new Error('TRAFFIC_SYSLOG_HOST must be an address or a host name.');

    let allow: IPRange[] | null = null;
    if (allowText) {
        allow = allowText.split(',').map((item) => {
            try {
                return parseRange(item.trim());
            } catch (e) {
                throw new Error(
                    `TRAFFIC_SYSLOG_ALLOW: ${e instanceof Error ? e.message : String(e)}. Use a comma-separated list of IP addresses or CIDR ranges.`,
                    { cause: e },
                );
            }
        });
    }
    return { port, host: hostText || defaultHost, allow, upload };
};

// ---- syslog and message parsing ----

export interface TrafficMessage {
    site: string;
    ip: string;
    bytes: number;
    // what the visitor sent; only read when upload counting is on
    up?: number;
}

// <PRI> then, as nginx sends it (RFC 3164): "Mmm dd hh:mm:ss [hostname ]tag: message"
const PRIORITY = /^<(\d{1,3})>/;
const RFC3164 = /^[A-Z][a-z]{2} [ 0-9]\d \d\d:\d\d:\d\d (.*)$/s;
// RFC 5424: "VERSION TIMESTAMP HOSTNAME APP-NAME PROCID MSGID STRUCTURED-DATA [MSG]"
const RFC5424 = /^[1-9]\d? \S+ \S+ \S+ \S+ \S+ (?:-|(?:\[(?:[^\]\\]|\\.)*\])+)(?: (.*))?$/s;
// the hostname is optional (nginx's `nohostname`); try without it first
const TAGGED = /^(?:\S+ )??[^\s:]+(?:\[\d+\])?: (.*)$/s;

// The message part of one syslog datagram, or null when it is not syslog.
export const parseSyslog = (datagram: string): string | null => {
    const text = datagram.replace(/[\r\n\0]+$/, '');
    const priority = PRIORITY.exec(text);
    if (!priority || Number(priority[1]) > 191) return null;
    const rest = text.slice(priority[0].length);

    const v5424 = RFC5424.exec(rest);
    if (v5424) return (v5424[1] ?? '').replace(/^\uFEFF/, '');
    const header = RFC3164.exec(rest);
    if (!header) return null;
    return TAGGED.exec(header[1] ?? '')?.[1] ?? null;
};

// The JSON document the nginx log_format writes, checked strictly: anything
// else is ignored. The "up" field is optional, so that a log_format from before
// it existed keeps working, and is not looked at unless `upload` is set.
export const parseTrafficMessage = (message: string, upload = false): TrafficMessage | null => {
    let data: unknown;
    try {
        data = JSON.parse(message);
    } catch {
        return null;
    }
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
    const { site, ip, bytes, up } = data as Record<string, unknown>;
    if (typeof site !== 'string' || !SITE_NAME.test(site)) return null;
    if (typeof ip !== 'string') return null;
    const normalised = normaliseIP(ip);
    if (normalised === null) return null;
    if (typeof bytes !== 'number' || !Number.isSafeInteger(bytes) || bytes < 0) return null;
    if (!upload || up === undefined) return { site, ip: normalised, bytes };
    if (typeof up !== 'number' || !Number.isSafeInteger(up) || up < 0) return null;
    return { site, ip: normalised, bytes, up };
};

// ---- formatting ----

const UNITS = ['B', 'kB', 'MB', 'GB', 'TB', 'PB'];

// Decimal units, one decimal place: 1234567 is "1.2 MB".
export const formatBytes = (bytes: number): string => {
    if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
    let value = bytes;
    let unit = 0;
    while ((value >= 999.95 || (unit === 0 && value >= 1000)) && unit < UNITS.length - 1) {
        value /= 1000;
        unit++;
    }
    return unit === 0 ? `${Math.round(value)} B` : `${value.toFixed(1)} ${UNITS[unit] ?? ''}`;
};

// ---- counting ----

export type Totals = TrafficTotals;

export type Outcome = 'recorded' | 'rejected-source' | 'unparsable';

export interface TrafficCounterOptions {
    now: () => number;
    // where the (rate limited) debug messages go
    debug?: (message: string) => void;
    // overridable so tests can use small bounds
    maxSites?: number;
    maxLabels?: number;
    // The whitelist name for a site as nginx logs it (see
    // PolicyProvider.canonicalName); without it the header-mode rule applies.
    canonicalSite?: (site: string) => string;
    // also count what visitors send (the "up" field); off by default
    upload?: boolean;
}

// Told about every counted message: the whitelist name ('' is the default
// one), the key label (none for an address without an entry), the bytes sent
// to the visitor and the bytes it sent (0 unless upload counting is on), and
// the visitor's address when it has an entry.
export type RecordListener = (
    site: string,
    label: string | undefined,
    bytes: number,
    up: number,
    ip: string | undefined,
) => void;

// `up` is undefined when upload counting is off, and the totals then have no "up".
const add = (totals: Totals | undefined, bytes: number, up: number | undefined, nowMs: number): Totals => ({
    bytes: (totals?.bytes ?? 0) + bytes,
    ...(up === undefined ? {} : { up: (totals?.up ?? 0) + up }),
    requests: (totals?.requests ?? 0) + 1,
    firstSeen: totals?.firstSeen ?? nowMs,
    lastSeen: nowMs,
});

// Moves a key to the end of the map's order, so the first key is the one
// least recently updated.
const touch = <V>(map: Map<string, V>, key: string, value: V, max: number): void => {
    map.delete(key);
    map.set(key, value);
    while (map.size > max) {
        const oldest = map.keys().next();
        if (oldest.done) break;
        map.delete(oldest.value);
    }
};

export class TrafficCounter {
    readonly #now: () => number;
    readonly #debug: (message: string) => void;
    readonly #maxSites: number;
    readonly #maxLabels: number;
    readonly #upload: boolean;
    #onRecord: RecordListener | undefined;
    readonly #canonicalSite: ((site: string) => string) | undefined;
    #store: WhitelistStore = new Map();
    // site -> label -> totals, for the life of the process (not tied to an IP)
    readonly #labels = new Map<string, Map<string, Totals>>();
    // site -> traffic of addresses that have no whitelist entry
    readonly #unattributed = new Map<string, Totals>();
    // site -> when its latest message was counted, since the process started
    readonly #lastMessage = new Map<string, number>();
    #lastDebug = -Infinity;
    #ignored = 0;
    #accepted = 0;

    constructor({
        now,
        debug = () => undefined,
        maxSites = MAX_SITES,
        maxLabels = MAX_LABELS,
        canonicalSite,
        upload = false,
    }: TrafficCounterOptions) {
        this.#upload = upload;
        this.#canonicalSite = canonicalSite;
        this.#now = now;
        this.#debug = debug;
        this.#maxSites = maxSites;
        this.#maxLabels = maxLabels;
    }

    // The whitelists that traffic is attributed to, and who is told about every
    // counted message. createApp calls this.
    attach(store: WhitelistStore, onRecord?: RecordListener): void {
        this.#store = store;
        this.#onRecord = onRecord;
    }

    // Whether what visitors send is counted as well.
    get upload(): boolean {
        return this.#upload;
    }

    // Messages that were thrown away since the process started.
    get ignored(): number {
        return this.#ignored;
    }

    // Messages that were counted since the process started.
    get accepted(): number {
        return this.#accepted;
    }

    // One datagram from `source`: checks the sender against `allow` (null:
    // private and loopback addresses), parses it and counts it.
    ingest(datagram: string, source: string, allow: IPRange[] | null): Outcome {
        const from = normaliseIP(source) ?? source;
        const permitted = allow ? allow.some((range) => range.contains(from)) : isPrivateIP(from);
        if (!permitted)
            return this.#reject('rejected-source', `Traffic message from ${from} is not in the allow-list.`);
        const message =
            datagram.length > MAX_MESSAGE_LENGTH
                ? null
                : parseTrafficMessage(parseSyslog(datagram) ?? '', this.#upload);
        if (!message) return this.#reject('unparsable', `Traffic message from ${from} could not be read.`);
        this.#accepted++;
        this.record(message);
        return 'recorded';
    }

    #reject(outcome: 'rejected-source' | 'unparsable', description: string): Outcome {
        this.#ignored++;
        const nowMs = this.#now();
        if (nowMs - this.#lastDebug >= MINUTE) {
            this.#lastDebug = nowMs;
            this.#debug(`${description} (${this.#ignored} ignored so far; shown once a minute.)`);
        }
        return outcome;
    }

    // Counts the bytes for the whitelist entry of (site, ip), and for its key's
    // label; without an entry they go to the site's "unattributed" total.
    record({ site: named, ip, bytes, up: sent }: TrafficMessage): void {
        const up = this.#upload ? (sent ?? 0) : undefined;
        // "" is what an unset nginx variable logs, and means the default site.
        // With a config file that site's whitelist is "default". In the header
        // modes the name is only a label, so "default" counts for the plain
        // /verify whitelist unless one really named "default" exists.
        const site = this.#canonicalSite
            ? this.#canonicalSite(named)
            : !this.#store.has(named) && named === 'default'
              ? ''
              : named;
        const nowMs = this.#now();
        touch(this.#lastMessage, site, nowMs, this.#maxSites);
        const entry = this.#store.get(site)?.get(ip);
        if (!entry) {
            this.#onRecord?.(site, undefined, bytes, up ?? 0, undefined);
            touch(this.#unattributed, site, add(this.#unattributed.get(site), bytes, up, nowMs), this.#maxSites);
            return;
        }
        entry.traffic = add(entry.traffic, bytes, up, nowMs);

        const labels = this.#labels.get(site) ?? new Map<string, Totals>();
        const label = entry.label ?? entry.keyHint ?? NO_LABEL;
        this.#onRecord?.(site, label, bytes, up ?? 0, ip);
        touch(labels, label, add(labels.get(label), bytes, up, nowMs), this.#maxLabels);
        touch(this.#labels, site, labels, this.#maxSites);
        // the label cap is for all sites together
        let total = 0;
        for (const perSite of this.#labels.values()) total += perSite.size;
        while (total > this.#maxLabels) {
            const [firstSite, perSite] = this.#labels.entries().next().value ?? [];
            if (firstSite === undefined || perSite === undefined) break;
            const oldest = perSite.keys().next();
            if (!oldest.done) perSite.delete(oldest.value);
            if (perSite.size === 0) this.#labels.delete(firstSite);
            total--;
        }
    }

    // label -> totals for one site, biggest first
    labelsOf(site: string): [string, Totals][] {
        return [...(this.#labels.get(site)?.entries() ?? [])].sort(([, a], [, b]) => b.bytes - a.bytes);
    }

    // When the latest message for a site was counted, whoever it was for:
    // the sign that the proxy sends this site's access log here. Undefined
    // when none has arrived since the process started.
    lastMessageOf(site: string): number | undefined {
        return this.#lastMessage.get(site);
    }

    // the site's traffic from addresses without an entry
    unattributedOf(site: string): Totals | undefined {
        return this.#unattributed.get(site);
    }

    // Puts back a site's unattributed total as an earlier run left it.
    restoreUnattributed(site: string, totals: Totals): void {
        touch(this.#unattributed, site, totals, this.#maxSites);
    }

    // Forgets every total, those of the whitelist entries included.
    reset(): void {
        this.#labels.clear();
        this.#unattributed.clear();
        for (const whitelist of this.#store.values()) {
            for (const entry of whitelist.values()) delete entry.traffic;
        }
    }
}

// ---- the UDP listener ----

// Starts listening. `onError` gets bind failures (the caller decides whether
// that is fatal) and anything that goes wrong while handling a datagram.
export const startTrafficListener = (
    settings: TrafficSettings,
    counter: TrafficCounter,
    onError: (error: Error) => void,
): dgram.Socket => {
    const socket = dgram.createSocket(net.isIPv6(settings.host) ? 'udp6' : 'udp4');
    socket.on('message', (data, remote) => {
        try {
            counter.ingest(data.toString('utf8'), remote.address, settings.allow);
        } catch (e) {
            onError(e instanceof Error ? e : new Error(String(e)));
        }
    });
    socket.on('error', onError);
    socket.bind(settings.port, settings.host || undefined);
    return socket;
};
