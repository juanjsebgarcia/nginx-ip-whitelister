import type { IncomingMessage } from 'node:http';
import { clockTime } from './admin_format.ts';
import type { ChartData } from './admin_model.ts';
import type { Colour } from './colours.ts';
import type { AppResponse } from './context.ts';
import { h, raw, text } from './html.ts';
import type { Safe } from './html.ts';
import { faviconURI, inlineWordmark } from './logo.ts';
import { randomToken } from './tokens.ts';

// The shared frame of the admin pages: layout, navigation, themes, headers
// and the small SVG pieces. The pages themselves are in middleware/admin_pages.ts.

// The only place that names the product on the admin pages.
export const PRODUCT_NAME = 'NIW';

export const THEMES = [
    { value: 'auto', text: 'Automatic (follow the device)' },
    { value: 'light', text: 'Light' },
    { value: 'dark', text: 'Dark' },
    { value: 'contrast', text: 'High contrast' },
    { value: 'rain', text: 'Digital rain' },
    { value: 'hackerman', text: 'Hackerman' },
    { value: 'router', text: 'Router, 2004' },
    { value: 'bios', text: 'BIOS setup' },
    { value: 'teletext', text: 'Teletext' },
] as const;
export type Theme = (typeof THEMES)[number]['value'];
export const isTheme = (value: string): value is Theme => THEMES.some((theme) => theme.value === value);
export const THEME_COOKIE = 'admin_theme';

// The theme from the visitor's cookie when it is a known one, else the default.
export const themeOf = (req: IncomingMessage, fallback: Theme): Theme => {
    for (const part of (req.headers.cookie ?? '').split(';')) {
        const [name, ...rest] = part.trim().split('=');
        if (name === THEME_COOKIE) {
            const value = rest.join('=');
            if (isTheme(value)) return value;
        }
    }
    return fallback;
};

// Where a form sends the browser back to. Only a path of the admin pages is
// taken, so that a form cannot be made to redirect anywhere else.
const SAFE_NEXT = /^\/admin(?:\/[A-Za-z0-9._~%-]*)*(?:\?[A-Za-z0-9._~%&=+-]*)?$/;
export const safeNext = (value: string | null | undefined, fallback: string): string =>
    value !== null && value !== undefined && SAFE_NEXT.test(value) ? value : fallback;

export type Section = 'overview' | 'sites' | 'keys' | 'invites' | 'activity' | 'status';

const NAV: readonly { section: Section; href: string; text: string }[] = [
    { section: 'overview', href: '/admin/', text: 'Overview' },
    { section: 'sites', href: '/admin/sites', text: 'Sites' },
    { section: 'keys', href: '/admin/keys', text: 'Keys' },
    { section: 'invites', href: '/admin/invites', text: 'Invites' },
    { section: 'activity', href: '/admin/activity', text: 'Activity' },
    { section: 'status', href: '/admin/status', text: 'Status' },
];

export const THEME_ROUTE = '/admin/theme';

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
    status?: number;
    // Set on the pages that can follow the live state: the toolbar with the
    // Live switch is shown, and the script compares `rev` (what is on the page)
    // with the same page fetched later.
    live?: { rev: string; now: number };
}

const themeForm = (csrfToken: string, theme: Theme, here: string): Safe =>
    h`<form class="theme" method="post" action="${THEME_ROUTE}">
        <input type="hidden" name="token" value="${csrfToken}" />
        <input type="hidden" name="next" value="${here}" />
        <label for="theme-select">Theme</label>
        <select id="theme-select" name="theme" data-autosubmit>
            ${THEMES.map((t) => h`<option value="${t.value}" ${t.value === theme ? raw(' selected') : ''}>${t.text}</option>`)}
        </select>
        <button type="submit" class="plain">Apply</button>
    </form>`;

// Without scripts the toggle and the dot stay hidden and "Refresh" is the way
// to see new data; the script shows them.
const toolbar = (here: string, now: number): Safe =>
    h`<div class="toolbar" role="group" aria-label="Refresh">
<span class="status" data-status>Updated <time datetime="${new Date(now).toISOString()}">${clockTime(now)}</time></span>
<a class="button" href="${here}">Refresh</a>
<label class="live-toggle" hidden><input type="checkbox" data-live-toggle> Live</label>
<button type="button" class="dot" data-live-dot data-state="idle" title="No new data" hidden><span class="visually-hidden" data-dot-text>No new data</span></button>
</div>`;

// Two empty places that a theme may decorate, in the header and under the
// content. They say nothing to a screen reader and are not shown unless a
// theme's CSS shows them. The clock is the time the page was made; a theme's
// script may make it tick.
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
    // a page may show a link only once, and all of them show live numbers
    res.setHeader('Cache-Control', 'no-store');
    const attributes = options.theme === 'auto' ? '' : ` data-theme="${text(options.theme)}"`;
    const { live } = options;
    const bodyAttributes = live ? ` data-rev="${text(live.rev)}"` : '';
    const { css, js } = resources;
    res.end(
        h`<!DOCTYPE html>
            <html lang="en"${raw(attributes)}>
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
                    <a class="skip" href="#main">Skip to the content</a>
                    <header class="top">
                        <a class="brand" href="/admin/">${inlineWordmark(PRODUCT_NAME, LOGO_HEIGHT)}</a>
                        <nav aria-label="Main">
                            <ul>
                                ${NAV.map(
                                    (item) =>
                                        h`<li>
                                            <a
                                                href="${item.href}"
                                                ${item.section === options.section ? raw(' aria-current="page"') : ''}
                                                >${item.text}</a
                                            >
                                        </li>`,
                                )}
                            </ul>
                        </nav>
                        ${decoration(live?.now ?? Date.now())}
                        ${themeForm(options.csrfToken, options.theme, options.here)}
                    </header>
                    ${live ? toolbar(options.here, live.now) : ''}
                    <main id="main">${options.body}</main>
                    <div class="deco deco-foot" aria-hidden="true"></div>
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
export const sparkline = (id: string, chart: ChartData, describe: (value: number) => string, series = ''): Safe =>
    h`<svg
        class="spark ${series}"
        viewBox="0 0 ${WIDTH} ${HEIGHT}"
        preserveAspectRatio="none"
        role="img"
        aria-label="${`Last 24 hours: ${describe(chart.total)} in total, busiest quarter hour ${describe(chart.peak)}`}"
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

// The mark in front of an amount of data: an arrow for the eye and the word
// for a screen reader. "down" is what visitors received, "up" what they sent.
export const direction = (way: 'down' | 'up'): Safe => h`${arrow(way)}<span class="visually-hidden">${way} </span>`;

// The arrow alone, for next to text that already says the word.
export const arrow = (way: 'down' | 'up'): Safe =>
    h`<span class="arrow" aria-hidden="true">${way === 'down' ? '↓' : '↑'}</span>`;

// Two amounts side by side: down, then up.
export const downUp = (down: Safe, up: Safe): Safe =>
    h`<span class="updown"><span class="dir down">${direction('down')}${down}</span> <span class="dir up">${direction('up')}${up}</span></span>`;

// What goes after "Data" in a column heading when both directions are shown.
export const directionKey = (): Safe => h` <span class="dir-key">${arrow('down')}down ${arrow('up')}up</span>`;

// A number that the live refresh keeps up to date.
export const live = (values: ReadonlyMap<string, string>, id: string): Safe =>
    h`<span data-live="${id}">${values.get(id) ?? ''}</span>`;
