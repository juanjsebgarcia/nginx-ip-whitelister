import type { IncomingMessage } from 'node:http';
import type { AppHandler, AppResponse } from '../lib/context.ts';
import { readForm } from '../lib/form.ts';
import { escapeHTML } from '../lib/ip.ts';
import {
    ACCESS_DURATIONS,
    DEFAULT_ACCESS_DURATION,
    DEFAULT_IDLE,
    DEFAULT_REDEEM_WINDOW,
    IDLE_TIMEOUTS,
    MAX_LIVE_INVITES,
    REDEEM_WINDOWS,
    checkLabel,
    inviteEntry,
    inviteStatus,
    isLive,
    removeInviteEntry,
} from '../lib/invites.ts';
import type { Choice, Invite, InviteStore } from '../lib/invites.ts';
import type { PolicyProvider } from '../lib/policy.ts';
import { formatTimestamp } from '../lib/time.ts';
import type { Clock } from '../lib/time.ts';
import { randomToken } from '../lib/tokens.ts';
import type { HtmlResources } from './admin_whitelist.ts';

// The admin side of invites: the "Invites" sections at the bottom of the
// overview page, and the two POST routes behind its forms. Kept apart from
// admin_whitelist.ts, which only calls `invitesSection`.

export interface InviteAdmin {
    now: Clock;
    // undefined in the header modes, where invites do not exist
    invites: InviteStore | undefined;
    policyProvider: PolicyProvider;
    // whether invites survive a restart (STATE_FILE is set)
    persistent: boolean;
    csrfToken: string;
    isValidToken: (given: string) => boolean;
    htmlResources: HtmlResources;
}

export const CREATE_ROUTE = '/admin/invites/create';
export const REVOKE_ROUTE = '/admin/invites/revoke';

const e = escapeHTML;

// the config sites that can have invites: those with keys (a site without
// keys lets everyone in, so there is nothing to invite anyone to)
const inviteSites = (policyProvider: PolicyProvider): { name: string; withKeys: boolean }[] =>
    (policyProvider.siteNames ?? []).map((name) => ({
        name,
        withKeys: (policyProvider.lookup?.(name)?.accessKeys.length ?? 0) > 0,
    }));

const options = (choices: readonly Choice<unknown>[], selected: string): string =>
    choices
        .map((c) => `<option value="${e(c.value)}"${c.value === selected ? ' selected' : ''}>${e(c.text)}</option>`)
        .join('');

const hiddenFields = (csrfToken: string, fields: Record<string, string>): string =>
    [['token', csrfToken], ...Object.entries(fields)]
        .map(([name, value]) => `<input type="hidden" name="${e(name ?? '')}" value="${e(value ?? '')}">`)
        .join('');

const statusText = (invite: Invite, status: ReturnType<typeof inviteStatus>): string => {
    const time = (at: number | undefined) => formatTimestamp(at ?? 0);
    switch (status) {
        case 'pending':
            return `pending until ${time(invite.redeemBy)}`;
        case 'active':
            return `redeemed by ${invite.boundIp ?? ''} at ${time(invite.redeemedAt)}, access ends ${time(invite.accessEndsAt)}`;
        case 'ended':
            return `redeemed by ${invite.boundIp ?? ''} at ${time(invite.redeemedAt)}, access ended early (idle or removed)`;
        case 'revoked':
            return `revoked at ${time(invite.revokedAt)}`;
        case 'expired':
            return invite.redeemedAt === undefined
                ? `expired at ${time(invite.redeemBy)}, never used`
                : `redeemed by ${invite.boundIp ?? ''} at ${time(invite.redeemedAt)}, expired at ${time(invite.accessEndsAt)}`;
    }
};

// The "Invites" part of the overview page. `write` adds HTML to the page.
export const invitesSection = (admin: InviteAdmin, res: AppResponse, write: (html: string) => void): void => {
    const nowMs = admin.now();
    write('<h2 class="invites-title">Invites</h2>');
    const { invites } = admin;
    if (!invites) {
        write('<p class="note">Invites are not available: they need the policy in a config file (CONFIG_FILE).</p>');
        return;
    }
    invites.purge();
    if (!admin.persistent) {
        write(
            '<p class="note warn">Invites are kept in memory only and will be lost when NIW restarts. Set STATE_FILE to keep them.</p>',
        );
    }
    for (const { name, withKeys } of inviteSites(admin.policyProvider)) {
        write(`<section class="invites"><h3>Site "${e(name)}"</h3>`);
        if (!withKeys) {
            write(
                '<p class="note">This site has no keys, so it lets everyone in and has no use for invites.</p></section>',
            );
            continue;
        }
        write(
            `<form method="post" action="${CREATE_ROUTE}" class="invite-form">${hiddenFields(admin.csrfToken, { site: name })}` +
                `<label>Label <input type="text" name="label" required maxlength="64" placeholder="Who is it for?"></label>` +
                `<label>Link works for <select name="redeem">${options(REDEEM_WINDOWS, DEFAULT_REDEEM_WINDOW)}</select></label>` +
                `<label>Access lasts <select name="access">${options(ACCESS_DURATIONS, DEFAULT_ACCESS_DURATION)}</select></label>` +
                `<label>Idle timeout <select name="idle">${options(IDLE_TIMEOUTS, DEFAULT_IDLE)}</select></label>` +
                `<button type="submit" class="create">Create invite</button></form>`,
        );
        const list = invites.forSite(name);
        if (list.length === 0) {
            write('<p class="note">No invites.</p></section>');
            continue;
        }
        write('<table class="invite-list"><thead><tr><th>Label<th>Status<th>Created<th>&nbsp;<tbody>');
        for (const invite of list) {
            const status = inviteStatus(invite, nowMs, res.locals.whitelistStore);
            write(
                `<tr><td>${e(invite.label)}<td>${e(statusText(invite, status))}<td>${formatTimestamp(invite.createdAt)}<td>`,
            );
            if (isLive(status)) {
                write(
                    `<form method="post" action="${REVOKE_ROUTE}">${hiddenFields(admin.csrfToken, { id: invite.id })}` +
                        `<button type="submit" class="revoke" title="make this link stop working">revoke</button></form>`,
                );
            }
        }
        write('</table></section>');
    }
};

// A whole page with the admin look and the same strict headers as the overview.
const sendPage = (
    admin: InviteAdmin,
    res: AppResponse,
    status: number,
    title: string,
    body: (nonce: string) => string,
    script?: string,
): void => {
    const nonce = randomToken();
    res.statusCode = status;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader(
        'Content-Security-Policy',
        `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    // a page that shows a link once must not be kept by the browser
    res.setHeader('Cache-Control', 'no-store');
    res.end(
        `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${e(title)}</title>` +
            `<style nonce="${nonce}">${admin.htmlResources.css.toString('utf8')}</style></head><body>` +
            `<div class="invite-page">${body(nonce)}<p><a href="/admin/whitelist">Back to the overview</a></p></div>` +
            (script === undefined ? '' : `<script nonce="${nonce}">${script}</script>`) +
            '</body></html>',
    );
};

const refuse = (admin: InviteAdmin, res: AppResponse, status: number, message: string): void => {
    res.locals.logger.warn(message);
    sendPage(admin, res, status, 'Invites', () => `<p class="error">${e(message)}</p>`);
};

const COPY_SCRIPT = `
const link = document.getElementById('invite-link');
const button = document.getElementById('copy-link');
button.addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText(link.textContent);
        button.textContent = 'Copied';
    } catch {
        const range = document.createRange();
        range.selectNodeContents(link);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
        button.textContent = 'Press Ctrl+C or long-press to copy';
    }
});
`;

// Both routes: POST only, and only with the CSRF token that the admin page
// embeds in its forms. The token travels in the body, never in the URL.
const guard = async (admin: InviteAdmin, req: IncomingMessage, res: AppResponse): Promise<URLSearchParams | null> => {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        refuse(admin, res, 405, `Invite request with method ${req.method ?? ''}.`);
        return null;
    }
    if (!admin.invites) {
        refuse(admin, res, 403, 'Invites need the policy in a config file (CONFIG_FILE) and are unavailable here.');
        return null;
    }
    const form = await readForm(req);
    if (!form) {
        refuse(admin, res, 413, 'The request body is missing or too large.');
        return null;
    }
    if (!admin.isValidToken(form.get('token') ?? '')) {
        refuse(admin, res, 403, 'Invite request with a missing or wrong token.');
        return null;
    }
    return form;
};

const choice = <T>(choices: readonly Choice<T>[], given: string | null): Choice<T> | undefined =>
    choices.find((c) => c.value === given);

export const adminInviteCreate =
    (admin: InviteAdmin): AppHandler =>
    async (req, res) => {
        const { logger, alerts, whitelistStore } = res.locals;
        logger.addMeta('ADMIN', 'INVITE_CREATE');
        const form = await guard(admin, req, res);
        const { invites } = admin;
        if (!form || !invites) return;

        const site = form.get('site') ?? '';
        const known = inviteSites(admin.policyProvider).find((s) => s.name === site);
        if (!known?.withKeys) {
            refuse(admin, res, 400, 'Invites can only be made for a site that has keys.');
            return;
        }
        const checked = checkLabel(form.get('label') ?? '');
        if ('error' in checked) {
            refuse(admin, res, 400, checked.error);
            return;
        }
        const redeem = choice(REDEEM_WINDOWS, form.get('redeem'));
        const access = choice(ACCESS_DURATIONS, form.get('access'));
        const idle = choice(IDLE_TIMEOUTS, form.get('idle'));
        if (!redeem || !access || !idle) {
            refuse(admin, res, 400, 'Choose one of the offered times.');
            return;
        }
        invites.purge();
        if (invites.liveCount(site, whitelistStore) >= MAX_LIVE_INVITES) {
            refuse(
                admin,
                res,
                409,
                `Site "${site}" already has ${MAX_LIVE_INVITES} live invites (pending or in use), which is the limit. Revoke one first.`,
            );
            return;
        }

        const { invite, token } = invites.create({
            site,
            label: checked.label,
            redeemMs: redeem.meaning,
            accessMs: access.meaning,
            idle: idle.meaning,
        });
        // the token is on its way to the page and nowhere else; hide it in any line of this request
        logger.addScrubString(token);
        logger.addMeta('site', site);
        logger.addMeta('invite', invite.label, true);
        logger.info('Invite created.');
        alerts.inviteCreated({ site, label: invite.label, redeemBy: invite.redeemBy });

        const publicUrl = admin.policyProvider.lookup?.(site)?.publicUrl;
        const link = `${publicUrl ?? ''}/?${token}`;
        sendPage(
            admin,
            res,
            200,
            'Invite created',
            () =>
                `<h2>Invite created</h2>` +
                `<p>For "${e(invite.label)}" on site "${e(site)}". The link can be opened for the first time until ${e(formatTimestamp(invite.redeemBy))}. ` +
                `Once it has been opened, it works only from that network, for ${e(access.text)}.</p>` +
                `<p class="warn"><strong>This link is shown only once.</strong> NIW does not keep the token, so it cannot show it again.</p>` +
                `<p><code id="invite-link">${e(link)}</code> <button type="button" id="copy-link">Copy</button></p>` +
                (publicUrl === undefined
                    ? `<p class="note">This site has no <code>publicUrl</code> setting, so only the end of the link is shown: add it to the address of the site, for example <code>https://your.domain</code> followed by the text above.</p>`
                    : ''),
            COPY_SCRIPT,
        );
    };

export const adminInviteRevoke =
    (admin: InviteAdmin): AppHandler =>
    async (req, res) => {
        const { logger, whitelistStore } = res.locals;
        logger.addMeta('ADMIN', 'INVITE_REVOKE');
        const form = await guard(admin, req, res);
        const { invites } = admin;
        if (!form || !invites) return;

        const invite = invites.get(form.get('id') ?? '');
        if (!invite) {
            refuse(admin, res, 404, 'No such invite.');
            return;
        }
        const nowMs = admin.now();
        if (!isLive(inviteStatus(invite, nowMs, whitelistStore))) {
            refuse(admin, res, 409, 'That invite is no longer live, so there is nothing to revoke.');
            return;
        }
        // read before the flag is set: removing the entry needs the binding only
        const hadEntry = inviteEntry(whitelistStore, invite) !== undefined;
        invite.revokedAt = nowMs;
        removeInviteEntry(whitelistStore, invite);
        logger.addMeta('site', invite.site);
        logger.addMeta('invite', invite.label, true);
        logger.info(hadEntry ? 'Invite revoked and its IP removed.' : 'Invite revoked.');

        res.statusCode = 303;
        res.setHeader('Location', '/admin/whitelist');
        res.end();
    };
