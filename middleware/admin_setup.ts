import { siteOf } from '../lib/activity.ts';
import { isoTime } from '../lib/admin_format.ts';
import { chosenLocale, languageOf, liveChoice, sendPage, themeOf } from '../lib/admin_html.ts';
import { buildSnapshot } from '../lib/admin_model.ts';
import type { AdminContext } from '../lib/admin_model.ts';
import type { AppHandler } from '../lib/context.ts';
import { readForm } from '../lib/form.ts';
import { h } from '../lib/html.ts';
import type { Safe } from '../lib/html.ts';
import type { I18n } from '../lib/i18n.ts';
import { MAX_LIVE_PROBES, PROBE_PARAM, PROBE_TTL_MS, probeChecks, probeState, requestProblems } from '../lib/probes.ts';
import type { Check, CheckState, Probe } from '../lib/probes.ts';
import {
    DEFAULT_UPSTREAM_HOST,
    NGINX_LOG_FORMAT,
    NPM_HTTP_TOP_FILE,
    snippetsFor,
    upstreamOf,
} from '../lib/snippets.ts';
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

// When the proxy last asked Nginx Pinhole about the site, and whether that request
// looked as the README says it should. `stacked` is for a table cell: the
// same words on two lines, always two, so that every row is as tall as the next.
export const lastRequest = (ctx: AdminContext, i: I18n, site: string, nowMs: number, stacked = false): Safe => {
    const { t } = i;
    const last = ctx.probes.lastRequest(site);
    const lines = (first: Safe, second: Safe): Safe =>
        stacked
            ? h`<span class="line">${first}</span><span class="line detail">${second}</span>`
            : h`${first} <span class="detail">${second}</span>`;
    if (!last) {
        return lines(h`<span class="badge st-pending">${t('setup.never')}</span>`, h`${t('setup.sinceStart')}`);
    }
    const problems = requestProblems(last, i);
    const when = h`<time datetime="${isoTime(last.at)}" title="${i.dateTime(last.at)}">${i.stamp(last.at, nowMs)}</time>`;
    const ago = h`(${i.ago(last.at, nowMs)})`;
    if (stacked) {
        return problems.length === 0
            ? lines(h`${when} <span class="badge st-ok">${t('setup.lookedRight')}</span>`, ago)
            : lines(
                  h`${when} <span class="badge sv-alert">${t('setup.lookedWrong')}</span>`,
                  h`${ago} ${problems.join('; ')}`,
              );
    }
    return problems.length === 0
        ? h`${when} <span class="detail">${ago}</span> <span class="badge st-ok">${t('setup.lookedRight')}</span>`
        : h`${when} <span class="detail">${ago}</span> <span class="badge sv-alert">${t('setup.lookedWrong')}</span> <span class="detail">${problems.join('; ')}</span>`;
};

const BADGES: Readonly<Record<CheckState, string>> = {
    pass: 'st-ok',
    warn: 'sv-warning',
    fail: 'sv-alert',
    info: 'sv-notice',
    wait: 'st-pending',
};

const checkRow = ({ t }: I18n, check: Check): Safe =>
    h`<li class="check ck-${check.state}" data-check="${check.id}"><span class="badge ${BADGES[check.state]}">${t(`setup.badge.${check.state}`)}</span> <strong>${check.title}</strong><span class="detail">${check.detail}</span></li>`;

const verdict = ({ t }: I18n, checks: readonly Check[]): Safe => {
    const fails = checks.filter((check) => check.state === 'fail').length;
    const warns = checks.filter((check) => check.state === 'warn').length;
    if (fails > 0) {
        const also = warns > 0 ? ` ${t('setup.verdict.alsoWarn', { count: warns })}` : '';
        return h`<p class="error verdict" role="status">${t('setup.verdict.fail', { count: fails })}${also} ${t('setup.verdict.below')}</p>`;
    }
    if (warns > 0) {
        return h`<p class="warn verdict" role="status">${t('setup.verdict.warn', { count: warns })}</p>`;
    }
    return h`<p class="ok verdict" role="status">${t('setup.verdict.pass')}</p>`;
};

const probeBlock = (ctx: AdminContext, i: I18n, probe: Probe, nowMs: number): Safe => {
    const { t } = i;
    const fileMode = ctx.policyProvider.lookup !== undefined;
    const state = probeState(probe, nowMs);
    const checks = probeChecks(probe, nowMs, fileMode, i);
    const list = h`<ul class="checks">${checks.map((check) => checkRow(i, check))}</ul>`;
    if (state !== 'waiting' || probe.token === undefined) {
        return h`<div class="probe" data-probe="${state}">
<p class="note">${t('setup.started', { time: i.clock(probe.createdAt) })}</p>
${state === 'seen' ? verdict(i, checks) : ''}
${list}</div>`;
    }
    const publicUrl = ctx.policyProvider.lookup?.(probe.site)?.publicUrl;
    const link = `${publicUrl ?? ''}/?${PROBE_PARAM}=${probe.token}`;
    return h`<div class="probe" data-probe="waiting">
<p>${i.h('setup.open')}</p>
<p class="linkbox"><code id="probe-link-${probe.site}" class="copyable">${link}</code> <button type="button" class="js-only primary" data-copy="probe-link-${probe.site}">${t('common.copy')}</button></p>
${publicUrl === undefined ? h`<p class="note">${i.h('setup.noPublicUrl')}</p>` : ''}
<p class="note">${t('setup.expect', { time: i.clock(probe.expiresAt) })}</p>
${list}</div>`;
};

const snippetBlock = ({ t }: I18n, id: string, snippet: string): Safe =>
    h`<div class="snippet"><pre><code id="${id}">${snippet}</code></pre><button type="button" class="js-only" data-copy="${id}">${t('common.copy')}</button></div>`;

// What a site's own page shows: when the proxy last asked, and the way to the Setup page.
export const setupPointer = (ctx: AdminContext, i: I18n, site: string, nowMs: number): Safe =>
    h`<section class="card setup-pointer" aria-labelledby="setup-title"><h2 id="setup-title">${i.t('setup.title')}</h2>
<dl class="detail-list"><div><dt>${i.t('col.lastProxyRequest')}</dt><dd data-last-request>${lastRequest(ctx, i, site, nowMs)}</dd></div></dl>
<p>${i.h('setup.pointer', { a: h`<a href="${setupHref(site)}">` })}</p>
</section>`;

// One site on the Setup page: the check, then the text for each kind of proxy.
const siteSetup = (ctx: AdminContext, i: I18n, site: string, nowMs: number): Safe => {
    const { t } = i;
    const fileMode = ctx.policyProvider.lookup !== undefined;
    const snippets = snippetsFor(site, ctx.proxy, !fileMode);
    const probe = ctx.probes.forSite(site);
    const publicUrl = ctx.policyProvider.lookup?.(site)?.publicUrl;
    const id = sectionId(site);
    return h`<section class="card setup" id="${id}" data-site="${site}" aria-labelledby="${id}-title"><h2 id="${id}-title">${i.h('common.siteNamed', { name: h`<a href="${siteHref(site)}">${site}</a>` })}${publicUrl === undefined ? '' : h` <span class="site-url">${publicUrl}</span>`}</h2>
<dl class="detail-list"><div><dt>${t('col.lastProxyRequest')}</dt><dd data-last-request>${lastRequest(ctx, i, site, nowMs)}</dd></div></dl>
<h3>${t('setup.check')}</h3>
<p class="note">${t('setup.checkNote', { minutes: PROBE_TTL_MS / 60000 })}</p>
<form method="post" action="${SETUP_CHECK_ROUTE}">${hiddenFields(ctx, { site })}<button type="submit" class="${probe ? '' : 'primary'}" aria-label="${t(probe ? 'setup.checkAgainFor' : 'setup.checkFor', { site })}">${t(probe ? 'setup.checkAgain' : 'setup.check')}</button></form>
${probe ? probeBlock(ctx, i, probe, nowMs) : ''}
<h3>${t('setup.paste')}</h3>
<details id="setup-npm-${site}" open><summary>Nginx Proxy Manager</summary>
<p>${i.h('setup.npm.intro')}</p>
${snippetBlock(i, `snippet-npm-${site}`, snippets.npmAdvanced)}
${snippets.npmHttpTop === null ? '' : h`<p class="note">${i.h('setup.npm.alsoOnce', { a: h`<a href="#setup-once">` })}</p>`}
</details>
<details id="setup-nginx-${site}"><summary>${t('setup.nginx.summary')}</summary>
<p>${i.h('setup.nginx.intro')}</p>
${snippetBlock(i, `snippet-nginx-${site}`, snippets.nginx)}
</details>
<details id="setup-caddy-${site}"><summary>${t('setup.caddy.summary')}</summary>
<p>${t('setup.caddy.intro')}${ctx.proxy.trafficPort === null ? '' : ` ${t('setup.caddy.traffic')}`}</p>
${snippetBlock(i, `snippet-caddy-${site}`, snippets.caddy)}
</details>
</section>`;
};

// What is true of every site: said once, above them.
const setupIntro = (ctx: AdminContext, i: I18n): Safe => {
    const { t } = i;
    const fileMode = ctx.policyProvider.lookup !== undefined;
    const address = new URL(upstreamOf(ctx.proxy)).host;
    const code = (text: string): Safe => h`<code>${text}</code>`;
    return h`<p class="note">${t('setup.intro')}</p>
${
    ctx.proxy.upstream !== null
        ? h`<p class="note">${i.h('setup.upstreamExplicit', { address: code(address) })}</p>`
        : h`<p class="note warn">${i.h('setup.upstreamDefault', {
              address: code(address),
              host: code(DEFAULT_UPSTREAM_HOST),
              hostname: code(`hostname: ${DEFAULT_UPSTREAM_HOST}`),
              port: String(ctx.proxy.port),
              example: code(`PROXY_UPSTREAM=http://192.168.1.10:${ctx.proxy.port}`),
          })}</p>`
}
${fileMode ? '' : h`<p class="note warn">${i.h('setup.headerMode')}</p>`}
${
    ctx.proxy.trafficPort === null
        ? ''
        : h`<section class="card setup" id="setup-once" aria-labelledby="setup-once-title"><h2 id="setup-once-title">${t('setup.once.title')}</h2>
<p>${i.h('setup.once.body', { file: code(NPM_HTTP_TOP_FILE) })}</p>
${snippetBlock(i, 'snippet-npm-http', NGINX_LOG_FORMAT)}
<p class="note">${i.h('setup.once.nginx')}</p>
</section>`
}`;
};

export const setupPage =
    (ctx: AdminContext): AppHandler =>
    (req, res) => {
        res.locals.logger.addMeta('ADMIN', 'SETUP');
        const i = languageOf(req, ctx);
        const { t } = i;
        const snapshot = buildSnapshot(ctx, i);
        const names = snapshot.sites.map((site) => site.name);
        sendPage(res, {
            title: t('nav.setup'),
            section: 'setup',
            here: SETUP_ROUTE,
            csrfToken: ctx.csrfToken,
            theme: themeOf(req, ctx),
            automaticLanguage: chosenLocale(req, ctx) === undefined,
            i,
            live: { rev: snapshot.rev, now: snapshot.now, stored: liveChoice(ctx) },
            body: h`${
                names.length === 0
                    ? h`<p class="note card">${t('overview.empty')}</p>`
                    : h`${setupIntro(ctx, i)}
${names.length > 1 ? h`<nav class="jump" aria-label="${t('setup.jump.label')}"><span>${t('setup.jump')}</span> ${names.map((name) => h`<a href="#${sectionId(name)}">${name}</a> `)}</nav>` : ''}
${names.map((name) => siteSetup(ctx, i, name, snapshot.now))}`
            }`,
        });
        res.locals.logger.info('Viewed the setup.');
    };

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
            // a sentence for the person who pressed the button, so in their language
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end(
                languageOf(req, ctx).t('setup.tooMany', {
                    max: MAX_LIVE_PROBES,
                    minutes: PROBE_TTL_MS / 60000,
                }),
            );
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
