import { normaliseIP } from './ip.ts';
import type { Invite } from './invites.ts';
import { SALT_BYTES } from './keys.ts';

// The JSON state file that Nginx Pinhole wrote before it kept its state in a SQLite
// database. It is only read now, once, to import it (see lib/db.ts):
//
//   { "version": 3, "savedAt": <epoch ms>, "salt": "<base64, 16 random bytes>",
//     "whitelists": { "<site>": { "<ip>": <entry>, ... }, ... },
//     "invites": [ <invite>, ... ] }
//
// An entry holds scrypt(key, salt) of the key it logged in with and never the
// key. An invite holds SHA-256 of its token, never the token.
//
// Version 1 held a plain SHA-256 of the key and is refused. Version 2 is the
// same as 3 without the "invites" section, and is read as having none.
export const STATE_VERSION = 3;
const READABLE_VERSIONS = [2, STATE_VERSION];

export interface StoredEntry {
    createdAt: number;
    lastModifiedAt: number;
    keyHash: string;
    countryCode: string;
    fixedTimeout?: number;
    slidingTimeout?: number;
    inviteId?: string;
}

export type StoredWhitelists = Record<string, Record<string, StoredEntry>>;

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
    if (typeof site !== 'string' || !/^[a-zA-Z0-9]+$/.test(site)) throw corrupt(`${where} has no valid service name`);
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
        // an address written by an older version may be in another spelling
        const bound = typeof boundIp === 'string' && boundIp === boundIp.trim() ? normaliseIP(boundIp) : null;
        if (bound === null) throw corrupt(`${where} has no valid boundIp`);
        invite.redeemedAt = timestamp(redeemedAt, `${where}: redeemedAt`);
        invite.boundIp = bound;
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
            'it was written by an older version of Nginx Pinhole (state version 1), which stored keys in a form that is no longer used. Visitors will have to log in again',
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
        if (!SITE_NAME.test(site)) throw corrupt(`"${site}" is not a service name`);
        if (!isRecord(raw)) throw corrupt(`whitelist "${site}" is not an object`);
        const entries: Record<string, StoredEntry> = {};
        for (const [ip, entry] of Object.entries(raw)) {
            // an address written by an older version may be in another spelling
            const canonical = ip === ip.trim() ? normaliseIP(ip) : null;
            if (canonical === null) throw corrupt(`"${ip}" in "${site}" is not an IP address`);
            // defined as an own property even when a name is "__proto__"
            Object.defineProperty(entries, canonical, {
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
