import type { IncomingMessage } from 'node:http';
import { AUTOMATIC_LANGUAGE, THEME_COOKIE, isTheme, safeNext } from '../lib/admin_html.ts';
import type { AdminContext } from '../lib/admin_model.ts';
import type { AppHandler } from '../lib/context.ts';
import { readForm } from '../lib/form.ts';
import { LANGUAGE_COOKIE, isLocale } from '../lib/i18n.ts';
import type { Locale } from '../lib/i18n.ts';

// The choices of the admin for the admin pages: the theme, the language and
// the Live view. Each is a POST like every other change. With STATE_FILE the
// choice is kept in the state database, for every browser (lib/preferences.ts).
// The theme and the language are also kept in a cookie each, which is what
// counts without STATE_FILE; so the choice works without scripts, the cookie
// can be HttpOnly, and the page is already in the chosen theme and language
// when it is first drawn. Without STATE_FILE the Live view is remembered by
// the script, in the browser.

// Secure only when the request came over TLS, or the browser would drop the cookie
const isSecure = (req: IncomingMessage): boolean =>
    'encrypted' in req.socket || (req.headers['x-forwarded-proto'] ?? '').toString().startsWith('https');

// `field` is the name of the form field, `cookie` where its value is kept and
// `isKnown` what it may be: nothing else is ever put in the cookie or handed
// to `keep`, which puts it in the state database. `forget`, when given, is the
// one value that takes the choice away instead: the cookie is deleted.
const remember =
    <Value extends string>(
        ctx: AdminContext,
        what: string,
        field: string,
        cookie: string,
        isKnown: (value: string) => value is Value,
        keep: (value: Value) => void,
        forget?: Value,
    ): AppHandler =>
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
        keep(value);
        res.setHeader(
            'Set-Cookie',
            `${cookie}=${value === forget ? '' : value}; Path=/admin; Max-Age=${value === forget ? 0 : 31536000}; SameSite=Strict; HttpOnly${isSecure(req) ? '; Secure' : ''}`,
        );
        res.statusCode = 303;
        res.setHeader('Location', safeNext(form.get('next'), '/admin/'));
        res.end();
    };

export const adminTheme = (ctx: AdminContext): AppHandler =>
    remember(ctx, 'Theme', 'theme', THEME_COOKIE, isTheme, (value) => {
        ctx.persistence.setPreference('theme', value);
    });

// "Automatic" takes the chosen language away, here and in the state database,
// and the pages follow the browser's Accept-Language again, then ADMIN_LANGUAGE.
const isLanguageChoice = (value: string): value is Locale | typeof AUTOMATIC_LANGUAGE =>
    value === AUTOMATIC_LANGUAGE || isLocale(value);

export const adminLanguage = (ctx: AdminContext): AppHandler =>
    remember(
        ctx,
        'Language',
        'language',
        LANGUAGE_COOKIE,
        isLanguageChoice,
        (value) => {
            if (value === AUTOMATIC_LANGUAGE) ctx.persistence.forgetLanguage();
            else ctx.persistence.setPreference('language', value);
        },
        AUTOMATIC_LANGUAGE,
    );

// The Live switch of the toolbar, which only the script shows: it posts "on"
// or "off" here in the background and reads nothing back. Without STATE_FILE
// there is nowhere to keep it, and the script does not ask.
export const adminLive =
    (ctx: AdminContext): AppHandler =>
    async (req, res) => {
        const { logger } = res.locals;
        logger.addMeta('ADMIN', 'LIVE');
        if (req.method !== 'POST') {
            res.statusCode = 405;
            res.setHeader('Allow', 'POST');
            res.end('METHOD NOT ALLOWED');
            return;
        }
        const form = await readForm(req);
        const value = form?.get('live') ?? '';
        if (!form || !ctx.isValidToken(form.get('token') ?? '') || (value !== 'on' && value !== 'off')) {
            res.statusCode = 403;
            logger.warn('Live change with a missing or wrong token, or a value that is neither on nor off.');
            res.end('BAD REQUEST');
            return;
        }
        if (!ctx.persistence.setPreference('live', value === 'on')) {
            res.statusCode = 409;
            res.end('NO STATE FILE');
            return;
        }
        res.statusCode = 204;
        res.end();
    };
