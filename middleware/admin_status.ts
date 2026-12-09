import { attentionOf } from '../lib/status.ts';
import type { IncomingMessage } from 'node:http';

import { isoTime } from '../lib/admin_format.ts';
import { chosenLocale, fold, foldOpen, languageOf, sendPage, targetSite, themeOf } from '../lib/admin_html.ts';
import type { AdminContext } from '../lib/admin_model.ts';
import { TEST_INTERVAL_MS } from '../lib/alerts.ts';
import type { DeliveryResult, DestinationKind, DestinationStatus } from '../lib/alerts.ts';
import type { AppHandler, AppResponse } from '../lib/context.ts';
import { readForm } from '../lib/form.ts';
import { h } from '../lib/html.ts';
import type { Safe } from '../lib/html.ts';
import { LOCALES } from '../lib/i18n.ts';
import type { I18n } from '../lib/i18n.ts';
import { buildStatus } from '../lib/status.ts';
import { formatTimestamp } from '../lib/time.ts';
import type { Check, SiteStatus, StatusView } from '../lib/status.ts';
import { hiddenFields } from './admin_invites.ts';

// The Status page: how this instance is set up and whether its parts work,
// and the one thing it can do, sending a test alert. Everything it shows comes
// from lib/status.ts, which hands over no secret.

export const STATUS_ROUTE = '/admin/status';
export const TEST_ALERT_ROUTE = '/admin/status/test-alert';
export const RESET_TRAFFIC_ROUTE = '/admin/status/reset-traffic';
export const RESET_TRAFFIC_CONFIRM_ROUTE = '/admin/status/reset-traffic/confirm';

const KINDS: readonly { kind: DestinationKind; name: string; variable: string }[] = [
    { kind: 'webhook', name: 'Webhook', variable: 'ALERT_WEBHOOK_URL' },
    { kind: 'ntfy', name: 'ntfy', variable: 'ALERT_NTFY_URL' },
];
const isKind = (value: string): value is DestinationKind => KINDS.some((k) => k.kind === value);

const item = (label: string, value: Safe | string): Safe => h`<div><dt>${label}</dt><dd>${value}</dd></div>`;
const unknown = ({ t }: I18n): Safe => h`<span class="muted">${t('common.unknown')}</span>`;

const BADGE = { ok: 'st-ok', warn: 'sv-warning', info: 'st-pending' } as const;

const checkItem = ({ t }: I18n, check: Check): Safe =>
    h`<li class="check-${check.outcome}"><span class="badge ${BADGE[check.outcome]}">${t(`status.badge.${check.outcome}`)}</span> <strong>${check.title}</strong><span class="note">${check.detail}</span></li>`;

const versionSection = (i: I18n, view: StatusView): Safe => {
    const { t } = i;
    return h`<section class="card" aria-labelledby="version-title"><h2 id="version-title">${t('status.version')}</h2>
<dl class="detail-list lines">
${item(t('status.version'), view.version)}
${item(t('status.commit'), view.commit === undefined ? h`${t('common.unknown')} <span class="muted">${t('status.commitUnknown', { variable: 'PINHOLE_COMMIT' })}</span>` : h`<code title="${view.commit}">${view.commit.slice(0, 12)}</code>`)}
${item('Node.js', view.node)}
${item(t('status.started'), h`<time datetime="${isoTime(view.startedAt)}">${i.dateTime(view.startedAt)}</time> <span class="muted">${t('status.up', { time: i.approx(view.uptime) })}</span>`)}
${item(t('status.geoip'), view.geoipMonth ?? unknown(i))}
</dl></section>`;
};

const keysLine = ({ t }: I18n, site: SiteStatus): Safe | string => {
    if (site.keys === 0) return h`${t('common.none')} <span class="muted">${t('status.keys.noneNote')}</span>`;
    const kinds = [
        ...(site.labelled > 0 ? [t('status.keys.labelled', { count: site.labelled })] : []),
        ...(site.unlabelled > 0 ? [t('status.keys.unlabelled', { count: site.unlabelled })] : []),
    ];
    const expiry = [
        ...(site.expiringSoon > 0 ? [t('status.keys.expiringSoon', { count: site.expiringSoon })] : []),
        ...(site.expired > 0 ? [t('status.keys.expired', { count: site.expired })] : []),
    ];
    return t('status.keys.line', {
        keys: t('status.keys.count', { count: site.keys }),
        details: [kinds.join(', '), ...expiry].join('; '),
    });
};

const countriesLine = ({ t }: I18n, site: SiteStatus): string => {
    const parts = [
        ...(site.geoAllow.length > 0 ? [t('status.countries.allowed', { list: site.geoAllow.join(', ') })] : []),
        ...(site.geoDeny.length > 0 ? [t('status.countries.denied', { list: site.geoDeny.join(', ') })] : []),
    ];
    return parts.length === 0 ? t('status.countries.any') : parts.join('; ');
};

// One site's rules as a few labelled lines, in plain words rather than setting
// names: a section that folds away under the site's name, like the sites of
// the Invites and Setup pages. Closed, it shows how many keys the site has.
const siteCard = (i: I18n, site: SiteStatus, open: boolean): Safe => {
    const { t } = i;
    return fold({
        id: `policy-${site.name}`,
        kind: 'status-site',
        site: site.name,
        level: 3,
        open,
        title: h`${t('common.siteNamed', { name: site.name })}${site.publicUrl === undefined ? '' : h` <span class="site-url">${site.publicUrl}</span>`}`,
        state: h`<span class="tally">${t('status.keys.count', { count: site.keys })}</span>`,
        body: h`<dl class="detail-list lines">
${item(t('col.site'), h`<a href="/admin/services/${encodeURIComponent(site.name)}">${site.name}</a>`)}
${item(t('col.keys'), keysLine(i, site))}
${item(t('status.site.totp'), site.totp ? t('common.on') : t('common.off'))}
${item(t('status.site.countries'), countriesLine(i, site))}
${item(t('status.site.alwaysLetIn'), site.exclude.length === 0 ? t('common.none') : site.exclude.join(', '))}
${item(t('invites.accessLasts'), i.words(site.fixedTimeout))}
${item(t('status.site.endsAfterIdle'), i.words(site.slidingTimeout))}
${item(t('status.site.liveInvites'), site.liveInvites === undefined ? h`<span class="muted">${t('stat.notAvailable')}</span>` : String(site.liveInvites))}
</dl>`,
    });
};

const policySection = (i: I18n, view: StatusView, target: string | undefined): Safe => {
    const names = (view.sites ?? []).map((site) => site.name);
    const { t } = i;
    const { policy } = view;
    const source =
        policy.kind === 'file'
            ? i.h('status.policy.file', { path: h`<code>${policy.path}</code>` })
            : policy.kind === 'secret-headers'
              ? i.h('status.policy.secret')
              : policy.kind === 'legacy-headers'
                ? i.h('status.policy.legacy')
                : unknown(i);
    return h`<section class="card" aria-labelledby="policy-title"><h2 id="policy-title">${t('status.policy')}</h2>
<p class="policy-source">${i.h('status.policy.source', { source })}</p>
${policy.kind === 'legacy-headers' ? h`<p class="note warn">${t('status.policy.legacyWarning')}</p>` : ''}
${
    view.sites === undefined
        ? h`<p class="note">${t('status.policy.perRequest')}</p>`
        : h`<div class="status-sites">${view.sites.map((site) => siteCard(i, site, foldOpen(site.name, names, target)))}</div>
<p class="note help">${t('status.policy.secretsNote')}</p>`
}</section>`;
};

// What the state database remembers of the admin's choices, in plain words.
const preferencesText = (ctx: AdminContext, { t }: I18n): Safe => {
    if (!ctx.persistence.persistent) return h`<span class="muted">${t('status.state.preferences.browser')}</span>`;
    const { theme, language, live } = ctx.persistence.preferences;
    const unset = t('status.state.preferences.unset');
    const languageName = LOCALES.find((locale) => locale.tag === language)?.name;
    return h`<span data-preference="theme">${t('status.state.preferences.theme', { name: theme === undefined ? unset : t(`theme.${theme}`) })}</span><br>
<span data-preference="language">${t('status.state.preferences.language', { name: languageName ?? t('status.state.preferences.follows') })}</span><br>
<span data-preference="live">${t('status.state.preferences.live', { state: live === undefined ? unset : t(live ? 'common.on' : 'common.off') })}</span>`;
};

const stateSection = (ctx: AdminContext, i: I18n, view: StatusView, url: URL, nowMs: number): Safe => {
    const { t } = i;
    const { state } = view;
    const when = (at: number): Safe =>
        h`<time datetime="${isoTime(at)}" title="${i.dateTime(at)}">${i.stamp(at, nowMs)}</time>`;
    return h`<section class="card" aria-labelledby="state-title"><h2 id="state-title">${t('status.state')}</h2>
${url.searchParams.get('reset') === 'traffic' ? h`<p class="note ok" role="status">${t('status.reset.done')}</p>` : ''}
${state.file === undefined ? h`<p class="note">${t('status.state.off')}</p>` : ''}
<dl class="detail-list lines">
${item(t('status.state.path'), state.file === undefined ? h`<span class="muted">${t('status.state.memory')}</span>` : h`<code>${state.file}</code>`)}
${item(t('status.state.schema'), String(state.schemaVersion))}
${item(t('status.state.lastWrite'), state.lastWriteAt === undefined ? t('stat.noneYet') : when(state.lastWriteAt))}
${item(t('status.state.lastFlush'), when(state.lastFlushAt))}
${item(t('status.state.size'), state.size === undefined ? unknown(i) : i.bytes(state.size))}
${item(t('status.state.entries'), i.number(state.entries))}
${item(t('nav.invites'), i.number(state.invites))}
${item(t('status.state.rows'), h`<code>${state.tables.map((table) => `${table.name} ${table.rows}`).join(', ')}</code>`)}
${item(t('status.state.oldest'), state.oldestTraffic === undefined ? t('common.none') : formatTimestamp(state.oldestTraffic).slice(0, 10))}
${item(t('status.state.preferences'), preferencesText(ctx, i))}
</dl>
${state.failing ? h`<p class="note warn">${t('status.state.failing')}</p>` : ''}
<form method="post" action="${RESET_TRAFFIC_ROUTE}">${hiddenFields(ctx, {})}<button type="submit" class="danger">${t('status.reset.button')}</button></form>
<p class="note">${t('status.reset.note')}</p></section>`;
};

const resultText = (i: I18n, result: DeliveryResult | undefined, nowMs: number): Safe =>
    result === undefined
        ? h`<span class="muted">${i.t('status.alerts.nothing')}</span>`
        : h`<span class="badge ${result.ok ? 'st-ok' : 'sv-alert'}">${i.t(result.ok ? 'status.alerts.delivered' : 'status.alerts.failed')}</span> <time datetime="${isoTime(result.at)}" title="${i.dateTime(result.at)}">${i.stamp(result.at, nowMs)}</time>${result.error === undefined ? '' : h`<br><span class="detail">${result.error}</span>`}`;

// what the redirect after "Send test alert" asks the page to say
const testBanner = ({ t }: I18n, destination: DestinationStatus, url: URL): Safe => {
    const { host } = destination;
    if (url.searchParams.get('limited') === destination.kind) {
        return h`<p class="note warn" role="status">${t('status.alerts.limited', { host, seconds: TEST_INTERVAL_MS / 1000 })}</p>`;
    }
    const result = destination.lastTest;
    if (url.searchParams.get('tested') !== destination.kind || !result) return h``;
    return result.ok
        ? h`<p class="note ok" role="status">${t('status.alerts.testOk', { host })}</p>`
        : h`<p class="error" role="status">${t('status.alerts.testFailed', { host })} ${result.error ?? ''}</p>`;
};

const alertsSection = (ctx: AdminContext, i: I18n, view: StatusView, url: URL, nowMs: number): Safe => {
    const { t } = i;
    return h`<section class="card" aria-labelledby="alerts-title"><h2 id="alerts-title">${t('status.alerts')}</h2>
${KINDS.map(({ kind, name, variable }) => {
    const destination = view.destinations.find((d) => d.kind === kind);
    if (!destination) {
        return h`<div class="destination"><h3>${name}</h3><p class="note">${t('status.offUnset', { variable })}</p></div>`;
    }
    return h`<div class="destination"><h3>${name}</h3>
${testBanner(i, destination, url)}
<dl class="detail-list lines">
${item(t('status.stateLabel'), t('common.on'))}
${item(t('status.alerts.destination'), h`<code>${destination.origin}</code> <span class="muted">${t('status.alerts.secretRest')}</span>`)}
${item(t('status.alerts.lastDelivery'), resultText(i, destination.lastDelivery, nowMs))}
${item(t('status.alerts.lastTest'), resultText(i, destination.lastTest, nowMs))}
</dl>
<form method="post" action="${TEST_ALERT_ROUTE}">${hiddenFields(ctx, { destination: kind })}<button type="submit" aria-label="${t('status.alerts.sendTo', { name })}">${t('status.alerts.send')}</button></form></div>`;
})}
<p class="note help">${t('status.alerts.note', { seconds: TEST_INTERVAL_MS / 1000 })}</p></section>`;
};

const featuresSection = (ctx: AdminContext, i: I18n, view: StatusView): Safe => {
    const { t } = i;
    const { traffic, admin } = view;
    const bind = (host: string | undefined, port: number | undefined): Safe | string =>
        port === undefined
            ? unknown(i)
            : t('status.admin.bind', {
                  host: host === undefined || host === '' ? t('status.admin.allInterfaces') : host,
                  port: String(port),
              });
    const language = LOCALES.find((locale) => locale.tag === ctx.defaultLanguage);
    return h`<section class="card" aria-labelledby="traffic-title"><h2 id="traffic-title">${t('status.traffic')}</h2>
${
    traffic.on
        ? h`<dl class="detail-list lines">
${item(t('status.stateLabel'), t('common.on'))}
${item(t('status.traffic.udp'), bind(traffic.host, traffic.port))}
${item(t('status.traffic.upload'), traffic.upload ? t('common.on') : h`${t('common.off')} <span class="muted">${t('status.traffic.uploadOff')}</span>`)}
${item(t('status.traffic.accepted'), i.number(traffic.accepted))}
${item(t('status.traffic.ignored'), i.number(traffic.ignored))}
</dl><p class="note help">${t('status.traffic.note')}</p>`
        : h`<p class="note">${t('status.offUnset', { variable: 'TRAFFIC_SYSLOG_PORT' })}</p>`
}</section>
<section class="card" aria-labelledby="admin-title"><h2 id="admin-title">${t('status.admin')}</h2>
<dl class="detail-list lines">
${item(t('status.admin.listening'), bind(admin.host, admin.port))}
${item(t('status.admin.theme'), h`${t(`theme.${admin.theme}`)} <span class="muted">(${admin.theme})</span>`)}
${item(t('status.admin.language'), h`<span lang="${ctx.defaultLanguage}">${language?.name ?? ''}</span> <span class="muted">(${ctx.defaultLanguage})</span>`)}
</dl></section>`;
};

export const statusPage =
    (ctx: AdminContext): AppHandler =>
    (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'STATUS');
        const i = languageOf(req, ctx);
        const { t } = i;
        const view = buildStatus(ctx, i);
        const nowMs = ctx.now();
        // "?service=name" opens that site's rules; the page keeps that address
        const target = targetSite(
            res.locals.url,
            (view.sites ?? []).map((site) => site.name),
        );
        sendPage(res, {
            title: t('nav.status'),
            section: 'status',
            here: target === undefined ? STATUS_ROUTE : `${STATUS_ROUTE}?service=${encodeURIComponent(target)}`,
            csrfToken: ctx.csrfToken,
            theme: themeOf(req, ctx),
            automaticLanguage: chosenLocale(req, ctx) === undefined,
            attention: attentionOf(ctx),
            i,
            body: h`<p class="note help">${t('status.intro')}</p>
${versionSection(i, view)}
<section class="card" id="security" aria-labelledby="checks-title"><h2 id="checks-title">${t('status.checklist')}</h2>
<ul class="checks">${view.checks.map((check) => checkItem(i, check))}</ul></section>
${policySection(i, view, target)}
${stateSection(ctx, i, view, res.locals.url, nowMs)}
${alertsSection(ctx, i, view, res.locals.url, nowMs)}
${featuresSection(ctx, i, view)}`,
        });
        res.locals.logger.info('Viewed the status.');
    };

// Sends one test notification to one destination and waits for the answer,
// then leads back to the Status page, which shows how it went. A POST with
// the token, like every other action.
export const adminTestAlert =
    (ctx: AdminContext): AppHandler =>
    async (req, res) => {
        const { logger } = res.locals;
        logger.addMeta('ADMIN', 'TEST_ALERT');
        if (req.method !== 'POST') {
            res.statusCode = 405;
            res.setHeader('Allow', 'POST');
            res.end('METHOD NOT ALLOWED');
            return;
        }
        const form = await readForm(req);
        if (!form || !ctx.isValidToken(form.get('token') ?? '')) {
            res.statusCode = 403;
            logger.warn('Test alert attempted with a missing or wrong token.');
            res.end('BAD TOKEN');
            return;
        }
        const kind = form.get('destination') ?? '';
        const outcome = isKind(kind) ? await ctx.alerts.sendTest(kind) : { status: 'none' as const };
        if (outcome.status === 'none') {
            res.statusCode = 400;
            logger.warn('Test alert for a destination that is not configured.');
            res.end('NO SUCH DESTINATION');
            return;
        }
        if (outcome.status === 'limited') {
            logger.info(`Test alert to ${kind} at ${outcome.host} not sent: one was sent a moment ago.`);
        } else {
            logger.info(`Test alert sent to ${kind} at ${outcome.host}: ${outcome.result.ok ? 'OK' : 'failed'}.`);
        }
        res.statusCode = 303;
        res.setHeader(
            'Location',
            `${STATUS_ROUTE}?${outcome.status === 'limited' ? 'limited' : 'tested'}=${kind}#alerts-title`,
        );
        res.end();
    };

// Checks that a request is a POST that carries the token; answers it and
// returns false otherwise.
const postWithToken = async (ctx: AdminContext, req: IncomingMessage, res: AppResponse): Promise<boolean> => {
    if (req.method !== 'POST') {
        res.statusCode = 405;
        res.setHeader('Allow', 'POST');
        res.end('METHOD NOT ALLOWED');
        return false;
    }
    const form = await readForm(req);
    if (!form || !ctx.isValidToken(form.get('token') ?? '')) {
        res.statusCode = 403;
        res.locals.logger.warn('Traffic reset attempted with a missing or wrong token.');
        res.end('BAD TOKEN');
        return false;
    }
    return true;
};

// The button on the Status page leads here: nothing is deleted yet, the page
// asks once more. It is a page and not a script's dialog, so that it works
// the same without scripts.
export const adminResetTraffic =
    (ctx: AdminContext): AppHandler =>
    async (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'RESET_TRAFFIC');
        if (!(await postWithToken(ctx, req, res))) return;
        const i = languageOf(req, ctx);
        const { t } = i;
        sendPage(res, {
            title: t('status.reset.button'),
            heading: h`${t('status.reset.title')}`,
            section: 'status',
            here: STATUS_ROUTE,
            csrfToken: ctx.csrfToken,
            theme: themeOf(req, ctx),
            automaticLanguage: chosenLocale(req, ctx) === undefined,
            attention: attentionOf(ctx),
            i,
            body: h`<section class="card">
<p>${t('status.reset.warning')}</p>
<form method="post" action="${RESET_TRAFFIC_CONFIRM_ROUTE}">${hiddenFields(ctx, {})}<button type="submit" class="danger">${t('status.reset.confirm')}</button> <a class="button" href="${STATUS_ROUTE}">${t('status.reset.cancel')}</a></form>
</section>`,
        });
        res.locals.logger.info('Asked to confirm a traffic reset.');
    };

export const adminResetTrafficConfirm =
    (ctx: AdminContext): AppHandler =>
    async (req, res) => {
        const { logger } = res.locals;
        logger.addMeta('ADMIN', 'RESET_TRAFFIC_CONFIRM');
        if (!(await postWithToken(ctx, req, res))) return;
        ctx.persistence.resetTraffic();
        ctx.activity.add({ kind: 'traffic_reset' });
        logger.notice('The traffic history and totals were deleted from the admin pages.');
        res.statusCode = 303;
        res.setHeader('Location', `${STATUS_ROUTE}?reset=traffic#state-title`);
        res.end();
    };
