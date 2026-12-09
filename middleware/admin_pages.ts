import { attentionOf } from '../lib/status.ts';
import type { IncomingMessage } from 'node:http';
import type { ActivityEvent } from '../lib/activity.ts';
import { isoTime } from '../lib/admin_format.ts';
import {
    arrow,
    bar,
    direction,
    directionKey,
    downUp,
    languageOf,
    live,
    liveChoice,
    address,
    sendPage,
    serviceParam,
    sparkline,
    targetSite,
    themeOf,
    chosenLocale,
    who,
} from '../lib/admin_html.ts';
import type { Section } from '../lib/admin_html.ts';
import {
    MAP_EXPANDED_HREF,
    inviteHref,
    keyAnchor,
    keyHref,
    networkMap,
    siteHref,
    visitorHref,
} from '../lib/admin_map.ts';
import { buildSnapshot, liveId, siteByName } from '../lib/admin_model.ts';
import type { AdminContext, KeyView, SiteView, Snapshot, VisitorView } from '../lib/admin_model.ts';
import type { AppHandler, AppResponse } from '../lib/context.ts';
import { h } from '../lib/html.ts';
import type { Safe } from '../lib/html.ts';
import type { I18n } from '../lib/i18n.ts';
import { hiddenFields, inviteSites, invitesHref, invitesPage, siteInvitesSection } from './admin_invites.ts';
import { lastRequest, setupPointer } from './admin_setup.ts';

// The read-only admin pages. Each handler takes a snapshot of the live state
// (lib/admin_model.ts), turns it into markup with the escaping `h` builder
// and sends it. Nothing here changes any state. The words come from
// lib/i18n.ts, in the language of the request.

const DELETE_ROUTE = '/admin/delete';

interface Frame {
    ctx: AdminContext;
    req: IncomingMessage;
    res: AppResponse;
    i: I18n;
    snapshot: Snapshot;
}

const send = (
    frame: Frame,
    section: Section,
    title: string,
    here: string,
    body: Safe,
    status = 200,
    withRev = true,
    head: { heading?: Safe; crumbs?: Safe } = {},
): void => {
    sendPage(frame.res, {
        title,
        section,
        here,
        body,
        csrfToken: frame.ctx.csrfToken,
        theme: themeOf(frame.req, frame.ctx),
        automaticLanguage: chosenLocale(frame.req, frame.ctx) === undefined,
        attention: attentionOf(frame.ctx),
        i: frame.i,
        status,
        ...head,
        ...(withRev
            ? {
                  live: {
                      rev: frame.snapshot.rev,
                      now: frame.snapshot.now,
                      stored: liveChoice(frame.ctx),
                  },
              }
            : {}),
    });
};

// the label of whoever logged in last, and under it, smaller, when
const latestLogin = (i: I18n, site: SiteView, nowMs: number): Safe =>
    site.lastLogin
        ? h`<span class="who-line">${site.lastLogin.who}</span><time class="when" data-login datetime="${isoTime(site.lastLogin.at)}" title="${i.dateTime(site.lastLogin.at)}">${i.ago(site.lastLogin.at, nowMs)}</time>`
        : h`${i.t('stat.noneYet')}`;

const stat = (label: string, value: Safe): Safe => h`<div><dt>${label}</dt><dd>${value}</dd></div>`;

// The "Data" heading of a table: it names the two directions when both are shown.
const dataHeading = (i: I18n, snapshot: Snapshot): Safe =>
    h`<th scope="col">${i.t('col.data')}${snapshot.uploadOn ? directionKey(i) : ''}</th>`;

// One amount of data that the live refresh keeps up to date, or the pair
// (down, then up) when uploads are counted. `down` and `up` are live ids.
const liveData = (i: I18n, snapshot: Snapshot, down: string, up: string, stacked = false): Safe =>
    snapshot.uploadOn
        ? downUp(i, live(snapshot.values, down), live(snapshot.values, up), stacked)
        : live(snapshot.values, down);

const charts = (i: I18n, snapshot: Snapshot, site: SiteView): Safe => {
    const { t } = i;
    const describeRequests = (value: number): string => t('chart.requests', { count: value });
    const describeDown = (value: number): string => t('chart.sent', { amount: i.bytes(value) });
    const describeUp = (value: number): string => t('chart.received', { amount: i.bytes(value) });
    const requests = h`<figure class="chart"><figcaption>${t('chart.requests24h')}</figcaption>${sparkline(i, liveId.chart(site.name, 'requests'), site.requestsChart, describeRequests, 'requests')}</figure>`;
    const bytes = !snapshot.trafficOn
        ? ''
        : snapshot.uploadOn
          ? h`<figure class="chart"><figcaption>${arrow('down')}${t('chart.dataDown24h')}</figcaption>${sparkline(i, liveId.chart(site.name, 'bytes'), site.bytesChart, describeDown, 'bytes')}</figure>`
          : h`<figure class="chart"><figcaption>${t('chart.data24h')}</figcaption>${sparkline(i, liveId.chart(site.name, 'bytes'), site.bytesChart, i.bytes, 'bytes')}</figure>`;
    const up = snapshot.uploadOn
        ? h`<figure class="chart"><figcaption>${arrow('up')}${t('chart.dataUp24h')}</figcaption>${sparkline(i, liveId.chart(site.name, 'up'), site.upChart, describeUp, 'bytes up')}</figure>`
        : '';
    return h`${requests}${bytes}${up}`;
};

const notFound = (frame: Frame, section: Section, what: string, back: string, backText: string): void => {
    const title = frame.i.t('notFound.title');
    send(
        frame,
        section,
        title,
        '/admin/',
        h`<p class="note">${what}</p><p><a href="${back}">${backText}</a></p>`,
        404,
        false,
    );
};

const frameOf = (ctx: AdminContext, req: IncomingMessage, res: AppResponse): Frame => {
    const i = languageOf(req, ctx);
    return { ctx, req, res, i, snapshot: buildSnapshot(ctx, i) };
};

// ---- overview ----

const siteCard = (i: I18n, snapshot: Snapshot, site: SiteView): Safe => {
    const { t } = i;
    const { values } = snapshot;
    return h`<article class="card site-card">
<h2><a href="${siteHref(site.name)}">${site.name}</a></h2>
<dl class="stats">
${stat(t('stat.visitorsNow'), live(values, liveId.site(site.name, 'visitors')))}
${
    snapshot.trafficOn
        ? stat(
              t('stat.dataToday'),
              liveData(i, snapshot, liveId.site(site.name, 'data-today'), liveId.site(site.name, 'up-today'), true),
          )
        : stat(t('stat.requestsToday'), live(values, liveId.site(site.name, 'requests-today')))
}
${stat(t('stat.pendingInvites'), snapshot.invitesAvailable ? live(values, liveId.site(site.name, 'pending')) : h`${t('stat.notAvailable')}`)}
${stat(t('stat.latestLogin'), latestLogin(i, site, snapshot.now))}
</dl>
<div class="card-charts">${charts(i, snapshot, site)}</div>
</article>`;
};

export const overviewPage =
    (ctx: AdminContext): AppHandler =>
    (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'OVERVIEW');
        const frame = frameOf(ctx, req, res);
        const { snapshot, i } = frame;
        const { t } = i;
        const visitors = snapshot.sites.reduce((sum, site) => sum + site.visitors.length, 0);
        // "?map=all" draws the idle visitors of a busy map one by one; the page
        // keeps that address, so the forms of the header and the Live view come back to it
        const expanded = res.locals.url.searchParams.get('map') === 'all';
        const lead = t('overview.lead', {
            visitors: t('overview.lead.visitors', { count: visitors }),
            sites: t('overview.lead.sites', { count: snapshot.sites.length }),
        });
        send(
            frame,
            'overview',
            t('nav.overview'),
            expanded ? MAP_EXPANDED_HREF : '/admin/',
            h`${
                snapshot.sites.length === 0
                    ? h`<p class="note card">${t('overview.empty')}</p>`
                    : h`<p class="lead help">${lead}</p>
${networkMap(i, snapshot, expanded)}
<div class="grid">${snapshot.sites.map((site) => siteCard(i, snapshot, site))}</div>`
            }`,
        );
        res.locals.logger.info('Viewed the overview.');
    };

// ---- sites ----

export const sitesPage =
    (ctx: AdminContext): AppHandler =>
    (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'SITES');
        const frame = frameOf(ctx, req, res);
        const { snapshot, i } = frame;
        const { t } = i;
        const { values } = snapshot;
        const columns = [
            t('col.site'),
            t('stat.visitorsNow'),
            t('col.keys'),
            t('stat.pendingInvites'),
            t('stat.latestLogin'),
            t('col.lastProxyRequest'),
        ] as const;
        send(
            frame,
            'sites',
            t('nav.sites'),
            '/admin/services',
            h`${
                snapshot.sites.length === 0
                    ? h`<p class="note card">${t('sites.empty')}</p>`
                    : h`<div class="table-wrap"><table class="sites even cards">
<thead><tr>${columns.map((column) => h`<th scope="col">${column}</th>`)}</tr></thead>
<tbody>${snapshot.sites.map(
                          (site) => h`<tr>
<td data-label="${columns[0]}"><a href="${siteHref(site.name)}">${site.name}</a></td>
<td data-label="${columns[1]}">${live(values, liveId.site(site.name, 'visitors'))}</td>
<td data-label="${columns[2]}">${site.policy ? site.keys.length : t('common.unknown')}</td>
<td data-label="${columns[3]}">${snapshot.invitesAvailable ? live(values, liveId.site(site.name, 'pending')) : '-'}</td>
<td class="two" data-label="${columns[4]}"><span class="stack">${latestLogin(i, site, snapshot.now)}</span></td>
<td class="two" data-label="${columns[5]}"><span class="stack">${lastRequest(ctx, i, site.name, snapshot.now, true)}</span></td>
</tr>`,
                      )}</tbody></table></div>`
            }`,
        );
    };

// A POST form with a button that removes one address (`fields` has `whitelist`
// and `ip`), or everyone on a site (`site` and `ip` = "all"). `name` is what
// the button is called when its label alone does not say what it removes.
const kickForm = (
    ctx: AdminContext,
    fields: Record<string, string>,
    next: string,
    label: string,
    name: string,
    confirm: string,
): Safe =>
    h`<form method="post" action="${DELETE_ROUTE}">${hiddenFields(ctx, { ...fields, next })}<button type="submit" class="danger kick" data-confirm="${confirm}" aria-label="${name}">${label}</button></form>`;

const kickOne = (ctx: AdminContext, { t }: I18n, visitor: VisitorView, next: string): Safe =>
    kickForm(
        ctx,
        { whitelist: visitor.store, ip: visitor.ip },
        next,
        t('site.kick'),
        t('site.kickIp', { ip: visitor.ip }),
        t('site.confirmKick', { ip: visitor.ip }),
    );

const expiryNote = (i: I18n, visitor: VisitorView): Safe => {
    if (visitor.keyLeft === undefined) return h``;
    const text =
        visitor.keyLeft <= 0 ? i.t('site.keyExpired') : i.t('site.keyEndsIn', { time: i.interval(visitor.keyLeft) });
    return h`<span class="expiry ${visitor.keyLeft <= 0 ? 'bad' : 'warn'}" title="${text}">${text}</span>`;
};

// Where the key or the invite that let a visitor in is listed: the key's row
// on the Keys page, or the invite's row among the site's invites. Nothing when
// it is listed nowhere (a key that has left the config, or header mode).
const letInHref = (ctx: AdminContext, visitor: VisitorView): string | undefined => {
    const { inviteId } = visitor.entry;
    if (inviteId !== undefined) return ctx.invites?.get(inviteId) ? inviteHref(visitor.site, inviteId) : undefined;
    return visitor.keyIndex === undefined ? undefined : keyHref(visitor.site, visitor.keyIndex);
};

const visitorRow = (frame: Frame, site: SiteView, visitor: VisitorView, you: string): Safe => {
    const { ctx, i, snapshot } = frame;
    const { t } = i;
    const { values } = snapshot;
    const id = (field: string) => liveId.visitor(site.name, visitor.ip, field);
    return h`<tr data-ip="${visitor.ip}">
<td class="ip-cell" data-label="${t('col.ip')}">${address(i, visitor.ip, visitorHref(site.name, visitor.ip))}${visitor.ip === you ? h` <span class="badge you">${t('site.you')}</span>` : ''}</td>
<td class="two who-cell" data-label="${t('col.who')}"><span class="stack"><span class="line">${who(visitor.who, visitor.colour, undefined, letInHref(ctx, visitor))}</span>${visitor.keyLeft === undefined ? '' : h`<span class="line detail">${expiryNote(i, visitor)}</span>`}</span></td>
<td data-label="${t('col.country')}">${visitor.country || '-'}</td>
<td data-label="${t('col.signedIn')}"><time datetime="${isoTime(visitor.entry.createdAt)}">${i.stamp(visitor.entry.createdAt, snapshot.now)}</time></td>
<td data-label="${t('col.timeLeft')}">${live(values, id('fixed'))}</td>
<td data-label="${t('col.idleLeft')}">${live(values, id('idle'))}</td>
<td data-label="${t('col.lastSeen')}">${live(values, id('seen'))}</td>
${
    snapshot.trafficOn
        ? h`<td data-label="${t('col.requests')}">${live(values, id('requests'))}</td><td${snapshot.uploadOn ? h` class="two"` : ''} data-label="${t('col.data')}">${liveData(i, snapshot, id('data'), id('data-up'), true)}</td>`
        : ''
}
<td class="actions">${kickOne(ctx, i, visitor, siteHref(site.name))}</td>
</tr>`;
};

const byKeySection = (i: I18n, snapshot: Snapshot, site: SiteView): Safe => {
    const { t } = i;
    const useBytes = snapshot.trafficOn;
    const both = snapshot.uploadOn;
    // one scale for both directions, so that the two bars of a row can be compared
    const largest = Math.max(
        1,
        ...site.byKey.map((row) => (useBytes ? Math.max(row.bytes, both ? row.up : 0) : row.requests)),
        useBytes ? (site.unattributed?.bytes ?? 0) : 0,
        both ? (site.unattributed?.up ?? 0) : 0,
    );
    const row = (
        name: Safe,
        colour: Parameters<typeof bar>[1],
        amounts: { requests: number; bytes: number; up: number },
        active: Safe,
    ) => {
        const { requests, bytes, up } = amounts;
        const cell = both
            ? h`<span class="barpair"><span class="barcell">${direction(i, 'down')}${bar(bytes / largest, colour)}<span class="barvalue">${i.bytes(bytes)}</span></span><span class="barcell">${direction(i, 'up')}${bar(up / largest, colour, 'up')}<span class="barvalue up">${i.bytes(up)}</span></span></span>`
            : h`<span class="barcell">${bar((useBytes ? bytes : requests) / largest, colour)}<span class="barvalue">${useBytes ? i.bytes(bytes) : i.number(requests)}</span></span>`;
        return h`<tr><td data-label="${t('col.key')}">${name}</td>
<td data-label="${useBytes ? t('col.data') : t('col.requests')}">${cell}</td>
${useBytes ? h`<td data-label="${t('col.requests')}">${i.number(requests)}</td>` : ''}
<td data-label="${t('col.activeIps')}">${active}</td></tr>`;
    };
    const basis = both
        ? i.h('bykey.basisBoth', { down: arrow('down'), up: arrow('up') })
        : useBytes
          ? i.h('bykey.basisData')
          : i.h('bykey.basisRequests');
    return h`<section class="card" aria-labelledby="bykey-title"><h2 id="bykey-title">${t('bykey.title')}</h2>
<p class="note">${basis}</p>
${
    site.byKey.length === 0 && !site.unattributed
        ? h`<p class="note">${t('bykey.empty')}</p>`
        : h`<div class="table-wrap"><table class="by-key cards">
<thead><tr><th scope="col">${t('col.key')}</th>${useBytes ? dataHeading(i, snapshot) : h`<th scope="col">${t('col.requests')}</th>`}${useBytes ? h`<th scope="col">${t('col.requests')}</th>` : ''}<th scope="col">${t('col.activeIps')}</th></tr></thead>
<tbody>${site.byKey.map((entry) => row(who(entry.name, entry.colour), entry.colour, entry, h`${entry.activeIps}`))}
${site.unattributed ? row(h`<span class="muted">${t('bykey.unattributed')}</span>`, 'slate', site.unattributed, h`-`) : ''}</tbody></table></div>`
}</section>`;
};

export const sitePage =
    (ctx: AdminContext): AppHandler =>
    (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'SITE');
        const frame = frameOf(ctx, req, res);
        const { snapshot, i } = frame;
        const { t } = i;
        let name: string;
        try {
            name = decodeURIComponent(/^\/admin\/services\/([^/]+)\/?$/.exec(res.locals.url.pathname)?.[1] ?? '');
        } catch {
            name = '';
        }
        const site = siteByName(snapshot, name);
        if (!site) {
            notFound(frame, 'sites', t('notFound.site'), '/admin/services', t('notFound.backSites'));
            return;
        }
        const here = siteHref(site.name);
        const rules =
            site.policy === undefined
                ? t('site.rulesPerRequest')
                : t('site.rules', {
                      fixed: i.interval(site.fixedTimeout ?? 2 * 3600 * 1000),
                      idle: i.interval(site.slidingTimeout ?? 5 * 60 * 1000),
                      keys: t('site.rules.keys', { count: site.keys.length }),
                  });
        const you = res.locals.remoteIP ?? '';
        const columns = ['ip', 'who', 'country', 'signedIn', 'timeLeft', 'idleLeft', 'lastSeen'] as const;
        send(
            frame,
            'sites',
            t('common.siteNamed', { name: site.name }),
            here,
            h`<p class="note">${rules}</p>
<section class="card" aria-labelledby="charts-title"><h2 id="charts-title">${t('site.activity24h')}</h2>
<div class="charts">${charts(i, snapshot, site)}</div>
<p class="note help">${t(ctx.persistent ? 'site.chartsNote.kept' : 'site.chartsNote')}</p></section>
<section class="card" aria-labelledby="visitors-title"><div class="card-head"><h2 id="visitors-title">${t('site.visitors')}</h2>
${
    site.visitors.length > 0
        ? kickForm(
              ctx,
              { site: site.name, ip: 'all' },
              here,
              t('site.kickEveryone'),
              t('site.kickEveryone'),
              t('site.confirmKickAll'),
          )
        : ''
}</div>
${
    site.visitors.length === 0
        ? h`<p class="note">${t('site.nobody')}</p>`
        : h`<div class="table-wrap"><table class="visitors even cards">
<thead><tr>${columns.map((column) => h`<th scope="col">${t(`col.${column}`)}</th>`)}${
              snapshot.trafficOn ? h`<th scope="col">${t('col.requests')}</th>${dataHeading(i, snapshot)}` : ''
          }<th scope="col"><span class="visually-hidden">${t('col.actions')}</span></th></tr></thead>
<tbody>${site.visitors.map((visitor) => visitorRow(frame, site, visitor, you))}</tbody></table></div>`
}</section>
${byKeySection(i, snapshot, site)}
${siteInvitesSection(ctx, i, site.name)}
${setupPointer(ctx, i, site.name, snapshot.now)}`,
            200,
            true,
            {
                heading: i.h('common.siteQuoted', { name: site.name }),
                crumbs: h`<nav class="crumbs" aria-label="${t('crumbs.label')}"><a href="/admin/services">${t('nav.sites')}</a> / <span>${site.name}</span></nav>`,
            },
        );
        res.locals.logger.info('Viewed a service.');
    };

// ---- one visitor ----

const eventText = (i: I18n, event: ActivityEvent): Safe => {
    const { t, h: th } = i;
    const site = event.site ?? '';
    const ip = event.ip ?? '';
    // the address, and where it is when that is known: "203.0.113.7 (GB)"
    const from = event.country ? `${ip} (${event.country})` : ip;
    const label = event.label ?? '';
    const times = event.count > 1 ? h` <span class="muted">${t('event.times', { count: event.count })}</span>` : '';
    switch (event.kind) {
        case 'login':
            return th('event.login', {
                label: event.label === undefined ? t('event.aKey') : i.who(event.label),
                site,
                ip: from,
            });
        case 'logout':
            return th('event.logout', {
                label: event.label === undefined ? t('event.aVisitor') : i.who(event.label),
                site,
            });
        case 'kick':
            return th('event.kick', { ip: event.ip ?? t('event.anAddress'), site });
        case 'kick_all':
            return th('event.kickAll', { site });
        case 'invite_created':
            return th('event.inviteCreated', { label, site });
        case 'invite_redeemed':
            return th('event.inviteRedeemed', { label, site, ip: from });
        case 'invite_reuse':
            return th('event.inviteReuse', { label, site, ip: from });
        case 'invite_revoked':
            return th('event.inviteRevoked', { label, site });
        case 'invite_relinked':
            return th('event.inviteRelinked', { label, site });
        case 'failed_attempt':
            return h`${th('event.failedAttempt', { site, ip })}${times}`;
        case 'admin_login_failed':
            return h`${th('event.adminLoginFailed', { ip })}${times}`;
        case 'lockout':
            return th('event.lockout', { ip: event.ip ?? t('event.anAddress'), site });
        case 'admin_lockout':
            return th('event.adminLockout', { ip });
        case 'test_alert_ok':
            return th('event.testAlertOk', { host: label });
        case 'test_alert_failed':
            return th('event.testAlertFailed', { host: label });
        case 'traffic_reset':
            return th('event.trafficReset');
    }
};

const timeline = (i: I18n, events: readonly ActivityEvent[], nowMs: number, empty: string): Safe =>
    events.length === 0
        ? h`<p class="note">${empty}</p>`
        : h`<ol class="feed">${events.map(
              (
                  event,
              ) => h`<li class="sev-${event.severity}" data-kind="${event.kind}"><time datetime="${isoTime(event.at)}" title="${i.dateTime(event.at)}">${i.stamp(event.at, nowMs)}</time>
<span class="badge sv-${event.severity}">${i.t(`severity.${event.severity}`)}</span> <span class="what">${eventText(i, event)}</span></li>`,
          )}</ol>`;

export const visitorPage =
    (ctx: AdminContext): AppHandler =>
    (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'VISITOR');
        const frame = frameOf(ctx, req, res);
        const { snapshot, i } = frame;
        const { t, h: th } = i;
        const siteName = serviceParam(res.locals.url) ?? '';
        const ip = res.locals.url.searchParams.get('ip') ?? '';
        const site = siteByName(snapshot, siteName);
        const visitor = site?.visitors.find((v) => v.ip === ip);
        if (!site || !visitor) {
            notFound(
                frame,
                'sites',
                t('notFound.visitor'),
                site ? siteHref(site.name) : '/admin/services',
                t('notFound.backSite'),
            );
            return;
        }
        const { values, now } = snapshot;
        const id = (field: string) => liveId.visitor(site.name, ip, field);
        const here = visitorHref(site.name, ip);
        const entry = visitor.entry;
        const listed = letInHref(ctx, visitor);
        const via = visitor.isInvite
            ? th('visitor.viaInvite', {
                  label: listed === undefined ? visitor.who : h`<a href="${listed}">${visitor.who}</a>`,
              })
            : visitor.keyIndex === undefined
              ? th('visitor.viaKeyHint', { hint: visitor.who })
              : th('visitor.viaKey', { label: visitor.who });
        const events = ctx.activity.forIp(site.name, ip);
        const hasLogin = events.some((event) => event.kind === 'login' || event.kind === 'invite_redeemed');
        const dwell = (label: string, value: Safe) => h`<div><dt>${label}</dt><dd>${value}</dd></div>`;
        const moment = (ms: number): Safe => h`<time datetime="${isoTime(ms)}">${i.dateTime(ms)}</time>`;
        send(
            frame,
            'sites',
            t('visitor.title', { ip }),
            here,
            h`<section class="card" aria-labelledby="detail-title"><div class="card-head"><h2 id="detail-title">${t('visitor.details')}</h2>
<div class="row">${kickOne(ctx, i, visitor, siteHref(site.name))}</div></div>
<dl class="detail-list">
${dwell(t('col.ip'), address(i, ip))}
${dwell(t('col.site'), h`<a href="${siteHref(site.name)}">${site.name}</a>`)}
${dwell(t('visitor.letInBy'), h`${via} ${visitor.isInvite ? '' : who(visitor.who, visitor.colour, undefined, listed)}`)}
${dwell(t('col.country'), h`${visitor.country || t('common.unknown')}`)}
${dwell(t('col.signedIn'), th('visitor.signedInAgo', { when: moment(entry.createdAt), time: live(values, id('since')) }))}
${dwell(t('visitor.accessEnds'), th('visitor.accessEndsIn', { when: moment(now + visitor.fixedLeft), time: live(values, id('fixed')) }))}
${dwell(t('common.idleTimeout'), visitor.idleLeft === undefined ? th('visitor.idleNone') : th('visitor.idleEnds', { time: live(values, id('idle')) }))}
${visitor.keyLeft === undefined ? '' : dwell(t('visitor.itsKey'), h`${expiryNote(i, visitor)}`)}
${dwell(t('col.lastSeen'), h`${moment(visitor.lastSeen)} (${live(values, id('seen'))})`)}
${
    snapshot.trafficOn
        ? h`${dwell(t('col.requests'), live(values, id('requests')))}${dwell(t('col.data'), liveData(i, snapshot, id('data'), id('data-up')))}`
        : ''
}
</dl></section>
<section class="card" aria-labelledby="timeline-title"><h2 id="timeline-title">${t('visitor.events')}</h2>
${timeline(
    i,
    hasLogin
        ? events
        : [
              ...events,
              {
                  seq: 0,
                  at: entry.createdAt,
                  kind: visitor.isInvite ? ('invite_redeemed' as const) : ('login' as const),
                  severity: 'info' as const,
                  site: site.name,
                  ip,
                  label: visitor.who,
                  count: 1,
                  ...(visitor.country ? { country: visitor.country } : {}),
              },
          ].sort((a, b) => b.at - a.at),
    now,
    t('visitor.noEvents'),
)}
<p class="note help">${t(ctx.persistent ? 'visitor.eventsNote.kept' : 'visitor.eventsNote')}</p></section>`,
            200,
            true,
            {
                heading: th('visitor.title', { ip: h`<span class="mono">${ip}</span>` }),
                crumbs: h`<nav class="crumbs" aria-label="${t('crumbs.label')}"><a href="/admin/services">${t('nav.sites')}</a> / <a href="${siteHref(site.name)}">${site.name}</a> / <span>${ip}</span></nav>`,
            },
        );
        res.locals.logger.info('Viewed a visitor.');
    };

// ---- keys ----

// When a key expires, on two lines: how it stands and the date, and under
// them the time of day (and, for a key about to expire, how long is left).
const keyExpiry = (i: I18n, key: KeyView, nowMs: number): Safe => {
    const { t } = i;
    if (key.expiresAt === undefined) return h`<span class="badge st-never">${t('keys.neverExpires')}</span>`;
    const when = i.date(key.expiresAt);
    const time = i.minute(key.expiresAt);
    const lines = (badge: Safe, date: string, under: string): Safe =>
        h`<span class="stack"><span class="line">${badge} <span class="detail">${date}</span></span><span class="line sub"><time datetime="${isoTime(key.expiresAt ?? 0)}">${under}</time></span></span>`;
    switch (key.status) {
        case 'expired':
            return lines(h`<span class="badge sv-alert">${t('keys.expired')}</span>`, t('keys.since', { when }), time);
        case 'soon':
            return lines(
                h`<span class="badge sv-warning">${t('keys.expiresSoon')}</span>`,
                t('keys.until', { when }),
                `${time} · ${t('map.left', { time: i.interval(key.expiresAt - nowMs, 2) })}`,
            );
        default:
            return lines(h`<span class="badge st-ok">${t('keys.valid')}</span>`, t('keys.until', { when }), time);
    }
};

const keyRow = (i: I18n, snapshot: Snapshot, key: KeyView): Safe => {
    const { t } = i;
    const { values } = snapshot;
    const id = (field: string) => liveId.key(key.site, key.index, field);
    return h`<tr class="key-${key.status}" id="${keyAnchor(key.site, key.index)}">
<td data-label="${t('col.key')}">${who(key.name, key.colour, key.hint === undefined ? undefined : i.who(key.hint), undefined, `${t('col.colour')}: ${key.colour}`)}</td>
<td class="two three" data-label="${t('col.expiry')}">${keyExpiry(i, key, snapshot.now)}</td>
<td class="two" data-label="${t('col.lastUsed')}"><span class="stack"><span class="line">${live(values, id('last'))}</span><span class="line sub">${live(values, id('last-time'))}</span></span></td>
<td data-label="${t('col.activeIps')}">${live(values, id('active'))}</td>
<td data-label="${t('col.requests')}">${live(values, id('requests'))}</td>
${snapshot.trafficOn ? h`<td${snapshot.uploadOn ? h` class="two"` : ''} data-label="${t('col.data')}">${liveData(i, snapshot, id('data'), id('data-up'), true)}</td>` : ''}
</tr>`;
};

export const keysPage =
    (ctx: AdminContext): AppHandler =>
    (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'KEYS');
        const frame = frameOf(ctx, req, res);
        const { snapshot, i } = frame;
        const { t } = i;
        const withKeys = snapshot.sites.filter((site) => site.keys.length > 0);
        // The colour of a key is the chip beside its label. Requests are counted
        // by /verify and are always shown; the data column needs traffic
        // accounting, and its second line (up) needs upload counting.
        const columns = ['key', 'expiry', 'lastUsed', 'activeIps', 'requests'] as const;
        send(
            frame,
            'keys',
            t('nav.keys'),
            '/admin/keys',
            h`<p class="note help">${t(ctx.persistent ? 'keys.note.kept' : 'keys.note')}</p>
${
    withKeys.length === 0
        ? h`<p class="note card">${t('keys.empty')}</p>`
        : withKeys.map(
              (
                  site,
              ) => h`<section class="card" aria-labelledby="keys-${site.name}"><h2 id="keys-${site.name}">${i.h('common.siteNamed', { name: h`<a href="${siteHref(site.name)}">${site.name}</a>` })}</h2>
<div class="table-wrap"><table class="keys even cards">
<thead><tr>${columns.map((column) => h`<th scope="col">${t(`col.${column}`)}</th>`)}${snapshot.trafficOn ? dataHeading(i, snapshot) : ''}</tr></thead>
<tbody>${site.keys.map((key) => keyRow(i, snapshot, key))}</tbody></table></div></section>`,
          )
}`,
        );
    };

// ---- activity ----

export const activityPage =
    (ctx: AdminContext): AppHandler =>
    (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'ACTIVITY');
        const frame = frameOf(ctx, req, res);
        const { snapshot, i } = frame;
        const { t } = i;
        send(
            frame,
            'activity',
            t('nav.activity'),
            '/admin/activity',
            h`<p class="note help">${ctx.persistent ? t('activity.note.kept') : t('activity.note', { count: ctx.activity.size })}</p>
<section class="card">${timeline(i, ctx.activity.recent(), snapshot.now, t(ctx.persistent ? 'activity.empty.kept' : 'activity.empty'))}</section>`,
        );
        res.locals.logger.info('Viewed the activity.');
    };

// ---- invites ----

export const invitesRoute =
    (ctx: AdminContext): AppHandler =>
    (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'INVITES');
        const frame = frameOf(ctx, req, res);
        // "?service=name" opens that site's section; the page keeps that address
        const target = targetSite(
            res.locals.url,
            inviteSites(ctx).map((site) => site.name),
        );
        send(frame, 'invites', frame.i.t('nav.invites'), invitesHref(target), invitesPage(ctx, frame.i, target));
    };
