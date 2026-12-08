import type { AppHandler } from '../lib/context.ts';
import { policyOf, whitelistOf } from '../lib/context.ts';
import { addDevice } from '../lib/devices.ts';
import { entryExpired, keyExpired } from '../lib/expiry.ts';
import { DEFAULT_FIXED_TIMEOUT, DEFAULT_SLIDING_TIMEOUT } from '../lib/policy.ts';
import type { Clock } from '../lib/time.ts';

// Lets in an IP that is already whitelisted, and drops its entry if it has expired.
export const verifyCheckWhitelist =
    (now: Clock): AppHandler =>
    (req, res) => {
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
        if (!entryExpired(entry, nowMs, fixedTimeout, slidingTimeout)) {
            // the proxy passes the visitor's User-Agent on; only the kind of device is noted
            const devices = addDevice(entry.devices, req.headers['user-agent']);
            const seen = { ...entry, lastModifiedAt: nowMs, ...(devices === undefined ? {} : { devices }) };
            // an entry made by an invite keeps the timeouts it was given
            whitelist.set(forwardedIP, entry.inviteId === undefined ? { ...seen, fixedTimeout, slidingTimeout } : seen);

            res.statusCode = 200;
            logger.debug('IP found. Allowed.');
            res.end();
            return;
        }

        // entry has expired, remove from whitelist, will resume normal checks
        whitelist.delete(forwardedIP);
        logger.elevate('notice');
        logger.queue(
            keyExpired(entry, nowMs) ? 'IP found but its key expired, deleted.' : 'IP found but expired, deleted.',
        );
    };
