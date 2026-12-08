import type { AppHandler } from '../lib/context.ts';
import { normaliseIP } from '../lib/ip.ts';

export const verifyForwardedIP: AppHandler = (_req, res) => {
    const { logger } = res.locals;
    const ip = normaliseIP(res.locals.forwardedIP);
    if (!ip) {
        // Without a real client address every visitor would share one
        // whitelist entry, so this must fail closed.
        res.statusCode = 403;
        logger.error('Missing or invalid X-Forwarded-For. Check the proxy config. Rejected.');
        res.end();
        return;
    }
    res.locals.forwardedIP = ip;
    logger.addMeta('forwarded_ip', ip);
};
