import type { AppHandler } from '../lib/context.ts';

export const adminDelete =
    (isValidToken: (given: string) => boolean): AppHandler =>
    (req, res) => {
        const { logger, url, whitelistStore } = res.locals;
        logger.addMeta('ADMIN', 'DELETE');

        // State changes must be a POST carrying the token embedded in the admin
        // page, so that other web pages cannot trigger them (CSRF).
        if ('POST' !== req.method) {
            res.statusCode = 405;
            res.setHeader('Allow', 'POST');
            logger.warn(`Delete attempted with method ${req.method ?? ''}.`);
            res.end('METHOD NOT ALLOWED');
            return;
        }
        if (!isValidToken(url.searchParams.get('token') ?? '')) {
            res.statusCode = 403;
            logger.warn('Delete attempted with a missing or wrong token.');
            res.end('BAD TOKEN');
            return;
        }

        const name = url.searchParams.get('whitelist') ?? '';
        const whitelist = whitelistStore.get(name);
        if (!whitelist) {
            res.statusCode = 400;
            logger.warn(`No such whitelist: ${name}.`);
            res.end('NO SUCH WHITELIST');
            return;
        }
        const ip = url.searchParams.get('ip') ?? '';
        if (!ip) {
            res.statusCode = 400;
            logger.warn('No IP provided.');
            res.end('IP REQUIRED');
            return;
        }

        const label = name ? `whitelist "${name}"` : 'default whitelist';
        if (ip !== 'all') {
            if (whitelist.has(ip)) {
                whitelist.delete(ip);
                logger.info(`Deleted IP ${ip} from ${label}.`);
            } else {
                res.statusCode = 400;
                logger.warn(`No such IP ${ip} in ${label}.`);
                res.end('NO SUCH IP');
                return;
            }
        } else {
            whitelistStore.set(name, new Map());
            logger.info(`${name ? `Whitelist "${name}"` : 'Default whitelist'} was reset.`);
        }

        res.statusCode = 303;
        res.setHeader('Location', '/admin/whitelist');
        res.end();
    };
