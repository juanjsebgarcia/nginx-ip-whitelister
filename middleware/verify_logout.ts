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
        res.locals.alerts.logout(res.locals.storeName, entry?.label, forwardedIP);
    } else {
        logger.queue('IP not found.');
    }
    res.statusCode = 403;
    logger.debug('Rejected.');
    res.end();
};
