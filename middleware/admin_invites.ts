import type { IncomingMessage } from 'node:http';
import { sendPage, safeNext, themeOf } from '../lib/admin_html.ts';
import type { AdminContext } from '../lib/admin_model.ts';
import type { AppHandler, AppResponse } from '../lib/context.ts';
import { readForm } from '../lib/form.ts';
import { h, raw } from '../lib/html.ts';
import type { Safe } from '../lib/html.ts';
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
import type { Choice, Invite } from '../lib/invites.ts';
import { MAX_QR_BYTES, encodeQr, qrSvg } from '../lib/qr.ts';
import { formatTimestamp } from '../lib/time.ts';

// The admin side of invites: the invite sections of the site and Invites
// pages (`invitesSection`), and the two POST routes behind their forms.

export const CREATE_ROUTE = '/admin/invites/create';
export const REVOKE_ROUTE = '/admin/invites/revoke';

// the config sites that can have invites: those with keys (a site without
// keys lets everyone in, so there is nothing to invite anyone to)
export const inviteSites = (ctx: AdminContext): { name: string; withKeys: boolean }[] =>
    (ctx.policyProvider.siteNames ?? []).map((name) => ({
        name,
        withKeys: (ctx.policyProvider.lookup?.(name)?.accessKeys.length ?? 0) > 0,
    }));

const options = (choices: readonly Choice<unknown>[], selected: string): Safe[] =>
    choices.map((c) => h`<option value="${c.value}"${c.value === selected ? raw(' selected') : ''}>${c.text}</option>`);

// the token field of every form, then the rest
export const hiddenFields = (ctx: AdminContext, fields: Record<string, string>): Safe[] =>
    [['token', ctx.csrfToken], ...Object.entries(fields)].map(
        ([name, value]) => h`<input type="hidden" name="${name ?? ''}" value="${value ?? ''}">`,
    );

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

const BADGES: Record<ReturnType<typeof inviteStatus>, string> = {
    pending: 'Pending',
    active: 'In use',
    ended: 'Ended',
    revoked: 'Revoked',
    expired: 'Expired',
};

// The invites of one site: the form that makes one and the list. `here` is
// where the revoke form returns to.
export const siteInvites = (
    ctx: AdminContext,
    res: AppResponse,
    name: string,
    withKeys: boolean,
    here: string,
): Safe => {
    if (!withKeys) {
        return h`<p class="note">This site has no keys, so it lets everyone in and has no use for invites.</p>`;
    }
    const nowMs = ctx.now();
    const invites = ctx.invites?.forSite(name) ?? [];
    return h`<form method="post" action="${CREATE_ROUTE}" class="invite-form">
${hiddenFields(ctx, { site: name })}
<label>Label <input type="text" name="label" required maxlength="64" placeholder="Who is it for?"></label>
<label>Link works for <select name="redeem">${options(REDEEM_WINDOWS, DEFAULT_REDEEM_WINDOW)}</select></label>
<label>Access lasts <select name="access">${options(ACCESS_DURATIONS, DEFAULT_ACCESS_DURATION)}</select></label>
<label>Idle timeout <select name="idle">${options(IDLE_TIMEOUTS, DEFAULT_IDLE)}</select></label>
<button type="submit" class="create primary">Create invite</button>
</form>
<p class="note invite-hint">After you create an invite, its link and a QR code are shown once.${ctx.policyProvider.lookup?.(name)?.publicUrl === undefined ? h` Set <code>publicUrl</code> for this site in the config file to get a full link and QR code.` : ''}</p>
${
    invites.length === 0
        ? h`<p class="note">No invites.</p>`
        : h`<div class="table-wrap"><table class="invite-list cards">
<thead><tr><th scope="col">Label</th><th scope="col">Status</th><th scope="col">Created</th><th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead>
<tbody>${invites.map((invite) => {
              const status = inviteStatus(invite, nowMs, ctx.store);
              return h`<tr data-invite="${invite.id}">
<td data-label="Label">${invite.label}</td>
<td data-label="Status"><span class="badge st-${status}">${BADGES[status]}</span> <span class="detail">${statusText(invite, status)}</span></td>
<td data-label="Created">${formatTimestamp(invite.createdAt)}</td>
<td class="actions">${
                  isLive(status)
                      ? h`<form method="post" action="${REVOKE_ROUTE}">${hiddenFields(ctx, { id: invite.id, next: here })}<button type="submit" class="revoke danger" data-confirm="Revoke this invite? Its link stops working, and its IP is removed if it was used." title="make this link stop working">Revoke</button></form>`
                      : ''
              }</td></tr>`;
          })}</tbody></table></div>`
}`;
};

const persistenceNote = (ctx: AdminContext): Safe =>
    !ctx.invites
        ? h`<p class="note">Invites are not available: they need the policy in a config file (CONFIG_FILE).</p>`
        : ctx.persistent
          ? h``
          : h`<p class="note warn">Invites are kept in memory only and will be lost when NIW restarts. Set STATE_FILE to keep them.</p>`;

// The Invites page: every site's section.
export const invitesPage = (ctx: AdminContext, res: AppResponse): Safe => {
    if (!ctx.invites) return h`<h1>Invites</h1>${persistenceNote(ctx)}`;
    ctx.invites.purge();
    return h`<h1>Invites</h1>
${persistenceNote(ctx)}
${inviteSites(ctx).map(
    ({ name, withKeys }) =>
        h`<section class="card invites" aria-labelledby="inv-${name}"><h2 id="inv-${name}">Site "${name}"</h2>${siteInvites(ctx, res, name, withKeys, '/admin/invites')}</section>`,
)}`;
};

// The invites of one site, for its page.
export const siteInvitesSection = (ctx: AdminContext, res: AppResponse, name: string): Safe => {
    const known = inviteSites(ctx).find((site) => site.name === name);
    return h`<section class="card invites" aria-labelledby="invites-title"><h2 id="invites-title">Invites</h2>${persistenceNote(ctx)}${
        ctx.invites && known
            ? siteInvites(ctx, res, name, known.withKeys, `/admin/sites/${encodeURIComponent(name)}`)
            : ''
    }</section>`;
};

const page = (ctx: AdminContext, req: IncomingMessage, res: AppResponse, status: number, title: string, body: Safe) => {
    sendPage(res, {
        title,
        section: 'invites',
        here: '/admin/invites',
        body,
        csrfToken: ctx.csrfToken,
        theme: themeOf(req, ctx.defaultTheme),
        status,
    });
};

const refuse = (ctx: AdminContext, req: IncomingMessage, res: AppResponse, status: number, message: string): void => {
    res.locals.logger.warn(message);
    page(
        ctx,
        req,
        res,
        status,
        'Invites',
        h`<h1>Invites</h1><p class="error" role="alert">${message}</p><p><a href="/admin/invites">Back to the invites</a></p>`,
    );
};

// Both routes: POST only, and only with the CSRF token that the admin page
// embeds in its forms. The token travels in the body, never in the URL.
const guard = async (ctx: AdminContext, req: IncomingMessage, res: AppResponse): Promise<URLSearchParams | null> => {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        refuse(ctx, req, res, 405, `Invite request with method ${req.method ?? ''}.`);
        return null;
    }
    if (!ctx.invites) {
        refuse(ctx, req, res, 403, 'Invites need the policy in a config file (CONFIG_FILE) and are unavailable here.');
        return null;
    }
    const form = await readForm(req);
    if (!form) {
        refuse(ctx, req, res, 413, 'The request body is missing or too large.');
        return null;
    }
    if (!ctx.isValidToken(form.get('token') ?? '')) {
        refuse(ctx, req, res, 403, 'Invite request with a missing or wrong token.');
        return null;
    }
    return form;
};

const choice = <T>(choices: readonly Choice<T>[], given: string | null): Choice<T> | undefined =>
    choices.find((c) => c.value === given);

export const adminInviteCreate =
    (ctx: AdminContext): AppHandler =>
    async (req, res) => {
        const { logger, alerts, whitelistStore } = res.locals;
        logger.addMeta('ADMIN', 'INVITE_CREATE');
        const form = await guard(ctx, req, res);
        const { invites } = ctx;
        if (!form || !invites) return;

        const site = form.get('site') ?? '';
        const known = inviteSites(ctx).find((s) => s.name === site);
        if (!known?.withKeys) {
            refuse(ctx, req, res, 400, 'Invites can only be made for a site that has keys.');
            return;
        }
        const checked = checkLabel(form.get('label') ?? '');
        if ('error' in checked) {
            refuse(ctx, req, res, 400, checked.error);
            return;
        }
        const redeem = choice(REDEEM_WINDOWS, form.get('redeem'));
        const access = choice(ACCESS_DURATIONS, form.get('access'));
        const idle = choice(IDLE_TIMEOUTS, form.get('idle'));
        if (!redeem || !access || !idle) {
            refuse(ctx, req, res, 400, 'Choose one of the offered times.');
            return;
        }
        invites.purge();
        if (invites.liveCount(site, whitelistStore) >= MAX_LIVE_INVITES) {
            refuse(
                ctx,
                req,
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

        const publicUrl = ctx.policyProvider.lookup?.(site)?.publicUrl;
        const link = `${publicUrl ?? ''}/?${token}`;
        // A QR code of the link, for a guest's device to scan from this screen.
        // It is drawn into this page only. Without a publicUrl there is no
        // whole address to put in it.
        const qr = publicUrl === undefined ? null : encodeQr(link);
        const qrBlock =
            publicUrl === undefined
                ? h``
                : qr
                  ? h`<figure class="qr-frame">${qrSvg(qr, 'QR code of the invite link')}<figcaption>Scan this with the guest's device to open the link there. The first network that opens it is the one that gets access.</figcaption></figure>`
                  : h`<p class="note" id="qr-refused">No QR code is shown: the link is longer than the ${MAX_QR_BYTES} bytes that NIW can put in one. Copy the link instead.</p>`;
        page(
            ctx,
            req,
            res,
            200,
            'Invite created',
            h`<h1>Invite created</h1>
<p>For "${invite.label}" on site "${site}". The link can be opened for the first time until ${formatTimestamp(invite.redeemBy)}. Once it has been opened, it works only from that network, for ${access.text}.</p>
<p class="warn"><strong>This link is shown only once.</strong> NIW does not keep the token, so it cannot show it again.</p>
<p class="linkbox"><code id="invite-link">${link}</code> <button type="button" id="copy-link" class="js-only primary" data-copy="invite-link">Copy</button></p>
${qrBlock}
${
    publicUrl === undefined
        ? h`<p class="note">This site has no <code>publicUrl</code> setting, so only the end of the link is shown, without a QR code: add it to the address of the site, for example <code>https://your.domain</code> followed by the text above.</p>`
        : ''
}
<p><a href="/admin/invites">Back to the invites</a></p>`,
        );
    };

export const adminInviteRevoke =
    (ctx: AdminContext): AppHandler =>
    async (req, res) => {
        const { logger, whitelistStore } = res.locals;
        logger.addMeta('ADMIN', 'INVITE_REVOKE');
        const form = await guard(ctx, req, res);
        const { invites } = ctx;
        if (!form || !invites) return;

        const invite = invites.get(form.get('id') ?? '');
        if (!invite) {
            refuse(ctx, req, res, 404, 'No such invite.');
            return;
        }
        const nowMs = ctx.now();
        if (!isLive(inviteStatus(invite, nowMs, whitelistStore))) {
            refuse(ctx, req, res, 409, 'That invite is no longer live, so there is nothing to revoke.');
            return;
        }
        // read before the flag is set: removing the entry needs the binding only
        const hadEntry = inviteEntry(whitelistStore, invite) !== undefined;
        invite.revokedAt = nowMs;
        removeInviteEntry(whitelistStore, invite);
        logger.addMeta('site', invite.site);
        logger.addMeta('invite', invite.label, true);
        logger.info(hadEntry ? 'Invite revoked and its IP removed.' : 'Invite revoked.');
        ctx.activity.add({ kind: 'invite_revoked', site: invite.site, label: invite.label });

        res.statusCode = 303;
        res.setHeader('Location', safeNext(form.get('next'), '/admin/invites'));
        res.end();
    };
