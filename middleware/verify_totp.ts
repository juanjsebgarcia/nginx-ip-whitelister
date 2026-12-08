import crypto from 'node:crypto';
import type { AppHandler } from '../lib/context.ts';
import { policyOf } from '../lib/context.ts';
import type { Throttle } from '../lib/throttle.ts';
import type { TotpCalculator } from '../lib/totp.ts';

// constant-time comparison; different lengths never match
const sameCode = (a: string, b: string): boolean =>
    a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const verifyTOTP =
    (calculateTOTP: TotpCalculator, throttle: Throttle): AppHandler =>
    (_req, res) => {
        const { logger, forwardedIP, visitorTOTP } = res.locals;
        const secrets = policyOf(res).totpSecrets;
        if (secrets.length === 0) return;

        if (throttle.isBlocked(forwardedIP)) {
            res.statusCode = 403;
            logger.warn('Too many failed TOTP attempts. Rejected.');
            res.end();
            return;
        }
        for (const [i, secret] of secrets.entries()) {
            let totp: string;
            try {
                totp = calculateTOTP(secret);
            } catch {
                // an unusable secret never matches (the visitor is refused)
                logger.error(`TOTP secret #${i} is not valid base32.`);
                continue;
            }
            if (sameCode(totp, visitorTOTP)) {
                logger.queue(`TOTP matched secret #${i}.`);
                return;
            }
        }
        // only count requests that actually presented a code
        if (visitorTOTP) {
            throttle.fail(forwardedIP);
            res.locals.alerts.failure(forwardedIP, res.locals.storeName);
        }
        res.statusCode = 403;
        logger.debug('TOTP matched zero secrets. Rejected.');
        res.end();
    };
