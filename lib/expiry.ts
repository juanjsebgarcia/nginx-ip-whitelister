import type { WhitelistEntry } from './context.ts';

// When the fixed timeout of an entry runs out. An entry made with an expiring
// key never outlives that key, so the key's expiry caps the fixed timeout.
export const fixedEnd = (entry: WhitelistEntry, fixedTimeout: number): number =>
    Math.min(entry.createdAt + fixedTimeout, entry.keyExpiresAt ?? Infinity);

// Whether the key the entry was made with has expired by `nowMs`.
export const keyExpired = (entry: WhitelistEntry, nowMs: number): boolean =>
    entry.keyExpiresAt !== undefined && nowMs >= entry.keyExpiresAt;

export const entryExpired = (
    entry: WhitelistEntry,
    nowMs: number,
    fixedTimeout: number,
    slidingTimeout: number,
): boolean => nowMs >= fixedEnd(entry, fixedTimeout) || nowMs - entry.lastModifiedAt >= slidingTimeout;
