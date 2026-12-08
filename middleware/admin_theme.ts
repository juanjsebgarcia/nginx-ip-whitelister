import type { IncomingMessage } from 'node:http';
import { THEME_COOKIE, isTheme, safeNext } from '../lib/admin_html.ts';
import type { AdminContext } from '../lib/admin_model.ts';
import type { AppHandler } from '../lib/context.ts';
import { readForm } from '../lib/form.ts';
import { LANGUAGE_COOKIE, isLocale } from '../lib/i18n.ts';

// The two choices of the header, the theme and the language. Each is
// remembered in a cookie of its own. The choice is a POST like every other
// change, so it works without scripts, the cookie can be HttpOnly, and the
// page is already in the chosen theme and language when it is first drawn.

// Secure only when the request came over TLS, or the browser would drop the cookie
const isSecure = (req: IncomingMessage): boolean =>
    'encrypted' in req.socket || (req.headers['x-forwarded-proto'] ?? '').toString().startsWith('https');

// `field` is the name of the form field, `cookie` where its value is kept and
// `isKnown` what it may be: nothing else is ever put in the cookie.
const remember =
    (ctx: AdminContext, what: string, field: string, cookie: string, isKnown: (value: string) => boolean): AppHandler =>
    async (req, res) => {
        const { logger } = res.locals;
        logger.addMeta('ADMIN', what.toUpperCase());
        if (req.method !== 'POST') {
            res.statusCode = 405;
            res.setHeader('Allow', 'POST');
            res.end('METHOD NOT ALLOWED');
            return;
        }
        const form = await readForm(req);
        const value = form?.get(field) ?? '';
        if (!form || !ctx.isValidToken(form.get('token') ?? '') || !isKnown(value)) {
            res.statusCode = 403;
            logger.warn(`${what} change with a missing or wrong token, or an unknown ${what.toLowerCase()}.`);
            res.end('BAD REQUEST');
            return;
        }
        res.setHeader(
            'Set-Cookie',
            `${cookie}=${value}; Path=/admin; Max-Age=31536000; SameSite=Strict; HttpOnly${isSecure(req) ? '; Secure' : ''}`,
        );
        res.statusCode = 303;
        res.setHeader('Location', safeNext(form.get('next'), '/admin/'));
        res.end();
    };

export const adminTheme = (ctx: AdminContext): AppHandler => remember(ctx, 'Theme', 'theme', THEME_COOKIE, isTheme);

export const adminLanguage = (ctx: AdminContext): AppHandler =>
    remember(ctx, 'Language', 'language', LANGUAGE_COOKIE, isLocale);
