import type { AppHandler } from '../lib/context.ts';
import { policyOf, whitelistOf } from '../lib/context.ts';
import { DEFAULT_FIXED_TIMEOUT, DEFAULT_SLIDING_TIMEOUT } from '../lib/policy.ts';
import type { Clock } from '../lib/time.ts';

export const verifyKey =
    (now: Clock): AppHandler =>
    (_req, res) => {
        const { logger, visitorKey } = res.locals;
        const policy = policyOf(res);
        if (policy.accessKeys.length === 0) {
            logger.queue('No keys defined.');
            return;
        }
        const locatedKey = visitorKey ? policy.accessKeys.findIndex(({ key }) => key === visitorKey) : -1;
        if (locatedKey !== -1) {
            // Entries are otherwise only removed when their own IP comes back,
            // so drop the expired ones here: they must not keep a key locked
            // (key isolation) and must not pile up in memory.
            const whitelist = whitelistOf(res);
            const nowMs = now();
            const fixedTimeout = policy.fixedTimeout ?? DEFAULT_FIXED_TIMEOUT;
            const slidingTimeout = policy.slidingTimeout ?? DEFAULT_SLIDING_TIMEOUT;
            for (const [ip, entry] of whitelist) {
                if (nowMs - entry.createdAt >= fixedTimeout || nowMs - entry.lastModifiedAt >= slidingTimeout) {
                    whitelist.delete(ip);
                }
            }
            if (policy.keyIsolation) {
                for (const [ip, entry] of whitelist) {
                    if (visitorKey === entry.usedKey) {
                        res.statusCode = 403;
                        logger.warn(`Key is being used by IP ${ip}. Rejected.`);
                        res.end();
                        return;
                    }
                }
            }
            res.locals.keyIndex = locatedKey;
            logger.elevate('notice');
            const label = policy.accessKeys[locatedKey]?.label;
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
        if (visitorKey) res.locals.alerts.failure(res.locals.forwardedIP, res.locals.storeName);
        res.statusCode = 403;
        logger.warn('No keys matched. Rejected.');
        res.end();
    };
