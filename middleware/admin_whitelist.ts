import type { AppHandler, AppResponse } from '../lib/context.ts';
import type { CountryLookup } from '../lib/geo.ts';
import { fixedEnd } from '../lib/expiry.ts';
import { escapeHTML } from '../lib/ip.ts';
import { DEFAULT_FIXED_TIMEOUT, DEFAULT_SLIDING_TIMEOUT } from '../lib/policy.ts';
import { formatTimestamp, humanInterval } from '../lib/time.ts';
import type { Clock } from '../lib/time.ts';
import { randomToken } from '../lib/tokens.ts';

export interface HtmlResources {
    css: Buffer;
    js: Buffer;
}

const deleteForm = (csrfToken: string, name: string, ip: string, className: string, label: string, title: string) =>
    `<form method="post" action="/admin/delete?whitelist=${encodeURIComponent(name)}&amp;ip=${encodeURIComponent(ip)}&amp;token=${csrfToken}">` +
    `<button type="submit" class="${className}" title="${title}">${label}</button></form>`;

export const adminWhitelist =
    (
        now: Clock,
        countryOf: CountryLookup,
        htmlResources: HtmlResources,
        csrfToken: string,
        // adds the "Invites" part at the end of the page (middleware/admin_invites.ts)
        invitesSection: (res: AppResponse, write: (html: string) => void) => void = () => undefined,
    ): AppHandler =>
    (_req, res) => {
        const { logger, whitelistStore, remoteIP } = res.locals;
        logger.addMeta('ADMIN', 'STATUS');
        res.statusCode = 200;
        const nowMs = now();
        const nonce = randomToken();
        const e = escapeHTML;
        const form = (name: string, ip: string, className: string, label: string, title: string) =>
            deleteForm(csrfToken, name, ip, className, label, title);
        const country = (ip: string) => {
            try {
                return countryOf(ip);
            } catch {
                return undefined;
            }
        };

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader(
            'Content-Security-Policy',
            `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
        );
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Referrer-Policy', 'no-referrer');
        res.setHeader('Cache-Control', 'no-store');

        res.write('<!DOCTYPE html>');
        res.write('<html><head>');
        res.write('<meta charset="utf-8">');
        res.write('<title>Whitelist overview</title>');
        res.write(`<script nonce="${nonce}">`);
        res.write(htmlResources.js);
        res.write('</script>');
        res.write(`<style nonce="${nonce}">`);
        res.write(htmlResources.css);
        res.write('</style>');
        res.write('</head>');
        res.write('<body>');
        if (whitelistStore.size === 0) res.write('<p>No whitelists have been accessed.</p>');
        for (const [name, whitelist] of whitelistStore) {
            res.write('<table class="store-list">');
            res.write(`<caption>${name ? `Whitelist "${e(name)}"` : 'Default whitelist'}</caption>`);
            res.write(
                '<thead><tr><th>IP<th>Who<th>Country<th>Created<th>(expires in)<th>Last accessed<th>(expires in)',
            );
            if (whitelist.size === 0) res.write('<th>&nbsp;');
            else res.write(`<th>${form(name, 'all', 'kill', 'kill all', 'clear this whitelist')}`);
            res.write('<tbody>');
            for (const [ip, entry] of whitelist) {
                const fixedTimeout = entry.fixedTimeout ?? DEFAULT_FIXED_TIMEOUT;
                // an invite's access may have no idle timeout at all
                const slidingTimeout =
                    entry.inviteId === undefined
                        ? (entry.slidingTimeout ?? DEFAULT_SLIDING_TIMEOUT)
                        : (entry.slidingTimeout ?? Infinity);
                res.write(`<tr><td class="${ip === remoteIP ? 'you' : ''}">${e(ip)}`);
                res.write(`<td>${e(entry.label ?? entry.keyHint ?? '(hidden)')}`);
                if (entry.keyExpiresAt !== undefined) {
                    res.write(
                        `<br><span class="expiration">key ends in ${e(humanInterval(entry.keyExpiresAt - nowMs) || 'expired!')}</span>`,
                    );
                }
                res.write(`<td>${e(country(ip) ?? '') || '&mdash;'}`);

                res.write(`<td>${formatTimestamp(entry.createdAt)}`);
                res.write(
                    `<td class="expiration">${humanInterval(fixedEnd(entry, fixedTimeout) - nowMs) || 'expired!'}`,
                );

                res.write(`<td>${formatTimestamp(entry.lastModifiedAt)}`);
                if (slidingTimeout === Infinity) res.write('<td>none');
                else {
                    res.write(
                        `<td class="expiration">${humanInterval(entry.lastModifiedAt + slidingTimeout - nowMs) || 'expired!'}`,
                    );
                }

                res.write(`<td>${form(name, ip, 'del', 'delete', 'kick out this IP')}`);
            }
            res.write('</table>');
        }
        invitesSection(res, (html) => res.write(html));
        res.write('</body></html>');

        logger.info('Viewed whitelist status.');
        res.end();
    };
