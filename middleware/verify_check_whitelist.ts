import type { AppHandler } from '../lib/context.ts';
import { policyOf, whitelistOf } from '../lib/context.ts';
import { DEFAULT_FIXED_TIMEOUT, DEFAULT_SLIDING_TIMEOUT } from '../lib/policy.ts';
import type { Clock } from '../lib/time.ts';

// Lets in an IP that is already whitelisted, and drops its entry if it has expired.
export const verifyCheckWhitelist =
    (now: Clock): AppHandler =>
    (_req, res) => {
        const policy = policyOf(res);
        if (policy.accessKeys.length === 0) return;

        const { logger, forwardedIP } = res.locals;
        const whitelist = whitelistOf(res);
        const entry = whitelist.get(forwardedIP);
        if (!entry) {
            logger.queue('IP not found.');
            return;
        }

        const nowMs = now();
        const fixedTimeout = policy.fixedTimeout ?? DEFAULT_FIXED_TIMEOUT;
        const slidingTimeout = policy.slidingTimeout ?? DEFAULT_SLIDING_TIMEOUT;
        if (nowMs - entry.createdAt < fixedTimeout && nowMs - entry.lastModifiedAt < slidingTimeout) {
            whitelist.set(forwardedIP, { ...entry, lastModifiedAt: nowMs, fixedTimeout, slidingTimeout });

            res.statusCode = 200;
            logger.debug('IP found. Allowed.');
            res.end();
            return;
        }

        // entry has expired, remove from whitelist, will resume normal checks
        whitelist.delete(forwardedIP);
        logger.elevate('notice');
        logger.queue('IP found but expired, deleted.');
    };
