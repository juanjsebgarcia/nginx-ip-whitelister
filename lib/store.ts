import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync, SQLInputValue, SQLOutputValue, StatementSync } from 'node:sqlite';
import type { ActivityEvent, ActivityKind, ActivityLog, Severity } from './activity.ts';
import type { Whitelist, WhitelistEntry, WhitelistStore } from './context.ts';
import {
    TABLES,
    explainDatabaseError,
    filesOf,
    makePrivate,
    openDatabase,
    resolveStateFile,
    schemaVersionOf,
    transaction,
} from './db.ts';
import type { Migration } from './db.ts';
import { entryExpired } from './expiry.ts';
import { BUCKET_MS, BUCKET_COUNT } from './history.ts';
import type { History } from './history.ts';
import type { Invite, InviteStore } from './invites.ts';
import { SALT_BYTES, keyHint } from './keys.ts';
import type { KeyHasher } from './keys.ts';
import { DEFAULT_FIXED_TIMEOUT, DEFAULT_SITE, DEFAULT_SLIDING_TIMEOUT } from './policy.ts';
import type { AccessKey, Policy } from './policy.ts';
import { PREFERENCE_NAMES, preferenceText, readPreference } from './preferences.ts';
import type { PreferenceName, Preferences } from './preferences.ts';
import type { StructLogger } from './structLogger.ts';
import type { Clock } from './time.ts';
import type { TrafficCounter } from './traffic.ts';

// The one writer of the state database (see lib/db.ts for its schema and the
// docs/database.md for what is in it). Everything Nginx Pinhole keeps lives in memory, where the
// requests are judged and the pages are drawn; this file loads it from the
// database at the start and writes what has changed back:
//
// - what takes access away (a kick, Kick all, a revoke, a new link for an
//   invite, a logout) and an invite being used, at once, before the request
//   that made the change is answered (`saveNow`), so that a crash or a full
//   disk cannot quietly undo it at the next start;
// - who is let in, the invites, the activity feed and the admin's preferences
//   within a second of a change, in one transaction per second at most;
// - the traffic counters, the "last seen" times and the other numbers that
//   move with every request once a minute, in one transaction, and when Nginx Pinhole
//   is told to stop.
//
// Without STATE_FILE the very same code runs on a database in memory, and a
// restart loses it all.

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const TICK_MS = 1000;
export const FLUSH_MS = 60 * 1000;
const PRUNE_MS = HOUR;

// How long a write waits for another process that holds the database's write
// lock (an sqlite3 shell left in a transaction, a backup tool). node:sqlite is
// synchronous, so the wait holds up every request:
// - the writes of the timer wait hardly at all: what they would have written
//   is simply written at the next tick, a second later;
// - a change written at once (`saveNow`) waits a little longer, as its request
//   is waiting for the answer anyway, and giving up means telling the admin
//   that the change may come undone: a quarter of a second rides out a
//   checkpoint or a short write by another tool, and stalls nothing for long;
// - the start and the shutdown wait longest: nothing is being served yet, and
//   Docker allows 10 seconds to stop.
export const BACKGROUND_BUSY_MS = 20;
export const WRITE_NOW_BUSY_MS = 250;
const START_BUSY_MS = 5000;
const SHUTDOWN_BUSY_MS = 2000;

// At start the disk must have room for the next writes: a write of this size
// is made and taken back, after the write-ahead log has been emptied, so that
// it has to take new space (an emptied log keeps no spare room on disk). Below
// LOW_SPACE_BYTES of free space a warning is logged.
const START_PROBE_BYTES = 128 * 1024;
const LOW_SPACE_BYTES = 16 * 1000 * 1000;

// How long each resolution of the traffic history is kept. The daily one is
// kept for good.
export const KEEP_5MIN_MS = 7 * DAY;
export const KEEP_HOUR_MS = 90 * DAY;
// The activity feed is kept this long, and never holds more rows than that,
// so that someone guessing keys all day cannot fill the disk.
export const KEEP_ACTIVITY_MS = 90 * DAY;
export const MAX_ACTIVITY_ROWS = 50_000;
// When an insert takes the feed past its cap, it is trimmed to this many
// below it, so that the trim runs once per that many events and not with
// every write.
const ACTIVITY_TRIM_SLACK = 1000;
// counters waiting for the next flush; beyond this a visitor's traffic is
// counted for its site only
const MAX_PENDING = 5000;
const MAX_DIRTY_EVENTS = 2000;

type Row = Record<string, SQLOutputValue>;

const num = (value: SQLOutputValue | undefined): number => (typeof value === 'number' ? value : Number(value ?? 0));
const optional = (value: SQLOutputValue | undefined): number | undefined =>
    value === null || value === undefined ? undefined : num(value);
const text = (value: SQLOutputValue | undefined): string => (typeof value === 'string' ? value : '');

const startOfDay = (ms: number): number => {
    const date = new Date(ms);
    date.setHours(0, 0, 0, 0);
    return date.getTime();
};

// What of an entry is worth writing at once, and what moves with nearly every
// request and can wait for the next flush.
const structuralOf = (entry: WhitelistEntry): string =>
    JSON.stringify([
        entry.createdAt,
        entry.keyHash,
        entry.countryCode,
        entry.fixedTimeout ?? null,
        entry.slidingTimeout ?? null,
        entry.inviteId ?? null,
    ]);

const lazyOf = (entry: WhitelistEntry): string =>
    JSON.stringify([
        entry.lastModifiedAt,
        entry.devices ?? 0,
        entry.traffic?.requests ?? null,
        entry.traffic?.bytes ?? null,
        entry.traffic?.up ?? null,
        entry.traffic?.firstSeen ?? null,
        entry.traffic?.lastSeen ?? null,
    ]);

const entryOfRow = (row: Row): WhitelistEntry => {
    const entry: WhitelistEntry = {
        createdAt: num(row['created_at']),
        lastModifiedAt: num(row['last_seen_at']),
        keyHash: text(row['key_hash']),
        countryCode: text(row['country']),
    };
    const fixed = optional(row['fixed_timeout_ms']);
    const sliding = optional(row['sliding_timeout_ms']);
    if (fixed !== undefined) entry.fixedTimeout = fixed;
    if (sliding !== undefined) entry.slidingTimeout = sliding;
    if (typeof row['invite_id'] === 'string') entry.inviteId = row['invite_id'];
    if (num(row['devices']) !== 0) entry.devices = num(row['devices']);
    const requests = optional(row['requests']);
    if (requests !== undefined) {
        const up = optional(row['bytes_up']);
        entry.traffic = {
            requests,
            bytes: num(row['bytes_down']),
            ...(up === undefined ? {} : { up }),
            firstSeen: num(row['traffic_first_at']),
            lastSeen: num(row['traffic_last_at']),
        };
    }
    return entry;
};

const inviteOfRow = (row: Row): Invite => {
    const idle = optional(row['idle_ms']);
    const invite: Invite = {
        id: text(row['id']),
        tokenHash: text(row['token_hash']),
        site: text(row['site']),
        label: text(row['label']),
        createdAt: num(row['created_at']),
        redeemBy: num(row['redeem_by']),
        accessMs: num(row['access_ms']),
        idle: idle === undefined ? 'default' : idle === 0 ? 'none' : idle,
    };
    const redeemedAt = optional(row['redeemed_at']);
    const accessEndsAt = optional(row['access_ends_at']);
    const revokedAt = optional(row['revoked_at']);
    if (redeemedAt !== undefined) invite.redeemedAt = redeemedAt;
    if (typeof row['bound_ip'] === 'string') invite.boundIp = row['bound_ip'];
    if (accessEndsAt !== undefined) invite.accessEndsAt = accessEndsAt;
    if (revokedAt !== undefined) invite.revokedAt = revokedAt;
    return invite;
};

interface Pending {
    bucket: number;
    site: string;
    key: string;
    ip: string;
    requests: number;
    down: number;
    up: number;
}

interface Written {
    structural: string;
    lazy: string;
}

export interface StoreOptions {
    // the STATE_FILE; without it the database lives in memory
    file?: string;
    store: WhitelistStore;
    now: Clock;
    logger: StructLogger;
    // makes the (salted, slow) key hashes; given its salt here, once
    hasher: KeyHasher;
    // the keys of the config file, hashed once now (none in the header modes)
    keys?: readonly string[];
    // the policy of a whitelist name, when the policy is known without a
    // request (config file mode); without it entries are restored unchecked
    lookup?: (siteName: string) => Policy | null;
    // the invites of the config file sites; none in the header modes
    invites?: InviteStore;
    // what the admin pages draw from, filled in again from the database
    activity?: ActivityLog;
    history?: History;
    traffic?: TrafficCounter;
    // only tests give their own
    migrations?: readonly Migration[];
}

export interface StoreStatus {
    // undefined: the database is in memory
    file: string | undefined;
    schemaVersion: number;
    // 0 until the first write
    lastWriteAt: number;
    // when the counters were last flushed (or found to need no flush)
    lastFlushAt: number;
    failing: boolean;
    // of the database and its -wal file; undefined when it cannot be told
    size: number | undefined;
    // the loosest permissions among the database's files
    mode: number | undefined;
    tables: { name: string; rows: number }[];
    // the start of the oldest day that has traffic
    oldestTraffic: number | undefined;
}

export class Store {
    readonly #options: StoreOptions;
    readonly #file: string | undefined;
    readonly #db: DatabaseSync;
    readonly #statements = new Map<string, StatementSync>();
    #open = true;
    #timer: NodeJS.Timeout | undefined;
    // what the database holds of each entry and invite, to tell what changed
    readonly #entries = new Map<string, Written>();
    readonly #invites = new Map<string, string>();
    // activity events that are not in the database yet, or have changed
    readonly #dirtyEvents = new Set<ActivityEvent>();
    readonly #eventRows = new WeakMap<ActivityEvent, number>();
    readonly #pending = new Map<string, Pending>();
    // what the admin chose for the admin pages, and which of it is not written yet
    readonly #preferences: Preferences = {};
    readonly #dirtyPreferences = new Set<PreferenceName>();
    // Whether the theme and language cookies of the time before the database
    // remembered them have been taken over (the meta row "preferences_adopted"),
    // and whether that is still to be written.
    #adopted = false;
    #dirtyAdopted = false;
    #lastWriteAt = 0;
    #lastFlushAt: number;
    #lastPruneAt: number;
    #failing = false;
    // the busy timeout the connection has now
    #busyMs = START_BUSY_MS;
    #permissionsFailing = false;
    // the rows of the activity table, once counted
    #activityRows: number | undefined;

    // Opens the database, importing the JSON state file of an earlier version
    // when that is what `file` names. Throws when it cannot be used, so the
    // app does not start.
    constructor(options: StoreOptions) {
        this.#options = options;
        const { file, now, logger } = options;
        this.#file = file === undefined ? undefined : resolveStateFile(file, now, logger);
        this.#db = openDatabase(this.#file, now, options.migrations);
        this.#lastFlushAt = now();
        this.#lastPruneAt = now();
        if (this.#file !== undefined) {
            for (const row of this.#all('SELECT name, value FROM admin_preferences')) {
                readPreference(this.#preferences, row['name'], row['value']);
            }
            this.#adopted = this.#all("SELECT value FROM meta WHERE name = 'preferences_adopted'").length > 0;
        }
        if (options.activity) {
            options.activity.onChange = (event) => {
                this.#dirtyEvents.add(event);
                if (this.#dirtyEvents.size > MAX_DIRTY_EVENTS) {
                    const oldest = this.#dirtyEvents.values().next();
                    if (!oldest.done) this.#dirtyEvents.delete(oldest.value);
                }
            };
        }
    }

    // whether a restart keeps anything
    get persistent(): boolean {
        return this.#file !== undefined;
    }

    // the database file, which is not STATE_FILE when that named a JSON file
    get file(): string | undefined {
        return this.#file;
    }

    // What the admin chose for the admin pages. Kept only with STATE_FILE:
    // without it there is nothing here, and each browser remembers for itself.
    get preferences(): Readonly<Preferences> {
        return this.#preferences;
    }

    // Remembers one choice; it is written with the next write, within a second.
    // Returns false, and remembers nothing, without STATE_FILE.
    setPreference<Name extends PreferenceName>(name: Name, value: NonNullable<Preferences[Name]>): boolean {
        if (this.#file === undefined) return false;
        if (this.#preferences[name] !== value) {
            this.#preferences[name] = value;
            this.#dirtyPreferences.add(name);
        }
        // a theme or a language chosen here is the admin's word: no cookie of before is wanted after it
        if (name !== 'live') this.#endAdoption();
        return true;
    }

    // Whether the cookies of before have had their one chance (see adoptPreferences).
    // True without STATE_FILE too, where there is nothing to adopt into.
    get preferencesAdopted(): boolean {
        return this.#file === undefined || this.#adopted;
    }

    // Takes over the theme and the language that a browser still holds in the
    // cookies of a version that kept them nowhere else: each one only where
    // nothing is chosen yet. This happens once in the life of a database, and
    // is recorded in it; afterwards the database alone says what is chosen, so
    // that a choice (also "Automatic") is the same in every browser and an old
    // cookie cannot bring a language back. Returns false when it did nothing.
    adoptPreferences(found: Pick<Preferences, 'theme' | 'language'>): boolean {
        if (this.#file === undefined || this.#adopted) return false;
        if (found.theme !== undefined && this.#preferences.theme === undefined) {
            this.#preferences.theme = found.theme;
            this.#dirtyPreferences.add('theme');
        }
        if (found.language !== undefined && this.#preferences.language === undefined) {
            this.#preferences.language = found.language;
            this.#dirtyPreferences.add('language');
        }
        this.#endAdoption();
        return true;
    }

    #endAdoption(): void {
        if (this.#adopted) return;
        this.#adopted = true;
        this.#dirtyAdopted = true;
    }

    // Forgets the chosen language, as if it had never been chosen: its row is deleted
    // with the next write. Returns false without STATE_FILE.
    forgetLanguage(): boolean {
        if (this.#file === undefined) return false;
        if (this.#preferences.language !== undefined) {
            delete this.#preferences.language;
            this.#dirtyPreferences.add('language');
        }
        this.#endAdoption();
        return true;
    }

    #statement(sql: string): StatementSync {
        let statement = this.#statements.get(sql);
        if (!statement) {
            statement = this.#db.prepare(sql);
            this.#statements.set(sql, statement);
        }
        return statement;
    }

    #run(sql: string, ...values: SQLInputValue[]): void {
        this.#statement(sql).run(...values);
    }

    #all(sql: string, ...values: SQLInputValue[]): Row[] {
        return this.#statement(sql).all(...values);
    }

    // ---- loading ----

    // Fills the whitelists, the invites, the activity feed and the charts
    // from the database. Entries and invites that can no longer be honoured
    // are left out, and are deleted from the database at the next write.
    load(): void {
        this.#explained(() => {
            this.#load();
        });
    }

    // A database that turns out to be damaged, locked or unwritable when it is
    // first read or written says so with the file's name and what to do,
    // rather than with SQLite's bare words.
    #explained(action: () => void): void {
        try {
            action();
        } catch (e) {
            throw this.#file === undefined ? e : explainDatabaseError(this.#file, e);
        }
    }

    #load(): void {
        const { store, now, logger, lookup, hasher } = this.#options;
        const file = this.#file;

        // Without a file nothing is ever written to disk, so the plain hash
        // that never leaves memory is enough (see KeyHasher) and the slow one
        // is not worth the start-up time.
        if (file !== undefined) {
            const saved = this.#all("SELECT value FROM meta WHERE name = 'salt'")[0]?.['value'];
            let salt: Buffer;
            if (saved instanceof Uint8Array && saved.length === SALT_BYTES) {
                salt = Buffer.from(saved);
            } else {
                salt = crypto.randomBytes(SALT_BYTES);
                transaction(this.#db, () => {
                    this.#run("INSERT OR REPLACE INTO meta (name, value) VALUES ('salt', ?)", salt);
                    this.#run("INSERT OR IGNORE INTO meta (name, value) VALUES ('created_at', ?)", now());
                });
                logger.notice(`State database ${file} is new; starting with empty whitelists.`);
            }
            hasher.setSalt(salt);
            hasher.prime(this.#options.keys ?? []);
        }

        const nowMs = now();
        // Invites belong to sites of the config file: without one (the header
        // modes) or when their site is gone, they cannot be honoured.
        const invitesById = new Map<string, Invite>();
        let droppedInvites = 0;
        for (const row of this.#all('SELECT * FROM invites')) {
            const invite = inviteOfRow(row);
            this.#invites.set(invite.id, JSON.stringify(invite));
            const policy = lookup?.(invite.site) ?? null;
            if (this.#options.invites && policy && policy.accessKeys.length > 0) {
                this.#options.invites.add(invite);
                invitesById.set(invite.id, invite);
            } else {
                droppedInvites++;
            }
        }
        this.#options.invites?.purge();

        let restored = 0;
        const unknownSites: string[] = [];
        let unknownKeys = 0;
        let droppedInviteEntries = 0;
        const expiredKeys = new Map<string, number>();
        let expiredEntries = 0;
        // Earlier versions kept the plain /verify whitelist under "". With a
        // config file that whitelist is "default", so the two are merged (an
        // address in both keeps its newer entry).
        const bySite = new Map<string, Map<string, WhitelistEntry>>();
        const countTraffic = this.#options.traffic !== undefined;
        for (const row of this.#all('SELECT * FROM whitelist_entries')) {
            const saved = text(row['site']);
            const ip = text(row['ip']);
            const entry = entryOfRow(row);
            this.#entries.set(`${saved}\0${ip}`, { structural: structuralOf(entry), lazy: lazyOf(entry) });
            // the numbers of a feature that is switched off now are not shown
            if (!countTraffic) delete entry.traffic;
            else if (entry.traffic && !this.#options.traffic?.upload) delete entry.traffic.up;
            const site = lookup && saved === '' ? DEFAULT_SITE : saved;
            const merged = bySite.get(site) ?? new Map<string, WhitelistEntry>();
            const other = merged.get(ip);
            if (!other || other.lastModifiedAt < entry.lastModifiedAt) merged.set(ip, entry);
            bySite.set(site, merged);
        }
        for (const [site, entries] of bySite) {
            const whitelist: Whitelist = new Map();
            const policy = lookup?.(site) ?? null;
            if (lookup && (!policy || policy.accessKeys.length === 0)) {
                unknownSites.push(site || '(default)');
                continue;
            }
            const keys = new Map<string, AccessKey>();
            for (const accessKey of policy?.accessKeys ?? []) keys.set(hasher.hash(accessKey.key), accessKey);

            for (const [ip, entry] of entries) {
                if (entry.inviteId !== undefined) {
                    // an entry made by an invite is judged by the invite, not by a key
                    const invite = invitesById.get(entry.inviteId);
                    if (
                        invite?.site !== (site || DEFAULT_SITE) ||
                        invite.boundIp !== ip ||
                        invite.revokedAt !== undefined ||
                        entryExpired(entry, nowMs, 0, 0)
                    ) {
                        droppedInviteEntries++;
                        continue;
                    }
                    entry.label = `${invite.label} (invite)`;
                    entry.keyHint = '(invite)';
                    whitelist.set(ip, entry);
                    restored++;
                    continue;
                }
                if (policy) {
                    const accessKey = keys.get(entry.keyHash);
                    if (!accessKey) {
                        unknownKeys++;
                        continue;
                    }
                    if (accessKey.expiresAt !== undefined) entry.keyExpiresAt = accessKey.expiresAt;
                    if (
                        entryExpired(
                            entry,
                            nowMs,
                            policy.fixedTimeout ?? DEFAULT_FIXED_TIMEOUT,
                            policy.slidingTimeout ?? DEFAULT_SLIDING_TIMEOUT,
                        )
                    ) {
                        if (entry.keyExpiresAt !== undefined && nowMs >= entry.keyExpiresAt) {
                            const label = accessKey.label ?? '(no label)';
                            expiredKeys.set(label, (expiredKeys.get(label) ?? 0) + 1);
                        } else {
                            expiredEntries++;
                        }
                        continue;
                    }
                    if (accessKey.label !== undefined) entry.label = accessKey.label;
                    entry.keyHint = keyHint(accessKey.key);
                }
                whitelist.set(ip, entry);
                restored++;
            }
            if (whitelist.size > 0) store.set(site, whitelist);
        }

        this.#loadActivity();
        this.#loadTraffic(nowMs);

        if (file === undefined) return;
        logger.notice(`Restored ${restored} whitelist ${restored === 1 ? 'entry' : 'entries'} from ${file}.`);
        if (expiredEntries > 0) {
            logger.warn(
                `Ignored ${expiredEntries} whitelist ${expiredEntries === 1 ? 'entry' : 'entries'} that expired while Nginx Pinhole was stopped.`,
            );
        }
        if (expiredKeys.size > 0) {
            const labels = [...expiredKeys].map(([label, count]) => `"${label}" (${count})`).join(', ');
            logger.notice(`Dropped whitelist entries whose key has expired: ${labels}.`);
        }
        if (unknownKeys > 0) {
            logger.notice(
                `Dropped ${unknownKeys} whitelist ${unknownKeys === 1 ? 'entry' : 'entries'} whose key is no longer in the config file.`,
            );
        }
        if (droppedInviteEntries > 0) {
            logger.notice(
                `Dropped ${droppedInviteEntries} whitelist ${droppedInviteEntries === 1 ? 'entry' : 'entries'} made by invites that have ended or are gone.`,
            );
        }
        if (droppedInvites > 0) {
            logger.notice(
                `Dropped ${droppedInvites} ${droppedInvites === 1 ? 'invite' : 'invites'}: invites need CONFIG_FILE and a service that is still in it, with keys.`,
            );
        }
        if (unknownSites.length > 0) {
            logger.notice(
                `Dropped whitelist entries of services that are no longer in the config file: ${unknownSites.join(', ')}.`,
            );
        }
    }

    // The latest events, as many as the feed shows, and from the logins among
    // them when each key was last used.
    #loadActivity(): void {
        const { activity, lookup } = this.#options;
        if (!activity) return;
        const rows = this.#all('SELECT * FROM activity ORDER BY id DESC LIMIT ?', 500).reverse();
        const events = rows.map((row): Omit<ActivityEvent, 'seq'> => {
            const site = row['site'];
            const ip = row['ip'];
            const label = row['label'];
            const country = row['country'];
            return {
                at: num(row['at']),
                kind: text(row['kind']) as ActivityKind,
                severity: text(row['severity']) as Severity,
                ...(typeof site === 'string' ? { site } : {}),
                ...(typeof ip === 'string' ? { ip } : {}),
                ...(typeof label === 'string' ? { label } : {}),
                ...(typeof country === 'string' ? { country } : {}),
                count: num(row['count']),
            };
        });
        // the feed keeps the newest; the rows belong to those
        const restored = activity.restore(events);
        const kept = rows.slice(-restored.length);
        restored.forEach((event, index) => {
            const id = kept[index]?.['id'];
            if (typeof id === 'number') this.#eventRows.set(event, id);
            if (event.kind !== 'login' || event.site === undefined || event.label === undefined) return;
            const keys = lookup?.(event.site)?.accessKeys ?? [];
            const numbered = /^key #(\d+)$/.exec(event.label);
            const position = numbered ? Number(numbered[1]) : keys.findIndex((key) => key.label === event.label);
            if (position >= 0 && position < keys.length) activity.noteKeyUse(event.site, position, event.at);
        });
    }

    // The charts of the last 24 hours and the totals, per site and per key.
    #loadTraffic(nowMs: number): void {
        const { history, traffic } = this.#options;
        if (!history && !traffic) return;
        interface Series {
            site: string;
            label: string | undefined;
            points: { at: number; requests: number; bytes: number; up: number }[];
            totals: { requests: number; bytes: number; up: number };
        }
        const series = new Map<string, Series>();
        const seriesOf = (site: string, label: string | undefined): Series => {
            const id = `${site}\0${label ?? ''}\0${label === undefined ? 's' : 'k'}`;
            let found = series.get(id);
            if (!found) {
                found = { site, label, points: [], totals: { requests: 0, bytes: 0, up: 0 } };
                series.set(id, found);
            }
            return found;
        };
        for (const row of this.#all(
            `SELECT site, key_label, SUM(requests) AS requests, SUM(bytes_down) AS down, SUM(bytes_up) AS up
               FROM traffic_day GROUP BY site, key_label`,
        )) {
            const site = text(row['site']);
            const label = text(row['key_label']);
            const totals = { requests: num(row['requests']), bytes: num(row['down']), up: num(row['up']) };
            for (const target of label === ''
                ? [seriesOf(site, undefined)]
                : [seriesOf(site, undefined), seriesOf(site, label)]) {
                target.totals.requests += totals.requests;
                target.totals.bytes += totals.bytes;
                target.totals.up += totals.up;
            }
            if (label === '' && traffic) {
                traffic.restoreUnattributed(site, {
                    requests: totals.requests,
                    bytes: totals.bytes,
                    ...(traffic.upload ? { up: totals.up } : {}),
                    firstSeen: nowMs,
                    lastSeen: nowMs,
                });
            }
        }
        if (!history) return;
        for (const row of this.#all(
            `SELECT bucket, site, key_label, SUM(requests) AS requests, SUM(bytes_down) AS down, SUM(bytes_up) AS up
               FROM traffic_5min WHERE bucket > ? GROUP BY bucket, site, key_label ORDER BY bucket`,
            nowMs - BUCKET_COUNT * BUCKET_MS,
        )) {
            const site = text(row['site']);
            const label = text(row['key_label']);
            const point = {
                at: num(row['bucket']),
                requests: num(row['requests']),
                bytes: num(row['down']),
                up: num(row['up']),
            };
            seriesOf(site, undefined).points.push(point);
            if (label !== '') seriesOf(site, label).points.push(point);
        }
        // the history drops the least recently used first when it is full
        const lastOf = (each: Series): number => each.points.at(-1)?.at ?? 0;
        for (const each of [...series.values()].sort((a, b) => lastOf(a) - lastOf(b))) {
            history.restore(each.site, each.label, each.points, each.totals);
        }
    }

    // ---- counting ----

    // Counts traffic for the next flush: `site` is the site's display name
    // ("default" for the default whitelist), `keyLabel` what the key is shown
    // as (never the key) and `ip` the visitor, both only for an address that
    // has an entry. Called for every request, so it only adds up in memory.
    count(
        site: string,
        keyLabel: string | undefined,
        ip: string | undefined,
        requests: number,
        down: number,
        up: number,
    ): void {
        const bucket = Math.floor(this.#options.now() / BUCKET_MS) * BUCKET_MS;
        let key = keyLabel ?? '';
        let address = ip ?? '';
        let id = `${bucket}\0${site}\0${key}\0${address}`;
        let pending = this.#pending.get(id);
        if (!pending && this.#pending.size >= MAX_PENDING) {
            key = '';
            address = '';
            id = `${bucket}\0${site}\0\0`;
            pending = this.#pending.get(id);
        }
        if (!pending) {
            pending = { bucket, site, key, ip: address, requests: 0, down: 0, up: 0 };
            this.#pending.set(id, pending);
        }
        pending.requests += requests;
        pending.down += down;
        pending.up += up;
    }

    // ---- writing ----

    // Starts keeping the database up to date. The first write happens now,
    // after a check that the disk has room for more. Throws when the database
    // cannot be written, so the app does not start.
    start(): void {
        this.#explained(() => {
            this.#checkRoom();
            this.#write(true);
            this.#prune(this.#options.now());
        });
        this.#busy(BACKGROUND_BUSY_MS);
        this.#timer = setInterval(() => {
            this.tick();
        }, TICK_MS);
        // the servers keep the process alive; this must not
        this.#timer.unref();
    }

    // Stops the timer and closes the database, without writing anything more.
    stop(): void {
        if (this.#timer) clearInterval(this.#timer);
        this.#timer = undefined;
        if (!this.#open) return;
        this.#open = false;
        this.#statements.clear();
        try {
            this.#db.close();
        } catch {
            // nothing more can be done with it
        }
    }

    // For SIGTERM and SIGINT: writes what is waiting, folds the write-ahead
    // log into the database file and closes it. Returns whether what was
    // waiting was written.
    shutdown(): boolean {
        if (this.#open) this.#busy(SHUTDOWN_BUSY_MS);
        const saved = this.flush();
        if (this.#open && this.#file !== undefined) {
            try {
                this.#db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
            } catch {
                // the log is replayed at the next start instead
            }
        }
        this.stop();
        return saved;
    }

    // Writes now everything that has changed, counters included. Returns
    // whether it could.
    flush(): boolean {
        if (!this.#open) return false;
        try {
            this.#options.invites?.purge();
            this.#write(true);
            return true;
        } catch (e) {
            this.#options.logger.error(
                `Could not write the state database: ${e instanceof Error ? e.message : String(e)}`,
            );
            return false;
        }
    }

    // Writes what has changed (all but the counters) before the caller
    // answers its request: for the changes that take access away, and for an
    // invite being used. Each is written with a sync of the write-ahead log to
    // the disk, so that a crash or a power cut right after the answer does not
    // undo it. Returns false, and logs why, when it could not be written: the
    // change has still been made in memory, and the caller says that a
    // restart would undo it (or, for an invite, takes it back).
    saveNow(): boolean {
        if (!this.#open) return false;
        if (this.#file === undefined) return true;
        const background = this.#busyMs;
        try {
            this.#busy(WRITE_NOW_BUSY_MS);
            this.#db.exec('PRAGMA synchronous = FULL');
            try {
                this.#write(false);
            } finally {
                this.#db.exec('PRAGMA synchronous = NORMAL');
            }
            return true;
        } catch (e) {
            // the timer says when writes work again
            this.#failing = true;
            this.#options.logger.error(
                `Could not save a change to the state database at once: ${e instanceof Error ? e.message : String(e)}`,
            );
            return false;
        } finally {
            try {
                this.#busy(background);
            } catch {
                // the timer sets it again before its next write
            }
        }
    }

    // After a write that has been committed: a file whose mode cannot be set
    // (it was given to another user) does not make the write a failure, but
    // is said once, until it can be set again.
    #makePrivate(file: string): void {
        try {
            makePrivate(file);
            this.#permissionsFailing = false;
        } catch (e) {
            if (this.#permissionsFailing) return;
            this.#permissionsFailing = true;
            this.#options.logger.error(
                `Could not write the state database's file permissions (mode 0600): ${e instanceof Error ? e.message : String(e)}`,
            );
        }
    }

    #busy(ms: number): void {
        if (this.#busyMs === ms) return;
        this.#db.exec(`PRAGMA busy_timeout = ${String(ms)}`);
        this.#busyMs = ms;
    }

    // See START_PROBE_BYTES.
    #checkRoom(): void {
        const file = this.#file;
        if (file === undefined) return;
        try {
            const disk = fs.statfsSync(path.dirname(file));
            const free = disk.bavail * disk.bsize;
            if (free < LOW_SPACE_BYTES) {
                this.#options.logger.warn(
                    `Only ${(free / 1e6).toFixed(1)} MB is free on the disk that holds STATE_FILE "${file}". When it is full, changes can no longer be saved and a restart undoes them.`,
                );
            }
        } catch {
            // not every file system can say; the write below is what decides
        }
        // Emptying the log is only what makes the check strict; when another
        // process is reading or writing it cannot be done, and is not waited for.
        this.#busy(BACKGROUND_BUSY_MS);
        try {
            this.#db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
        } finally {
            this.#busy(START_BUSY_MS);
        }
        transaction(this.#db, () => {
            this.#run(
                "INSERT OR REPLACE INTO meta (name, value) VALUES ('write_check', zeroblob(?))",
                START_PROBE_BYTES,
            );
        });
        transaction(this.#db, () => {
            this.#run("DELETE FROM meta WHERE name = 'write_check'");
        });
    }

    // What the timer runs every second; public so that tests can drive it
    // with their own clock.
    tick(): void {
        if (!this.#open) return;
        try {
            this.#busy(BACKGROUND_BUSY_MS);
            this.#options.invites?.purge();
            const nowMs = this.#options.now();
            this.#write(Math.abs(nowMs - this.#lastFlushAt) >= FLUSH_MS);
            if (Math.abs(nowMs - this.#lastPruneAt) >= PRUNE_MS) this.#prune(nowMs);
            if (this.#failing) {
                this.#failing = false;
                this.#options.logger.notice('The state database can be written again.');
            }
        } catch (e) {
            // keep serving; try again at the next tick, and say so once
            if (!this.#failing) {
                this.#failing = true;
                this.#options.logger.error(
                    `Could not write the state database: ${e instanceof Error ? e.message : String(e)}`,
                );
            }
        }
    }

    // One transaction with everything that has changed. Entries, invites and
    // events are always written; with `everything`, so are the counters and
    // the numbers of an entry that move with every request.
    #write(everything: boolean): void {
        const { store, invites, now } = this.#options;
        const nowMs = now();

        const liveInvites = new Map<string, string>();
        for (const invite of invites?.all() ?? []) liveInvites.set(invite.id, JSON.stringify(invite));
        const changedInvites = [...(invites?.all() ?? [])].filter(
            (invite) => this.#invites.get(invite.id) !== liveInvites.get(invite.id),
        );
        const goneInvites = [...this.#invites.keys()].filter((id) => !liveInvites.has(id));

        const live = new Map<string, Written>();
        const changed: { site: string; ip: string; entry: WhitelistEntry }[] = [];
        for (const [site, whitelist] of store) {
            for (const [ip, entry] of whitelist) {
                // its invite was purged, so the entry has long ended
                if (entry.inviteId !== undefined && !liveInvites.has(entry.inviteId)) continue;
                const id = `${site}\0${ip}`;
                const written = this.#entries.get(id);
                const structural = structuralOf(entry);
                if (written?.structural !== structural) {
                    live.set(id, { structural, lazy: lazyOf(entry) });
                    changed.push({ site, ip, entry });
                    continue;
                }
                if (!everything) {
                    live.set(id, written);
                    continue;
                }
                const lazy = lazyOf(entry);
                live.set(id, { structural, lazy });
                if (written.lazy !== lazy) changed.push({ site, ip, entry });
            }
        }
        const gone = [...this.#entries.keys()].filter((id) => !live.has(id));

        const events = [...this.#dirtyEvents];
        const counters = everything ? [...this.#pending.values()] : [];
        const preferences = PREFERENCE_NAMES.filter((name) => this.#dirtyPreferences.has(name)).map(
            (name) => [name, preferenceText(this.#preferences, name)] as const,
        );

        const newEvents = events.filter((event) => !this.#eventRows.has(event)).length;
        if (newEvents > 0) this.#activityRows ??= this.#countActivity();

        if (
            changedInvites.length +
                goneInvites.length +
                changed.length +
                gone.length +
                events.length +
                counters.length +
                preferences.length >
                0 ||
            this.#dirtyAdopted
        ) {
            const adopted = this.#dirtyAdopted;
            let activityRows = this.#activityRows;
            transaction(this.#db, () => {
                if (adopted) {
                    this.#run("INSERT OR IGNORE INTO meta (name, value) VALUES ('preferences_adopted', ?)", nowMs);
                }
                for (const invite of changedInvites) {
                    this.#run(
                        `INSERT INTO invites (id, token_hash, site, label, created_at, redeem_by, access_ms, idle_ms,
                            redeemed_at, bound_ip, access_ends_at, revoked_at)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                         ON CONFLICT (id) DO UPDATE SET token_hash = excluded.token_hash, site = excluded.site,
                            label = excluded.label, created_at = excluded.created_at, redeem_by = excluded.redeem_by,
                            access_ms = excluded.access_ms, idle_ms = excluded.idle_ms,
                            redeemed_at = excluded.redeemed_at, bound_ip = excluded.bound_ip,
                            access_ends_at = excluded.access_ends_at, revoked_at = excluded.revoked_at`,
                        invite.id,
                        invite.tokenHash,
                        invite.site,
                        invite.label,
                        invite.createdAt,
                        invite.redeemBy,
                        invite.accessMs,
                        invite.idle === 'default' ? null : invite.idle === 'none' ? 0 : invite.idle,
                        invite.redeemedAt ?? null,
                        invite.boundIp ?? null,
                        invite.accessEndsAt ?? null,
                        invite.revokedAt ?? null,
                    );
                }
                for (const id of gone) {
                    const [site = '', ip = ''] = id.split('\0');
                    this.#run('DELETE FROM whitelist_entries WHERE site = ? AND ip = ?', site, ip);
                }
                for (const { site, ip, entry } of changed) {
                    this.#run(
                        `INSERT OR REPLACE INTO whitelist_entries (site, ip, created_at, last_seen_at, key_hash, country,
                            fixed_timeout_ms, sliding_timeout_ms, invite_id, devices, requests, bytes_down, bytes_up,
                            traffic_first_at, traffic_last_at)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        site,
                        ip,
                        entry.createdAt,
                        entry.lastModifiedAt,
                        entry.keyHash,
                        entry.countryCode,
                        entry.fixedTimeout ?? null,
                        entry.slidingTimeout ?? null,
                        entry.inviteId ?? null,
                        entry.devices ?? 0,
                        entry.traffic?.requests ?? null,
                        entry.traffic?.bytes ?? null,
                        entry.traffic?.up ?? null,
                        entry.traffic?.firstSeen ?? null,
                        entry.traffic?.lastSeen ?? null,
                    );
                }
                for (const id of goneInvites) this.#run('DELETE FROM invites WHERE id = ?', id);
                for (const [name, value] of preferences) {
                    if (value === undefined) {
                        this.#run('DELETE FROM admin_preferences WHERE name = ?', name);
                        continue;
                    }
                    this.#run(
                        `INSERT INTO admin_preferences (name, value, updated_at) VALUES (?, ?, ?)
                         ON CONFLICT (name) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
                        name,
                        value,
                        nowMs,
                    );
                }
                for (const event of events) {
                    const row = this.#eventRows.get(event);
                    if (row !== undefined) {
                        this.#run('UPDATE activity SET at = ?, count = ? WHERE id = ?', event.at, event.count, row);
                        continue;
                    }
                    const { lastInsertRowid } = this.#statement(
                        'INSERT INTO activity (at, kind, severity, site, ip, label, country, count) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                    ).run(
                        event.at,
                        event.kind,
                        event.severity,
                        event.site ?? null,
                        event.ip ?? null,
                        event.label ?? null,
                        event.country ?? null,
                        event.count,
                    );
                    this.#eventRows.set(event, Number(lastInsertRowid));
                }
                // the cap holds at every write, not only at the hourly prune
                if (activityRows !== undefined) {
                    activityRows += newEvents;
                    if (activityRows > MAX_ACTIVITY_ROWS) {
                        activityRows = this.#trimActivity(MAX_ACTIVITY_ROWS - ACTIVITY_TRIM_SLACK);
                    }
                }
                // every resolution gets the same counts, so each table is
                // complete on its own for as long as it is kept
                for (const counter of counters) {
                    for (const [table, bucket] of [
                        ['traffic_5min', counter.bucket],
                        ['traffic_hour', Math.floor(counter.bucket / HOUR) * HOUR],
                        ['traffic_day', startOfDay(counter.bucket)],
                    ] as const) {
                        this.#run(
                            `INSERT INTO ${table} (bucket, site, key_label, ip, requests, bytes_down, bytes_up)
                             VALUES (?, ?, ?, ?, ?, ?, ?)
                             ON CONFLICT (bucket, site, key_label, ip) DO UPDATE SET
                                requests = requests + excluded.requests,
                                bytes_down = bytes_down + excluded.bytes_down,
                                bytes_up = bytes_up + excluded.bytes_up`,
                            bucket,
                            counter.site,
                            counter.key,
                            counter.ip,
                            counter.requests,
                            counter.down,
                            counter.up,
                        );
                    }
                }
            });
            // only now is it known to be in the database
            this.#entries.clear();
            for (const [id, written] of live) this.#entries.set(id, written);
            this.#invites.clear();
            for (const [id, json] of liveInvites) this.#invites.set(id, json);
            for (const event of events) this.#dirtyEvents.delete(event);
            for (const [name, value] of preferences) {
                // chosen again while this was being written: that one is still to write
                if (preferenceText(this.#preferences, name) === value) this.#dirtyPreferences.delete(name);
            }
            if (adopted) this.#dirtyAdopted = false;
            this.#activityRows = activityRows;
            if (everything) this.#pending.clear();
            this.#lastWriteAt = nowMs;
            if (this.#file !== undefined) this.#makePrivate(this.#file);
        }
        if (everything) this.#lastFlushAt = nowMs;
    }

    // Deletes what is older than it is kept for. Public so that tests can
    // drive it with their own clock.
    prune(): void {
        this.#prune(this.#options.now());
    }

    #prune(nowMs: number): void {
        this.#lastPruneAt = nowMs;
        this.#activityRows = transaction(this.#db, () => {
            this.#run('DELETE FROM traffic_5min WHERE bucket < ?', nowMs - KEEP_5MIN_MS);
            this.#run('DELETE FROM traffic_hour WHERE bucket < ?', nowMs - KEEP_HOUR_MS);
            this.#run('DELETE FROM activity WHERE at < ?', nowMs - KEEP_ACTIVITY_MS);
            return this.#trimActivity(MAX_ACTIVITY_ROWS);
        });
    }

    #countActivity(): number {
        return num(this.#all('SELECT COUNT(*) AS rows FROM activity')[0]?.['rows']);
    }

    // Keeps the newest `keep` rows of the activity feed; returns how many are left.
    #trimActivity(keep: number): number {
        this.#run('DELETE FROM activity WHERE id <= (SELECT id FROM activity ORDER BY id DESC LIMIT 1 OFFSET ?)', keep);
        return this.#countActivity();
    }

    // Deletes the traffic history and every total, in the database and in
    // memory. Who is let in, the invites, the activity feed and the admin's
    // preferences stay.
    resetTraffic(): void {
        const { history, traffic, now } = this.#options;
        transaction(this.#db, () => {
            this.#db.exec(`
                DELETE FROM traffic_5min;
                DELETE FROM traffic_hour;
                DELETE FROM traffic_day;
                UPDATE whitelist_entries SET requests = NULL, bytes_down = NULL, bytes_up = NULL,
                    traffic_first_at = NULL, traffic_last_at = NULL;
            `);
        });
        this.#pending.clear();
        history?.clear();
        traffic?.reset();
        this.#lastWriteAt = now();
        try {
            // hands the freed pages back, so the file shrinks
            this.#db.exec('VACUUM');
        } catch {
            // the pages are reused by what is written next
        }
    }

    // ---- for the admin Status page ----

    // The database file and the permission bits of its files together, or
    // undefined when they cannot be read. It is what the security checklist
    // looks at, and costs no query: every admin page asks for it.
    permissions(): { file: string | undefined; mode: number | undefined } {
        const file = this.#file;
        if (file === undefined) return { file, mode: undefined };
        try {
            let mode = 0;
            for (const each of filesOf(file)) {
                if (fs.existsSync(each)) mode |= fs.statSync(each).mode & 0o777;
            }
            return { file, mode };
        } catch {
            return { file, mode: undefined };
        }
    }

    status(): StoreStatus {
        const file = this.#file;
        let size: number | undefined;
        let mode: number | undefined;
        if (file === undefined) {
            const pages = this.#db.prepare('PRAGMA page_count').get()?.['page_count'];
            const pageSize = this.#db.prepare('PRAGMA page_size').get()?.['page_size'];
            size = num(pages) * num(pageSize);
        } else {
            try {
                size = 0;
                mode = 0;
                for (const each of filesOf(file)) {
                    if (!fs.existsSync(each)) continue;
                    const stat = fs.statSync(each);
                    // the -shm file is an index of the log, not data
                    if (!each.endsWith('-shm')) size += stat.size;
                    mode |= stat.mode & 0o777;
                }
            } catch {
                // shown as unknown
                size = undefined;
                mode = undefined;
            }
        }
        const tables = TABLES.map((name) => ({
            name,
            rows: num(this.#db.prepare(`SELECT COUNT(*) AS rows FROM ${name}`).get()?.['rows']),
        }));
        const oldest = this.#db.prepare('SELECT MIN(bucket) AS oldest FROM traffic_day').get()?.['oldest'];
        return {
            file,
            schemaVersion: schemaVersionOf(this.#db),
            lastWriteAt: this.#lastWriteAt,
            lastFlushAt: this.#lastFlushAt,
            failing: this.#failing,
            size,
            mode,
            tables,
            oldestTraffic: optional(oldest),
        };
    }
}
