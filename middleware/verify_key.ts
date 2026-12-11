import type { AppHandler } from '../lib/context.ts';
import { policyOf, whitelistOf } from '../lib/context.ts';
import { entryExpired } from '../lib/expiry.ts';
import { recordWrongSecret } from '../lib/guesses.ts';
import type { GuessGuard } from '../lib/guesses.ts';
import { matchingKeys } from '../lib/keys.ts';
import type { KeyHasher } from '../lib/keys.ts';
import { DEFAULT_FIXED_TIMEOUT, DEFAULT_SLIDING_TIMEOUT } from '../lib/policy.ts';
import type { Clock } from '../lib/time.ts';

export const verifyKey =
    (now: Clock, hasher: KeyHasher, guesses: GuessGuard): AppHandler =>
    (_req, res) => {
        const { logger, visitorKey } = res.locals;
        const policy = policyOf(res);
        if (policy.accessKeys.length === 0) {
            logger.queue('No keys defined.');
            return;
        }
        const nowMs = now();
        // every configured key that equals the one presented (lib/keys.ts)
        const matches = visitorKey ? matchingKeys(policy.accessKeys, visitorKey) : [];
        // an expired key never matches
        const locatedKey =
            matches.find((index) => {
                const expiresAt = policy.accessKeys[index]?.expiresAt;
                return expiresAt === undefined || nowMs < expiresAt;
            }) ?? -1;
        if (locatedKey !== -1) {
            const keyHash = hasher.hash(visitorKey);
            res.locals.keyHash = keyHash;
            // Entries are otherwise only removed when their own IP comes back,
            // so drop the expired ones here: they must not keep a key locked
            // (key isolation) and must not pile up in memory.
            const whitelist = whitelistOf(res);
            const fixedTimeout = policy.fixedTimeout ?? DEFAULT_FIXED_TIMEOUT;
            const slidingTimeout = policy.slidingTimeout ?? DEFAULT_SLIDING_TIMEOUT;
            for (const [ip, entry] of whitelist) {
                if (entryExpired(entry, nowMs, fixedTimeout, slidingTimeout)) {
                    whitelist.delete(ip);
                }
            }
            if (policy.keyIsolation) {
                for (const [ip, entry] of whitelist) {
                    if (keyHash === entry.keyHash) {
                        res.statusCode = 403;
                        logger.warn(`Key is being used by IP ${ip}. Rejected.`);
                        res.end();
                        return;
                    }
                }
            }
            res.locals.keyIndex = locatedKey;
            logger.elevate('notice');
            const { label, expiresAt } = policy.accessKeys[locatedKey] ?? {};
            if (expiresAt !== undefined) res.locals.keyExpiresAt = expiresAt;
            if (label === undefined) {
                logger.queue(`Matched key #${locatedKey}.`);
            } else {
                // scrubbed like every other value, in case a label repeats a key
                logger.addMeta('key_label', label, true);
                logger.queue('Matched key.');
                res.locals.keyLabel = label;
            }
            return;
        }
        // alerts: only an attempt that presented a key counts, not a plain visit
        if (visitorKey) recordWrongSecret(guesses, res);
        res.statusCode = 403;
        const expired = matches
            .map((index) => policy.accessKeys[index])
            .find((accessKey) => accessKey?.expiresAt !== undefined);
        if (expired?.label !== undefined) {
            // the label is logged, never the key
            logger.addMeta('key_label', expired.label, true);
            logger.warn('No keys matched: the key presented has expired. Rejected.');
        } else {
            logger.warn('No keys matched. Rejected.');
        }
        res.end();
    };
