import type { AppHandler } from '../lib/context.ts';
import { policyOf } from '../lib/context.ts';
import { REFUSAL_TEXT } from '../lib/guesses.ts';
import type { GuessGuard } from '../lib/guesses.ts';
import { matchingKeys } from '../lib/keys.ts';

// Refuses an attempt to log in from an address that has made too many wrong
// guesses, or on a service or key that is backing off (see lib/guesses.ts),
// when it presents a key, a TOTP code or an invite link, even a right one.
//
// It sits right after the whitelist check, and that is what keeps admitted
// devices working: an address that is already let in has been answered by then.
// A request that presents nothing is not looked at here either, so a stranger's
// plain visit and the ordinary traffic of a household behind the same address
// are neither counted nor blocked. Only an attempt to log in is.
export const verifyLockout =
    (guard: GuessGuard): AppHandler =>
    (_req, res) => {
        // a site with no keys and no code to guess has nothing to lock
        const policy = policyOf(res);
        if (policy.accessKeys.length === 0 && policy.totpSecrets.length === 0) return;
        const { logger, forwardedIP, storeName, visitorKey, visitorTOTP } = res.locals;
        if (!visitorKey && !visitorTOTP) return;
        // With TOTP, a right key and a wrong code is someone guessing the code
        // of that key: those failures are also counted for the key.
        if (policy.totpSecrets.length > 0 && visitorKey) {
            const [key] = matchingKeys(policy.accessKeys, visitorKey);
            if (key !== undefined) res.locals.guessKey = key;
        }
        const { guessKey } = res.locals;
        const refusal = guard.check({
            ip: forwardedIP,
            site: storeName,
            ...(guessKey === undefined ? {} : { key: guessKey }),
        });
        if (refusal === null) return;
        res.statusCode = 403;
        logger.info(REFUSAL_TEXT[refusal]);
        res.end();
    };
