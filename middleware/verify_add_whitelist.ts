import type { AppHandler } from '../lib/context.ts';
import { policyOf, whitelistOf } from '../lib/context.ts';
import { hashKey, keyHint } from '../lib/keys.ts';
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
            keyHash: hashKey(visitorKey),
            keyHint: keyHint(visitorKey),
            ...(keyLabel === undefined ? {} : { label: keyLabel }),
            ...(keyExpiresAt === undefined ? {} : { keyExpiresAt }),
            countryCode: ipCountryCode,
        });
        logger.elevate('notice');
        logger.queue('IP added.');
    };
