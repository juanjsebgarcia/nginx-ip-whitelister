import { approx, count, isoTime, stamp } from '../lib/admin_format.ts';
import { sendPage, themeOf } from '../lib/admin_html.ts';
import type { AdminContext } from '../lib/admin_model.ts';
import { TEST_INTERVAL_MS } from '../lib/alerts.ts';
import type { DeliveryResult, DestinationKind, DestinationStatus } from '../lib/alerts.ts';
import type { IncomingMessage } from 'node:http';
import type { AppHandler, AppResponse } from '../lib/context.ts';
import { readForm } from '../lib/form.ts';
import { h } from '../lib/html.ts';
import type { Safe } from '../lib/html.ts';
import { buildStatus } from '../lib/status.ts';
import type { Check, SiteStatus, StatusView } from '../lib/status.ts';
import { formatTimestamp } from '../lib/time.ts';
import { formatBytes } from '../lib/traffic.ts';
import { hiddenFields } from './admin_invites.ts';

// The Status page: how this instance is set up and whether its parts work,
// and the two things it can do: sending a test alert and deleting the traffic
// history. Everything it shows comes from lib/status.ts, which hands over no
// secret.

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
const time = (ms: number): Safe => h`<time datetime="${isoTime(ms)}">${formatTimestamp(ms).slice(0, 19)}</time>`;
const unknown = h`<span class="muted">unknown</span>`;

const BADGE = { ok: 'st-ok', warn: 'sv-warning', info: 'st-pending' } as const;
const BADGE_TEXT = { ok: 'OK', warn: 'Check', info: 'Note' } as const;

const checkItem = (check: Check): Safe =>
    h`<li class="check-${check.outcome}"><span class="badge ${BADGE[check.outcome]}">${BADGE_TEXT[check.outcome]}</span> <strong>${check.title}</strong><span class="note">${check.detail}</span></li>`;

const versionSection = (view: StatusView): Safe =>
    h`<section class="card" aria-labelledby="version-title"><h2 id="version-title">Version</h2>
<dl class="detail-list lines">
${item('Version', view.version)}
${item('Built from commit', view.commit === undefined ? h`unknown <span class="muted">(not set: NIW is running from source, or the image was built without NIW_COMMIT)</span>` : h`<code title="${view.commit}">${view.commit.slice(0, 12)}</code>`)}
${item('Node.js', view.node)}
${item('Started', h`${time(view.startedAt)} <span class="muted">(up ${approx(view.uptime)})</span>`)}
${item('GeoIP database', view.geoipMonth ?? unknown)}
</dl></section>`;

const some = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

// A length of time in words: "2 hours", "5 minutes", "1 day 12 hours".
const UNITS: readonly (readonly [number, string, string])[] = [
    [24 * 3600 * 1000, 'day', 'days'],
    [3600 * 1000, 'hour', 'hours'],
    [60 * 1000, 'minute', 'minutes'],
    [1000, 'second', 'seconds'],
];
export const inWords = (ms: number): string => {
    const parts: string[] = [];
    let rest = ms;
    for (const [size, one, many] of UNITS) {
        const amount = Math.floor(rest / size);
        if (amount > 0) parts.push(some(amount, one, many));
        rest %= size;
    }
    return parts.length === 0 ? 'no time' : parts.join(' ');
};

const keysLine = (site: SiteStatus): Safe | string => {
    if (site.keys === 0) return h`none <span class="muted">(everyone who passes the other rules is let in)</span>`;
    const kinds = [
        ...(site.labelled > 0 ? [`${site.labelled} labelled`] : []),
        ...(site.unlabelled > 0 ? [`${site.unlabelled} unlabelled`] : []),
    ];
    const expiry = [
        ...(site.expiringSoon > 0 ? [`${some(site.expiringSoon, 'expires', 'expire')} within 7 days`] : []),
        ...(site.expired > 0 ? [`${site.expired} expired`] : []),
    ];
    return `${some(site.keys, 'key', 'keys')}: ${[kinds.join(', '), ...expiry].join('; ')}`;
};

const countriesLine = (site: SiteStatus): string => {
    const parts = [
        ...(site.geoAllow.length > 0 ? [`allowed: ${site.geoAllow.join(', ')}`] : []),
        ...(site.geoDeny.length > 0 ? [`denied: ${site.geoDeny.join(', ')}`] : []),
    ];
    return parts.length === 0 ? 'any' : parts.join('; ');
};

// One site's rules as a few labelled lines, in plain words rather than setting names.
const siteCard = (site: SiteStatus): Safe =>
    h`<article class="status-site" data-site="${site.name}">
<h3><a href="/admin/sites/${encodeURIComponent(site.name)}">${site.name}</a>${site.publicUrl === undefined ? '' : h` <span class="site-url">${site.publicUrl}</span>`}</h3>
<dl class="detail-list lines">
${item('Keys', keysLine(site))}
${item('One-time codes', site.totp ? 'on' : 'off')}
${item('Countries', countriesLine(site))}
${item('Always let in', site.exclude.length === 0 ? 'none' : site.exclude.join(', '))}
${item('Access lasts', inWords(site.fixedTimeout))}
${item('Ends after idle', inWords(site.slidingTimeout))}
${item('Live invites', site.liveInvites === undefined ? h`<span class="muted">not available</span>` : String(site.liveInvites))}
</dl></article>`;

const policySection = (view: StatusView): Safe => {
    const { policy } = view;
    const source =
        policy.kind === 'file'
            ? h`config file <code>${policy.path}</code>`
            : policy.kind === 'secret-headers'
              ? h`request headers with a secret prefix (HEADER_SECRET)`
              : policy.kind === 'legacy-headers'
                ? h`plain <code>x-nipw-*</code> request headers (LEGACY_HEADERS)`
                : unknown;
    return h`<section class="card" aria-labelledby="policy-title"><h2 id="policy-title">Policy</h2>
<p class="policy-source">Policy source: ${source}</p>
${
    policy.kind === 'legacy-headers'
        ? h`<p class="note warn">LEGACY_HEADERS is on: visitors can send x-nipw-* headers themselves unless the proxy clears every one of them. Move to CONFIG_FILE or HEADER_SECRET.</p>`
        : ''
}
${
    view.sites === undefined
        ? h`<p class="note">The policy of each site comes with every request, so the sites and their rules cannot be listed here.</p>`
        : h`<div class="status-sites">${view.sites.map(siteCard)}</div>
<p class="note">Keys and one-time code secrets are never shown, here or anywhere else.</p>`
}</section>`;
};

const stateSection = (ctx: AdminContext, view: StatusView, url: URL, nowMs: number): Safe => {
    const { state } = view;
    const when = (at: number): Safe =>
        h`<time datetime="${isoTime(at)}" title="${formatTimestamp(at)}">${stamp(at, nowMs)}</time>`;
    return h`<section class="card" aria-labelledby="state-title"><h2 id="state-title">State database</h2>
${url.searchParams.get('reset') === 'traffic' ? h`<p class="note ok" role="status">The traffic history and totals were deleted.</p>` : ''}
${state.file === undefined ? h`<p class="note">Off: whitelists and invites are kept in memory only and are lost when NIW restarts (STATE_FILE is not set). So are the traffic history and the activity feed.</p>` : ''}
<dl class="detail-list lines">
${item('Path', state.file === undefined ? h`<span class="muted">in memory</span>` : h`<code>${state.file}</code>`)}
${item('Schema version', String(state.schemaVersion))}
${item('Last successful write', state.lastWriteAt === undefined ? 'none yet' : when(state.lastWriteAt))}
${item('Last traffic flush', when(state.lastFlushAt))}
${item('Size', state.size === undefined ? unknown : formatBytes(state.size))}
${item('Whitelist entries', count(state.entries))}
${item('Invites', count(state.invites))}
${item('Rows', state.tables.map((table) => `${table.name} ${count(table.rows)}`).join(', '))}
${item('Oldest traffic data', state.oldestTraffic === undefined ? 'none' : formatTimestamp(state.oldestTraffic).slice(0, 10))}
</dl>
${state.failing ? h`<p class="note warn">The latest write failed; NIW tries again every second. The log says why.</p>` : ''}
<form method="post" action="${RESET_TRAFFIC_ROUTE}">${hiddenFields(ctx, {})}<button type="submit" class="danger">Reset traffic data</button></form>
<p class="note">Deletes the traffic history and totals after asking once more. Who is let in and invites are kept.</p></section>`;
};

const resultText = (result: DeliveryResult | undefined, nowMs: number): Safe =>
    result === undefined
        ? h`<span class="muted">nothing sent yet</span>`
        : h`<span class="badge ${result.ok ? 'st-ok' : 'sv-alert'}">${result.ok ? 'Delivered' : 'Failed'}</span> <time datetime="${isoTime(result.at)}" title="${formatTimestamp(result.at)}">${stamp(result.at, nowMs)}</time>${result.error === undefined ? '' : h`<br><span class="detail">${result.error}</span>`}`;

// what the redirect after "Send test alert" asks the page to say
const testBanner = (destination: DestinationStatus, url: URL): Safe => {
    if (url.searchParams.get('limited') === destination.kind) {
        return h`<p class="note warn" role="status">No test was sent: one went to ${destination.host} less than ${TEST_INTERVAL_MS / 1000} seconds ago. Wait a moment and press the button again.</p>`;
    }
    const result = destination.lastTest;
    if (url.searchParams.get('tested') !== destination.kind || !result) return h``;
    return result.ok
        ? h`<p class="note ok" role="status">Test alert sent to ${destination.host}: OK. It should have arrived by now.</p>`
        : h`<p class="error" role="status">Test alert sent to ${destination.host}: failed. ${result.error ?? ''}</p>`;
};

const alertsSection = (ctx: AdminContext, view: StatusView, url: URL, nowMs: number): Safe =>
    h`<section class="card" aria-labelledby="alerts-title"><h2 id="alerts-title">Alerts</h2>
${KINDS.map(({ kind, name, variable }) => {
    const destination = view.destinations.find((d) => d.kind === kind);
    if (!destination) {
        return h`<div class="destination"><h3>${name}</h3><p class="note">Off (${variable} is not set).</p></div>`;
    }
    return h`<div class="destination"><h3>${name}</h3>
${testBanner(destination, url)}
<dl class="detail-list lines">
${item('State', 'on')}
${item('Destination', h`<code>${destination.origin}</code> <span class="muted">(the rest of the address is a secret and is not shown)</span>`)}
${item('Latest delivery', resultText(destination.lastDelivery, nowMs))}
${item('Latest test', resultText(destination.lastTest, nowMs))}
</dl>
<form method="post" action="${TEST_ALERT_ROUTE}">${hiddenFields(ctx, { destination: kind })}<button type="submit" aria-label="Send test alert to the ${name} destination">Send test alert</button></form></div>`;
})}
<p class="note">A test is a real notification, marked as a test, sent the same way as every other alert; this page waits up to 5 seconds for the answer. At most one test per destination every ${TEST_INTERVAL_MS / 1000} seconds.</p></section>`;

const featuresSection = (view: StatusView): Safe => {
    const { traffic, admin } = view;
    const bind = (host: string | undefined, port: number | undefined): Safe | string =>
        port === undefined ? unknown : `${host === undefined || host === '' ? 'all interfaces' : host}, port ${port}`;
    return h`<section class="card" aria-labelledby="traffic-title"><h2 id="traffic-title">Traffic accounting</h2>
${
    traffic.on
        ? h`<dl class="detail-list lines">
${item('State', 'on')}
${item('Listening on (UDP)', bind(traffic.host, traffic.port))}
${item('Upload counting', traffic.upload ? 'on' : h`off <span class="muted">(TRAFFIC_UPLOAD is not set)</span>`)}
${item('Packets accepted', count(traffic.accepted))}
${item('Packets ignored', count(traffic.ignored))}
</dl><p class="note">Counted since NIW started. A packet is ignored when its sender is not allowed or it is not one of nginx's log lines.</p>`
        : h`<p class="note">Off (TRAFFIC_SYSLOG_PORT is not set).</p>`
}</section>
<section class="card" aria-labelledby="admin-title"><h2 id="admin-title">Admin pages</h2>
<dl class="detail-list lines">
${item('Listening on', bind(admin.host, admin.port))}
${item('Default theme', admin.theme)}
</dl></section>`;
};

export const statusPage =
    (ctx: AdminContext): AppHandler =>
    (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'STATUS');
        const view = buildStatus(ctx);
        const nowMs = ctx.now();
        sendPage(res, {
            title: 'Status',
            section: 'status',
            here: STATUS_ROUTE,
            csrfToken: ctx.csrfToken,
            theme: themeOf(req, ctx.defaultTheme),
            body: h`<h1>Status</h1>
<p class="note">How this instance is set up, and whether its parts work. Nothing on this page is a secret: keys, one-time code secrets, passwords, tokens and the private part of alert addresses are never shown.</p>
${versionSection(view)}
<section class="card" aria-labelledby="checks-title"><h2 id="checks-title">Security checklist</h2>
<ul class="checks">${view.checks.map(checkItem)}</ul></section>
${policySection(view)}
${stateSection(ctx, view, res.locals.url, nowMs)}
${alertsSection(ctx, view, res.locals.url, nowMs)}
${featuresSection(view)}`,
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
        sendPage(res, {
            title: 'Reset traffic data',
            section: 'status',
            here: STATUS_ROUTE,
            csrfToken: ctx.csrfToken,
            theme: themeOf(req, ctx.defaultTheme),
            body: h`<h1>Reset traffic data?</h1>
<section class="card">
<p>This deletes all traffic history and totals. Who is let in and invites are kept.</p>
<form method="post" action="${RESET_TRAFFIC_CONFIRM_ROUTE}">${hiddenFields(ctx, {})}<button type="submit" class="danger">Delete the traffic data</button> <a class="button" href="${STATUS_ROUTE}">Cancel</a></form>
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
