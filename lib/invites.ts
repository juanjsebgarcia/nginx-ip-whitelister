import crypto from 'node:crypto';
import type { WhitelistEntry, WhitelistStore } from './context.ts';
import { entryExpired } from './expiry.ts';
import { MAX_LABEL_LENGTH, NON_PRINTABLE } from './policy.ts';
import type { Clock } from './time.ts';

// Invites: one-off links for guests (see "Invites" in the README). An invite
// is made on the admin page and its token is shown once. The first network to
// open the link is let in for the time the invite says, and the invite is
// then bound to that network's IP: opened from anywhere else it is refused.

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Expired and revoked invites stay in the list this long, then are purged.
export const KEEP_AFTER_END_MS = 7 * DAY;
// pending or active invites per site
export const MAX_LIVE_INVITES = 50;

export interface Choice<T> {
    value: string;
    text: string;
    // what the choice means
    meaning: T;
}

// how long the link can be opened for the first time
export const REDEEM_WINDOWS: readonly Choice<number>[] = [
    { value: '1h', text: '1 hour', meaning: HOUR },
    { value: '24h', text: '24 hours', meaning: 24 * HOUR },
    { value: '48h', text: '48 hours', meaning: 48 * HOUR },
    { value: '7d', text: '7 days', meaning: 7 * DAY },
];
export const DEFAULT_REDEEM_WINDOW = '48h';

// how long access lasts once the link has been opened (fixed, whatever happens)
export const ACCESS_DURATIONS: readonly Choice<number>[] = [
    { value: '4h', text: '4 hours', meaning: 4 * HOUR },
    { value: '24h', text: '24 hours', meaning: 24 * HOUR },
    { value: '3d', text: '3 days', meaning: 3 * DAY },
    { value: '7d', text: '7 days', meaning: 7 * DAY },
    { value: '14d', text: '14 days', meaning: 14 * DAY },
];
export const DEFAULT_ACCESS_DURATION = '24h';

// Sliding timeout of the access: the site's own, a fixed one, or none.
export type Idle = 'default' | 'none' | number;
export const IDLE_TIMEOUTS: readonly Choice<Idle>[] = [
    { value: 'default', text: 'site default', meaning: 'default' },
    { value: '1h', text: '1 hour', meaning: HOUR },
    { value: '12h', text: '12 hours', meaning: 12 * HOUR },
    { value: 'none', text: 'none (only the access duration ends it)', meaning: 'none' },
];
export const DEFAULT_IDLE = 'default';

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
export const checkLabel = (raw: string): { label: string } | { error: string } => {
    const label = raw.trim();
    if (label === '') return { error: 'The label is required.' };
    if (Array.from(label).length > MAX_LABEL_LENGTH) {
        return { error: `The label is longer than ${MAX_LABEL_LENGTH} characters.` };
    }
    if (NON_PRINTABLE.test(label)) return { error: 'The label contains a control or invisible character.' };
    return { label };
};

// The whitelist names a site's visitors are kept under: the config site
// "default" answers to both /verify and /verify?default.
export const storeNames = (site: string): string[] => (site === 'default' ? ['', 'default'] : [site]);

// The whitelist entry that redeeming the invite made, if it is still there.
export const inviteEntry = (store: WhitelistStore, invite: Invite): WhitelistEntry | undefined => {
    if (invite.boundIp === undefined) return undefined;
    for (const name of storeNames(invite.site)) {
        const entry = store.get(name)?.get(invite.boundIp);
        if (entry?.inviteId === invite.id) return entry;
    }
    return undefined;
};

export const removeInviteEntry = (store: WhitelistStore, invite: Invite): void => {
    if (invite.boundIp === undefined) return;
    for (const name of storeNames(invite.site)) {
        const whitelist = store.get(name);
        if (whitelist?.get(invite.boundIp)?.inviteId === invite.id) whitelist.delete(invite.boundIp);
    }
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

    // Removes the invites that ended more than a week ago.
    purge(): void {
        const nowMs = this.#now();
        for (const invite of [...this.#byId.values()]) {
            const end = endedAt(invite);
            if (end !== undefined && nowMs >= end + KEEP_AFTER_END_MS) {
                this.#byId.delete(invite.id);
                this.#idByHash.delete(invite.tokenHash);
            }
        }
    }
}
