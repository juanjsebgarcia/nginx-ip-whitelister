import type { AppHandler } from '../lib/context.ts';
import { policyOf } from '../lib/context.ts';
import type { Throttle } from '../lib/throttle.ts';

// Refuses an address that has made too many wrong guesses (see lib/guesses.ts)
// when it presents a key, a TOTP code or an invite link, even a right one.
//
// It sits right after the whitelist check, and that is what keeps admitted
// devices working: an address that is already let in has been answered by then.
// A request that presents nothing is not looked at here either, so a stranger's
// plain visit and the ordinary traffic of a household behind the same address
// are neither counted nor blocked. Only an attempt to log in is.
export const verifyLockout =
    (throttle: Throttle): AppHandler =>
    (_req, res) => {
        // a site with no keys and no code to guess has nothing to lock
        const policy = policyOf(res);
        if (policy.accessKeys.length === 0 && policy.totpSecrets.length === 0) return;
        const { logger, forwardedIP, visitorKey, visitorTOTP } = res.locals;
        if (!visitorKey && !visitorTOTP) return;
        if (!throttle.isBlocked(forwardedIP)) return;
        res.statusCode = 403;
        logger.info('Locked out after too many wrong keys or codes. Rejected.');
        res.end();
    };
