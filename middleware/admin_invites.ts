import { attentionOf } from '../lib/status.ts';
import type { IncomingMessage } from 'node:http';
import {
    chosenLocale,
    fold,
    foldOpen,
    languageOf,
    sendPage,
    safeNext,
    serviceParam,
    themeOf,
} from '../lib/admin_html.ts';
import { inviteAnchor } from '../lib/admin_map.ts';
import type { AdminContext } from '../lib/admin_model.ts';
import type { AppHandler, AppResponse } from '../lib/context.ts';
import { readForm } from '../lib/form.ts';
import { h, raw } from '../lib/html.ts';
import type { Safe } from '../lib/html.ts';
import { DEFAULT_LOCALE, i18n } from '../lib/i18n.ts';
import type { I18n } from '../lib/i18n.ts';
import {
    ACCESS_DURATIONS,
    CUSTOM,
    CUSTOM_BOUNDS,
    DEFAULT_ACCESS_DURATION,
    DEFAULT_IDLE,
    DEFAULT_REDEEM_WINDOW,
    DEFAULT_UNIT,
    IDLE_TIMEOUTS,
    MAX_LIVE_INVITES,
    REDEEM_WINDOWS,
    TIME_UNITS,
    checkLabel,
    customTime,
    inviteEntry,
    inviteStatus,
    isLive,
    removeInviteEntry,
} from '../lib/invites.ts';
import type { Choice, Idle, Invite, TimeField } from '../lib/invites.ts';
import { MAX_LABEL_LENGTH } from '../lib/policy.ts';
import { MAX_QR_BYTES, encodeQr, qrSvg } from '../lib/qr.ts';
import { sendUnsaved } from './admin_unsaved.ts';

// The admin side of invites: the invite sections of the site and Invites
// pages (`invitesSection`), and the two POST routes behind their forms.

export const CREATE_ROUTE = '/admin/invites/create';
export const REVOKE_ROUTE = '/admin/invites/revoke';
// GET asks whether to, POST does it
export const RELINK_ROUTE = '/admin/invites/relink';

// the config sites that can have invites: those with keys (a site without
// keys lets everyone in, so there is nothing to invite anyone to)
export const inviteSites = (ctx: AdminContext): { name: string; withKeys: boolean }[] =>
    (ctx.policyProvider.siteNames ?? []).map((name) => ({
        name,
        withKeys: (ctx.policyProvider.lookup?.(name)?.accessKeys.length ?? 0) > 0,
    }));

// What a choice of the form is called: "24 hours", "3 days", or one of the
// two that are not a length of time.
const choiceText = ({ t }: I18n, value: string): string => {
    const amount = /^(\d+)([hd])$/.exec(value);
    if (amount) return t(amount[2] === 'h' ? 'invites.hours' : 'invites.days', { count: Number(amount[1]) });
    return value === 'none' ? t('invites.idleNone') : t('invites.idleDefault');
};

const selectedMark = (on: boolean): Safe | '' => (on ? raw(' selected') : '');

const options = (i: I18n, choices: readonly Choice<unknown>[], selected: string): Safe[] => [
    ...choices.map(
        (c) => h`<option value="${c.value}"${selectedMark(c.value === selected)}>${choiceText(i, c.value)}</option>`,
    ),
    h`<option value="${CUSTOM}"${selectedMark(selected === CUSTOM)}>${i.t('invites.custom')}</option>`,
];

const MINUTE_MS = TIME_UNITS.m;
const HOUR_MS = TIME_UNITS.h;
const DAY_MS = TIME_UNITS.d;

// A length of time in the largest unit that says it in a whole number:
// "3 days", "36 hours", "90 minutes".
export const durationText = ({ t }: I18n, ms: number): string => {
    if (ms % DAY_MS === 0) return t('invites.days', { count: ms / DAY_MS });
    if (ms % HOUR_MS === 0) return t('invites.hours', { count: ms / HOUR_MS });
    return t('invites.minutes', { count: Math.round(ms / MINUTE_MS) });
};

// How long an invite's access lasts, in the words of the form where it is one
// of the offered choices ("24 hours", not "1 day").
const accessWords = (i: I18n, ms: number): string => {
    const offered = ACCESS_DURATIONS.find((c) => c.meaning === ms);
    return offered ? choiceText(i, offered.value) : durationText(i, ms);
};

const idleWords = (i: I18n, idle: Idle): string =>
    idle === 'default' ? i.t('invites.idleDefault') : idle === 'none' ? i.t('invites.idleNone') : durationText(i, idle);

// What the form holds: empty and at its defaults when it is first shown, what
// was entered when it comes back with something to put right.
export interface FormValues {
    label: string;
    redeem: string;
    redeemAmount: string;
    redeemUnit: string;
    access: string;
    accessAmount: string;
    accessUnit: string;
    idle: string;
    idleAmount: string;
    idleUnit: string;
}

const EMPTY_FORM: FormValues = {
    label: '',
    redeem: DEFAULT_REDEEM_WINDOW,
    redeemAmount: '',
    redeemUnit: DEFAULT_UNIT,
    access: DEFAULT_ACCESS_DURATION,
    accessAmount: '',
    accessUnit: DEFAULT_UNIT,
    idle: DEFAULT_IDLE,
    idleAmount: '',
    idleUnit: DEFAULT_UNIT,
};

const UNIT_KEYS = { m: 'invites.unit.minutes', h: 'invites.unit.hours', d: 'invites.unit.days' } as const;
const fieldLabel = ({ t }: I18n, field: TimeField): string =>
    t(field === 'redeem' ? 'invites.linkWorksFor' : field === 'access' ? 'invites.accessLasts' : 'common.idleTimeout');

// One of the three times: the offered choices and "Custom…", and under them a
// number and its unit for the custom one. Without scripts the two are always
// there, with a note on when they count; the script shows them only while
// "Custom…" is chosen (static/admin.js). The server reads them only then.
const timeField = (
    i: I18n,
    field: TimeField,
    choices: readonly Choice<unknown>[],
    selected: string,
    amount: string,
    unit: string,
): Safe => {
    const { t } = i;
    const name = fieldLabel(i, field);
    const { min, max } = CUSTOM_BOUNDS[field];
    return h`<label>${name} <select name="${field}" data-custom-time>${options(i, choices, selected)}</select></label>
<div class="custom-time" data-custom-for="${field}"><input type="number" name="${field}_amount" min="1" max="${max / MINUTE_MS}" step="1" inputmode="numeric" value="${amount}" data-min-ms="${min}" data-max-ms="${max}" aria-label="${t('invites.customAmount', { field: name })}"> <select name="${field}_unit" aria-label="${t('invites.customUnit', { field: name })}">${(['m', 'h', 'd'] as const).map((u) => h`<option value="${u}"${selectedMark(u === unit)}>${t(UNIT_KEYS[u])}</option>`)}</select> <span class="note custom-hint">${t('invites.customHint')}</span></div>`;
};

// the token field of every form, then the rest
export const hiddenFields = (ctx: AdminContext, fields: Record<string, string>): Safe[] =>
    [['token', ctx.csrfToken], ...Object.entries(fields)].map(
        ([name, value]) => h`<input type="hidden" name="${name ?? ''}" value="${value ?? ''}">`,
    );

const statusText = (i: I18n, invite: Invite, status: ReturnType<typeof inviteStatus>): string => {
    const { t } = i;
    const time = (at: number | undefined) => i.dateTime(at ?? 0);
    const ip = invite.boundIp ?? '';
    switch (status) {
        case 'pending':
            return t('invites.pendingUntil', { time: time(invite.redeemBy) });
        case 'active':
            return t('invites.redeemedActive', {
                ip,
                at: time(invite.redeemedAt),
                ends: time(invite.accessEndsAt),
            });
        case 'ended':
            return t('invites.redeemedEnded', { ip, at: time(invite.redeemedAt) });
        case 'revoked':
            return t('invites.revokedAt', { time: time(invite.revokedAt) });
        case 'expired':
            return invite.redeemedAt === undefined
                ? t('invites.expiredUnused', { time: time(invite.redeemBy) })
                : t('invites.redeemedExpired', {
                      ip,
                      at: time(invite.redeemedAt),
                      ends: time(invite.accessEndsAt),
                  });
    }
};

export const NEW_ROUTE = '/admin/invites/new';
// The Invites page with one site's section open.
export const invitesHref = (site?: string): string =>
    site === undefined ? '/admin/invites' : `/admin/invites?service=${encodeURIComponent(site)}`;
const newHref = (site: string): string => `${NEW_ROUTE}?service=${encodeURIComponent(site)}`;
// Site names hold only letters and digits, so they are safe in an id.
const dialogId = (site: string): string => `new-invite-${site}`;

// The form that makes an invite, and under it what happens next. It is on a
// page of its own (NEW_ROUTE), and in a dialog on the pages that list invites;
// both post to CREATE_ROUTE with the token of the forms. `cancel` is where
// "Cancel" leads; in a dialog the script closes the dialog instead.
const inviteForm = (
    ctx: AdminContext,
    i: I18n,
    name: string,
    cancel: string,
    values: FormValues = EMPTY_FORM,
    error?: string,
): Safe => {
    const { t } = i;
    return h`<form method="post" action="${CREATE_ROUTE}" class="invite-form">
${hiddenFields(ctx, { site: name })}
${error === undefined ? '' : h`<p class="error form-error" role="alert">${error}</p>`}
<label>${t('col.label')} <input type="text" name="label" required maxlength="64" placeholder="${t('invites.placeholder')}" value="${values.label}"></label>
${timeField(i, 'redeem', REDEEM_WINDOWS, values.redeem, values.redeemAmount, values.redeemUnit)}
${timeField(i, 'access', ACCESS_DURATIONS, values.access, values.accessAmount, values.accessUnit)}
${timeField(i, 'idle', IDLE_TIMEOUTS, values.idle, values.idleAmount, values.idleUnit)}
<p class="note invite-hint">${t('invites.hint')}${ctx.policyProvider.lookup?.(name)?.publicUrl === undefined ? h` ${i.h('invites.hintPublicUrl')}` : ''}</p>
<div class="form-actions"><button type="submit" class="create primary">${t('invites.create')}</button> <a class="button" href="${cancel}" data-dialog-close>${t('status.reset.cancel')}</a></div>
</form>`;
};

// "Create invite": a link to the page of the form, which is all there is
// without scripts. With them the script opens the dialog beside it instead
// (static/admin.js), which holds the same form.
const createInvite = (ctx: AdminContext, i: I18n, name: string, cancel: string): Safe => {
    const { t } = i;
    const id = dialogId(name);
    const title = t('invites.new.title', { site: name });
    return h`<a class="button primary create-invite" href="${newHref(name)}" data-dialog="${id}" aria-label="${title}">${t('invites.create')}</a>
<dialog class="modal" id="${id}" aria-labelledby="${id}-title"><h2 id="${id}-title">${i.h('invites.new.title', { site: name })}</h2>${inviteForm(ctx, i, name, cancel)}</dialog>`;
};

const relinkHref = (id: string): string => `${RELINK_ROUTE}?invite=${encodeURIComponent(id)}`;

// "Create a new link?": what it costs, which invite it is, and the button that
// does it. It is in a dialog beside each pending invite, and on a page of its
// own (RELINK_ROUTE) for when there is no script to open the dialog.
const relinkConfirm = (ctx: AdminContext, i: I18n, invite: Invite, cancel: string): Safe => {
    const { t } = i;
    return h`<div class="callout warn"><p>${t('invites.newLink.warning')}</p></div>
<p class="relink-facts">${t('invites.newLink.facts', { label: invite.label, site: invite.site, until: i.dateTime(invite.redeemBy), duration: accessWords(i, invite.accessMs), idle: idleWords(i, invite.idle) })}</p>
<form method="post" action="${RELINK_ROUTE}" class="relink-form">${hiddenFields(ctx, { invite: invite.id })}<div class="form-actions"><button type="submit" class="primary relink-confirm">${t('invites.newLink.confirm')}</button> <a class="button" href="${cancel}" data-dialog-close>${t('status.reset.cancel')}</a></div></form>`;
};

// "New link", for an invite that nobody has opened yet: a link to the page
// that asks, and the dialog that asks the same for the script to open.
const relinkAction = (ctx: AdminContext, i: I18n, invite: Invite, here: string): Safe => {
    const { t } = i;
    const id = `relink-${invite.id}`;
    const title = t('invites.newLink.title', { label: invite.label });
    return h`<a class="button relink" href="${relinkHref(invite.id)}" data-dialog="${id}" aria-label="${title}">${t('invites.newLink')}</a><dialog class="modal" id="${id}" aria-labelledby="${id}-title"><h2 id="${id}-title">${title}</h2>${relinkConfirm(ctx, i, invite, here)}</dialog> `;
};

// The list of one site's invites. `here` is where the revoke form returns to.
const inviteList = (ctx: AdminContext, i: I18n, invites: readonly Invite[], here: string): Safe => {
    const { t } = i;
    const nowMs = ctx.now();
    return invites.length === 0
        ? h`<p class="note">${t('invites.none')}</p>`
        : h`<div class="table-wrap"><table class="invite-list cards">
<thead><tr><th scope="col">${t('col.label')}</th><th scope="col">${t('col.status')}</th><th scope="col">${t('col.created')}</th><th scope="col"><span class="visually-hidden">${t('col.actions')}</span></th></tr></thead>
<tbody>${invites.map((invite) => {
              const status = inviteStatus(invite, nowMs, ctx.store);
              return h`<tr id="${inviteAnchor(invite.id)}" data-invite="${invite.id}">
<td data-label="${t('col.label')}">${invite.label}</td>
<td data-label="${t('col.status')}"><span class="badge st-${status}">${t(`invites.badge.${status}`)}</span> <span class="detail">${statusText(i, invite, status)}</span></td>
<td data-label="${t('col.created')}">${i.dateTime(invite.createdAt)}</td>
<td class="actions">${status === 'pending' ? relinkAction(ctx, i, invite, here) : ''}${
                  isLive(status)
                      ? h`<form method="post" action="${REVOKE_ROUTE}">${hiddenFields(ctx, { id: invite.id, next: here })}<button type="submit" class="revoke danger" data-confirm="${t('invites.confirmRevoke')}" title="${t('invites.revokeTitle')}">${t('invites.revoke')}</button></form>`
                      : ''
              }</td></tr>`;
          })}</tbody></table></div>`;
};

const persistenceNote = (ctx: AdminContext, { t }: I18n): Safe =>
    !ctx.invites
        ? h`<p class="note">${t('invites.unavailable')}</p>`
        : ctx.persistent
          ? h``
          : h`<p class="note warn">${t('invites.memoryOnly')}</p>`;

// How many of a site's invites are waiting and how many are in use, for the
// closed section: the two words of the badges, each with its number.
const liveCounts = (ctx: AdminContext, { t }: I18n, invites: readonly Invite[]): Safe => {
    const nowMs = ctx.now();
    const count = (wanted: string): number =>
        invites.filter((invite) => inviteStatus(invite, nowMs, ctx.store) === wanted).length;
    return h`<span class="tally" data-count="pending">${t('invites.badge.pending')} <strong>${count('pending')}</strong></span><span class="tally" data-count="active">${t('invites.badge.active')} <strong>${count('active')}</strong></span>`;
};

// The Invites page: a section for every site, closed until it is asked for.
// `target` is the site whose section the address names ("?service=").
export const invitesPage = (ctx: AdminContext, i: I18n, target?: string): Safe => {
    if (!ctx.invites) return persistenceNote(ctx, i);
    ctx.invites.purge();
    const sites = inviteSites(ctx);
    const names = sites.map((site) => site.name);
    return h`${persistenceNote(ctx, i)}
${sites.map(({ name, withKeys }) => {
    const invites = ctx.invites?.forSite(name) ?? [];
    const here = invitesHref(name);
    return fold({
        id: `inv-${name}`,
        kind: 'card invites',
        site: name,
        open: foldOpen(name, names, target),
        title: i.h('common.siteQuoted', { name }),
        ...(withKeys ? { state: liveCounts(ctx, i, invites) } : {}),
        body: withKeys
            ? h`<div class="invite-new">${createInvite(ctx, i, name, here)}</div>${inviteList(ctx, i, invites, here)}`
            : h`<p class="note">${i.t('invites.noKeys')}</p>`,
    });
})}`;
};

// The invites of one site, for its page.
export const siteInvitesSection = (ctx: AdminContext, i: I18n, name: string): Safe => {
    const known = inviteSites(ctx).find((site) => site.name === name);
    const here = `/admin/services/${encodeURIComponent(name)}`;
    const usable = ctx.invites !== undefined && known !== undefined;
    return h`<section class="card invites" aria-labelledby="invites-title"><div class="card-head"><h2 id="invites-title">${i.t('nav.invites')}</h2>${usable && known.withKeys ? h`<div class="invite-new">${createInvite(ctx, i, name, here)}</div>` : ''}</div>${persistenceNote(ctx, i)}${
        !usable
            ? ''
            : known.withKeys
              ? inviteList(ctx, i, ctx.invites?.forSite(name) ?? [], here)
              : h`<p class="note">${i.t('invites.noKeys')}</p>`
    }</section>`;
};

// One request to an invite route, and the language its answer is in.
interface Call {
    ctx: AdminContext;
    req: IncomingMessage;
    res: AppResponse;
    i: I18n;
}

const callOf = (ctx: AdminContext, req: IncomingMessage, res: AppResponse): Call => ({
    ctx,
    req,
    res,
    i: languageOf(req, ctx),
});

const page = ({ ctx, req, res, i }: Call, status: number, title: string, body: Safe, heading?: Safe) => {
    sendPage(res, {
        title,
        section: 'invites',
        here: '/admin/invites',
        body,
        csrfToken: ctx.csrfToken,
        theme: themeOf(req, ctx),
        automaticLanguage: chosenLocale(req, ctx) === undefined,
        attention: attentionOf(ctx),
        i,
        status,
        ...(heading === undefined ? {} : { heading }),
    });
};

// Says no on a page of its own. `message` is asked twice: once for the page,
// in its language, and once for the log, which is always in English.
const refuse = (call: Call, status: number, message: (i: I18n) => string): void => {
    const { t } = call.i;
    call.res.locals.logger.warn(message(i18n(DEFAULT_LOCALE)));
    page(
        call,
        status,
        t('nav.invites'),
        h`<p class="error" role="alert">${message(call.i)}</p><p><a href="/admin/invites">${t('invites.back')}</a></p>`,
    );
};

// Both routes: POST only, and only with the CSRF token that the admin page
// embeds in its forms. The token travels in the body, never in the URL.
const guard = async (call: Call): Promise<URLSearchParams | null> => {
    const { ctx, req, res } = call;
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        refuse(call, 405, ({ t }) => t('invites.error.method', { method: req.method ?? '' }));
        return null;
    }
    if (!ctx.invites) {
        refuse(call, 403, ({ t }) => t('invites.error.unavailable'));
        return null;
    }
    const form = await readForm(req);
    if (!form) {
        refuse(call, 413, ({ t }) => t('invites.error.body'));
        return null;
    }
    if (!ctx.isValidToken(form.get('token') ?? '')) {
        refuse(call, 403, ({ t }) => t('invites.error.token'));
        return null;
    }
    return form;
};

const choice = <T>(choices: readonly Choice<T>[], given: string | null): Choice<T> | undefined =>
    choices.find((c) => c.value === given);

// What the form sent, as it was sent: to show it again beside what is wrong with it.
const formValues = (form: URLSearchParams): FormValues => {
    const field = (name: string, fallback: string): string => form.get(name) ?? fallback;
    return {
        label: field('label', ''),
        redeem: field('redeem', DEFAULT_REDEEM_WINDOW),
        redeemAmount: field('redeem_amount', ''),
        redeemUnit: field('redeem_unit', DEFAULT_UNIT),
        access: field('access', DEFAULT_ACCESS_DURATION),
        accessAmount: field('access_amount', ''),
        accessUnit: field('access_unit', DEFAULT_UNIT),
        idle: field('idle', DEFAULT_IDLE),
        idleAmount: field('idle_amount', ''),
        idleUnit: field('idle_unit', DEFAULT_UNIT),
    };
};

// One of the three times of the form: an offered choice, or a custom one, whose
// number and unit are read only when the choice says "custom". The client is
// not trusted with any of it. What is wrong comes back as a message to word.
type Wording = (i: I18n) => string;
const timeOf = <T>(
    form: URLSearchParams,
    field: TimeField,
    choices: readonly Choice<T>[],
): { meaning: T | number; custom: boolean } | { error: Wording } => {
    const given = form.get(field);
    if (given !== CUSTOM) {
        const offered = choice(choices, given);
        return offered ? { meaning: offered.meaning, custom: false } : { error: (say) => say.t('invites.error.times') };
    }
    const custom = customTime(field, form.get(`${field}_amount`) ?? '', form.get(`${field}_unit`) ?? '');
    if ('ms' in custom) return { meaning: custom.ms, custom: true };
    const { min, max } = CUSTOM_BOUNDS[field];
    switch (custom.error) {
        case 'whole':
            return { error: (say) => say.t('invites.error.customWhole', { field: fieldLabel(say, field) }) };
        case 'unit':
            return { error: (say) => say.t('invites.error.times') };
        case 'range':
            return {
                error: (say) =>
                    say.t('invites.error.customRange', {
                        field: fieldLabel(say, field),
                        min: durationText(say, min),
                        max: durationText(say, max),
                    }),
            };
    }
};

// The form again, with what was entered and what is wrong with it. The log
// line is in English, as every log line is.
const formAgain = (call: Call, site: string, form: URLSearchParams, message: Wording): void => {
    const { ctx, i } = call;
    call.res.locals.logger.warn(message(i18n(DEFAULT_LOCALE)));
    page(
        call,
        400,
        i.t('invites.create'),
        h`<section class="card invites invite-page">${inviteForm(ctx, i, site, invitesHref(site), formValues(form), message(i))}</section>`,
        i.h('invites.new.title', { site }),
    );
};

export const adminInviteCreate =
    (ctx: AdminContext): AppHandler =>
    async (req, res) => {
        const { logger, alerts, whitelistStore } = res.locals;
        logger.addMeta('ADMIN', 'INVITE_CREATE');
        const call = callOf(ctx, req, res);
        const { i } = call;
        const { t } = i;
        const form = await guard(call);
        const { invites } = ctx;
        if (!form || !invites) return;

        const site = form.get('site') ?? '';
        const known = inviteSites(ctx).find((s) => s.name === site);
        if (!known?.withKeys) {
            refuse(call, 400, (say) => say.t('invites.error.noKeys'));
            return;
        }
        const checked = checkLabel(form.get('label') ?? '');
        if ('error' in checked) {
            const { error } = checked;
            formAgain(call, site, form, (say) =>
                error === 'long'
                    ? say.t('invites.error.labelLong', { max: MAX_LABEL_LENGTH })
                    : say.t(error === 'required' ? 'invites.error.labelRequired' : 'invites.error.labelControl'),
            );
            return;
        }
        const redeem = timeOf(form, 'redeem', REDEEM_WINDOWS);
        const access = timeOf(form, 'access', ACCESS_DURATIONS);
        const idle = timeOf(form, 'idle', IDLE_TIMEOUTS);
        const wrong = [redeem, access, idle].find((time) => 'error' in time);
        if (wrong && 'error' in wrong) {
            formAgain(call, site, form, wrong.error);
            return;
        }
        if ('error' in redeem || 'error' in access || 'error' in idle) return;
        // An idle timeout longer than the access can never end anything: a custom
        // one that is, is a slip of the hand, so it is sent back. The offered
        // choices stay as they were, whatever they are paired with.
        const idleMs = idle.meaning;
        const accessMs = access.meaning;
        // an offered choice is called what the form calls it ("24 hours", not "1 day")
        const accessText = (say: I18n): string =>
            access.custom ? durationText(say, accessMs) : choiceText(say, form.get('access') ?? '');
        if (idle.custom && typeof idleMs === 'number' && idleMs > accessMs) {
            formAgain(call, site, form, (say) =>
                say.t('invites.error.idleLonger', {
                    idle: durationText(say, idleMs),
                    access: accessText(say),
                }),
            );
            return;
        }
        // The script of the dialog asks first whether the form is in order, so
        // that it can show what is wrong without leaving the dialog. It is: say
        // so, and make nothing.
        if (form.get('check') === '1') {
            res.statusCode = 204;
            res.end();
            return;
        }
        invites.purge();
        if (invites.liveCount(site, whitelistStore) >= MAX_LIVE_INVITES) {
            refuse(call, 409, (say) => say.t('invites.error.limit', { site, max: MAX_LIVE_INVITES }));
            return;
        }

        const { invite, token } = invites.create({
            site,
            label: checked.label,
            redeemMs: redeem.meaning,
            accessMs,
            idle: idleMs,
        });
        // the token is on its way to the page and nowhere else; hide it in any line of this request
        logger.addScrubString(token);
        logger.addMeta('site', site);
        logger.addMeta('invite', invite.label, true);
        logger.info('Invite created.');
        alerts.inviteCreated({ site, label: invite.label, redeemBy: invite.redeemBy });

        linkPage(call, invite, token, t('invites.created.title'), accessText(i));
    };

// The page that shows an invite's link, once: after the invite is made, and
// after it is given a new link. The token is in this page and nowhere else.
const linkPage = (call: Call, invite: Invite, token: string, title: string, duration: string, saved = true): void => {
    const { ctx, i } = call;
    const { t } = i;
    const { site } = invite;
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
              ? h`<figure class="qr-frame">${qrSvg(qr, t('invites.created.qrLabel'))}<figcaption>${t('invites.created.qrCaption')}</figcaption></figure>`
              : h`<p class="note" id="qr-refused">${t('invites.created.qrRefused', { max: MAX_QR_BYTES })}</p>`;
    page(
        call,
        saved ? 200 : 500,
        title,
        h`${saved ? '' : h`<p class="error" role="alert">${t('unsaved.relink')}</p>`}
<p>${t('invites.created.body', { label: invite.label, site, until: i.dateTime(invite.redeemBy), duration })}</p>
<p class="warn">${i.h('invites.created.once')}</p>
<p class="linkbox"><code id="invite-link">${link}</code> <button type="button" id="copy-link" class="js-only primary" data-copy="invite-link">${t('common.copy')}</button></p>
${qrBlock}
${publicUrl === undefined ? h`<p class="note">${i.h('invites.created.noPublicUrl')}</p>` : ''}
<p><a href="${invitesHref(site)}">${t('invites.back')}</a></p>`,
    );
};

// A new link for an invite that nobody has opened yet, for when the first one
// went astray or to the wrong person. GET asks whether to (it changes nothing:
// where "New link" leads without scripts); POST does it, and answers with the
// page that shows the link once.
//
// The token of an invite is never kept, so the old link cannot be shown again;
// what can be done is to make another. The invite stays the one it was: label,
// times and the deadline for opening it. The deadline is not moved, because a
// new link is a replacement and not an extension: an invite the admin meant to
// be gone by Friday is still gone by Friday. For more time, make a new invite.
//
// No alert is sent. invite_created told the owner that a way in to the service
// was handed out; a new link hands out nothing more (the same single use, the
// same times, and the old link dies), so there is nothing new to be told. It is
// in the activity feed and the log.
export const adminInviteRelink =
    (ctx: AdminContext): AppHandler =>
    async (req, res) => {
        const { logger, whitelistStore } = res.locals;
        logger.addMeta('ADMIN', 'INVITE_RELINK');
        const call = callOf(ctx, req, res);
        const { i } = call;
        const asking = req.method === 'GET' || req.method === 'HEAD';
        if (asking && !ctx.invites) {
            refuse(call, 403, ({ t }) => t('invites.error.unavailable'));
            return;
        }
        const form = asking ? res.locals.url.searchParams : await guard(call);
        const { invites } = ctx;
        if (!form || !invites) return;

        const invite = invites.get(form.get('invite') ?? '');
        if (!invite) {
            refuse(call, 404, ({ t }) => t('invites.error.noSuch'));
            return;
        }
        if (inviteStatus(invite, ctx.now(), whitelistStore) !== 'pending') {
            refuse(call, 409, ({ t }) => t('invites.error.notPending'));
            return;
        }
        if (asking) {
            page(
                call,
                200,
                i.t('invites.newLink'),
                h`<section class="card invites invite-page">${relinkConfirm(ctx, i, invite, invitesHref(invite.site))}</section>`,
                h`${i.t('invites.newLink.title', { label: invite.label })}`,
            );
            return;
        }

        const token = invites.relink(invite);
        // the token is on its way to the page and nowhere else; hide it in any line of this request
        logger.addScrubString(token);
        logger.addMeta('site', invite.site);
        logger.addMeta('invite', invite.label, true);
        logger.info('Invite given a new link; the old one no longer works.');
        ctx.activity.add({ kind: 'invite_relinked', site: invite.site, label: invite.label });
        // saved before the link is shown: after a restart that lost it, the
        // old link would work again and this one would not
        const saved = ctx.persistence.saveNow();
        if (!saved) logger.error('The new link could not be saved: a restart would bring the old one back.');
        linkPage(call, invite, token, i.t('invites.relinked.title'), accessWords(i, invite.accessMs), saved);
    };

// The form that makes an invite, on a page of its own: where "Create invite"
// leads without scripts. It changes nothing; the form posts to CREATE_ROUTE.
export const inviteNewPage =
    (ctx: AdminContext): AppHandler =>
    (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'INVITE_NEW');
        const call = callOf(ctx, req, res);
        const { t } = call.i;
        if (!ctx.invites) {
            refuse(call, 403, (say) => say.t('invites.error.unavailable'));
            return;
        }
        const site = serviceParam(res.locals.url) ?? '';
        if (!inviteSites(ctx).find((known) => known.name === site)?.withKeys) {
            refuse(call, 400, (say) => say.t('invites.error.noKeys'));
            return;
        }
        ctx.invites.purge();
        page(
            call,
            200,
            t('invites.create'),
            h`<section class="card invites invite-page">${inviteForm(ctx, call.i, site, invitesHref(site))}</section>`,
            call.i.h('invites.new.title', { site }),
        );
    };

export const adminInviteRevoke =
    (ctx: AdminContext): AppHandler =>
    async (req, res) => {
        const { logger, whitelistStore } = res.locals;
        logger.addMeta('ADMIN', 'INVITE_REVOKE');
        const call = callOf(ctx, req, res);
        const form = await guard(call);
        const { invites } = ctx;
        if (!form || !invites) return;

        const invite = invites.get(form.get('id') ?? '');
        if (!invite) {
            refuse(call, 404, ({ t }) => t('invites.error.noSuch'));
            return;
        }
        const nowMs = ctx.now();
        if (!isLive(inviteStatus(invite, nowMs, whitelistStore))) {
            refuse(call, 409, ({ t }) => t('invites.error.notLive'));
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

        const next = safeNext(form.get('next'), invitesHref(invite.site));
        // saved before the answer: a revoked link that a restart brings back is not revoked
        if (!ctx.persistence.saveNow()) {
            logger.error('The revoke could not be saved: it has taken effect, but a restart would undo it.');
            sendUnsaved(ctx, req, res, 'invites', next);
            return;
        }
        res.statusCode = 303;
        res.setHeader('Location', next);
        res.end();
    };
