import crypto from 'node:crypto';
import type { WhitelistEntry, WhitelistStore } from './context.ts';
import { entryExpired } from './expiry.ts';
import { MAX_LABEL_LENGTH, NON_PRINTABLE } from './policy.ts';
import type { Clock } from './time.ts';

// Invites: one-off links for guests (see docs/invites.md). An invite
// is made on the admin page and its token is shown once. The first network to
// open the link is let in for the time the invite says, and the invite is
// then bound to that network's IP: opened from anywhere else it is refused.

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// Expired and revoked invites stay in the list this long, then are purged.
export const KEEP_AFTER_END_MS = 7 * DAY;
// and at most this many of them are kept, the oldest dropped first, so that a
// script that makes and revokes invites cannot grow the list without end
export const MAX_ENDED_INVITES = 500;
// pending or active invites per site
export const MAX_LIVE_INVITES = 50;

// What a choice is called on the page is the admin pages' business
// (middleware/admin_invites.ts), in the language of the reader.
export interface Choice<T> {
    value: string;
    // what the choice means
    meaning: T;
}

// how long the link can be opened for the first time
export const REDEEM_WINDOWS: readonly Choice<number>[] = [
    { value: '1h', meaning: HOUR },
    { value: '24h', meaning: 24 * HOUR },
    { value: '48h', meaning: 48 * HOUR },
    { value: '7d', meaning: 7 * DAY },
];
export const DEFAULT_REDEEM_WINDOW = '48h';

// how long access lasts once the link has been opened (fixed, whatever happens)
export const ACCESS_DURATIONS: readonly Choice<number>[] = [
    { value: '4h', meaning: 4 * HOUR },
    { value: '24h', meaning: 24 * HOUR },
    { value: '3d', meaning: 3 * DAY },
    { value: '7d', meaning: 7 * DAY },
    { value: '14d', meaning: 14 * DAY },
];
export const DEFAULT_ACCESS_DURATION = '24h';

// Sliding timeout of the access: the site's own, a fixed one, or none.
export type Idle = 'default' | 'none' | number;
export const IDLE_TIMEOUTS: readonly Choice<Idle>[] = [
    { value: 'default', meaning: 'default' },
    { value: '1h', meaning: HOUR },
    { value: '12h', meaning: 12 * HOUR },
    { value: 'none', meaning: 'none' },
];
export const DEFAULT_IDLE = 'default';

// Beside the offered choices each of the three times can be a custom one: a
// whole number of minutes, hours or days. The form sends "custom" as the
// choice, and the number and its unit in two fields of their own.
export const CUSTOM = 'custom';
export const TIME_UNITS = { m: MINUTE, h: HOUR, d: DAY } as const;
export type TimeUnit = keyof typeof TIME_UNITS;
export const DEFAULT_UNIT: TimeUnit = 'h';

// What a custom time may be. The lower ends leave time to send a link and
// open it, and keep an entry from ending between two requests of one page;
// the upper ends are far beyond the longest choice offered (7 days to open a
// link, 14 days of access) and still short enough that a forgotten invite
// goes away by itself. Whatever is entered is stored as milliseconds in an
// integer column (access_ms, idle_ms, and redeem_by as a time), and is only
// ever compared with the clock, never handed to a timer, so nothing needs a
// smaller ceiling than these.
export const CUSTOM_BOUNDS = {
    redeem: { min: 5 * MINUTE, max: 30 * DAY },
    access: { min: 5 * MINUTE, max: 90 * DAY },
    idle: { min: MINUTE, max: 30 * DAY },
} as const;
export type TimeField = keyof typeof CUSTOM_BOUNDS;

// "whole": not a whole number; "unit": not one of the units; "range": outside the bounds.
export type CustomTimeError = 'whole' | 'unit' | 'range';
const WHOLE_NUMBER = /^[0-9]{1,9}$/;
export const customTime = (
    field: TimeField,
    amount: string,
    unit: string,
): { ms: number } | { error: CustomTimeError } => {
    // digits only: no sign, no decimals, no exponent, nothing a number parser would be kind about
    if (!WHOLE_NUMBER.test(amount.trim())) return { error: 'whole' };
    if (!Object.hasOwn(TIME_UNITS, unit)) return { error: 'unit' };
    const ms = Number(amount.trim()) * TIME_UNITS[unit as TimeUnit];
    const { min, max } = CUSTOM_BOUNDS[field];
    return ms >= min && ms <= max ? { ms } : { error: 'range' };
};

export interface Invite {
    // random, names the invite on the admin page; has nothing to do with the token
    id: string;
    // SHA-256 (hex) of the token. The token itself is never kept.
    tokenHash: string;
    // the name of the site in the config file ("default" for the default one)
    site: string;
    label: string;
    createdAt: number;
    // the link works for the first time until then
    redeemBy: number;
    accessMs: number;
    idle: Idle;
    // set when the link was opened
    redeemedAt?: number;
    boundIp?: string;
    accessEndsAt?: number;
    revokedAt?: number;
}

export type InviteStatus = 'pending' | 'active' | 'ended' | 'expired' | 'revoked';

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

// A token is 32 random bytes, so a plain SHA-256 is enough to store it:
// unlike a human-chosen key, there is nothing for a slow hash to protect, and
// the hash is all that is needed to look an invite up on the request path.
export const hashToken = (token: string): string => crypto.createHash('sha256').update(token, 'utf8').digest('hex');

// Normalises and checks a label the way key labels in the config file are.
// What is wrong with one is named, not worded: the page says it in its language.
export type LabelError = 'required' | 'long' | 'control';
export const checkLabel = (raw: string): { label: string } | { error: LabelError } => {
    const label = raw.trim();
    if (label === '') return { error: 'required' };
    if (Array.from(label).length > MAX_LABEL_LENGTH) return { error: 'long' };
    if (NON_PRINTABLE.test(label)) return { error: 'control' };
    return { label };
};

// The whitelist entry that redeeming the invite made, if it is still there.
export const inviteEntry = (store: WhitelistStore, invite: Invite): WhitelistEntry | undefined => {
    if (invite.boundIp === undefined) return undefined;
    const entry = store.get(invite.site)?.get(invite.boundIp);
    return entry?.inviteId === invite.id ? entry : undefined;
};

export const removeInviteEntry = (store: WhitelistStore, invite: Invite): void => {
    if (invite.boundIp === undefined) return;
    const whitelist = store.get(invite.site);
    if (whitelist?.get(invite.boundIp)?.inviteId === invite.id) whitelist.delete(invite.boundIp);
};

// What an invite is at `nowMs`. "ended" is an invite that was opened and whose
// access is over before its time: the visitor stayed idle for longer than the
// idle timeout, or the entry was removed on the admin page.
export const inviteStatus = (invite: Invite, nowMs: number, store: WhitelistStore): InviteStatus => {
    if (invite.revokedAt !== undefined) return 'revoked';
    if (invite.redeemedAt === undefined) return nowMs < invite.redeemBy ? 'pending' : 'expired';
    if (nowMs >= (invite.accessEndsAt ?? 0)) return 'expired';
    const entry = inviteEntry(store, invite);
    return entry && !entryExpired(entry, nowMs, 0, 0) ? 'active' : 'ended';
};

export const isLive = (status: InviteStatus): boolean => status === 'pending' || status === 'active';

// when an invite stopped being usable, or undefined while it still is
const endedAt = (invite: Invite): number | undefined => {
    if (invite.revokedAt !== undefined) return invite.revokedAt;
    if (invite.redeemedAt === undefined) return invite.redeemBy;
    return invite.accessEndsAt ?? invite.redeemedAt;
};

export interface NewInvite {
    site: string;
    label: string;
    redeemMs: number;
    accessMs: number;
    idle: Idle;
}

export class InviteStore {
    readonly #now: Clock;
    readonly #byId = new Map<string, Invite>();
    readonly #idByHash = new Map<string, string>();

    constructor(now: Clock) {
        this.#now = now;
    }

    // Makes an invite and returns it with its token, which is not kept anywhere.
    create({ site, label, redeemMs, accessMs, idle }: NewInvite): { invite: Invite; token: string } {
        const token = crypto.randomBytes(32).toString('base64url');
        const createdAt = this.#now();
        const invite: Invite = {
            id: crypto.randomBytes(8).toString('hex'),
            tokenHash: hashToken(token),
            site,
            label,
            createdAt,
            redeemBy: createdAt + redeemMs,
            accessMs,
            idle,
        };
        this.#add(invite);
        return { invite, token };
    }

    // A new token for an invite, in place of the one it had. The old link
    // stops working at once: its hash is forgotten, and the hash is all that
    // ever knew it. Everything else about the invite stays, its deadline too.
    relink(invite: Invite): string {
        const token = crypto.randomBytes(32).toString('base64url');
        this.#idByHash.delete(invite.tokenHash);
        invite.tokenHash = hashToken(token);
        this.#idByHash.set(invite.tokenHash, invite.id);
        return token;
    }

    // For restoring saved invites.
    add(invite: Invite): void {
        this.#add(invite);
    }

    #add(invite: Invite): void {
        this.#byId.set(invite.id, invite);
        this.#idByHash.set(invite.tokenHash, invite.id);
    }

    get(id: string): Invite | undefined {
        return this.#byId.get(id);
    }

    // The invite of `site` that this token belongs to. A token of another site
    // finds nothing.
    findByToken(site: string, token: string): Invite | undefined {
        if (!TOKEN.test(token)) return undefined;
        const id = this.#idByHash.get(hashToken(token));
        const invite = id === undefined ? undefined : this.#byId.get(id);
        return invite?.site === site ? invite : undefined;
    }

    // newest first
    forSite(site: string): Invite[] {
        // reversed first, so that invites made in the same millisecond keep the newest first
        return [...this.#byId.values()]
            .reverse()
            .filter((invite) => invite.site === site)
            .sort((a, b) => b.createdAt - a.createdAt);
    }

    all(): Invite[] {
        return [...this.#byId.values()];
    }

    liveCount(site: string, store: WhitelistStore): number {
        const nowMs = this.#now();
        return this.forSite(site).filter((invite) => isLive(inviteStatus(invite, nowMs, store))).length;
    }

    // Removes the invites that ended more than a week ago, and the oldest
    // ended ones beyond MAX_ENDED_INVITES.
    purge(): void {
        const nowMs = this.#now();
        const ended: { invite: Invite; end: number }[] = [];
        for (const invite of [...this.#byId.values()]) {
            const end = endedAt(invite);
            if (end === undefined || nowMs < end) continue;
            if (nowMs >= end + KEEP_AFTER_END_MS) this.#remove(invite);
            else ended.push({ invite, end });
        }
        if (ended.length <= MAX_ENDED_INVITES) return;
        ended.sort((a, b) => a.end - b.end);
        for (const { invite } of ended.slice(0, ended.length - MAX_ENDED_INVITES)) this.#remove(invite);
    }

    #remove(invite: Invite): void {
        this.#byId.delete(invite.id);
        this.#idByHash.delete(invite.tokenHash);
    }
}
