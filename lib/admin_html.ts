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

const cookieOf = (req: IncomingMessage, wanted: string): string | undefined => {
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

// The theme of a page: the one kept in the state database, else the one in
// the browser's cookie when it is a known one, else the default.
export const themeOf = (req: IncomingMessage, ctx: Choices): Theme => {
    const value = cookieOf(req, THEME_COOKIE) ?? '';
    return ctx.persistence.preferences.theme ?? (isTheme(value) ? value : ctx.defaultTheme);
};

// The language of a request: the one chosen with the selector (kept in the
// state database, else in a cookie), else the best one we have for the
// browser's Accept-Language, else the default.
export const localeOf = (req: IncomingMessage, ctx: Choices): Locale => {
    const chosen = cookieOf(req, LANGUAGE_COOKIE) ?? '';
    return (
        ctx.persistence.preferences.language ??
        (isLocale(chosen) ? chosen : (negotiate(req.headers['accept-language']) ?? ctx.defaultLanguage))
    );
};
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
    { section: 'sites', href: '/admin/sites' },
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
    // the language of the page
    i: I18n;
    status?: number;
    // Set on the pages that can follow the live state: the toolbar with the
    // Live switch is shown, and the script compares `rev` (what is on the page)
    // with the same page fetched later.
    // `stored` is liveChoice(ctx): whether the switch is on, when the state
    // database remembers it.
    live?: { rev: string; now: number; stored: boolean | null | undefined };
}

// The two choices of the header. Each is a form of its own that posts as soon
// as something is chosen; its button is for use without scripts.
const themeForm = ({ t }: I18n, csrfToken: string, theme: Theme, here: string): Safe =>
    h`<form class="pick theme" method="post" action="${THEME_ROUTE}">
        <input type="hidden" name="token" value="${csrfToken}" />
        <input type="hidden" name="next" value="${here}" />
        <label for="theme-select">${t('theme.label')}</label>
        <select id="theme-select" name="theme" data-autosubmit>
            ${THEMES.map((item) => h`<option value="${item.value}" ${item.value === theme ? raw(' selected') : ''}>${t(`theme.${item.value}`)}</option>`)}
        </select>
        <button type="submit" class="plain">${t('frame.apply')}</button>
    </form>`;

// Every language is listed under its own name, so that it can be found by
// somebody who cannot read the language the page is in.
const languageForm = ({ t, locale }: I18n, csrfToken: string, here: string): Safe =>
    h`<form class="pick language" method="post" action="${LANGUAGE_ROUTE}">
        <input type="hidden" name="token" value="${csrfToken}" />
        <input type="hidden" name="next" value="${here}" />
        <label for="language-select">${t('language.label')}</label>
        <select id="language-select" name="language" data-autosubmit>
            ${LOCALES.map((item) => h`<option value="${item.tag}" lang="${item.tag}" ${item.tag === locale ? raw(' selected') : ''}>${item.name}</option>`)}
        </select>
        <button type="submit" class="plain">${t('frame.apply')}</button>
    </form>`;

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

// An empty place in the header that a theme may decorate. It says nothing to
// a screen reader and is not shown unless a theme's CSS shows it. The clock is
// the time the page was made; a theme's script may make it tick.
const decoration = (now: number): Safe =>
    h`<span class="deco deco-head" aria-hidden="true"><span class="deco-clock" data-clock>${clockTime(now)}</span></span>`;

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
                            ${themeForm(i, options.csrfToken, options.theme, options.here)}
                            ${languageForm(i, options.csrfToken, options.here)}
                        </div>
                    </header>
                    ${live ? toolbar(i, options.here, live.now, live.stored, options.csrfToken) : ''}
                    <main id="main">${options.body}</main>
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

export const chip = (colour: Colour): Safe => h`<span class="chip c-${colour}" aria-hidden="true"></span>`;

// A label with its colour chip. The label is always there as text.
export const who = (label: string, colour: Colour, extra?: string): Safe => {
    const note = extra === undefined ? '' : h` <span class="muted">${extra}</span>`;
    return h`<span class="who"><span class="chip c-${colour}" aria-hidden="true"></span><span class="who-name">${label}</span>${note}</span>`;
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

// Two amounts side by side: down, then up.
export const downUp = (i: I18n, down: Safe, up: Safe): Safe =>
    h`<span class="updown"><span class="dir down">${direction(i, 'down')}${down}</span> <span class="dir up">${direction(i, 'up')}${up}</span></span>`;

// What goes after "Data" in a column heading when both directions are shown.
export const directionKey = ({ t }: I18n): Safe =>
    h` <span class="dir-key">${arrow('down')}${t('data.down')} ${arrow('up')}${t('data.up')}</span>`;

// A number that the live refresh keeps up to date.
export const live = (values: ReadonlyMap<string, string>, id: string): Safe =>
    h`<span data-live="${id}">${values.get(id) ?? ''}</span>`;
