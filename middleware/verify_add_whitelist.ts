import type { AppHandler } from '../lib/context.ts';
import { policyOf, whitelistOf } from '../lib/context.ts';
import { DEFAULT_FIXED_TIMEOUT, DEFAULT_SLIDING_TIMEOUT } from '../lib/policy.ts';
import type { Clock } from '../lib/time.ts';

export const verifyAddWhitelist =
    (now: Clock): AppHandler =>
    (_req, res) => {
        if (policyOf(res).accessKeys.length === 0) return;

        const { logger, forwardedIP, visitorKey, keyLabel, keyExpiresAt, ipCountryCode } = res.locals;
        const nowMs = now();
        whitelistOf(res).set(forwardedIP, {
            createdAt: nowMs,
            lastModifiedAt: nowMs,
            usedKey: visitorKey,
            ...(keyLabel === undefined ? {} : { label: keyLabel }),
            ...(keyExpiresAt === undefined ? {} : { keyExpiresAt }),
            countryCode: ipCountryCode,
        });
        logger.elevate('notice');
        logger.queue('IP added.');

        // alerts: the key is passed on only to tell which key it was
        res.locals.alerts.login({
            site: res.locals.storeName,
            key: visitorKey,
            keyIndex: res.locals.keyIndex ?? -1,
            label: keyLabel,
            ip: forwardedIP,
            country: ipCountryCode,
            fixedTimeout: policyOf(res).fixedTimeout ?? DEFAULT_FIXED_TIMEOUT,
            slidingTimeout: policyOf(res).slidingTimeout ?? DEFAULT_SLIDING_TIMEOUT,
            ...(keyExpiresAt === undefined ? {} : { keyExpiresAt }),
        });
    };
