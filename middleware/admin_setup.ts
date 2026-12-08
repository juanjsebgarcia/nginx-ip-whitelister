import { siteOf } from '../lib/activity.ts';
import { ago, clockTime, isoTime, stamp } from '../lib/admin_format.ts';
import { sendPage, themeOf } from '../lib/admin_html.ts';
import { buildSnapshot } from '../lib/admin_model.ts';
import type { AdminContext } from '../lib/admin_model.ts';
import type { AppHandler } from '../lib/context.ts';
import { readForm } from '../lib/form.ts';
import { h } from '../lib/html.ts';
import type { Safe } from '../lib/html.ts';
import { MAX_LIVE_PROBES, PROBE_PARAM, PROBE_TTL_MS, probeChecks, probeState, requestProblems } from '../lib/probes.ts';
import type { Check, CheckState, Probe } from '../lib/probes.ts';
import {
    DEFAULT_UPSTREAM_HOST,
    NGINX_LOG_FORMAT,
    NPM_HTTP_TOP_FILE,
    snippetsFor,
    upstreamOf,
} from '../lib/snippets.ts';
import { formatTimestamp } from '../lib/time.ts';
import { hiddenFields } from './admin_invites.ts';

// The Setup page: for every site the text to paste into the reverse proxy
// (lib/snippets.ts), the setup checker (lib/probes.ts) and when the proxy last
// asked about the site. A site's own page only points here. The other route
// starts a check.

export const SETUP_ROUTE = '/admin/setup';
export const SETUP_CHECK_ROUTE = '/admin/setup-check';

// Site names hold only letters and digits, so they are safe in an id.
const sectionId = (site: string): string => `setup-${site}`;
export const setupHref = (site: string): string => `${SETUP_ROUTE}#${sectionId(site)}`;

const siteHref = (name: string): string => `/admin/sites/${encodeURIComponent(name)}`;

// When the proxy last asked NIW about the site, and whether that request
// looked as the README says it should.
export const lastRequest = (ctx: AdminContext, site: string, nowMs: number): Safe => {
    const last = ctx.probes.lastRequest(site);
    if (!last) return h`<span class="badge st-pending">Never</span> <span class="detail">since NIW started</span>`;
    const problems = requestProblems(last);
    const when = h`<time datetime="${isoTime(last.at)}" title="${formatTimestamp(last.at)}">${stamp(last.at, nowMs)}</time> <span class="detail">(${ago(last.at, nowMs)})</span>`;
    return problems.length === 0
        ? h`${when} <span class="badge st-ok">Looked right</span>`
        : h`${when} <span class="badge sv-alert">Looked wrong</span> <span class="detail">${problems.join('; ')}</span>`;
};

const BADGES: Readonly<Record<CheckState, { css: string; text: string }>> = {
    pass: { css: 'st-ok', text: 'OK' },
    warn: { css: 'sv-warning', text: 'Warning' },
    fail: { css: 'sv-alert', text: 'Problem' },
    info: { css: 'sv-notice', text: 'Note' },
    wait: { css: 'st-pending', text: 'Waiting' },
};

const checkRow = (check: Check): Safe =>
    h`<li class="check ck-${check.state}" data-check="${check.id}"><span class="badge ${BADGES[check.state].css}">${BADGES[check.state].text}</span> <strong>${check.title}</strong><span class="detail">${check.detail}</span></li>`;

const verdict = (checks: readonly Check[]): Safe => {
    const fails = checks.filter((check) => check.state === 'fail').length;
    const warns = checks.filter((check) => check.state === 'warn').length;
    const some = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
    if (fails > 0) {
        return h`<p class="error verdict" role="status">${some(fails, 'problem')} found${warns > 0 ? ` and ${some(warns, 'warning')}` : ''}. Each one says below what to change.</p>`;
    }
    if (warns > 0) {
        return h`<p class="warn verdict" role="status">The proxy reaches NIW, with ${some(warns, 'warning')}: see below.</p>`;
    }
    return h`<p class="ok verdict" role="status">All checks passed: the proxy sends NIW what it needs for this site.</p>`;
};

const probeBlock = (ctx: AdminContext, probe: Probe, nowMs: number): Safe => {
    const fileMode = ctx.policyProvider.lookup !== undefined;
    const state = probeState(probe, nowMs);
    const checks = probeChecks(probe, nowMs, fileMode);
    const list = h`<ul class="checks">${checks.map(checkRow)}</ul>`;
    if (state !== 'waiting' || probe.token === undefined) {
        return h`<div class="probe" data-probe="${state}">
<p class="note">Check started at ${clockTime(probe.createdAt)}.</p>
${state === 'seen' ? verdict(checks) : ''}
${list}</div>`;
    }
    const publicUrl = ctx.policyProvider.lookup?.(probe.site)?.publicUrl;
    const link = `${publicUrl ?? ''}/?${PROBE_PARAM}=${probe.token}`;
    return h`<div class="probe" data-probe="waiting">
<p>Open this link <strong>on a phone that is using mobile data, with Wi-Fi off</strong>, so that the request comes from outside your home network:</p>
<p class="linkbox"><code id="probe-link-${probe.site}" class="copyable">${link}</code> <button type="button" class="js-only primary" data-copy="probe-link-${probe.site}">Copy</button></p>
${
    publicUrl === undefined
        ? h`<p class="note">This site has no <code>publicUrl</code> setting, so only the end of the link is shown: put the address of the site in front of it, for example <code>https://your.domain</code> followed by the text above.</p>`
        : ''
}
<p class="note">The phone will most likely show an error page ("403 Forbidden"). That is expected: the link lets nobody in, it only lets NIW see what the proxy sends. It is recorded once, works until ${clockTime(probe.expiresAt)} and is kept in memory only. Afterwards press Refresh at the top of this page (or switch Live on).</p>
${list}</div>`;
};

const snippetBlock = (id: string, snippet: string): Safe =>
    h`<div class="snippet"><pre><code id="${id}">${snippet}</code></pre><button type="button" class="js-only" data-copy="${id}">Copy</button></div>`;

// What a site's own page shows: when the proxy last asked, and the way to the Setup page.
export const setupPointer = (ctx: AdminContext, site: string, nowMs: number): Safe =>
    h`<section class="card setup-pointer" aria-labelledby="setup-title"><h2 id="setup-title">Proxy setup</h2>
<dl class="detail-list"><div><dt>Last request from the proxy</dt><dd data-last-request>${lastRequest(ctx, site, nowMs)}</dd></div></dl>
<p>The text to paste into the proxy and the "Check setup" button for this site are on the <a href="${setupHref(site)}">Setup page</a>.</p>
</section>`;

// One site on the Setup page: the check, then the text for each kind of proxy.
const siteSetup = (ctx: AdminContext, site: string, nowMs: number): Safe => {
    const fileMode = ctx.policyProvider.lookup !== undefined;
    const snippets = snippetsFor(site, ctx.proxy, !fileMode);
    const probe = ctx.probes.forSite(site);
    const publicUrl = ctx.policyProvider.lookup?.(site)?.publicUrl;
    const id = sectionId(site);
    const press = probe ? 'Check again' : 'Check setup';
    return h`<section class="card setup" id="${id}" data-site="${site}" aria-labelledby="${id}-title"><h2 id="${id}-title">Site <a href="${siteHref(site)}">${site}</a>${publicUrl === undefined ? '' : h` <span class="site-url">${publicUrl}</span>`}</h2>
<dl class="detail-list"><div><dt>Last request from the proxy</dt><dd data-last-request>${lastRequest(ctx, site, nowMs)}</dd></div></dl>
<h3>Check setup</h3>
<p class="note">Proves that the reverse proxy asks NIW about this site and sends what NIW needs. It makes a link that works once, for ${PROBE_TTL_MS / 60000} minutes; opening it lets nobody in.</p>
<form method="post" action="${SETUP_CHECK_ROUTE}">${hiddenFields(ctx, { site })}<button type="submit" class="${probe ? '' : 'primary'}" aria-label="${press} for site ${site}">${press}</button></form>
${probe ? probeBlock(ctx, probe, nowMs) : ''}
<h3>What to paste into the proxy</h3>
<details id="setup-npm-${site}" open><summary>Nginx Proxy Manager</summary>
<p>Edit the proxy host, open its <strong>Advanced</strong> tab and paste this into "Custom Nginx Configuration":</p>
${snippetBlock(`snippet-npm-${site}`, snippets.npmAdvanced)}
${
    snippets.npmHttpTop === null
        ? ''
        : h`<p class="note">It also needs the one line for the whole of Nginx Proxy Manager, <a href="#setup-once">at the top of this page</a>.</p>`
}
</details>
<details id="setup-nginx-${site}"><summary>Plain nginx</summary>
<p>For nginx without Nginx Proxy Manager. It needs the <code>auth_request</code> module (check <code>nginx -V</code>). The comments say which block each part belongs in.</p>
${snippetBlock(`snippet-nginx-${site}`, snippets.nginx)}
</details>
<details id="setup-caddy-${site}"><summary>Caddy (untested)</summary>
<p>Adapted from the original project's example and not yet tested against this version.${ctx.proxy.trafficPort === null ? '' : ' Traffic accounting reads the access log of nginx only, so there is nothing for it here.'}</p>
${snippetBlock(`snippet-caddy-${site}`, snippets.caddy)}
</details>
</section>`;
};

// What is true of every site: said once, above them.
const setupIntro = (ctx: AdminContext): Safe => {
    const fileMode = ctx.policyProvider.lookup !== undefined;
    const address = new URL(upstreamOf(ctx.proxy)).host;
    return h`<p class="note">For each site: the text to paste into the reverse proxy, and a "Check setup" button that proves whether the proxy is wired correctly. The snippets hold no key, code or password: only the site's name, NIW's address, ports and timeouts.</p>
${
    ctx.proxy.upstream !== null
        ? h`<p class="note">NIW's address in these snippets, <code>${address}</code>, comes from <code>PROXY_UPSTREAM</code>.</p>`
        : h`<p class="note warn">These snippets say <code>${address}</code>: <code>${DEFAULT_UPSTREAM_HOST}</code> is the name of NIW's container on the Docker network it shares with the proxy (<code>hostname: ${DEFAULT_UPSTREAM_HOST}</code> in the example compose file) and ${ctx.proxy.port} is <code>PORT</code>. NIW cannot know how your proxy reaches it. If that is by another name or address, change it in the text you paste, or set <code>PROXY_UPSTREAM</code> (for example <code>PROXY_UPSTREAM=http://192.168.1.10:${ctx.proxy.port}</code>) and these snippets will use it.</p>`
}
${
    fileMode
        ? ''
        : h`<p class="note warn">This NIW takes its policy from request headers, so the proxy also needs its <code>proxy_set_header x-nipw-...</code> lines inside the same <code>location = /__auth</code> block. They hold your keys, so they are never shown here.</p>`
}
${
    ctx.proxy.trafficPort === null
        ? ''
        : h`<section class="card setup" id="setup-once" aria-labelledby="setup-once-title"><h2 id="setup-once-title">Once, for all sites</h2>
<p>Traffic accounting needs this line once for the whole of Nginx Proxy Manager, not per proxy host. Put it in the file <code>${NPM_HTTP_TOP_FILE}</code> (inside the <code>/data</code> volume; create the file if it is not there), then restart Nginx Proxy Manager. Without it the proxy hosts below are refused, because the format name is unknown.</p>
${snippetBlock('snippet-npm-http', NGINX_LOG_FORMAT)}
<p class="note">Plain nginx needs the same line in its <code>http</code> block; each site's "Plain nginx" text below includes it.</p>
</section>`
}`;
};

export const setupPage =
    (ctx: AdminContext): AppHandler =>
    (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'SETUP');
        const snapshot = buildSnapshot(ctx);
        const names = snapshot.sites.map((site) => site.name);
        sendPage(res, {
            title: 'Setup',
            section: 'setup',
            here: SETUP_ROUTE,
            csrfToken: ctx.csrfToken,
            theme: themeOf(req, ctx.defaultTheme),
            live: { rev: snapshot.rev, now: snapshot.now },
            body: h`<h1>Setup</h1>
${
    names.length === 0
        ? h`<p class="note card">No site has been used yet. Sites appear here as soon as a visitor reaches one.</p>`
        : h`${setupIntro(ctx)}
${names.length > 1 ? h`<nav class="jump" aria-label="Sites on this page"><span>Jump to:</span> ${names.map((name) => h`<a href="#${sectionId(name)}">${name}</a> `)}</nav>` : ''}
${names.map((name) => siteSetup(ctx, name, snapshot.now))}`
}`,
        });
        res.locals.logger.info('Viewed the setup.');
    };

const MAX_PROBES_TEXT = `${MAX_LIVE_PROBES} checks are waiting already, which is the limit. Wait for one to finish (they end after ${PROBE_TTL_MS / 60000} minutes) and try again.`;

// Starts a check for one site: POST only, with the token of the admin forms.
export const adminSetupCheck =
    (ctx: AdminContext): AppHandler =>
    async (req, res) => {
        const { logger } = res.locals;
        logger.addMeta('ADMIN', 'SETUP_CHECK');
        if (req.method !== 'POST') {
            res.statusCode = 405;
            res.setHeader('Allow', 'POST');
            logger.warn(`Setup check attempted with method ${req.method ?? ''}.`);
            res.end('METHOD NOT ALLOWED');
            return;
        }
        const form = await readForm(req);
        if (!ctx.isValidToken(form?.get('token') ?? '')) {
            res.statusCode = 403;
            logger.warn('Setup check attempted with a missing or wrong token.');
            res.end('BAD TOKEN');
            return;
        }
        const site = form?.get('site') ?? '';
        // the sites that have a page: those of the config file, or the whitelists in use
        const known = ctx.policyProvider.siteNames
            ? ctx.policyProvider.siteNames.includes(site)
            : [...ctx.store.keys()].some((store) => siteOf(store) === site);
        if (!known) {
            res.statusCode = 400;
            logger.warn('Setup check attempted for a site that does not exist.');
            res.end('NO SUCH SITE');
            return;
        }
        const made = ctx.probes.create(site);
        if (!made) {
            res.statusCode = 409;
            logger.warn('Setup check refused: too many are waiting.');
            res.end(MAX_PROBES_TEXT);
            return;
        }
        // the token goes to the Setup page and nowhere else
        logger.addScrubString(made.token);
        logger.addMeta('site', site);
        logger.info('Setup check started.');
        res.statusCode = 303;
        res.setHeader('Location', setupHref(site));
        res.end();
    };
