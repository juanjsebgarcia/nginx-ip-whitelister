import type { ActivityLog } from '../lib/activity.ts';
import { PRODUCT_NAME } from '../lib/admin_html.ts';
import type { AppHandler } from '../lib/context.ts';
import { normaliseIP } from '../lib/ip.ts';
import type { Throttle } from '../lib/throttle.ts';

const USERNAME = 'admin';

export const adminAuth =
    (isValidPassword: (given: string) => boolean, throttle: Throttle, activity: ActivityLog): AppHandler =>
    (req, res) => {
        const { logger } = res.locals;
        // failures are counted per connecting address (the proxy's, when proxied)
        const client = normaliseIP(req.socket.remoteAddress) ?? '0.0.0.0';
        const challenge = (status: number, message: string) => {
            res.statusCode = status;
            res.setHeader('WWW-Authenticate', `Basic realm="${PRODUCT_NAME} admin", charset="UTF-8"`);
            res.setHeader('Cache-Control', 'no-store');
            res.end(message);
        };

        if (throttle.isBlocked(client)) {
            logger.warn('Too many failed admin logins. Rejected.');
            res.statusCode = 429;
            res.end('TOO MANY ATTEMPTS');
            return;
        }

        const header = req.headers.authorization ?? '';
        const encoded = /^Basic\s+([A-Za-z0-9+/=]+)$/i.exec(header)?.[1];
        if (encoded === undefined) {
            challenge(401, 'AUTHENTICATION REQUIRED');
            return;
        }

        const decoded = Buffer.from(encoded, 'base64').toString('utf8');
        const separator = decoded.indexOf(':');
        const username = separator === -1 ? '' : decoded.slice(0, separator);
        const password = separator === -1 ? '' : decoded.slice(separator + 1);
        // evaluate both so the answer takes the same time either way
        const passwordOK = isValidPassword(password);
        if (username !== USERNAME || !passwordOK) {
            activity.add({ kind: 'admin_login_failed', ip: client });
            if (throttle.fail(client)) res.locals.alerts.adminLockout(client);
            logger.warn('Failed admin login.');
            challenge(401, 'AUTHENTICATION FAILED');
        }
    };
