import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Whitelist, WhitelistEntry, WhitelistStore } from './context.ts';
import { entryExpired } from './expiry.ts';
import { normaliseIP } from './ip.ts';
import type { Invite, InviteStore } from './invites.ts';
import { SALT_BYTES, keyHint } from './keys.ts';
import type { KeyHasher } from './keys.ts';
import { DEFAULT_FIXED_TIMEOUT, DEFAULT_SITE, DEFAULT_SLIDING_TIMEOUT } from './policy.ts';
import type { AccessKey, Policy } from './policy.ts';
import type { StructLogger } from './structLogger.ts';
import type { Clock } from './time.ts';

// The state file is one versioned JSON document with a named section per kind
// of thing worth keeping: "whitelists" and, since version 3, "invites".
//
//   { "version": 3, "savedAt": <epoch ms>, "salt": "<base64, 16 random bytes>",
//     "whitelists": { "<site>": { "<ip>": <entry>, ... }, ... },
//     "invites": [ <invite>, ... ] }
//
// An entry holds scrypt(key, salt) of the key it logged in with and never the
// key. The salt is made when the file is first created. The label and the
// key's expiry are not stored: they are looked up again from the policy, by
// that hash, when the file is loaded.
//
// An invite holds SHA-256 of its token, never the token (see lib/invites.ts).
// A whitelist entry made by an invite has "inviteId" and keeps its own
// timeouts.
//
// Version 1 held a plain SHA-256 of the key. It is not read any more. Version
// 2 is the same as 3 without the "invites" section; it is read as having none,
// and the next write makes it a version 3 file.
export const STATE_VERSION = 3;
const READABLE_VERSIONS = [2, STATE_VERSION];

// Structural changes (someone logged in, was removed, expired) are written at
// the next tick. A change that only moves `lastModifiedAt` (every request
// does) is written at most this often: after a crash the loss is a little
// sliding time, which is harmless.
const TICK_MS = 1000;
const LAZY_WRITE_MS = 30_000;

interface StoredEntry {
    createdAt: number;
    lastModifiedAt: number;
    keyHash: string;
    countryCode: string;
    fixedTimeout?: number;
    slidingTimeout?: number;
    inviteId?: string;
}

type StoredWhitelists = Record<string, Record<string, StoredEntry>>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === 'object' && !Array.isArray(value);

const SITE_NAME = /^[a-zA-Z0-9]*$/;
const SHA256_HEX = /^[0-9a-f]{64}$/;
const INVITE_ID = /^[0-9a-f]{16}$/;

const corrupt = (reason: string): Error => new Error(reason);

const timestamp = (value: unknown, what: string): number => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw corrupt(`${what} is not a time`);
    return value;
};

const storedEntry = (site: string, ip: string, raw: unknown): StoredEntry => {
    const where = `entry ${ip} of "${site}"`;
    if (!isRecord(raw)) throw corrupt(`${where} is not an object`);
    const { createdAt, lastModifiedAt, keyHash, countryCode, fixedTimeout, slidingTimeout, inviteId } = raw;
    if (typeof keyHash !== 'string' || !SHA256_HEX.test(keyHash)) throw corrupt(`${where} has no valid key hash`);
    if (typeof countryCode !== 'string') throw corrupt(`${where} has no country code`);
    const entry: StoredEntry = {
        createdAt: timestamp(createdAt, `${where}: createdAt`),
        lastModifiedAt: timestamp(lastModifiedAt, `${where}: lastModifiedAt`),
        keyHash,
        countryCode,
    };
    if (fixedTimeout !== undefined) entry.fixedTimeout = timestamp(fixedTimeout, `${where}: fixedTimeout`);
    if (slidingTimeout !== undefined) entry.slidingTimeout = timestamp(slidingTimeout, `${where}: slidingTimeout`);
    if (inviteId !== undefined) {
        if (typeof inviteId !== 'string' || !INVITE_ID.test(inviteId)) throw corrupt(`${where} has no valid inviteId`);
        entry.inviteId = inviteId;
    }
    return entry;
};

const isIdle = (value: unknown): value is Invite['idle'] =>
    value === 'default' || value === 'none' || (typeof value === 'number' && Number.isFinite(value) && value > 0);

const storedInvite = (raw: unknown, index: number): Invite => {
    const where = `invite #${index}`;
    if (!isRecord(raw)) throw corrupt(`${where} is not an object`);
    const { id, tokenHash, site, label, idle, redeemedAt, boundIp, accessEndsAt, revokedAt } = raw;
    if (typeof id !== 'string' || !INVITE_ID.test(id)) throw corrupt(`${where} has no valid id`);
    if (typeof tokenHash !== 'string' || !SHA256_HEX.test(tokenHash)) throw corrupt(`${where} has no valid token hash`);
    if (typeof site !== 'string' || !/^[a-zA-Z0-9]+$/.test(site)) throw corrupt(`${where} has no valid site`);
    if (typeof label !== 'string' || label === '') throw corrupt(`${where} has no label`);
    if (!isIdle(idle)) throw corrupt(`${where} has no valid idle timeout`);
    const invite: Invite = {
        id,
        tokenHash,
        site,
        label,
        createdAt: timestamp(raw['createdAt'], `${where}: createdAt`),
        redeemBy: timestamp(raw['redeemBy'], `${where}: redeemBy`),
        accessMs: timestamp(raw['accessMs'], `${where}: accessMs`),
        idle,
    };
    if (revokedAt !== undefined) invite.revokedAt = timestamp(revokedAt, `${where}: revokedAt`);
    if (redeemedAt !== undefined) {
        // the three belong together
        if (typeof boundIp !== 'string' || normaliseIP(boundIp) !== boundIp)
            throw corrupt(`${where} has no valid boundIp`);
        invite.redeemedAt = timestamp(redeemedAt, `${where}: redeemedAt`);
        invite.boundIp = boundIp;
        invite.accessEndsAt = timestamp(accessEndsAt, `${where}: accessEndsAt`);
    } else if (boundIp !== undefined || accessEndsAt !== undefined) {
        throw corrupt(`${where} is bound but was never redeemed`);
    }
    return invite;
};

// Checks the whole document; throws on the first thing that is not as written.
export const parseState = (text: string): { salt: Buffer; whitelists: StoredWhitelists; invites: Invite[] } => {
    let document: unknown;
    try {
        document = JSON.parse(text);
    } catch {
        throw corrupt('it is not valid JSON');
    }
    if (!isRecord(document)) throw corrupt('it is not a JSON object');
    if (document['version'] === 1) {
        throw corrupt(
            'it was written by an older NIW (version 1), which stored keys in a form that is no longer used. Visitors will have to log in again',
        );
    }
    const version = document['version'];
    if (typeof version !== 'number' || !READABLE_VERSIONS.includes(version)) {
        throw corrupt(
            `it has version ${JSON.stringify(version)}, and only versions ${READABLE_VERSIONS.join(' and ')} are known`,
        );
    }
    const salt = typeof document['salt'] === 'string' ? Buffer.from(document['salt'], 'base64') : undefined;
    if (salt?.length !== SALT_BYTES) throw corrupt('it has no valid "salt"');
    const sections = document['whitelists'];
    if (!isRecord(sections)) throw corrupt('it has no "whitelists" section');
    const result: StoredWhitelists = {};
    for (const [site, raw] of Object.entries(sections)) {
        if (!SITE_NAME.test(site)) throw corrupt(`"${site}" is not a site name`);
        if (!isRecord(raw)) throw corrupt(`whitelist "${site}" is not an object`);
        const entries: Record<string, StoredEntry> = {};
        for (const [ip, entry] of Object.entries(raw)) {
            if (normaliseIP(ip) !== ip) throw corrupt(`"${ip}" in "${site}" is not an IP address`);
            // defined as an own property even when a name is "__proto__"
            Object.defineProperty(entries, ip, {
                value: storedEntry(site, ip, entry),
                enumerable: true,
                writable: true,
                configurable: true,
            });
        }
        Object.defineProperty(result, site, { value: entries, enumerable: true, writable: true, configurable: true });
    }

    // version 2 has no invites; from version 3 on the section must be there
    let invites: Invite[] = [];
    if (version >= 3) {
        const list = document['invites'];
        if (!Array.isArray(list)) throw corrupt('it has no "invites" section');
        invites = (list as unknown[]).map(storedInvite);
    }
    return { salt, whitelists: result, invites };
};

const toStored = (entry: WhitelistEntry): StoredEntry => ({
    createdAt: entry.createdAt,
    lastModifiedAt: entry.lastModifiedAt,
    keyHash: entry.keyHash,
    countryCode: entry.countryCode,
    ...(entry.fixedTimeout === undefined ? {} : { fixedTimeout: entry.fixedTimeout }),
    ...(entry.slidingTimeout === undefined ? {} : { slidingTimeout: entry.slidingTimeout }),
    ...(entry.inviteId === undefined ? {} : { inviteId: entry.inviteId }),
});

// Empty whitelists are left out: visiting a site creates one, and that is not
// worth a write.
const snapshot = (store: WhitelistStore, withModified: boolean): StoredWhitelists => {
    const result: StoredWhitelists = {};
    for (const [site, whitelist] of store) {
        if (whitelist.size === 0) continue;
        const entries: Record<string, StoredEntry> = {};
        for (const [ip, entry] of whitelist) {
            const stored = toStored(entry);
            if (!withModified) stored.lastModifiedAt = 0;
            Object.defineProperty(entries, ip, { value: stored, enumerable: true, writable: true, configurable: true });
        }
        Object.defineProperty(result, site, { value: entries, enumerable: true, writable: true, configurable: true });
    }
    return result;
};

// Writes `text` so that the file is either the old one or the new one, never
// half of each: a temporary file in the same directory, flushed to disk, then
// renamed over the target. Mode 0600 because the file lists visitors' IPs.
export const writeFileAtomically = (file: string, text: string): void => {
    const temporary = `${file}.tmp`;
    const fd = fs.openSync(temporary, 'w', 0o600);
    try {
        fs.fchmodSync(fd, 0o600);
        fs.writeSync(fd, text);
        fs.fsyncSync(fd);
    } finally {
        fs.closeSync(fd);
    }
    fs.renameSync(temporary, file);
    // make the rename itself durable; not every platform can open a directory
    try {
        const directory = fs.openSync(path.dirname(file), 'r');
        try {
            fs.fsyncSync(directory);
        } finally {
            fs.closeSync(directory);
        }
    } catch {
        // best effort
    }
};

export interface PersistenceOptions {
    file: string;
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
}

// Keeps the whitelists in a file so that a restart does not lock out the
// visitors who were let in.
export class Persistence {
    readonly #options: PersistenceOptions;
    #timer: NodeJS.Timeout | undefined;
    #lastStructural = '';
    #lastFull = '';
    #lastWriteAt = 0;
    #failing = false;
    #salt: Buffer = Buffer.alloc(0);

    constructor(options: PersistenceOptions) {
        this.#options = options;
    }

    // Fills the store from the file. A missing file is a first run. A file
    // that cannot be understood stops the start, so that it is never silently
    // replaced by an empty one.
    load(): void {
        const { file, store, now, logger, lookup, hasher } = this.#options;
        // left behind by a crash between writing and renaming; never complete
        fs.rmSync(`${file}.tmp`, { force: true });

        let text: string;
        try {
            text = fs.readFileSync(file, 'utf8');
        } catch (e) {
            if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
                logger.notice(`State file ${file} does not exist yet; starting with empty whitelists.`);
                this.#prepare(crypto.randomBytes(SALT_BYTES));
                return;
            }
            throw new Error(`Cannot read STATE_FILE "${file}": ${e instanceof Error ? e.message : String(e)}`, {
                cause: e,
            });
        }

        let stored: StoredWhitelists;
        let savedInvites: Invite[];
        try {
            const parsed = parseState(text);
            stored = parsed.whitelists;
            savedInvites = parsed.invites;
            this.#prepare(parsed.salt);
        } catch (e) {
            throw new Error(
                `STATE_FILE "${file}" is not usable: ${e instanceof Error ? e.message : String(e)}. ` +
                    `NIW will not replace it. If you want to start with empty whitelists, move the file aside (for example to ${file}.bad) and start NIW again.`,
                { cause: e },
            );
        }

        const nowMs = now();
        // Invites belong to sites of the config file: without one (the header
        // modes) or when their site is gone, they cannot be honoured.
        const invitesById = new Map<string, Invite>();
        let droppedInvites = 0;
        for (const invite of savedInvites) {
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
        const bySite = new Map<string, StoredWhitelists[string]>();
        for (const [saved, entries] of Object.entries(stored)) {
            const site = lookup && saved === '' ? DEFAULT_SITE : saved;
            const merged = bySite.get(site) ?? {};
            for (const [ip, entry] of Object.entries(entries)) {
                const other = merged[ip];
                if (!other || other.lastModifiedAt < entry.lastModifiedAt) merged[ip] = entry;
            }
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

            for (const [ip, saved] of Object.entries(entries)) {
                const entry: WhitelistEntry = { ...saved };
                if (saved.inviteId !== undefined) {
                    // an entry made by an invite is judged by the invite, not by a key
                    const invite = invitesById.get(saved.inviteId);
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
                    const accessKey = keys.get(saved.keyHash);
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

        logger.notice(`Restored ${restored} whitelist ${restored === 1 ? 'entry' : 'entries'} from ${file}.`);
        if (expiredEntries > 0) {
            logger.warn(
                `Ignored ${expiredEntries} whitelist ${expiredEntries === 1 ? 'entry' : 'entries'} that expired while NIW was stopped.`,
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
                `Dropped ${droppedInvites} ${droppedInvites === 1 ? 'invite' : 'invites'}: invites need CONFIG_FILE and a site that is still in it, with keys.`,
            );
        }
        if (unknownSites.length > 0) {
            logger.notice(
                `Dropped whitelist entries of sites that are no longer in the config file: ${unknownSites.join(', ')}.`,
            );
        }
        const { structural, full } = this.#current();
        this.#remember(structural, full);
    }

    // Sets the salt and makes the hashes of the configured keys, once. This is
    // the slow part of start-up (see the README for the cost per key).
    #prepare(salt: Buffer): void {
        const { hasher, keys = [] } = this.#options;
        this.#salt = salt;
        hasher.setSalt(salt);
        hasher.prime(keys);
    }

    // Writes the file once (so a directory that cannot be written stops the
    // start instead of failing silently later) and keeps it up to date.
    start(): void {
        this.#write();
        this.#timer = setInterval(() => {
            this.tick();
        }, TICK_MS);
        // the servers keep the process alive; this must not
        this.#timer.unref();
    }

    stop(): void {
        if (this.#timer) clearInterval(this.#timer);
        this.#timer = undefined;
    }

    // For the admin Status page. `lastWriteAt` is 0 until the first write.
    status(): { file: string; lastWriteAt: number; failing: boolean } {
        return { file: this.#options.file, lastWriteAt: this.#lastWriteAt, failing: this.#failing };
    }

    // Writes now if anything changed since the last write. Used on shutdown.
    flush(): void {
        try {
            const current = this.#current();
            if (current.full !== this.#lastFull) this.#write();
        } catch (e) {
            this.#options.logger.error(`Could not write STATE_FILE: ${e instanceof Error ? e.message : String(e)}`);
        }
    }

    // Invites are written whole whenever any of them changes: they are few,
    // and every change to one is worth a write at the next tick.
    #invites(): Invite[] {
        return this.#options.invites?.all() ?? [];
    }

    #current() {
        const invites = JSON.stringify(this.#invites());
        const structural = JSON.stringify(snapshot(this.#options.store, false)) + invites;
        const full = JSON.stringify(snapshot(this.#options.store, true)) + invites;
        return { structural, full };
    }

    #remember(structural: string, full: string): void {
        this.#lastStructural = structural;
        this.#lastFull = full;
    }

    // What the timer runs; public so that tests can drive it with their own clock.
    tick(): void {
        try {
            this.#options.invites?.purge();
            const { structural, full } = this.#current();
            if (full === this.#lastFull) return;
            if (structural !== this.#lastStructural || this.#options.now() - this.#lastWriteAt >= LAZY_WRITE_MS) {
                this.#write();
            }
            if (this.#failing) {
                this.#failing = false;
                this.#options.logger.notice('STATE_FILE can be written again.');
            }
        } catch (e) {
            // keep serving; try again at the next tick, and say so once
            if (!this.#failing) {
                this.#failing = true;
                this.#options.logger.error(`Could not write STATE_FILE: ${e instanceof Error ? e.message : String(e)}`);
            }
        }
    }

    #write(): void {
        const { file, store, now } = this.#options;
        const whitelists = snapshot(store, true);
        const text =
            JSON.stringify(
                {
                    version: STATE_VERSION,
                    savedAt: now(),
                    salt: this.#salt.toString('base64'),
                    whitelists,
                    invites: this.#invites(),
                },
                null,
                2,
            ) + '\n';
        writeFileAtomically(file, text);
        const { structural, full } = this.#current();
        this.#remember(structural, full);
        this.#lastWriteAt = now();
    }
}
