import packageJson from '../package.json' with { type: 'json' };
import type { IncomingMessage } from 'node:http';
import { clockTime } from './admin_format.ts';
import type { AdminContext, ChartData } from './admin_model.ts';
import type { Colour } from './colours.ts';
import type { AppResponse } from './context.ts';
import { h, raw, text } from './html.ts';
import type { Safe } from './html.ts';
import { LANGUAGE_COOKIE, LOCALES, i18n, isLocale, negotiate, scriptMessages } from './i18n.ts';
import type { I18n, Locale } from './i18n.ts';
import { faviconURI, inlineWordmark } from './logo.ts';
import { randomToken } from './tokens.ts';

// The shared frame of the admin pages: layout, navigation, themes, languages,
// headers and the small SVG pieces. The pages themselves are in
// middleware/admin_pages.ts; their words are in lib/i18n/.

// The only place that names the product on the admin pages: the logo, the
// titles, and every message that mentions it ({product} in lib/i18n).
export const PRODUCT_NAME = 'Nginx Pinhole';

// The name of each theme is the message "theme.<value>" (lib/i18n/en-GB.ts).
export const THEMES = [
    { value: 'auto' },
    { value: 'light' },
    { value: 'dark' },
    { value: 'contrast' },
    { value: 'rain' },
    { value: 'hackerman' },
    { value: 'router' },
    { value: 'console' },
    { value: 'teletext' },
] as const;
export type Theme = (typeof THEMES)[number]['value'];
export const isTheme = (value: string): value is Theme => THEMES.some((theme) => theme.value === value);
export const THEME_COOKIE = 'admin_theme';

export const cookieOf = (req: IncomingMessage, wanted: string): string | undefined => {
    for (const part of (req.headers.cookie ?? '').split(';')) {
        const [name, ...rest] = part.trim().split('=');
        if (name === wanted) return rest.join('=');
    }
    return undefined;
};

// What a page needs to know to choose its theme and its language: the
// defaults, and the state database, which holds what the admin chose when
// there is a STATE_FILE (lib/preferences.ts).
type Choices = Pick<AdminContext, 'defaultTheme' | 'defaultLanguage' | 'persistence'>;

// The theme of a page. With a state database that alone says what was
// chosen, the same for every browser; without one the browser's cookie does,
// when it names a known theme. Else the default.
export const themeOf = (req: IncomingMessage, ctx: Choices): Theme => {
    if (ctx.persistence.persistent) return ctx.persistence.preferences.theme ?? ctx.defaultTheme;
    const value = cookieOf(req, THEME_COOKIE) ?? '';
    return isTheme(value) ? value : ctx.defaultTheme;
};

// The language of a request: the one chosen with the selector, else the best
// one we have for the browser's Accept-Language, else the default.
export const localeOf = (req: IncomingMessage, ctx: Choices): Locale =>
    chosenLocale(req, ctx) ?? negotiate(req.headers['accept-language']) ?? ctx.defaultLanguage;

// The language chosen with the selector, or undefined when none is: then the
// language is "Automatic" and follows the browser. As for the theme, the
// choice is in the state database when there is one, and only there: a cookie
// left in one browser does not undo an "Automatic" chosen in another. (The
// cookies of a version that had no such database are taken over once: see
// adoptCookies in middleware/admin_theme.ts.)
export const chosenLocale = (req: IncomingMessage, ctx: Choices): Locale | undefined => {
    if (ctx.persistence.persistent) return ctx.persistence.preferences.language;
    const chosen = cookieOf(req, LANGUAGE_COOKIE) ?? '';
    return isLocale(chosen) ? chosen : undefined;
};
// What the language menu posts for "Automatic"; no language has this tag.
export const AUTOMATIC_LANGUAGE = 'auto';
export const languageOf = (req: IncomingMessage, ctx: Choices): I18n => i18n(localeOf(req, ctx));

// Whether the Live view is on, for the toolbar: what the state database holds
// (null when nothing was chosen yet), or undefined without a STATE_FILE, when
// each browser remembers it for itself.
export const liveChoice = (ctx: Pick<AdminContext, 'persistence'>): boolean | null | undefined =>
    ctx.persistence.persistent ? (ctx.persistence.preferences.live ?? null) : undefined;

// Where a form sends the browser back to. Only a path of the admin pages is
// taken, so that a form cannot be made to redirect anywhere else.
const SAFE_NEXT = /^\/admin(?:\/[A-Za-z0-9._~%-]*)*(?:\?[A-Za-z0-9._~%&=+-]*)?$/;
export const safeNext = (value: string | null | undefined, fallback: string): string =>
    value !== null && value !== undefined && SAFE_NEXT.test(value) ? value : fallback;

export type Section = 'overview' | 'sites' | 'keys' | 'invites' | 'setup' | 'activity' | 'status';

// The text of each is the message "nav.<section>".
const NAV: readonly { section: Section; href: string }[] = [
    { section: 'overview', href: '/admin/' },
    { section: 'sites', href: '/admin/services' },
    { section: 'keys', href: '/admin/keys' },
    { section: 'invites', href: '/admin/invites' },
    { section: 'setup', href: '/admin/setup' },
    { section: 'activity', href: '/admin/activity' },
    { section: 'status', href: '/admin/status' },
];

export const THEME_ROUTE = '/admin/theme';
export const LANGUAGE_ROUTE = '/admin/language';
export const LIVE_ROUTE = '/admin/live';

// An inline favicon, so that the browser does not ask for /favicon.ico. It has
// colours of its own: a favicon cannot follow the theme of the page.
const FAVICON = faviconURI(PRODUCT_NAME);

// The height of the wordmark in the header, in CSS pixels.
const LOGO_HEIGHT = 30;

export interface PageOptions {
    title: string;
    section: Section;
    // the path (and query) of this page, to come back to after the theme form
    here: string;
    body: Safe;
    csrfToken: string;
    theme: Theme;
    // no language was chosen with the selector: the page follows the browser
    automaticLanguage: boolean;
    // how many lines of the security checklist need attention (attentionOf)
    attention: number;
    // the language of the page
    i: I18n;
    status?: number;
    // Set on the pages that can follow the live state: the toolbar with the
    // Live switch is shown, and the script compares `rev` (what is on the page)
    // with the same page fetched later.
    // `stored` is liveChoice(ctx): whether the switch is on, when the state
    // database remembers it.
    live?: { rev: string; now: number; stored: boolean | null | undefined };
    // What the page's h1 says, when that is more than the plain title.
    heading?: Safe;
    // The trail that leads back from a page inside a section, above the heading.
    crumbs?: Safe;
}

// The two icons of the header's menus. They are drawn in the colour of the
// text around them, so they follow every theme.
const icon = (shapes: Safe): Safe =>
    h`<svg class="icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${shapes}</svg>`;
const GLOBE = icon(
    raw(
        '<circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18M4.6 7h14.8M4.6 17h14.8" />',
    ),
);
const BRUSH = icon(
    raw(
        '<path d="M20.4 3.6a2 2 0 0 0-2.9 0L9.6 11.5l2.9 2.9 7.9-7.9a2 2 0 0 0 0-2.9Z" /><path d="M8.6 12.6c-2.3 0-3.9 1.6-3.9 3.7 0 1.6-.8 2.6-1.9 3.2 1.4.8 3 1 4.6 1 2.7 0 4.6-1.8 4.6-4.2" />',
    ),
);

interface MenuItem {
    value: string;
    label: string;
    // the language the label is written in, when that is not the page's
    lang?: string;
    current: boolean;
}

// One choice of the header, the theme or the language: a small button with an
// icon that opens a list. It is a <details> around a form in which every
// choice is a submit button, so it opens, closes and posts without scripts;
// the script only closes it on Escape or a click elsewhere. `name` says what
// the icon stands for and what is chosen now ("Theme: Dark").
// The padlock of the header: the state of the Status page's security
// checklist, and the way to it. Open and coloured with a number when lines of
// it need attention; closed and quiet when none does. It never says that
// anything is safe: only that the checklist found nothing.
const LOCK_CLOSED = icon(h`<rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />`);
const LOCK_OPEN = icon(h`<rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 7.5-2" />`);
export const SECURITY_HREF = '/admin/status#security';
const padlock = ({ t }: I18n, attention: number): Safe => {
    const words = attention > 0 ? t('lock.attention', { count: attention }) : t('lock.ok');
    return h`<a class="lock${attention > 0 ? ' warn' : ''}" href="${SECURITY_HREF}" data-lock="${attention}" aria-label="${words}" title="${words}">${attention > 0 ? h`${LOCK_OPEN}<span class="lock-count" aria-hidden="true">${attention}</span>` : LOCK_CLOSED}</a>`;
};

const menu = (
    kind: string,
    picture: Safe,
    name: string,
    action: string,
    field: string,
    items: readonly MenuItem[],
    csrfToken: string,
    here: string,
): Safe =>
    h`<details class="menu ${kind}" data-menu>
        <summary aria-label="${name}" title="${name}">${picture}</summary>
        <form class="menu-panel" method="post" action="${action}">
            <input type="hidden" name="token" value="${csrfToken}" />
            <input type="hidden" name="next" value="${here}" />
            <ul class="menu-items">
                ${items.map((item) => h`<li><button type="submit" class="menu-item" name="${field}" value="${item.value}"${item.lang === undefined ? '' : h` lang="${item.lang}"`}${item.current ? raw(' aria-current="true"') : ''}>${item.label}</button></li>`)}
            </ul>
        </form>
    </details>`;

const themeMenu = ({ t }: I18n, csrfToken: string, theme: Theme, here: string): Safe =>
    menu(
        'theme',
        BRUSH,
        t('theme.current', { name: t(`theme.${theme}`) }),
        THEME_ROUTE,
        'theme',
        THEMES.map((item) => ({ value: item.value, label: t(`theme.${item.value}`), current: item.value === theme })),
        csrfToken,
        here,
    );

// Every language is listed under its own name, so that it can be found by
// somebody who cannot read the language the page is in. "Automatic" comes
// first: it takes the choice away, and the page follows the browser again.
// It is the one marked when no language was chosen, and the name of the menu
// then also says which language that came to.
const languageMenu = ({ t, locale }: I18n, csrfToken: string, here: string, automatic: boolean): Safe =>
    menu(
        'language',
        GLOBE,
        t(automatic ? 'language.current.auto' : 'language.current', {
            name: LOCALES.find((item) => item.tag === locale)?.name ?? locale,
        }),
        LANGUAGE_ROUTE,
        'language',
        [
            { value: AUTOMATIC_LANGUAGE, label: t('language.auto'), current: automatic },
            ...LOCALES.map((item) => ({
                value: item.tag,
                label: item.name,
                lang: item.tag,
                current: !automatic && item.tag === locale,
            })),
        ],
        csrfToken,
        here,
    );

// Without scripts the toggle and the dot stay hidden and "Refresh" is the way
// to see new data; the script shows them. When the state database remembers
// the switch (`stored` is not undefined) the page says how it stands, and the
// script posts a change to LIVE_ROUTE with the token of the forms; otherwise
// the script keeps it in the browser.
const liveSwitch = (stored: boolean | null | undefined, csrfToken: string): Safe =>
    stored === undefined
        ? h`<input type="checkbox" data-live-toggle>`
        : h`<input type="checkbox" data-live-toggle data-live-route="${LIVE_ROUTE}" data-live-stored="${stored === null ? '' : stored ? 'on' : 'off'}" data-token="${csrfToken}"${stored ? raw(' checked') : ''}>`;

const toolbar = (
    { t, h: th, clock }: I18n,
    here: string,
    now: number,
    stored: boolean | null | undefined,
    csrfToken: string,
): Safe =>
    h`<div class="toolbar" role="group" aria-label="${t('toolbar.label')}">
<span class="status" data-status>${th('toolbar.updated', { time: h`<time datetime="${new Date(now).toISOString()}">${clock(now)}</time>` })}</span>
<a class="button" href="${here}">${t('toolbar.refresh')}</a>
<label class="live-toggle" hidden>${liveSwitch(stored, csrfToken)} ${t('toolbar.live')}</label>
<button type="button" class="dot" data-live-dot data-state="idle" title="${t('toolbar.noNew')}" hidden><span class="visually-hidden" data-dot-text>${t('toolbar.noNew')}</span></button>
</div>`;

// The head of every admin page: its h1 and, on the pages that can follow the
// live state, the toolbar beside it. sendPage puts it at the top of <main>, so
// no page writes an h1 of its own. The Live view replaces what is around it
// and the words of the h1, and leaves the toolbar's controls where they are
// (static/admin.js, swap). The span is what a theme may stretch or squeeze
// without the h1 losing its place in the row.
export const pageHeader = (
    i: I18n,
    heading: Safe | string,
    live?: { here: string; now: number; stored: boolean | null | undefined; csrfToken: string },
): Safe =>
    h`<div class="page-head" data-page-head><h1><span class="h1-text">${heading}</span></h1>${live ? toolbar(i, live.here, live.now, live.stored, live.csrfToken) : ''}</div>`;

// An empty place in the header that a theme may decorate. It says nothing to
// a screen reader and is not shown unless a theme's CSS shows it. The clock is
// the time the page was made; a theme's script may make it tick.
const decoration = (now: number): Safe =>
    h`<span class="deco deco-head" aria-hidden="true"><span class="deco-clock" data-clock>${clockTime(now)}</span></span>`;

// A second such place, at the far end of the header: the name of the product
// and its version, for a theme that boxes them the way a device once showed
// its model and firmware. The header already says the name to everyone (the
// wordmark), so this too is hidden from assistive technology.
const titleBox = (): Safe =>
    h`<span class="deco deco-title" aria-hidden="true"><span class="deco-name">${PRODUCT_NAME}</span><span class="deco-version">v${packageJson.version}</span></span>`;

// Sends a whole page. The CSP lets the page run nothing but its own nonce'd
// style and script, and talk to nothing but this server.
export const sendPage = (res: AppResponse, options: PageOptions): void => {
    const nonce = randomToken();
    res.statusCode = options.status ?? 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader(
        'Content-Security-Policy',
        `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; img-src data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Language', options.i.locale);
    // a page may show a link only once, and all of them show live numbers
    res.setHeader('Cache-Control', 'no-store');
    const attributes = options.theme === 'auto' ? '' : ` data-theme="${text(options.theme)}"`;
    const { live, i } = options;
    // The words of the script (static/admin.js) travel as data, so that it
    // holds none of its own.
    const words = ` data-words="${text(JSON.stringify(scriptMessages(i)))}"`;
    const bodyAttributes = `${live ? ` data-rev="${text(live.rev)}"` : ''}${words}`;
    const { css, js } = resources;
    res.end(
        h`<!DOCTYPE html>
            <html lang="${i.locale}"${raw(attributes)}>
                <head>
                    <meta charset="utf-8" />
                    <meta name="viewport" content="width=device-width, initial-scale=1" />
                    <meta name="color-scheme" content="light dark" />
                    <title>${options.title} - ${PRODUCT_NAME}</title>
                    <link rel="icon" href="${raw(FAVICON)}" />
                    <style nonce="${nonce}">
                        ${raw(css)}
                    </style>
                </head>
                <body${raw(bodyAttributes)}>
                    <a class="skip" href="#main">${i.t('frame.skip')}</a>
                    <header class="top">
                        <a class="brand" href="/admin/">${inlineWordmark(PRODUCT_NAME, LOGO_HEIGHT)}</a>
                        <nav aria-label="${i.t('nav.label')}">
                            <ul>
                                ${NAV.map(
                                    (item) =>
                                        h`<li>
                                            <a
                                                href="${item.href}"
                                                ${item.section === options.section ? raw(' aria-current="page"') : ''}
                                                >${i.t(`nav.${item.section}`)}</a
                                            >
                                        </li>`,
                                )}
                            </ul>
                        </nav>
                        ${decoration(live?.now ?? Date.now())}
                        <div class="picks">
                            ${padlock(i, options.attention)}
                            ${themeMenu(i, options.csrfToken, options.theme, options.here)}
                            ${languageMenu(i, options.csrfToken, options.here, options.automaticLanguage)}
                        </div>
                        ${titleBox()}
                    </header>
                    <main id="main">
                        ${options.crumbs ?? ''}${pageHeader(i, options.heading ?? options.title, live ? { here: options.here, now: live.now, stored: live.stored, csrfToken: options.csrfToken } : undefined)}${options.body}
                    </main>
                    <script nonce="${nonce}">
                        ${raw(js)}
                    </script>
                </body>
            </html>`.value,
    );
};

// The CSS and the script are files in static/, read once by createApp.
export const resources = { css: '', js: '' };
export const loadResources = (css: string, js: string): void => {
    resources.css = css.replaceAll('</style', '<\\/style');
    resources.js = js.replaceAll('</script', '<\\/script');
};

// ---- small pieces ----

// One site's part of a page that lists every site: a card that folds away
// under its title. It is a <details>, so it opens and closes without scripts;
// the script only opens the one a link's fragment points into, and the Live
// view leaves each as the reader has it. `state` is the little that is worth
// seeing while it is closed. `level` is the heading the title is.
export const fold = (options: {
    id: string;
    open: boolean;
    title: Safe | string;
    state?: Safe;
    body: Safe;
    level?: 2 | 3;
    kind?: string;
    site?: string;
}): Safe => {
    const { id, open, title, state, body, level = 2, kind = 'card', site } = options;
    const heading = level === 2 ? h`<h2 class="fold-title">${title}</h2>` : h`<h3 class="fold-title">${title}</h3>`;
    return h`<details class="fold ${kind}" id="${id}"${site === undefined ? '' : h` data-site="${site}"`}${open ? raw(' open') : ''}><summary>${heading}${state === undefined ? '' : h`<span class="fold-state">${state}</span>`}</summary><div class="fold-body">${body}</div></details>`;
};

// The service an address of the admin pages names: "?service=name". "?site="
// is the older spelling, which bookmarks and open tabs still carry.
export const serviceParam = (url: URL): string | null =>
    url.searchParams.get('service') ?? url.searchParams.get('site');

// The same address under /admin/services, for one under the older /admin/sites:
// the path after it and the query are kept, with "site=" spelt "service=".
export const servicesAddress = (url: URL): string => {
    const query = new URLSearchParams();
    for (const [name, value] of url.searchParams) query.append(name === 'site' ? 'service' : name, value);
    const search = query.toString();
    return `/admin/services${url.pathname.slice('/admin/sites'.length)}${search === '' ? '' : `?${search}`}`;
};

// Which service a page was asked to show open: "?service=name", when that is
// one of `names`. A page with one service has it open anyway.
export const targetSite = (url: URL, names: readonly string[]): string | undefined => {
    const asked = serviceParam(url);
    return asked !== null && names.includes(asked) ? asked : undefined;
};
export const foldOpen = (name: string, names: readonly string[], target: string | undefined): boolean =>
    names.length === 1 || name === target;

export const chip = (colour: Colour): Safe => h`<span class="chip c-${colour}" aria-hidden="true"></span>`;

// A label with its colour chip. The label is always there as text; with
// `href` it is a link to where the key or invite of that name is listed.
// `chipTitle` names the colour for whoever points at the chip.
export const who = (label: string, colour: Colour, extra?: string, href?: string, chipTitle?: string): Safe => {
    const note = extra === undefined ? '' : h` <span class="muted">${extra}</span>`;
    const name = href === undefined ? h`${label}` : h`<a href="${href}">${label}</a>`;
    const title = chipTitle === undefined ? '' : h` title="${chipTitle}"`;
    // the name is said in full by its title, for where a narrow column cuts it short
    return h`<span class="who"><span class="chip c-${colour}"${title} aria-hidden="true"></span><span class="who-name" title="${label}">${name}</span>${note}</span>`;
};

// An IPv6 address in the room of a table cell: the /64 it is in, an ellipsis
// and its last group ("2a02:c7c:4a1b:9e00:…:7f21"). The network tells
// households apart and the last group the devices of one, which is as much as
// a glance needs; the whole address is one hover or one copy away. IPv4, and
// IPv6 that is short already, are returned whole.
const SHORT_ENOUGH = 22;
export const shortAddress = (ip: string): string => {
    if (!ip.includes(':') || ip.length <= SHORT_ENOUGH) return ip;
    const [head = '', tail] = ip.split('::');
    const before = head === '' ? [] : head.split(':');
    const after = tail === undefined || tail === '' ? [] : tail.split(':');
    const groups =
        tail === undefined
            ? before
            : [...before, ...new Array<string>(8 - before.length - after.length).fill('0'), ...after];
    if (groups.length !== 8 || groups.some((group) => !/^[0-9a-f]{1,4}$/i.test(group))) return ip;
    return `${groups.slice(0, 4).join(':')}:…:${groups[7] ?? ''}`;
};

const COPY_ICON = raw(
    '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',
);

// An address wherever a table or a list shows one: shortened when it is long,
// whole in its title and for a screen reader, a link when `href` says where
// to, and after it a small button that copies the whole address. The button
// needs the script, so it is hidden without it.
export const address = ({ t }: I18n, ip: string, href?: string): Safe => {
    const short = shortAddress(ip);
    const text =
        short === ip ? h`${ip}` : h`<span aria-hidden="true">${short}</span><span class="visually-hidden">${ip}</span>`;
    const shown =
        href === undefined
            ? h`<span class="addr-text" title="${ip}">${text}</span>`
            : h`<a class="addr-text" href="${href}" title="${ip}">${text}</a>`;
    const label = `${t('visitor.copyIp')}: ${ip}`;
    return h`<span class="addr">${shown}<button type="button" class="js-only copy-icon" data-copy-text="${ip}" data-copy-quiet aria-label="${label}" title="${label}">${COPY_ICON}</button></span>`;
};

export const WIDTH = 96;
export const HEIGHT = 24;

// The points of a chart line, in the 96 x 24 box of the sparkline.
export const chartPoints = (values: readonly number[]): string => {
    const peak = Math.max(1, ...values);
    const step = values.length > 1 ? WIDTH / (values.length - 1) : 0;
    return values
        .map((value, i) => `${(i * step).toFixed(2)},${(HEIGHT - 2 - (value / peak) * (HEIGHT - 4)).toFixed(2)}`)
        .join(' ');
};

export const areaPoints = (values: readonly number[]): string =>
    `${chartPoints(values)} ${WIDTH},${HEIGHT} 0,${HEIGHT}`;

// A sparkline for one series. `describe` says what the numbers are, for
// people who cannot see the line; the hover text is added by the script.
export const sparkline = (
    { t }: I18n,
    id: string,
    chart: ChartData,
    describe: (value: number) => string,
    series = '',
): Safe =>
    h`<svg
        class="spark ${series}"
        viewBox="0 0 ${WIDTH} ${HEIGHT}"
        preserveAspectRatio="none"
        role="img"
        aria-label="${t('chart.summary', { total: describe(chart.total), peak: describe(chart.peak) })}"
        data-chart="${id}"
        data-values="${chart.values.join(',')}"
        data-start="${chart.start}"
        data-step="${chart.step}"
    >
        <polygon class="area" points="${areaPoints(chart.values)}" />
        <polyline class="line" points="${chartPoints(chart.values)}" />
    </svg>`;

// A horizontal bar, `fraction` (0 to 1) of the width, in a key's colour.
// `variant` "up" draws it paler, for the upload bar under a download bar.
export const bar = (fraction: number, colour: Colour, variant: '' | 'up' = ''): Safe => {
    const width = Math.max(0, Math.min(1, fraction)) * 100;
    return h`<svg class="bar" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
        <rect class="bar-bg" width="100" height="8" />
        <rect class="bar-fill c-${colour} ${variant}" width="${width.toFixed(1)}" height="8" />
    </svg>`;
};

// The arrow alone, for next to text that already says the word.
export const arrow = (way: 'down' | 'up'): Safe =>
    h`<span class="arrow" aria-hidden="true">${way === 'down' ? '↓' : '↑'}</span>`;

// The mark in front of an amount of data: an arrow for the eye and the word
// for a screen reader. "down" is what visitors received, "up" what they sent.
export const direction = ({ t }: I18n, way: 'down' | 'up'): Safe =>
    h`${arrow(way)}<span class="visually-hidden">${t(`data.${way}`)} </span>`;

// Two amounts: down, then up. Side by side, or `stacked`, up under down,
// where a table has no width to spare.
export const downUp = (i: I18n, down: Safe, up: Safe, stacked = false): Safe =>
    h`<span class="updown${stacked ? ' stacked' : ''}"><span class="dir down">${direction(i, 'down')}${down}</span> <span class="dir up">${direction(i, 'up')}${up}</span></span>`;

// What goes after "Data" in a column heading when both directions are shown.
export const directionKey = ({ t }: I18n): Safe =>
    h` <span class="dir-key">${arrow('down')}${t('data.down')} ${arrow('up')}${t('data.up')}</span>`;

// A number that the live refresh keeps up to date.
export const live = (values: ReadonlyMap<string, string>, id: string): Safe =>
    h`<span data-live="${id}">${values.get(id) ?? ''}</span>`;
