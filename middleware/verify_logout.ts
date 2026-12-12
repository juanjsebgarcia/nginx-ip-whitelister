import type { AppHandler } from '../lib/context.ts';
import { policyOf, whitelistOf } from '../lib/context.ts';

export const verifyLogout: AppHandler = (_req, res) => {
    if (policyOf(res).accessKeys.length === 0) return;

    const { logger, visitorKey, forwardedIP } = res.locals;
    if (visitorKey.toLowerCase() !== 'logout') return;

    logger.queue('Logout used.');
    const whitelist = whitelistOf(res);
    const entry = whitelist.get(forwardedIP);
    if (whitelist.delete(forwardedIP)) {
        logger.elevate('notice');
        logger.queue('IP deleted.');
        // saved before the answer, so that a restart cannot let the address back in
        if (!res.locals.saveNow()) {
            logger.elevate('error');
            logger.queue('The logout could not be saved: a restart before the next successful write would undo it.');
        }
        res.locals.alerts.logout(res.locals.storeName, entry?.label, forwardedIP);
    } else {
        logger.queue('IP not found.');
    }
    res.statusCode = 403;
    logger.debug('Rejected.');
    res.end();
};
