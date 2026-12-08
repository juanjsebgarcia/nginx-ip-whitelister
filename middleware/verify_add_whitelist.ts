import type { AppHandler } from '../lib/context.ts';
import { policyOf, whitelistOf } from '../lib/context.ts';
import { keyHint } from '../lib/keys.ts';
import type { Clock } from '../lib/time.ts';

export const verifyAddWhitelist =
    (now: Clock): AppHandler =>
    (_req, res) => {
        if (policyOf(res).accessKeys.length === 0) return;

        const { logger, forwardedIP, visitorKey, keyHash, keyLabel, keyExpiresAt, ipCountryCode } = res.locals;
        // verifyKey sets it whenever it lets a visitor through to this step
        if (keyHash === undefined) throw new Error('key hash requested before the key was checked');
        const nowMs = now();
        whitelistOf(res).set(forwardedIP, {
            createdAt: nowMs,
            lastModifiedAt: nowMs,
            keyHash,
            keyHint: keyHint(visitorKey),
            ...(keyLabel === undefined ? {} : { label: keyLabel }),
            ...(keyExpiresAt === undefined ? {} : { keyExpiresAt }),
            countryCode: ipCountryCode,
        });
        logger.elevate('notice');
        logger.queue('IP added.');
    };
