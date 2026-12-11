import crypto from 'node:crypto';
import type { AppHandler } from '../lib/context.ts';
import { recordWrongSecret } from '../lib/guesses.ts';
import type { GuessGuard } from '../lib/guesses.ts';
import { policyOf } from '../lib/context.ts';
import type { TotpCalculator } from '../lib/totp.ts';

// constant-time comparison; different lengths never match
const sameCode = (a: string, b: string): boolean =>
    a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const verifyTOTP =
    (calculateTOTP: TotpCalculator, throttle: GuessGuard): AppHandler =>
    (_req, res) => {
        const { logger, visitorKey, visitorTOTP } = res.locals;
        const secrets = policyOf(res).totpSecrets;
        if (secrets.length === 0) return;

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
        // only count requests that presented something: a plain visit is not a guess
        if (visitorTOTP || visitorKey) recordWrongSecret(throttle, res);
        res.statusCode = 403;
        logger.debug('TOTP matched zero secrets. Rejected.');
        res.end();
    };
