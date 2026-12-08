import type { AppResponse } from './context.ts';
import { FAILURE_LIMIT, FAILURE_WINDOW_MS } from './alerts.ts';
import { Throttle } from './throttle.ts';

// One counter for every secret a visitor can get wrong in the URL: a key, a
// TOTP code, an invite link. Sharing it means an attacker has FAILURE_LIMIT
// tries in all, not that many at each kind. See verifyLockout for where it is
// enforced.
export const newGuessThrottle = (now: () => number): Throttle => new Throttle(now, FAILURE_LIMIT, FAILURE_WINDOW_MS);

// Notes one wrong secret from the visitor of this request. The failure that
// reaches the limit starts the lockout, so that is the one that is logged
// (once per window) and, through the alert's own count of the same events,
// raises the `failures` alert.
export const recordWrongSecret = (throttle: Throttle, res: AppResponse): void => {
    const { forwardedIP, storeName, logger, alerts } = res.locals;
    if (throttle.fail(forwardedIP)) {
        logger.warn(
            `${FAILURE_LIMIT} wrong keys or codes within ${FAILURE_WINDOW_MS / 60000} minutes: this address is locked out of logging in for the rest of the window.`,
        );
    }
    alerts.failure(forwardedIP, storeName);
};
