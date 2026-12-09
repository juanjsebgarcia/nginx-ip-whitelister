import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { PRODUCT_NAME, THEMES } from '../lib/admin_html.ts';
import { LOGO_COLOURS, LOGO_FILES, faviconURI, inlineWordmark } from '../lib/logo.ts';
import { filePolicyProvider, parseConfig } from '../lib/policy.ts';
import { parseRange } from '../lib/cidr.ts';
import { parseInterval } from '../lib/time.ts';
import { ADMIN_AUTH, startApp } from './helpers.ts';

const LOGO_VARIABLES = [
    '--logo-start',
    '--logo-end',
    '--logo-stripe-1',
    '--logo-stripe-2',
    '--logo-stripe-3',
    '--logo-bar',
] as const;

const css = fs.readFileSync('./static/admin.css', 'utf8');

// What the logo sits on is the header, which is --surface unless a theme
// paints its header differently; such a theme is listed here with the
// lightest and darkest colours behind the logo.
const HEADER_BACKGROUNDS: Readonly<Record<string, readonly string[]>> = {
    rain: ['#010c05'],
    // the logo is in the upper part of a gradient that ends lighter, below it
    hackerman: ['#12052a', '#2a0d55'],
    router: ['#3f6dab', '#274f87'],
    console: ['#3c3c40'],
};

// The custom properties set in the block that `selector` opens.
const block = (selector: string): Map<string, string> => {
    const start = css.indexOf(`${selector} {`);
    assert.ok(start >= 0, `no block for ${selector}`);
    const body = css.slice(start, css.indexOf('}', start));
    return new Map([...body.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? '', m[2] ?? '']));
};

// WCAG relative luminance and contrast of #rrggbb colours.
const luminance = (hex: string): number => {
    const [r = 0, g = 0, b = 0] = [1, 3, 5]
        .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => {
    const [high = 0, low = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
};
const mix = (a: string, b: string, t: number): string =>
    '#' +
    [1, 3, 5]
        .map((i) => {
            const from = parseInt(a.slice(i, i + 2), 16);
            const to = parseInt(b.slice(i, i + 2), 16);
            return Math.round(from + (to - from) * t)
                .toString(16)
                .padStart(2, '0');
        })
        .join('');
// The weakest contrast anywhere along a gradient.
const gradientContrast = (start: string, end: string, background: string): number =>
    Math.min(...Array.from({ length: 51 }, (_, i) => contrast(mix(start, end, i / 50), background)));

const policy = () =>
    filePolicyProvider(
        parseConfig(
            JSON.stringify({ services: { default: { keys: ['logo-key-0000000000000001'] } } }),
            parseInterval,
            parseRange,
        ).sites,
    );

test('the header shows the wordmark as an inline SVG named after the product, linked to the overview', async (t) => {
    const R = await startApp(t, { policy: policy() });
    for (const path of ['/admin/', '/admin/keys', '/admin/status']) {
        const page = await R.admin.get(path).set('authorization', ADMIN_AUTH).expect(200);
        const brand = /<a class="brand" href="\/admin\/">([^]*?)<\/a>/.exec(page.text)?.[1] ?? '';
        const svg = /^\s*<svg\b[^>]*>/.exec(brand)?.[0] ?? '';
        assert.ok(svg !== '', `${path}: the brand link holds an svg`);
        assert.ok(svg.includes('role="img"'), path);
        assert.ok(svg.includes(`aria-label="${PRODUCT_NAME}"`), path);
        assert.ok(!/\sstyle=|<style|<text|<script|<filter|<image|<use/.test(brand), `${path}: only plain shapes`);
        // nothing but the label names the product inside the link
        assert.equal(brand.replace(/<[^>]*>/g, '').trim(), '', path);
        for (const name of ['logo-start', 'logo-end', 'logo-stripe-1', 'logo-stripe-2', 'logo-stripe-3', 'logo-bar']) {
            assert.ok(brand.includes(`class="${name}"`), `${path}: ${name}`);
        }
        const body = page.text.replace(/<style[^>]*>[^]*?<\/style>/, '').replace(/<script[^>]*>[^]*?<\/script>/, '');
        assert.ok(!/<[^>]*\sstyle=/i.test(body), `${path}: inline style attribute`);
        // one gradient with that id on the page, so that the letters find it
        assert.equal(body.split('id="logo-fill"').length, 2, path);
        assert.ok(body.includes('fill="url(#logo-fill)"'), path);
    }
});

test('the accessible name of the wordmark is the name it is given, escaped', () => {
    const svg = inlineWordmark('A<b>"&', 30).value;
    assert.ok(svg.includes('aria-label="A&lt;b&gt;&quot;&amp;"'));
    assert.ok(!svg.includes('<b>'));
    assert.match(svg, / height="30"/);
});

test('the favicon is the compact mark as a data URI, which the CSP allows', async (t) => {
    const R = await startApp(t, { policy: policy() });
    const page = await R.admin.get('/admin/').set('authorization', ADMIN_AUTH).expect(200);
    const href = /<link rel="icon" href="([^"]*)"/.exec(page.text)?.[1] ?? '';
    assert.equal(href, faviconURI(PRODUCT_NAME));
    assert.match(String(page.headers['content-security-policy']), /img-src data:;/);
    assert.ok(href.startsWith('data:image/svg+xml,'));
    assert.ok(!/["<>#\s]/.test(href), 'safe inside an attribute and as a URL');
    const svg = decodeURIComponent(href.slice('data:image/svg+xml,'.length));
    assert.equal(svg, fs.readFileSync('./static/logo-mark.svg', 'utf8').trim());
});

test('every theme sets all the colours of the logo', () => {
    const hex = /^#[0-9a-f]{6}$/;
    const check = (theme: string, values: Map<string, string>, surface: string) => {
        for (const name of LOGO_VARIABLES) {
            const value = values.get(name) ?? '';
            assert.match(value, hex, `${theme}: ${name}`);
            assert.ok(contrast(value, surface) >= 3, `${theme}: ${name} ${value} is under 3:1 on ${surface}`);
        }
        const low = gradientContrast(values.get('--logo-start') ?? '', values.get('--logo-end') ?? '', surface);
        assert.ok(low >= 3, `${theme}: the gradient falls to ${low.toFixed(2)}:1 on ${surface}`);
    };
    const light = block(':root');
    for (const theme of THEMES) {
        if (theme.value === 'auto' || theme.value === 'light') {
            check(theme.value, light, light.get('--surface') ?? '');
            continue;
        }
        const values = block(`:root[data-theme='${theme.value}']`);
        for (const ground of HEADER_BACKGROUNDS[theme.value] ?? [values.get('--surface') ?? '']) {
            check(theme.value, values, ground);
        }
    }
    // "auto" on a device that asks for dark
    const autoDark = block('    :root:not([data-theme])');
    check('auto (dark)', autoDark, autoDark.get('--surface') ?? '');
    for (const name of LOGO_VARIABLES) assert.equal(autoDark.get(name), block(":root[data-theme='dark']").get(name));

    // high contrast: one solid colour for the letters, no gradient
    const high = block(":root[data-theme='contrast']");
    assert.equal(high.get('--logo-start'), high.get('--logo-end'));
    assert.equal(high.get('--logo-start'), high.get('--text'));
});

test('the style sheet colours the parts of the logo from the theme', () => {
    assert.match(css, /\.logo \.logo-start \{\s*stop-color: var\(--logo-start\);/);
    assert.match(css, /\.logo \.logo-end \{\s*stop-color: var\(--logo-end\);/);
    for (const part of ['stripe-1', 'stripe-2', 'stripe-3', 'bar']) {
        assert.ok(new RegExp(`\\.logo \\.logo-${part} \\{\\s*fill: var\\(--logo-${part}\\);`).test(css), part);
    }
});

test('the logo files are plain, self-contained SVG and match the code that draws them', () => {
    assert.deepEqual(Object.keys(LOGO_FILES).sort(), ['logo-mark.svg', 'logo.svg']);
    for (const [file, content] of Object.entries(LOGO_FILES)) {
        const svg = fs.readFileSync(`./static/${file}`, 'utf8');
        assert.equal(svg, content(PRODUCT_NAME), `${file} is out of date: run "npm run logo"`);
        assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 [\d.]+ [\d.]+"/, file);
        assert.ok(svg.trimEnd().endsWith('</svg>'), file);
        assert.ok(svg.includes(`aria-label="${PRODUCT_NAME}"`), file);
        assert.ok(svg.includes(`<title>${PRODUCT_NAME}</title>`), file);
        assert.ok(
            !/<(text|tspan|script|style|filter|image|use|foreignObject|a|font)\b/i.test(svg),
            `${file}: only shapes`,
        );
        assert.ok(!/\s(style|href|xlink:href|src|on[a-z]+|font-family|filter)=/i.test(svg), `${file}: attributes`);
        // the only address is the SVG namespace, and the only url() the gradient of the file itself
        assert.deepEqual(svg.match(/[a-z]+:\/\/[^"]*/g), ['http://www.w3.org/2000/svg'], file);
        assert.deepEqual([...new Set(svg.match(/url\([^)]*\)/g))], ['url(#fill)'], file);
        assert.ok(svg.includes('<linearGradient id="fill">'), file);
        // every tag is closed: the file is well-formed
        const open = svg.match(/<[a-zA-Z][^>]*[^/]>/g)?.length ?? 0;
        const close = svg.match(/<\/[a-zA-Z]+>/g)?.length ?? 0;
        assert.equal(open, close, `${file}: unbalanced tags`);
        // every element is one of the few plain ones
        for (const tag of svg.matchAll(/<([a-zA-Z]+)/g)) {
            assert.ok(['svg', 'title', 'defs', 'linearGradient', 'stop', 'g', 'rect', 'path'].includes(tag[1] ?? ''));
        }
    }
    const mark = fs.readFileSync('./static/logo-mark.svg', 'utf8');
    assert.match(mark, /viewBox="0 0 (\d+) \1"/, 'the mark is square');
});

test('the wordmark file reads on a light and on a dark page', () => {
    for (const page of ['#ffffff', '#0d1117']) {
        for (const colour of [LOGO_COLOURS.start, LOGO_COLOURS.end, ...LOGO_COLOURS.stripes, LOGO_COLOURS.bar]) {
            assert.ok(contrast(colour, page) >= 3, `${colour} on ${page}`);
        }
        assert.ok(gradientContrast(LOGO_COLOURS.start, LOGO_COLOURS.end, page) >= 3, `gradient on ${page}`);
    }
});

test('the README shows the wordmark from the repository', () => {
    const readme = fs.readFileSync('./README.md', 'utf8');
    assert.match(readme, /<img src="static\/logo\.svg" alt="Nginx Pinhole" width="\d+">/);
});
