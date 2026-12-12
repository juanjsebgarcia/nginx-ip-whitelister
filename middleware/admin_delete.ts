import { safeNext } from '../lib/admin_html.ts';
import type { AdminContext } from '../lib/admin_model.ts';
import { siteOf } from '../lib/activity.ts';
import type { AppHandler } from '../lib/context.ts';
import { readForm } from '../lib/form.ts';
import { sendUnsaved } from './admin_unsaved.ts';

// Removes one address from a whitelist, or empties a whole site. The forms of
// the admin pages send their fields in the body; the same fields in the query
// are still understood.
export const adminDelete =
    (ctx: AdminContext): AppHandler =>
    async (req, res) => {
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
        const form = await readForm(req);
        const field = (name: string): string | null => form?.get(name) ?? url.searchParams.get(name);
        if (!ctx.isValidToken(field('token') ?? '')) {
            res.statusCode = 403;
            logger.warn('Delete attempted with a missing or wrong token.');
            res.end('BAD TOKEN');
            return;
        }

        const ip = field('ip') ?? '';
        if (!ip) {
            res.statusCode = 400;
            logger.warn('No IP provided.');
            res.end('IP REQUIRED');
            return;
        }
        const site = field('site');
        const name = field('whitelist') ?? '';
        if (site !== null && ip === 'all') {
            // every whitelist of the site: "" and "default" are one site
            const names = [...whitelistStore.keys()].filter((store) => siteOf(store) === site);
            if (names.length === 0) {
                res.statusCode = 400;
                logger.warn(`No such service: ${site}.`);
                res.end('NO SUCH WHITELIST');
                return;
            }
            for (const store of names) whitelistStore.set(store, new Map());
            logger.info(`Service "${site}" was reset.`);
            ctx.activity.add({ kind: 'kick_all', site });
        } else {
            const whitelist = whitelistStore.get(name);
            if (!whitelist) {
                res.statusCode = 400;
                logger.warn(`No such whitelist: ${name}.`);
                res.end('NO SUCH WHITELIST');
                return;
            }
            const label = name ? `whitelist "${name}"` : 'default whitelist';
            if (ip !== 'all') {
                if (whitelist.has(ip)) {
                    const label2 = whitelist.get(ip)?.label;
                    whitelist.delete(ip);
                    logger.info(`Deleted IP ${ip} from ${label}.`);
                    ctx.activity.add({
                        kind: 'kick',
                        site: siteOf(name),
                        ip,
                        ...(label2 === undefined ? {} : { label: label2 }),
                    });
                } else {
                    res.statusCode = 400;
                    logger.warn(`No such IP ${ip} in ${label}.`);
                    res.end('NO SUCH IP');
                    return;
                }
            } else {
                whitelistStore.set(name, new Map());
                logger.info(`${name ? `Whitelist "${name}"` : 'Default whitelist'} was reset.`);
                ctx.activity.add({ kind: 'kick_all', site: siteOf(name) });
            }
        }

        const next = safeNext(field('next'), '/admin/');
        // saved before the answer: a kick that a restart would undo is no kick
        if (!ctx.persistence.saveNow()) {
            logger.error('The kick could not be saved: it has taken effect, but a restart would undo it.');
            sendUnsaved(ctx, req, res, next.startsWith('/admin/services') ? 'sites' : 'overview', next);
            return;
        }
        res.statusCode = 303;
        res.setHeader('Location', next);
        res.end();
    };
