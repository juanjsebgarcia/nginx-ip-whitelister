import { THEME_COOKIE, isTheme, safeNext } from '../lib/admin_html.ts';
import type { AdminContext } from '../lib/admin_model.ts';
import type { AppHandler } from '../lib/context.ts';
import { readForm } from '../lib/form.ts';

// Remembers the theme in a cookie. The choice is a POST like every other
// change, so it works without scripts, the cookie can be HttpOnly, and the
// page is already in the chosen theme when it is first drawn.
export const adminTheme =
    (ctx: AdminContext): AppHandler =>
    async (req, res) => {
        const { logger } = res.locals;
        logger.addMeta('ADMIN', 'THEME');
        if (req.method !== 'POST') {
            res.statusCode = 405;
            res.setHeader('Allow', 'POST');
            res.end('METHOD NOT ALLOWED');
            return;
        }
        const form = await readForm(req);
        const theme = form?.get('theme') ?? '';
        if (!form || !ctx.isValidToken(form.get('token') ?? '') || !isTheme(theme)) {
            res.statusCode = 403;
            logger.warn('Theme change with a missing or wrong token, or an unknown theme.');
            res.end('BAD REQUEST');
            return;
        }
        // Secure only when the request came over TLS, or the browser would drop the cookie
        const secure =
            'encrypted' in req.socket || (req.headers['x-forwarded-proto'] ?? '').toString().startsWith('https');
        res.setHeader(
            'Set-Cookie',
            `${THEME_COOKIE}=${theme}; Path=/admin; Max-Age=31536000; SameSite=Strict; HttpOnly${secure ? '; Secure' : ''}`,
        );
        res.statusCode = 303;
        res.setHeader('Location', safeNext(form.get('next'), '/admin/'));
        res.end();
    };
