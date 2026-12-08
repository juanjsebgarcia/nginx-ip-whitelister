import type { WhitelistEntry } from './context.ts';

// The timeouts an entry is judged by. Most entries follow the site's policy,
// which is read again on every request. An entry made by redeeming an invite
// carries its own, fixed when the invite was redeemed: the fixed timeout it
// was given, and a sliding one only when the invite had an idle timeout.
const timeoutsOf = (
    entry: WhitelistEntry,
    fixedTimeout: number,
    slidingTimeout: number,
): { fixed: number; sliding: number } =>
    entry.inviteId === undefined
        ? { fixed: fixedTimeout, sliding: slidingTimeout }
        : // an invite entry without a fixed timeout cannot happen; if it did, it would be expired at once
          { fixed: entry.fixedTimeout ?? 0, sliding: entry.slidingTimeout ?? Infinity };

// When the fixed timeout of an entry runs out. An entry made with an expiring
// key never outlives that key, so the key's expiry caps the fixed timeout.
export const fixedEnd = (entry: WhitelistEntry, fixedTimeout: number): number =>
    Math.min(entry.createdAt + timeoutsOf(entry, fixedTimeout, 0).fixed, entry.keyExpiresAt ?? Infinity);

// Whether the key the entry was made with has expired by `nowMs`.
export const keyExpired = (entry: WhitelistEntry, nowMs: number): boolean =>
    entry.keyExpiresAt !== undefined && nowMs >= entry.keyExpiresAt;

export const entryExpired = (
    entry: WhitelistEntry,
    nowMs: number,
    fixedTimeout: number,
    slidingTimeout: number,
): boolean => {
    const { sliding } = timeoutsOf(entry, fixedTimeout, slidingTimeout);
    return nowMs >= fixedEnd(entry, fixedTimeout) || nowMs - entry.lastModifiedAt >= sliding;
};
