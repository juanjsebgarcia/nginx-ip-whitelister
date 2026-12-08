import type { IncomingMessage } from 'node:http';
import type { ActivityEvent } from '../lib/activity.ts';
import { ago, count, isoTime, stamp } from '../lib/admin_format.ts';
import {
    arrow,
    bar,
    direction,
    directionKey,
    downUp,
    live,
    sendPage,
    sparkline,
    themeOf,
    who,
} from '../lib/admin_html.ts';
import type { Section } from '../lib/admin_html.ts';
import { MAP_EXPANDED_HREF, networkMap, siteHref, visitorHref } from '../lib/admin_map.ts';
import { buildSnapshot, liveId, siteByName } from '../lib/admin_model.ts';
import type { AdminContext, KeyView, SiteView, Snapshot, VisitorView } from '../lib/admin_model.ts';
import type { AppHandler, AppResponse } from '../lib/context.ts';
import { h } from '../lib/html.ts';
import type { Safe } from '../lib/html.ts';
import { formatTimestamp, humanInterval } from '../lib/time.ts';
import { formatBytes } from '../lib/traffic.ts';
import { hiddenFields, invitesPage, siteInvitesSection } from './admin_invites.ts';
import { lastRequest, setupPointer } from './admin_setup.ts';

// The read-only admin pages. Each handler takes a snapshot of the live state
// (lib/admin_model.ts), turns it into markup with the escaping `h` builder
// and sends it. Nothing here changes any state.

const DELETE_ROUTE = '/admin/delete';

interface Frame {
    ctx: AdminContext;
    req: IncomingMessage;
    res: AppResponse;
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
): void => {
    sendPage(frame.res, {
        title,
        section,
        here,
        body,
        csrfToken: frame.ctx.csrfToken,
        theme: themeOf(frame.req, frame.ctx.defaultTheme),
        status,
        ...(withRev
            ? {
                  live: {
                      rev: frame.snapshot.rev,
                      now: frame.snapshot.now,
                  },
              }
            : {}),
    });
};

// the label of whoever logged in last, and under it, smaller, when
const latestLogin = (site: SiteView, nowMs: number): Safe =>
    site.lastLogin
        ? h`<span class="who-line">${site.lastLogin.who}</span><time class="when" data-login datetime="${isoTime(site.lastLogin.at)}" title="${formatTimestamp(site.lastLogin.at)}">${ago(site.lastLogin.at, nowMs)}</time>`
        : h`none yet`;

const stat = (label: string, value: Safe): Safe => h`<div><dt>${label}</dt><dd>${value}</dd></div>`;

const describeRequests = (value: number): string => `${count(value)} requests`;
const describeBytes = (value: number): string => formatBytes(value);
const describeDown = (value: number): string => `${formatBytes(value)} sent to visitors`;
const describeUp = (value: number): string => `${formatBytes(value)} received from visitors`;

// The "Data" heading of a table: it names the two directions when both are shown.
const dataHeading = (snapshot: Snapshot): Safe =>
    h`<th scope="col">Data${snapshot.uploadOn ? directionKey() : ''}</th>`;

// One amount of data that the live refresh keeps up to date, or the pair
// (down, then up) when uploads are counted. `down` and `up` are live ids.
const liveData = (snapshot: Snapshot, down: string, up: string): Safe =>
    snapshot.uploadOn ? downUp(live(snapshot.values, down), live(snapshot.values, up)) : live(snapshot.values, down);

const charts = (snapshot: Snapshot, site: SiteView): Safe => {
    const requests = h`<figure class="chart"><figcaption>Requests, last 24 hours</figcaption>${sparkline(liveId.chart(site.name, 'requests'), site.requestsChart, describeRequests, 'requests')}</figure>`;
    const bytes = !snapshot.trafficOn
        ? ''
        : snapshot.uploadOn
          ? h`<figure class="chart"><figcaption>${arrow('down')}Data down, last 24 hours</figcaption>${sparkline(liveId.chart(site.name, 'bytes'), site.bytesChart, describeDown, 'bytes')}</figure>`
          : h`<figure class="chart"><figcaption>Data, last 24 hours</figcaption>${sparkline(liveId.chart(site.name, 'bytes'), site.bytesChart, describeBytes, 'bytes')}</figure>`;
    const up = snapshot.uploadOn
        ? h`<figure class="chart"><figcaption>${arrow('up')}Data up, last 24 hours</figcaption>${sparkline(liveId.chart(site.name, 'up'), site.upChart, describeUp, 'bytes up')}</figure>`
        : '';
    return h`${requests}${bytes}${up}`;
};

const notFound = (frame: Frame, section: Section, what: string, back: string, backText: string): void => {
    send(
        frame,
        section,
        'Not found',
        '/admin/',
        h`<h1>Not found</h1><p class="note">${what}</p><p><a href="${back}">${backText}</a></p>`,
        404,
        false,
    );
};

const frameOf = (ctx: AdminContext, req: IncomingMessage, res: AppResponse): Frame => ({
    ctx,
    req,
    res,
    snapshot: buildSnapshot(ctx),
});

// ---- overview ----

const siteCard = (snapshot: Snapshot, site: SiteView): Safe => {
    const { values } = snapshot;
    return h`<article class="card site-card">
<h2><a href="${siteHref(site.name)}">${site.name}</a></h2>
<dl class="stats">
${stat('Visitors now', live(values, liveId.site(site.name, 'visitors')))}
${
    snapshot.trafficOn
        ? stat(
              'Data today',
              liveData(snapshot, liveId.site(site.name, 'data-today'), liveId.site(site.name, 'up-today')),
          )
        : stat('Requests today', live(values, liveId.site(site.name, 'requests-today')))
}
${stat('Pending invites', snapshot.invitesAvailable ? live(values, liveId.site(site.name, 'pending')) : h`not available`)}
${stat('Latest login', latestLogin(site, snapshot.now))}
</dl>
${charts(snapshot, site)}
</article>`;
};

export const overviewPage =
    (ctx: AdminContext): AppHandler =>
    (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'OVERVIEW');
        const frame = frameOf(ctx, req, res);
        const { snapshot } = frame;
        const visitors = snapshot.sites.reduce((sum, site) => sum + site.visitors.length, 0);
        // "?map=all" draws the idle visitors of a busy map one by one; the page
        // keeps that address, so the theme form and the Live view come back to it
        const expanded = res.locals.url.searchParams.get('map') === 'all';
        send(
            frame,
            'overview',
            'Overview',
            expanded ? MAP_EXPANDED_HREF : '/admin/',
            h`<h1>Overview</h1>
${
    snapshot.sites.length === 0
        ? h`<p class="note card">No site has been used yet. Sites appear here as soon as a visitor reaches one.</p>`
        : h`<p class="lead">${visitors} ${visitors === 1 ? 'visitor is' : 'visitors are'} let in across ${snapshot.sites.length} ${snapshot.sites.length === 1 ? 'site' : 'sites'}.</p>
${networkMap(snapshot, expanded)}
<div class="grid">${snapshot.sites.map((site) => siteCard(snapshot, site))}</div>`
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
        const { snapshot } = frame;
        const { values } = snapshot;
        send(
            frame,
            'sites',
            'Sites',
            '/admin/sites',
            h`<h1>Sites</h1>
${
    snapshot.sites.length === 0
        ? h`<p class="note card">No site has been used yet.</p>`
        : h`<div class="table-wrap"><table class="cards">
<thead><tr><th scope="col">Site</th><th scope="col">Visitors now</th><th scope="col">Keys</th><th scope="col">Pending invites</th><th scope="col">Latest login</th><th scope="col">Last request from the proxy</th></tr></thead>
<tbody>${snapshot.sites.map(
              (site) => h`<tr>
<td data-label="Site"><a href="${siteHref(site.name)}">${site.name}</a></td>
<td data-label="Visitors now">${live(values, liveId.site(site.name, 'visitors'))}</td>
<td data-label="Keys">${site.policy ? site.keys.length : 'unknown'}</td>
<td data-label="Pending invites">${snapshot.invitesAvailable ? live(values, liveId.site(site.name, 'pending')) : '-'}</td>
<td data-label="Latest login">${latestLogin(site, snapshot.now)}</td>
<td data-label="Last request from the proxy">${lastRequest(ctx, site.name, snapshot.now)}</td>
</tr>`,
          )}</tbody></table></div>`
}`,
        );
    };

// A POST form with a button that removes one address (`fields` has `whitelist`
// and `ip`), or everyone on a site (`site` and `ip` = "all").
const kickForm = (
    ctx: AdminContext,
    fields: Record<string, string>,
    next: string,
    label: string,
    name: string,
    confirm: string,
): Safe =>
    h`<form method="post" action="${DELETE_ROUTE}">${hiddenFields(ctx, { ...fields, next })}<button type="submit" class="danger kick" data-confirm="${confirm}" aria-label="${`${label} ${name}`.trim()}">${label}</button></form>`;

const expiryNote = (visitor: VisitorView): Safe =>
    visitor.keyLeft === undefined
        ? h``
        : h`<span class="expiry ${visitor.keyLeft <= 0 ? 'bad' : 'warn'}">key ${visitor.keyLeft <= 0 ? 'expired' : `ends in ${humanInterval(visitor.keyLeft)}`}</span>`;

const visitorRow = (ctx: AdminContext, snapshot: Snapshot, site: SiteView, visitor: VisitorView, you: string): Safe => {
    const { values } = snapshot;
    const id = (field: string) => liveId.visitor(site.name, visitor.ip, field);
    const next = siteHref(site.name);
    return h`<tr data-ip="${visitor.ip}">
<td data-label="IP"><a href="${visitorHref(site.name, visitor.ip)}">${visitor.ip}</a>${visitor.ip === you ? h` <span class="badge you">you</span>` : ''}</td>
<td data-label="Who">${who(visitor.who, visitor.colour)}${visitor.keyLeft === undefined ? '' : h`<br>${expiryNote(visitor)}`}</td>
<td data-label="Country">${visitor.country || '-'}</td>
<td data-label="Signed in"><time datetime="${isoTime(visitor.entry.createdAt)}">${stamp(visitor.entry.createdAt, snapshot.now)}</time></td>
<td data-label="Time left">${live(values, id('fixed'))}</td>
<td data-label="Idle left">${live(values, id('idle'))}</td>
<td data-label="Last seen">${live(values, id('seen'))}</td>
${
    snapshot.trafficOn
        ? h`<td data-label="Requests">${live(values, id('requests'))}</td><td data-label="Data">${liveData(snapshot, id('data'), id('data-up'))}</td>`
        : ''
}
<td class="actions">${kickForm(ctx, { whitelist: visitor.store, ip: visitor.ip }, next, 'Kick', visitor.ip, `Kick out ${visitor.ip}? It has to log in again.`)}</td>
</tr>`;
};

const byKeySection = (snapshot: Snapshot, site: SiteView): Safe => {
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
            ? h`<span class="barpair"><span class="barcell">${direction('down')}${bar(bytes / largest, colour)}<span class="barvalue">${formatBytes(bytes)}</span></span><span class="barcell">${direction('up')}${bar(up / largest, colour, 'up')}<span class="barvalue up">${formatBytes(up)}</span></span></span>`
            : h`<span class="barcell">${bar((useBytes ? bytes : requests) / largest, colour)}<span class="barvalue">${useBytes ? formatBytes(bytes) : count(requests)}</span></span>`;
        return h`<tr><td data-label="Key">${name}</td>
<td data-label="${useBytes ? 'Data' : 'Requests'}">${cell}</td>
${useBytes ? h`<td data-label="Requests">${count(requests)}</td>` : ''}
<td data-label="Active IPs">${active}</td></tr>`;
    };
    const basis = both
        ? h`by data. For each key the upper bar, ${arrow('down')}down, is what was sent to its visitors, and the paler lower bar, ${arrow('up')}up, what they sent; both are on the same scale`
        : useBytes
          ? h`by data sent`
          : h`by requests allowed`;
    return h`<section class="card" aria-labelledby="bykey-title"><h2 id="bykey-title">By key</h2>
<p class="note">Since NIW started, ${basis}.</p>
${
    site.byKey.length === 0 && !site.unattributed
        ? h`<p class="note">Nothing counted yet.</p>`
        : h`<div class="table-wrap"><table class="by-key cards">
<thead><tr><th scope="col">Key</th>${useBytes ? dataHeading(snapshot) : h`<th scope="col">Requests</th>`}${useBytes ? h`<th scope="col">Requests</th>` : ''}<th scope="col">Active IPs</th></tr></thead>
<tbody>${site.byKey.map((entry) => row(who(entry.name, entry.colour), entry.colour, entry, h`${entry.activeIps}`))}
${site.unattributed ? row(h`<span class="muted">(unattributed)</span>`, 'slate', site.unattributed, h`-`) : ''}</tbody></table></div>`
}</section>`;
};

export const sitePage =
    (ctx: AdminContext): AppHandler =>
    (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'SITE');
        const frame = frameOf(ctx, req, res);
        const { snapshot } = frame;
        let name: string;
        try {
            name = decodeURIComponent(/^\/admin\/sites\/([^/]+)\/?$/.exec(res.locals.url.pathname)?.[1] ?? '');
        } catch {
            name = '';
        }
        const site = siteByName(snapshot, name);
        if (!site) {
            notFound(frame, 'sites', 'There is no such site.', '/admin/sites', 'Back to the sites');
            return;
        }
        const here = siteHref(site.name);
        const rules =
            site.policy === undefined
                ? 'The policy of this site comes with each request, so its rules are not shown here.'
                : `Entries last ${humanInterval(site.fixedTimeout ?? 2 * 3600 * 1000)} at most and end after ${humanInterval(site.slidingTimeout ?? 5 * 60 * 1000)} without a request; ${site.keys.length} ${site.keys.length === 1 ? 'key' : 'keys'}.`;
        const you = res.locals.remoteIP ?? '';
        send(
            frame,
            'sites',
            `Site ${site.name}`,
            here,
            h`<nav class="crumbs" aria-label="Breadcrumb"><a href="/admin/sites">Sites</a> / <span>${site.name}</span></nav>
<h1>Site "${site.name}"</h1>
<p class="note">${rules}</p>
<section class="card" aria-labelledby="charts-title"><h2 id="charts-title">Activity, last 24 hours</h2>
<div class="charts">${charts(snapshot, site)}</div>
<p class="note">${ctx.persistent ? 'Charts are kept in the state database and survive a restart.' : 'Charts are kept in memory and start again when NIW restarts.'}</p></section>
<section class="card" aria-labelledby="visitors-title"><div class="card-head"><h2 id="visitors-title">Visitors</h2>
${
    site.visitors.length > 0
        ? kickForm(
              ctx,
              { site: site.name, ip: 'all' },
              here,
              'Kick everyone',
              '',
              'Clear this whole site? Everybody has to log in again.',
          )
        : ''
}</div>
${
    site.visitors.length === 0
        ? h`<p class="note">Nobody is let in right now.</p>`
        : h`<div class="table-wrap"><table class="visitors cards">
<thead><tr><th scope="col">IP</th><th scope="col">Who</th><th scope="col">Country</th><th scope="col">Signed in</th><th scope="col">Time left</th><th scope="col">Idle left</th><th scope="col">Last seen</th>${
              snapshot.trafficOn ? h`<th scope="col">Requests</th>${dataHeading(snapshot)}` : ''
          }<th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead>
<tbody>${site.visitors.map((visitor) => visitorRow(ctx, snapshot, site, visitor, you))}</tbody></table></div>`
}</section>
${byKeySection(snapshot, site)}
${siteInvitesSection(ctx, res, site.name)}
${setupPointer(ctx, site.name, snapshot.now)}`,
        );
        res.locals.logger.info('Viewed a site.');
    };

// ---- one visitor ----

const eventText = (event: ActivityEvent): Safe => {
    const where = event.country ? ` (${event.country})` : '';
    const site = event.site ?? '';
    const times = event.count > 1 ? h` <span class="muted">(${event.count} times)</span>` : '';
    switch (event.kind) {
        case 'login':
            return h`<strong>${event.label ?? 'A key'}</strong> logged in on ${site} from ${event.ip ?? ''}${where}`;
        case 'logout':
            return h`${event.label ?? 'A visitor'} logged out of ${site}`;
        case 'kick':
            return h`${event.ip ?? 'An address'} was kicked out of ${site} from the admin pages`;
        case 'kick_all':
            return h`Everyone was kicked out of ${site} from the admin pages`;
        case 'invite_created':
            return h`Invite <strong>${event.label ?? ''}</strong> was created on ${site}`;
        case 'invite_redeemed':
            return h`Invite <strong>${event.label ?? ''}</strong> was opened on ${site} from ${event.ip ?? ''}${where}`;
        case 'invite_reuse':
            return h`Invite <strong>${event.label ?? ''}</strong> on ${site} was opened from another network, ${event.ip ?? ''}${where}, and refused`;
        case 'invite_revoked':
            return h`Invite <strong>${event.label ?? ''}</strong> on ${site} was revoked`;
        case 'failed_attempt':
            return h`A wrong key or code was tried on ${site} from ${event.ip ?? ''}${times}`;
        case 'admin_login_failed':
            return h`A wrong admin password was tried from ${event.ip ?? ''}${times}`;
        case 'lockout':
            return h`${event.ip ?? 'An address'} made too many wrong guesses on ${site} and is locked out of logging in for a while`;
        case 'admin_lockout':
            return h`The admin login locked out ${event.ip ?? ''} after too many wrong passwords`;
        case 'test_alert_ok':
            return h`Test alert sent to ${event.label ?? ''}: OK`;
        case 'test_alert_failed':
            return h`Test alert sent to ${event.label ?? ''}: failed`;
        case 'traffic_reset':
            return h`The traffic history and totals were deleted from the admin pages`;
    }
};

const SEVERITY_TEXT = { info: 'Info', notice: 'Notice', warning: 'Warning', alert: 'Alert' } as const;

const timeline = (events: readonly ActivityEvent[], nowMs: number, empty: string): Safe =>
    events.length === 0
        ? h`<p class="note">${empty}</p>`
        : h`<ol class="feed">${events.map(
              (
                  event,
              ) => h`<li class="sev-${event.severity}" data-kind="${event.kind}"><time datetime="${isoTime(event.at)}" title="${formatTimestamp(event.at)}">${stamp(event.at, nowMs)}</time>
<span class="badge sv-${event.severity}">${SEVERITY_TEXT[event.severity]}</span> <span class="what">${eventText(event)}</span></li>`,
          )}</ol>`;

export const visitorPage =
    (ctx: AdminContext): AppHandler =>
    (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'VISITOR');
        const frame = frameOf(ctx, req, res);
        const { snapshot } = frame;
        const siteName = res.locals.url.searchParams.get('site') ?? '';
        const ip = res.locals.url.searchParams.get('ip') ?? '';
        const site = siteByName(snapshot, siteName);
        const visitor = site?.visitors.find((v) => v.ip === ip);
        if (!site || !visitor) {
            notFound(
                frame,
                'sites',
                'That address is not on the list any more: it was kicked, or its access ended.',
                site ? siteHref(site.name) : '/admin/sites',
                'Back to the site',
            );
            return;
        }
        const { values, now } = snapshot;
        const id = (field: string) => liveId.visitor(site.name, ip, field);
        const here = visitorHref(site.name, ip);
        const entry = visitor.entry;
        const via = visitor.isInvite
            ? h`an invite, <strong>${visitor.who}</strong>`
            : visitor.keyIndex === undefined
              ? h`a key (${visitor.who})`
              : h`key <strong>${visitor.who}</strong>`;
        const events = ctx.activity.forIp(site.name, ip);
        const hasLogin = events.some((event) => event.kind === 'login' || event.kind === 'invite_redeemed');
        const dwell = (label: string, value: Safe) => h`<div><dt>${label}</dt><dd>${value}</dd></div>`;
        send(
            frame,
            'sites',
            `Visitor ${ip}`,
            here,
            h`<nav class="crumbs" aria-label="Breadcrumb"><a href="/admin/sites">Sites</a> / <a href="${siteHref(site.name)}">${site.name}</a> / <span>${ip}</span></nav>
<h1>Visitor <span class="mono">${ip}</span></h1>
<section class="card" aria-labelledby="detail-title"><div class="card-head"><h2 id="detail-title">Details</h2>
<div class="row"><button type="button" class="js-only" data-copy-text="${ip}">Copy IP</button>
${kickForm(ctx, { whitelist: visitor.store, ip }, siteHref(site.name), 'Kick', ip, `Kick out ${ip}? It has to log in again.`)}</div></div>
<dl class="detail-list">
${dwell('Site', h`<a href="${siteHref(site.name)}">${site.name}</a>`)}
${dwell('Let in by', h`${via} ${visitor.isInvite ? '' : who(visitor.who, visitor.colour)}`)}
${dwell('Country', h`${visitor.country || 'unknown'}`)}
${dwell('Signed in', h`<time datetime="${isoTime(entry.createdAt)}">${formatTimestamp(entry.createdAt)}</time> (${live(values, id('since'))} ago)`)}
${dwell('Access ends', h`<time datetime="${isoTime(now + visitor.fixedLeft)}">${formatTimestamp(now + visitor.fixedLeft)}</time>, in ${live(values, id('fixed'))}`)}
${dwell('Idle timeout', visitor.idleLeft === undefined ? h`none: only the time above ends it` : h`ends in ${live(values, id('idle'))} without a request`)}
${visitor.keyLeft === undefined ? '' : dwell('Its key', h`${expiryNote(visitor)}`)}
${dwell('Last seen', h`<time datetime="${isoTime(visitor.lastSeen)}">${formatTimestamp(visitor.lastSeen)}</time> (${live(values, id('seen'))})`)}
${
    snapshot.trafficOn
        ? h`${dwell('Requests', live(values, id('requests')))}${dwell('Data', liveData(snapshot, id('data'), id('data-up')))}`
        : ''
}
</dl></section>
<section class="card" aria-labelledby="timeline-title"><h2 id="timeline-title">Latest events</h2>
${timeline(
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
    'Nothing has been recorded for this address.',
)}
<p class="note">${ctx.persistent ? 'Events are kept in the state database for 90 days.' : 'Events are kept in memory only; the oldest are dropped, and all are lost when NIW restarts.'}</p></section>`,
        );
        res.locals.logger.info('Viewed a visitor.');
    };

// ---- keys ----

const keyExpiry = (key: KeyView, nowMs: number): Safe => {
    if (key.expiresAt === undefined) return h`<span class="badge st-never">Never expires</span>`;
    const when = formatTimestamp(key.expiresAt).slice(0, 16);
    switch (key.status) {
        case 'expired':
            return h`<span class="badge sv-alert">Expired</span> <span class="detail">since ${when}</span>`;
        case 'soon':
            return h`<span class="badge sv-warning">Expires soon</span> <span class="detail">in ${humanInterval(key.expiresAt - nowMs)} (${when})</span>`;
        default:
            return h`<span class="badge st-ok">Valid</span> <span class="detail">until ${when}</span>`;
    }
};

const keyRow = (snapshot: Snapshot, key: KeyView): Safe => {
    const { values } = snapshot;
    const id = (field: string) => liveId.key(key.site, key.index, field);
    return h`<tr class="key-${key.status}">
<td data-label="Key">${who(key.name, key.colour, key.hint)}</td>
<td data-label="Colour">${key.colour}</td>
<td data-label="Expiry">${keyExpiry(key, snapshot.now)}</td>
<td data-label="Last used">${live(values, id('last'))}</td>
<td data-label="Active IPs">${live(values, id('active'))}</td>
<td data-label="Requests">${live(values, id('requests'))}</td>
${snapshot.trafficOn ? h`<td data-label="Data">${liveData(snapshot, id('data'), id('data-up'))}</td>` : ''}
</tr>`;
};

export const keysPage =
    (ctx: AdminContext): AppHandler =>
    (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'KEYS');
        const frame = frameOf(ctx, req, res);
        const { snapshot } = frame;
        const withKeys = snapshot.sites.filter((site) => site.keys.length > 0);
        send(
            frame,
            'keys',
            'Keys',
            '/admin/keys',
            h`<h1>Keys</h1>
<p class="note">Keys are shown by label, never in full. Totals count since ${ctx.persistent ? 'the traffic history began' : 'NIW started'}. A key without a label is shown as "key #N" with its first and last characters.</p>
${
    withKeys.length === 0
        ? h`<p class="note card">No keys are known. They are listed when the policy comes from a config file (CONFIG_FILE) and a site has keys.</p>`
        : withKeys.map(
              (
                  site,
              ) => h`<section class="card" aria-labelledby="keys-${site.name}"><h2 id="keys-${site.name}">Site <a href="${siteHref(site.name)}">${site.name}</a></h2>
<div class="table-wrap"><table class="keys cards">
<thead><tr><th scope="col">Key</th><th scope="col">Colour</th><th scope="col">Expiry</th><th scope="col">Last used</th><th scope="col">Active IPs</th><th scope="col">Requests</th>${snapshot.trafficOn ? dataHeading(snapshot) : ''}</tr></thead>
<tbody>${site.keys.map((key) => keyRow(snapshot, key))}</tbody></table></div></section>`,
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
        const { snapshot } = frame;
        send(
            frame,
            'activity',
            'Activity',
            '/admin/activity',
            h`<h1>Activity</h1>
<p class="note">The latest ${ctx.activity.size} security events, newest first: logins, logouts, kicks, invites, wrong keys and admin sign-in failures. ${ctx.persistent ? 'The list shows at most 500; the state database keeps them for 90 days.' : 'They are kept in memory only: the list holds at most 500 and starts empty when NIW restarts.'}</p>
<section class="card">${timeline(ctx.activity.recent(), snapshot.now, ctx.persistent ? 'Nothing has happened yet.' : 'Nothing has happened since NIW started.')}</section>`,
        );
        res.locals.logger.info('Viewed the activity.');
    };

// ---- invites ----

export const invitesRoute =
    (ctx: AdminContext): AppHandler =>
    (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'INVITES');
        const frame = frameOf(ctx, req, res);
        send(frame, 'invites', 'Invites', '/admin/invites', invitesPage(ctx, res));
    };
