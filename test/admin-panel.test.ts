import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { ActivityLog, MAX_EVENTS } from '../lib/activity.ts';
import { THEMES, address, shortAddress } from '../lib/admin_html.ts';
import { i18n } from '../lib/i18n.ts';
import { parseRange } from '../lib/cidr.ts';
import { PALETTE, resolveColours } from '../lib/colours.ts';
import { BUCKET_COUNT, BUCKET_MS, History, sumSince } from '../lib/history.ts';
import { h } from '../lib/html.ts';
import { filePolicyProvider, parseConfig } from '../lib/policy.ts';
import { readSettings } from '../lib/settings.ts';
import { parseInterval } from '../lib/time.ts';
import { TrafficCounter } from '../lib/traffic.ts';
import { ADMIN_AUTH, KEY_LIST_ONE, IPV4_ONE, IPV4_TWO, adminToken, login, send, startApp, visit } from './helpers.ts';

const MUM_KEY = 'mum-key-0000000000000001';
const TV_KEY = 'tv-key-00000000000000002';
const PLAIN_KEY = 'plain-key-0000000000000003';
const SOON_KEY = 'soon-key-000000000000004';
const OTHER_KEY = 'other-key-00000000000005';
const NASTY = '<img src=x onerror=alert(1)>';
const DAY = 24 * 60 * 60 * 1000;

const policy = (sites: unknown = defaultSites()) =>
    filePolicyProvider(parseConfig(JSON.stringify({ sites }), parseInterval, parseRange).sites);

const defaultSites = (): Record<string, unknown> => ({
    default: {
        keys: [
            { label: 'Mum', key: MUM_KEY, colour: 'pink' },
            { label: NASTY, key: TV_KEY, expires: '2099-01-01' },
            PLAIN_KEY,
        ],
        publicUrl: 'https://media.example.com',
        fixedTimeout: '7d',
        slidingTimeout: '7d',
    },
    films: { keys: [{ label: 'Soon', key: SOON_KEY, expires: new Date(Date.now() + 2 * DAY).toISOString() }] },
    other: { keys: [OTHER_KEY] },
    open: { ipExclude: ['10.0.0.0/8'] },
});

const PAGES = [
    '/admin/',
    '/admin/services',
    '/admin/services/default',
    '/admin/services/films',
    '/admin/services/open',
    '/admin/keys',
    '/admin/invites',
    '/admin/setup',
    '/admin/activity',
];

const ALL_KEYS = [MUM_KEY, TV_KEY, PLAIN_KEY, SOON_KEY, OTHER_KEY];

const get = (R: Awaited<ReturnType<typeof startApp>>, path: string) =>
    R.admin.get(path).set('authorization', ADMIN_AUTH);

const EN = i18n('en-GB');

// scans a page the way the CSP would object to it
const assertStrict = (page: { headers: Record<string, string | string[] | undefined>; text: string }, name: string) => {
    const csp = String(page.headers['content-security-policy'] ?? '');
    assert.match(csp, /default-src 'none'/, `${name}: no CSP`);
    assert.match(csp, /script-src 'nonce-[\w-]+'/, `${name}: scripts by nonce`);
    assert.match(csp, /style-src 'nonce-[\w-]+'/, `${name}: styles by nonce`);
    assert.ok(!/unsafe-inline|unsafe-eval/.test(csp), `${name}: unsafe CSP`);
    assert.equal(page.headers['cache-control'], 'no-store', name);
    const body = page.text.replace(/<style[^>]*>[^]*?<\/style>/, '').replace(/<script[^>]*>[^]*?<\/script>/, '');
    assert.ok(!/<[^>]*\sstyle=/i.test(body), `${name}: inline style attribute`);
    assert.ok(!/<[^>]*\son[a-z]+\s*=/i.test(body.replace(/="[^"]*"/g, '=""')), `${name}: inline event handler`);
    assert.ok(!/(src|href)="https?:\/\/(?!media\.example\.com)/.test(body), `${name}: external asset`);
    assert.ok(!body.includes(NASTY), `${name}: unescaped label`);
};

const busyApp = async (t: Parameters<typeof startApp>[0], traffic?: TrafficCounter) => {
    const clock = { now: Date.now() };
    const R = await startApp(t, { policy: policy(), now: () => clock.now, ...(traffic ? { traffic } : {}) });
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    await visit(R, '/verify', IPV4_TWO, `/?${TV_KEY}`).expect(200);
    await visit(R, '/verify', '2001:db8::7', `/?${PLAIN_KEY}`).expect(200);
    await visit(R, '/verify?films', '203.0.113.9', `/?${SOON_KEY}`).expect(200);
    await visit(R, '/verify', '198.51.100.9', '/?wrong-key').expect(403);
    await visit(R, '/verify', IPV4_ONE, '/').expect(200);
    await visit(R, '/verify?open', '10.1.1.1', '/').expect(200);
    const token = await adminToken(R);
    // invites: pending, redeemed (active), revoked and expired
    const make = async (label: string, redeem = '48h') => {
        const reply = await R.admin
            .post('/admin/invites/create')
            .set('authorization', ADMIN_AUTH)
            .form({ token, site: 'default', label, redeem, access: '24h', idle: 'default' })
            .expect(200);
        return /\?([\w-]{43})</.exec(reply.text)?.[1] ?? '';
    };
    const redeemed = await make(`Guest ${NASTY}`);
    await make('Pending guest');
    await make('Short lived', '1h');
    await make('To revoke');
    await visit(R, '/verify', '192.0.2.77', `/?${redeemed}`).expect(200);
    const ids = [
        ...(await get(R, '/admin/invites').expect(200)).text.matchAll(/name="id" value="([0-9a-f]{16})"/g),
    ].map((m) => m[1] ?? '');
    // the revoke buttons are in the order of the list: newest first, so "To revoke" is the first of the live ones
    await R.admin
        .post('/admin/invites/revoke')
        .set('authorization', ADMIN_AUTH)
        .form({ token, id: ids[0] ?? '' })
        .expect(303);
    clock.now += 2 * 60 * 60 * 1000;
    return { R, clock, token, redeemed };
};

test('every page renders for an empty instance', async (t) => {
    const R = await startApp(t);
    for (const path of [...PAGES.slice(0, 2), ...PAGES.slice(5)]) {
        const page = await get(R, path).expect(200);
        assertStrict(page, path);
        assert.match(page.text, /<h1>/);
    }
    assert.match((await get(R, '/admin/keys').expect(200)).text, /No keys are known/);
    assert.match((await get(R, '/admin/activity').expect(200)).text, /Nothing has happened/);
    await get(R, '/admin/services/nope').expect(404);
    const empty = await startApp(t, { policy: policy() });
    for (const path of PAGES) assertStrict(await get(empty, path).expect(200), path);
});

for (const mode of ['off', 'on', 'on with upload'] as const) {
    test(`every page renders for a busy instance (traffic ${mode}), escaped and strict`, async (t) => {
        const trafficOn = mode !== 'off';
        const upload = mode === 'on with upload';
        const counter = trafficOn ? new TrafficCounter({ now: Date.now, upload }) : undefined;
        const { R } = await busyApp(t, counter);
        counter?.record({ site: 'default', ip: IPV4_ONE, bytes: 1_500_000, up: 2_500_000 });
        counter?.record({ site: 'default', ip: '9.9.9.9', bytes: 10 });
        const pages = [
            ...PAGES,
            `/admin/visitor?service=default&ip=${IPV4_ONE}`,
            '/admin/visitor?service=default&ip=2001%3Adb8%3A%3A7',
        ];
        for (const path of pages) {
            const page = await get(R, path).expect(200);
            assertStrict(page, path);
            for (const key of ALL_KEYS) assert.ok(!page.text.includes(key), `${path} shows a key`);
        }
        const site = (await get(R, '/admin/services/default').expect(200)).text;
        assert.ok(site.includes('&lt;img src=x onerror=alert(1)&gt;'), 'the label is shown, escaped');
        assert.ok(site.includes('Mum') && site.includes('c-pink'), 'the configured colour');
        assert.ok(site.includes(IPV4_ONE) && site.includes('2001:db8::7'));
        assert.equal(site.includes('<th scope="col">Data</th>'), trafficOn && !upload);
        assert.equal(site.includes('data-up">2.5 MB<'), upload);
        const keys = (await get(R, '/admin/keys').expect(200)).text;
        assert.match(keys, /Expires soon/, 'a key that ends within 7 days is flagged');
        assert.match(keys, /Valid/);
        assert.match(keys, /key #2/, 'an unlabelled key is "key #N"');
        const invites = (await get(R, '/admin/invites').expect(200)).text;
        for (const status of ['Pending', 'Expired', 'Revoked']) assert.ok(invites.includes(`>${status}<`), status);
        assert.ok(invites.includes('Pending guest'));
        const overview = (await get(R, '/admin/').expect(200)).text;
        assert.ok(overview.includes('Visitors now') && overview.includes('Latest login'));
        assert.ok(overview.includes('data-chart="c|default|requests"'));
        assert.equal(overview.includes('data-chart="c|default|bytes"'), trafficOn);
        assert.equal(overview.includes('data-chart="c|default|up"'), upload);
        assert.ok(overview.includes('<svg') && overview.includes('<polyline'));
    });
}

test('the activity feed lists logins, failures, invites, kicks and admin failures, and shows lockouts', async (t) => {
    const { R, token } = await busyApp(t);
    await R.admin
        .post(`/admin/delete`)
        .set('authorization', ADMIN_AUTH)
        .form({ token, whitelist: 'default', ip: IPV4_TWO })
        .expect(303);
    await R.admin
        .get('/admin/')
        .set('authorization', 'Basic ' + Buffer.from('admin:wrong-password-here').toString('base64'))
        .expect(401);
    for (let i = 0; i < 10; i++) await visit(R, '/verify', '198.51.100.50', '/?wrong-key').expect(403);
    const page = (await get(R, '/admin/activity').expect(200)).text;
    for (const text of [
        'logged in on default',
        'A wrong key or code was tried',
        'was created on default',
        'was opened on default',
        'was revoked',
        'was kicked out of default',
        'A wrong admin password was tried',
        'locked out of logging in',
    ]) {
        assert.ok(page.includes(text), `the feed lacks "${text}"`);
    }
    assert.ok(!page.includes(NASTY));
    for (const key of ALL_KEYS) assert.ok(!page.includes(key));
    // the visitor page carries the events of its address
    const visitor = (await get(R, `/admin/visitor?service=default&ip=${IPV4_ONE}`).expect(200)).text;
    assert.ok(visitor.includes('logged in on default'));
    // a kicked visitor is gone, and its page says so
    await get(R, `/admin/visitor?service=default&ip=${IPV4_TWO}`).expect(404);
});

test('every action is a POST that needs the token', async (t) => {
    const { R, token } = await busyApp(t);
    const actions: [string, Record<string, string>][] = [
        ['/admin/delete', { whitelist: 'default', ip: IPV4_ONE }],
        ['/admin/theme', { theme: 'dark', next: '/admin/' }],
        ['/admin/invites/create', { site: 'default', label: 'x', redeem: '48h', access: '24h', idle: 'default' }],
        ['/admin/invites/revoke', { id: '0123456789abcdef' }],
    ];
    for (const [path, fields] of actions) {
        await get(R, path).expect(405);
        await R.admin.post(path).set('authorization', ADMIN_AUTH).expect(403);
        await R.admin
            .post(path)
            .set('authorization', ADMIN_AUTH)
            .form({ ...fields, token: 'wrong' })
            .expect(403);
        await R.admin
            .post(path)
            .form({ ...fields, token })
            .expect(401);
    }
    await visit(R, '/verify', IPV4_ONE, '/').expect(200);
    // the token of the page is in the forms' bodies, never in a link
    const site = (await get(R, '/admin/services/default').expect(200)).text;
    assert.ok(!site.includes(`token=${token}`) && !/href="[^"]*token/.test(site));
    assert.ok(site.includes('method="post" action="/admin/delete"'));
    // kick everyone on a site, from its page
    await R.admin
        .post('/admin/delete')
        .set('authorization', ADMIN_AUTH)
        .form({ token, site: 'default', ip: 'all', next: '/admin/services/default' })
        .expect(303);
    await visit(R, '/verify', IPV4_ONE, '/').expect(403);
});

// the head of a page: what is between its opening tag and the end of the toolbar or of the h1
const headOf = (html: string): string =>
    /<div class="page-head" data-page-head>[^]*?<\/h1>(<div class="toolbar"[^]*?<\/div>)?/.exec(html)?.[0] ?? '';
const count = (html: string, piece: string): number => html.split(piece).length - 1;

test('every page has the same head: its one h1 and, where the page can follow the live state, the toolbar beside it', async (t) => {
    const { R, token } = await busyApp(t);
    const post = (path: string, fields: Record<string, string>) =>
        R.admin
            .post(path)
            .set('authorization', ADMIN_AUTH)
            .form({ token, ...fields });
    const withToolbar = [...PAGES, `/admin/visitor?service=default&ip=${IPV4_ONE}`];
    const pages: [string, string, boolean][] = [];
    for (const path of withToolbar) pages.push([path, (await get(R, path).expect(200)).text, true]);
    pages.push(['/admin/status', (await get(R, '/admin/status').expect(200)).text, false]);
    pages.push(['a site that is not there', (await get(R, '/admin/services/nope').expect(404)).text, false]);
    pages.push([
        'a visitor that is not there',
        (await get(R, '/admin/visitor?service=default&ip=9.9.9.9').expect(404)).text,
        false,
    ]);
    pages.push(['reset, asking', (await post('/admin/status/reset-traffic', {}).expect(200)).text, false]);
    pages.push([
        'invite made',
        (
            await post('/admin/invites/create', {
                site: 'default',
                label: 'Head',
                redeem: '48h',
                access: '24h',
                idle: 'default',
            }).expect(200)
        ).text,
        false,
    ]);
    pages.push([
        'invite refused',
        (await post('/admin/invites/create', { site: 'nope', label: 'x' }).expect(400)).text,
        false,
    ]);
    for (const [name, html, live] of pages) {
        const body = html.replace(/<style[^>]*>[^]*?<\/style>/, '').replace(/<script[^>]*>[^]*?<\/script>/, '');
        assert.equal(count(body, '<h1'), 1, `${name}: one h1`);
        assert.equal(count(body, 'data-page-head'), 1, `${name}: one head`);
        const head = headOf(body);
        assert.match(head, /^<div class="page-head" data-page-head><h1><span class="h1-text">[^]+<\/span><\/h1>/, name);
        // the head is in the content, after the trail where there is one, and before everything else
        assert.match(body, /<main id="main">\s*(<nav class="crumbs"[^]*?<\/nav>)?<div class="page-head"/, name);
        assert.equal(count(body, 'class="toolbar"'), live ? 1 : 0, `${name}: toolbar`);
        assert.equal(head.includes('class="toolbar"'), live, `${name}: the toolbar is in the head`);
        if (live) {
            // what the script looks for is all there, and in the head
            for (const hook of ['data-status', 'data-live-toggle', 'data-live-dot', 'data-dot-text']) {
                assert.equal(count(body, hook), 1, `${name}: ${hook}`);
                assert.ok(head.includes(hook), `${name}: ${hook} in the head`);
            }
            // the dot says in words what it means, as a tooltip and as its name
            assert.ok(
                head.includes(
                    'data-state="idle" title="Nothing new since this page loaded" hidden><span class="visually-hidden" data-dot-text>Nothing new since this page loaded</span></button>',
                ),
                `${name}: the dot's words`,
            );
            assert.match(
                head,
                /<span class="status" data-status>Updated <time datetime="[^"]+">\d\d:\d\d:\d\d<\/time><\/span>/,
            );
        }
    }
    const text = (path: string) => headOf(pages.find(([name]) => name === path)?.[1] ?? '');
    assert.ok(text('/admin/').includes('<span class="h1-text">Overview</span>'));
    assert.ok(text('/admin/services/default').includes('<span class="h1-text">Service "default"</span>'));
    assert.ok(text('/admin/services/default').includes('<a class="button" href="/admin/services/default">Refresh</a>'));
    assert.ok(text(`/admin/visitor?service=default&ip=${IPV4_ONE}`).includes(`<span class="mono">${IPV4_ONE}</span>`));
    assert.ok(text('reset, asking').includes('Reset traffic data?'));

    // the script leaves the head where it is when the Live view brings a new page, and does not
    // take the Live switch for a form that somebody is filling in
    const script = fs.readFileSync('./static/admin.js', 'utf8');
    assert.ok(script.includes("main.querySelector(':scope > [data-page-head]')"));
    assert.ok(script.includes('if (child !== head) child.remove();'));
    assert.ok(script.includes('if (inHead(control)) continue;'));
    const css = fs.readFileSync('./static/admin.css', 'utf8');
    assert.match(
        css,
        /\.page-head \{[^}]*display: flex;[^}]*flex-wrap: wrap;[^}]*align-items: baseline;[^}]*justify-content: space-between;/,
    );
});

test('a visitor is linked to the key or the invite that let it in, by an anchor that says nothing of either', async (t) => {
    const { R } = await busyApp(t);
    const site = (await get(R, '/admin/services/default').expect(200)).text;
    const keys = (await get(R, '/admin/keys').expect(200)).text;
    const whoOf = (html: string, ip: string): string =>
        new RegExp(`<tr data-ip="${ip}">[^]*?<td class="two who-cell" data-label="Who">([^]*?)</td>`).exec(html)?.[1] ??
        '';
    // a labelled key, a key with a label that needs escaping, and an unlabelled one ("key #2" on the Keys page)
    assert.ok(
        whoOf(site, IPV4_ONE).includes(
            '<span class="who-name" title="Mum"><a href="/admin/keys#key-default-0">Mum</a></span>',
        ),
    );
    assert.ok(
        whoOf(site, IPV4_TWO).includes('<a href="/admin/keys#key-default-1">&lt;img src=x onerror=alert(1)&gt;</a>'),
    );
    assert.match(whoOf(site, '2001:db8::7'), /<a href="\/admin\/keys#key-default-2">[^<]+<\/a>/);
    for (const index of [0, 1, 2]) assert.equal(count(keys, ` id="key-default-${index}"`), 1, `key ${index}`);
    assert.match(keys, /<tr class="key-none" id="key-default-2">\s*<td data-label="Key">[^]*?key #2/);
    assert.equal(count(keys, ' id="key-films-0"'), 1);
    // an invite: its row among the site's invites, on the site's page
    const invited = /<a href="\/admin\/services\/default#invite-([0-9a-f]{16})">Guest [^<]*\(invite\)<\/a>/.exec(
        whoOf(site, '192.0.2.77'),
    );
    assert.ok(invited, whoOf(site, '192.0.2.77'));
    assert.equal(count(site, `<tr id="invite-${invited[1] ?? ''}" data-invite="${invited[1] ?? ''}">`), 1);
    // Kick is as it was
    assert.equal(count(site, 'class="danger kick"'), 5);
    // the visitor's own page names the key or the invite with the same link
    const visitor = (await get(R, `/admin/visitor?service=default&ip=${IPV4_ONE}`).expect(200)).text;
    assert.ok(visitor.includes('<a href="/admin/keys#key-default-0">Mum</a>'));
    const plain = (await get(R, '/admin/visitor?service=default&ip=2001%3Adb8%3A%3A7').expect(200)).text;
    assert.match(plain, /<a href="\/admin\/keys#key-default-2">/);
    const guest = (await get(R, '/admin/visitor?service=default&ip=192.0.2.77').expect(200)).text;
    assert.ok(guest.includes(`<a href="/admin/services/default#invite-${invited[1] ?? ''}">`));
    for (const page of [site, keys, visitor, plain, guest]) {
        for (const key of ALL_KEYS) assert.ok(!page.includes(key));
        for (const href of page.matchAll(/href="([^"]*)"/g)) assert.ok(!/key-[a-z]+-\D/.test(href[1] ?? ''), href[1]);
    }

    // in the header modes no key is listed anywhere, so there is nothing to link to
    const headers = await startApp(t);
    await login(headers, IPV4_ONE).expect(200);
    const unlisted = (await get(headers, '/admin/services/default').expect(200)).text;
    assert.ok(whoOf(unlisted, IPV4_ONE).includes('class="who-name"') && !whoOf(unlisted, IPV4_ONE).includes('<a '));
});

test('the Keys page: rows of one height, the colour as a chip, dates over times', async (t) => {
    const clock = { now: new Date(2030, 0, 15, 12, 0, 0).getTime() };
    const R = await startApp(t, { policy: policy(), now: () => clock.now });
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    const page = (await get(R, '/admin/keys').expect(200)).text;
    assert.match(page, /<table class="keys even cards">/);
    // no column for the colour: it is the chip beside the label, named for whoever points at it
    assert.match(
        page,
        /<thead><tr><th scope="col">Key<\/th><th scope="col">Expiry<\/th><th scope="col">Last used<\/th><th scope="col">Active IPs<\/th><th scope="col">Requests<\/th><\/tr><\/thead>/,
    );
    assert.ok(!page.includes('data-label="Colour"'));
    assert.ok(
        page.includes(
            '<span class="chip c-pink" title="Colour: pink" aria-hidden="true"></span><span class="who-name" title="Mum">Mum</span>',
        ),
    );
    // last used: the date, and the time on a line under it, with no comma
    assert.ok(
        page.includes(
            '<td class="two" data-label="Last used"><span class="stack"><span class="line"><span data-live="k|default|0|last">15/01/2030</span></span><span class="line sub"><span data-live="k|default|0|last-time">12:00</span></span></span></td>',
        ),
    );
    assert.match(
        page,
        /data-live="k\|default\|2\|last">not since start<\/span><\/span><span class="line sub"><span data-live="k\|default\|2\|last-time"><\/span>/,
    );
    // expiry: the badge and the date, and the time under them
    assert.match(
        page,
        /<span class="line"><span class="badge st-ok">Valid<\/span> <span class="detail">until 0[12]\/01\/2099<\/span><\/span><span class="line sub"><time datetime="[^"]+">\d\d:00<\/time>/,
    );
    assert.match(
        page,
        /<td class="two three" data-label="Expiry"><span class="badge st-never">Never expires<\/span><\/td>/,
    );
    // an expired key says since when; no cell joins a date and a time with a comma
    assert.match(
        page,
        /<span class="badge sv-alert">Expired<\/span> <span class="detail">since [\d/]+<\/span><\/span><span class="line sub"><time datetime="[^"]+">\d\d:\d\d<\/time>/,
    );
    for (const [cell] of page.matchAll(/<td class="two[^>]*>[^]*?<\/td>/g)) assert.ok(!cell.includes(','), cell);
});

test('the theme and the language are chosen from two small menus that work without scripts', async (t) => {
    const R = await startApp(t, { policy: policy() });
    const token = await adminToken(R);
    const page = (await get(R, '/admin/keys').expect(200)).text;
    const body = page.replace(/<style[^>]*>[^]*?<\/style>/, '').replace(/<script[^>]*>[^]*?<\/script>/, '');
    const menuOf = (kind: string): string =>
        new RegExp(`<details class="menu ${kind}" data-menu>[^]*?</details>`).exec(body)?.[0] ?? '';
    assert.ok(!body.includes('<select id="theme-select"') && !body.includes('<select id="language-select"'));
    for (const [kind, action, name, items] of [
        ['theme', '/admin/theme', 'Theme: Automatic (follow the device)', THEMES.length],
        ['language', '/admin/language', 'Language: Automatic (English (UK))', 21],
    ] as const) {
        const menu = menuOf(kind);
        // closed until it is asked for, and named for what it is and what is chosen
        assert.ok(!/<details[^>]*\sopen/.test(menu), kind);
        assert.match(
            menu,
            new RegExp(
                `<summary aria-label="${name.replace(/[()]/g, '\\$&')}" title="${name.replace(/[()]/g, '\\$&')}">\\s*<svg class="icon"[^>]*aria-hidden="true"`,
            ),
        );
        assert.ok(menu.includes('stroke="currentColor"'), 'the icon takes the colour of the theme');
        // a form of its own: every choice is a real button that posts, with the token and the way back
        assert.ok(menu.includes(`<form class="menu-panel" method="post" action="${action}">`));
        assert.ok(menu.includes(`<input type="hidden" name="token" value="${token}" />`));
        assert.ok(menu.includes('<input type="hidden" name="next" value="/admin/keys" />'));
        assert.equal(count(menu, `<button type="submit" class="menu-item" name="${kind}" value="`), items, kind);
        assert.equal(count(menu, 'aria-current="true"'), 1, `${kind}: one is marked`);
    }
    assert.ok(menuOf('theme').includes('value="auto" aria-current="true">Automatic (follow the device)</button>'));
    for (const { value } of THEMES) {
        assert.ok(menuOf('theme').includes(`name="theme" value="${value}"`), value);
    }
    // nothing chosen: "Automatic" is first and marked, and the language it came to is not
    assert.match(
        menuOf('language'),
        /<ul class="menu-items">\s*<li><button type="submit" class="menu-item" name="language" value="auto" aria-current="true">Automatic<\/button><\/li>/,
    );
    assert.ok(menuOf('language').includes('value="en-GB" lang="en-GB">English (UK)</button>'));
    assert.ok(menuOf('language').includes('value="de" lang="de">Deutsch</button>'));
    // the one in use is the one marked, in the words of the page's language
    const dark = (await get(R, '/admin/').set('cookie', 'admin_theme=dark; admin_lang=de').expect(200)).text;
    assert.ok(dark.includes('<summary aria-label="Design: Dunkel" title="Design: Dunkel">'));
    assert.ok(dark.includes('name="theme" value="dark" aria-current="true">Dunkel</button>'));
    assert.ok(dark.includes('<summary aria-label="Sprache: Deutsch" title="Sprache: Deutsch">'));
    assert.ok(dark.includes('name="language" value="de" lang="de" aria-current="true">Deutsch</button>'));
    assert.ok(dark.includes('name="language" value="auto">Automatisch</button>'));
    const followed = (await get(R, '/admin/').set('accept-language', 'de').expect(200)).text;
    assert.ok(
        followed.includes(
            '<summary aria-label="Sprache: Automatisch (Deutsch)" title="Sprache: Automatisch (Deutsch)">',
        ),
    );
    assert.ok(followed.includes('name="language" value="auto" aria-current="true">Automatisch</button>'));

    const script = fs.readFileSync('./static/admin.js', 'utf8');
    assert.ok(script.includes("document.querySelectorAll('details[data-menu]')"));
    assert.ok(script.includes("event.key === 'Escape'") && script.includes("menu.querySelector('summary')?.focus()"));
    const css = fs.readFileSync('./static/admin.css', 'utf8');
    // the list opens over the content and stays inside the window
    assert.match(
        css,
        /\.menu-panel \{[^}]*position: absolute;[^}]*max-width: calc\(100vw - 16px\);[^}]*overflow-y: auto;/,
    );
    assert.match(css, /\.top \{[^}]*position: sticky;[^}]*z-index: 20;/);
});

test('the live view: the toolbar is hidden until the script shows it, and the script fetches only its own page', async (t) => {
    const { R } = await busyApp(t);
    const page = (await get(R, '/admin/').expect(200)).text;
    assert.match(page, /<label class="live-toggle" hidden>/, 'the toggle is hidden without script');
    assert.match(page, /<button type="button" class="dot"[^>]* hidden>/);
    assert.ok(page.includes('<a class="button" href="/admin/">Refresh</a>'), 'Refresh works without script');
    assert.ok(!/data-live-toggle[^>]*checked/.test(page), 'off by default');
    assert.match(page, /<body data-rev="[0-9a-f]{12}" data-words="[^"]+">/);
    assert.ok(!page.includes('Something changed'), 'the stale banner is gone');
    // the number that says the page is out of date moves with what a page shows
    const rev = (text: string) => /data-rev="([0-9a-f]+)"/.exec(text)?.[1];
    const before = rev(page);
    await visit(R, '/verify', IPV4_ONE, '/').expect(200);
    assert.notEqual(rev((await get(R, '/admin/').expect(200)).text), before, 'a request is news');
    // nothing to compare on pages that must not be replaced
    const created = await R.admin
        .post('/admin/invites/create')
        .set('authorization', ADMIN_AUTH)
        .form({
            token: await adminToken(R),
            site: 'default',
            label: 'Once',
            redeem: '48h',
            access: '24h',
            idle: 'default',
        })
        .expect(200);
    assert.ok(created.text.includes('id="invite-link"'));
    assert.ok(!created.text.includes('<body data-rev') && !created.text.includes('class="live-toggle"'));
    // the summary endpoint is gone: nothing uses it
    await get(R, '/admin/api/summary').expect(404);

    const script = fs.readFileSync('./static/admin.js', 'utf8');
    assert.ok(page.includes(script.slice(0, 80)), 'the script is on the page, under the nonce');
    assert.match(page, /<script nonce="[\w-]+">/);
    assert.ok(!/\beval\s*\(|new Function|innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(script));
    assert.ok(script.includes('DOMParser') && script.includes('replaceChildren'));
    assert.ok(script.includes('origin') && script.includes('redirected'), 'only same-origin, unredirected answers');
    assert.ok(script.includes("'#invite-link'"), 'a show-once link is never replaced');
    assert.ok(script.includes('localStorage') && script.includes("'admin-live'"));
});

test('the theme is set by a POST, kept in a cookie and read back; unknown values and other targets are refused', async (t) => {
    const R = await startApp(t, { policy: policy() });
    const token = await adminToken(R);
    assert.ok(
        !(await get(R, '/admin/').expect(200)).text.includes('<html lang="en-GB" data-theme'),
        'automatic by default',
    );
    for (const { value } of THEMES) {
        const reply = await R.admin
            .post('/admin/theme')
            .set('authorization', ADMIN_AUTH)
            .form({ token, theme: value, next: '/admin/keys' })
            .expect(303);
        assert.equal(reply.headers.location, '/admin/keys');
        const cookie = String(reply.headers['set-cookie']);
        assert.ok(cookie.startsWith(`admin_theme=${value};`));
        assert.ok(cookie.includes('SameSite=Strict') && cookie.includes('HttpOnly') && cookie.includes('Path=/admin'));
        assert.ok(!cookie.includes('Secure'), 'plain http: no Secure flag');
        const page = await get(R, '/admin/').set('cookie', `admin_theme=${value}`).expect(200);
        assert.equal(page.text.includes(`data-theme="${value}"`), value !== 'auto');
    }
    const https = await R.admin
        .post('/admin/theme')
        .set('authorization', ADMIN_AUTH)
        .set('x-forwarded-proto', 'https')
        .form({ token, theme: 'dark' })
        .expect(303);
    assert.match(String(https.headers['set-cookie']), /; Secure/);
    // a hostile next is ignored, and a hostile cookie is not echoed
    const hostile = await R.admin
        .post('/admin/theme')
        .set('authorization', ADMIN_AUTH)
        .form({ token, theme: 'dark', next: 'https://evil.example/' })
        .expect(303);
    assert.equal(hostile.headers.location, '/admin/');
    await R.admin.post('/admin/theme').set('authorization', ADMIN_AUTH).form({ token, theme: '"><x>' }).expect(403);
    const page = await get(R, '/admin/').set('cookie', 'admin_theme="><script>').expect(200);
    assert.ok(!page.text.includes('<html lang="en-GB" data-theme'));
    // "paper" was a theme once: its cookie is ignored and it cannot be chosen again
    const paper = await get(R, '/admin/').set('cookie', 'admin_theme=paper').expect(200);
    assert.ok(!paper.text.includes('<html lang="en-GB" data-theme'), 'a paper cookie falls back to automatic');
    assert.ok(!paper.text.includes('value="paper"'));
    await R.admin.post('/admin/theme').set('authorization', ADMIN_AUTH).form({ token, theme: 'paper' }).expect(403);
    // and so was "bios"
    const bios = await get(R, '/admin/').set('cookie', 'admin_theme=bios').expect(200);
    assert.ok(!bios.text.includes('<html lang="en-GB" data-theme'), 'a bios cookie falls back to automatic');
    assert.ok(!bios.text.includes('value="bios"'));
    await R.admin.post('/admin/theme').set('authorization', ADMIN_AUTH).form({ token, theme: 'bios' }).expect(403);
});

test('the themes: the sensible four and the silly five, by name and label', () => {
    assert.deepEqual(
        THEMES.map((theme) => [theme.value, EN.t(`theme.${theme.value}`)]),
        [
            ['auto', 'Automatic (follow the device)'],
            ['light', 'Light'],
            ['dark', 'Dark'],
            ['contrast', 'High contrast'],
            ['rain', 'Digital rain'],
            ['hackerman', 'Hackerman'],
            ['router', 'Router, 2004'],
            ['console', 'Console grey'],
            ['teletext', 'Teletext'],
        ],
    );
});

test('every page renders in every theme, strict, with the place for decoration empty and hidden from screen readers', async (t) => {
    const { R, token } = await busyApp(t);
    const created = (theme: string) =>
        R.admin
            .post('/admin/invites/create')
            .set('authorization', ADMIN_AUTH)
            .set('cookie', `admin_theme=${theme}`)
            .form({ token, site: 'default', label: `For ${theme}`, redeem: '48h', access: '24h', idle: 'default' })
            .expect(200);
    for (const { value } of THEMES) {
        const text = EN.t(`theme.${value}`);
        const pages = [...PAGES, '/admin/status', `/admin/visitor?service=default&ip=${IPV4_ONE}`];
        for (const path of pages) {
            const page = await get(R, path).set('cookie', `admin_theme=${value}`).expect(200);
            assertStrict(page, `${value} ${path}`);
            assert.equal(page.text.includes(`<html lang="en-GB" data-theme="${value}">`), value !== 'auto');
            assert.ok(
                page.text.includes(`name="theme" value="${value}" aria-current="true">${text}</button>`),
                `${value} ${path}`,
            );
            assert.match(
                page.text,
                /<span class="deco deco-head" aria-hidden="true"><span class="deco-clock" data-clock>\d\d:\d\d:\d\d<\/span><\/span>/,
            );
            assert.ok(!page.text.includes('deco-foot'));
        }
        // the page that shows a link once, and the error pages
        const once = await created(value);
        assertStrict(once, `${value} show-once`);
        assert.ok(once.text.includes('id="invite-link"') && once.text.includes('deco-head'));
        for (const path of ['/admin/services/nope', '/admin/visitor?service=default&ip=203.0.113.200']) {
            const missing = await get(R, path).set('cookie', `admin_theme=${value}`).expect(404);
            assertStrict(missing, `${value} ${path}`);
            assert.equal(missing.text.includes(`data-theme="${value}"`), value !== 'auto');
        }
        const refused = await R.admin
            .post('/admin/invites/create')
            .set('authorization', ADMIN_AUTH)
            .set('cookie', `admin_theme=${value}`)
            .form({ token: 'wrong' })
            .expect(403);
        assertStrict(refused, `${value} refused`);
    }
    // what the hooks look for is on the pages
    const overview = (await get(R, '/admin/').expect(200)).text;
    assert.match(overview, /<time class="when" data-login datetime="/);
    assert.match((await get(R, '/admin/activity').expect(200)).text, /<li class="sev-info" data-kind="login">/);
});

test('the theme hooks: one per moving theme, stopped on a change of theme, and still under reduced motion', () => {
    const script = fs.readFileSync('./static/admin.js', 'utf8');
    const start = script.indexOf('const themeHooks = {');
    const end = script.indexOf('\n};', start);
    assert.ok(start > 0 && end > start);
    const hooks = script.slice(start, end);
    const names = [...hooks.matchAll(/^ {4}(\w+): \(\{ reducedMotion \}\) => \{$/gm)].map((m) => m[1] ?? '');
    assert.deepEqual(names, ['rain', 'hackerman', 'router', 'teletext']);
    for (const name of names)
        assert.ok(
            THEMES.some((theme) => theme.value === name),
            name,
        );
    const body = (name: string) => {
        const from = hooks.indexOf(`    ${name}: (`);
        const to = hooks.indexOf('\n    },', from);
        return hooks.slice(from, to);
    };
    for (const name of names) {
        const code = body(name);
        assert.match(code, /stop\(\) \{/, `${name} can be stopped`);
        assert.match(code, /reducedMotion \|\||reducedMotion\)|reducedMotion \?/, `${name} asks about motion`);
    }
    // the moving parts are behind the question, and are taken away again
    assert.match(body('rain'), /if \(reducedMotion\) return undefined;\s+const GLYPHS/);
    assert.ok(body('rain').includes('cancelAnimationFrame(frame)') && body('rain').includes('canvas.remove()'));
    assert.ok(body('rain').includes("removeEventListener('resize'") && body('rain').includes('visibilitychange'));
    assert.match(body('teletext'), /if \(reducedMotion \|\|[^\n]+return undefined;[^]*setInterval/);
    assert.ok(body('teletext').includes('clearInterval(timer)'));
    assert.ok(
        body('hackerman').includes("setAttribute('role', 'status')") && body('hackerman').includes("say('imIn')"),
    );
    assert.ok(body('hackerman').includes('clearTimeout(timer)') && body('hackerman').includes('toast.remove()'));
    assert.match(body('router'), /if \(!reducedMotion\) \{[^]*busy\.add/);
    assert.ok(body('router').includes('clearTimeout(timer)') && body('router').includes('lamp.remove()'));
    // a change of theme stops the hook that was running
    assert.match(script, /themeHook\?\.stop\?\.\(\);\s+themeHook = themeHooks\[/);
    assert.ok(script.includes("attributeFilter: ['data-theme']"));
    // nothing here names a film, a maker or a broadcaster, or writes a style attribute
    assert.ok(
        !/matrix|neo\b|morpheus|linksys|netgear|d-link|ceefax|oracle|\bbbc\b|award|phoenix|\bami\b/i.test(script),
    );
    assert.ok(!/setAttribute\('style'|cssText|\.style\b(?!\.left|\.top)/.test(script));
});

test('ADMIN_THEME sets the default theme and is checked at start-up', async (t) => {
    const env = { CONFIG_FILE: 'x.json', ADMIN_PORT: '3001', ADMIN_PASSWORD: 'a-long-enough-password' };
    const read = (extra: Record<string, string>) =>
        readSettings({ ...env, ...extra }, () => JSON.stringify({ sites: defaultSites() }), parseInterval, parseRange);
    assert.equal(read({}).admin?.theme, 'auto');
    assert.equal(read({ ADMIN_THEME: 'Contrast' }).admin?.theme, 'contrast');
    assert.equal(read({ ADMIN_THEME: ' Teletext ' }).admin?.theme, 'teletext');
    for (const { value } of THEMES) assert.equal(read({ ADMIN_THEME: value }).admin?.theme, value);
    assert.throws(() => read({ ADMIN_THEME: 'neon' }), /ADMIN_THEME must be one of/);
    // "paper" and "bios" have been removed and are refused like any other unknown name
    for (const gone of ['paper', 'bios', 'BIOS']) {
        assert.throws(
            () => read({ ADMIN_THEME: gone }),
            /ADMIN_THEME must be one of auto, light, dark, contrast, rain, hackerman, router, console, teletext\./,
        );
    }
    const { createApp } = await import('../lib/app.ts');
    const app = createApp(
        'crit',
        policy(),
        'a-long-enough-password',
        Date.now,
        undefined,
        undefined,
        undefined,
        'contrast',
    );
    assert.ok(app.admin);
    t.after(() => {
        app.server.close();
        app.admin?.server.close();
    });
});

test('key colours: a name from the palette, checked at start-up, and distinct defaults', () => {
    const parse = (colour: unknown) =>
        parseConfig(
            JSON.stringify({ services: { a: { keys: [{ label: 'x', key: 'k'.repeat(20), colour }] } } }),
            parseInterval,
            parseRange,
        ).sites.get('a')?.accessKeys[0]?.colour;
    for (const colour of PALETTE) assert.equal(parse(colour), colour);
    assert.equal(parse(' Teal '), 'teal');
    for (const bad of ['mauve', '#ff0000', 3, '', 'red; x']) {
        assert.throws(() => parse(bad), /"colour" must be one of teal, blue/, String(bad));
    }
    const unset = resolveColours(Array.from({ length: 10 }, (_, i) => ({ label: `person ${i}` })));
    assert.equal(new Set(unset).size, 10, 'ten keys of a site get ten colours');
    assert.deepEqual(unset, resolveColours(Array.from({ length: 10 }, (_, i) => ({ label: `person ${i}` }))));
    const mixed = resolveColours([{ colour: 'red' as const }, { label: 'a' }, { label: 'b' }]);
    assert.equal(mixed[0], 'red');
    assert.ok(!mixed.slice(1).includes('red'), 'a configured colour is not given to another key');
});

test('history: fixed buckets, a 24 hour window, and bounded numbers of series', () => {
    const clock = { now: 10 * DAY };
    const history = new History(() => clock.now, { maxSites: 3, maxKeys: 4 });
    history.add('a', 'Mum', 2, 100);
    history.add('a', undefined, 1, 0);
    const first = history.site('a');
    assert.equal(first?.requests.length, BUCKET_COUNT);
    assert.equal(first.requests.at(-1), 3);
    assert.equal(first.bytes.at(-1), 100);
    assert.equal(history.key('a', 'Mum')?.requests.at(-1), 2);
    clock.now += 3 * BUCKET_MS;
    history.add('a', 'Mum', 1, 5);
    const later = history.site('a');
    assert.equal(later?.requests.at(-1), 1);
    assert.equal(later.requests.at(-4), 3);
    assert.equal(sumSince(later, clock.now - BUCKET_MS).requests, 1);
    assert.equal(sumSince(later, 0).requests, 4);
    // a day later the first buckets have gone, the totals have not
    clock.now += DAY;
    const old = history.site('a');
    assert.equal(
        old?.requests.reduce((a, b) => a + b, 0),
        0,
    );
    assert.equal(old.totalRequests, 4);
    // bounded
    for (let i = 0; i < 20; i++) history.add(`s${i}`, `k${i}`, 1, 1);
    assert.deepEqual(history.size, { sites: 3, keys: 4 });
    assert.equal(history.site('a'), undefined, 'the least recently updated series is dropped');
});

test('activity log: bounded, newest first, repeated failures count once', () => {
    const clock = { now: 1000 };
    const log = new ActivityLog(() => clock.now, 5);
    for (let i = 0; i < 12; i++) log.add({ kind: 'login', site: 'a', ip: `192.0.2.${i}`, label: `L${i}` });
    assert.equal(log.size, 5);
    assert.equal(log.recent()[0]?.label, 'L11');
    assert.equal(log.recent().at(-1)?.label, 'L7');
    for (let i = 0; i < 4; i++) log.add({ kind: 'failed_attempt', site: 'a', ip: '192.0.2.99' });
    assert.equal(log.recent()[0]?.count, 4);
    assert.equal(log.size, 6 - 1);
    clock.now += 61_000;
    log.add({ kind: 'failed_attempt', site: 'a', ip: '192.0.2.99' });
    assert.equal(log.recent()[0]?.count, 1);
    assert.equal(log.forIp('a', '192.0.2.99').length, 2);
    assert.equal(MAX_EVENTS, 500);
    const big = new ActivityLog(() => 0);
    for (let i = 0; i < 2000; i++) big.add({ kind: 'logout', site: 'x'.repeat(500), ip: String(i) });
    assert.equal(big.size, MAX_EVENTS);
    assert.equal(big.recent()[0]?.site?.length, 80, 'long strings are cut');
});

test('the html builder escapes every interpolated string and nothing else', () => {
    const bad = '<script>"\'&';
    assert.equal(
        String(h`<p title="${bad}">${bad}</p>`),
        '<p title="&lt;script&gt;&quot;&#39;&amp;">&lt;script&gt;&quot;&#39;&amp;</p>',
    );
    assert.equal(
        String(h`<ul>${[h`<li>${bad}</li>`, bad]}</ul>`),
        '<ul><li>&lt;script&gt;&quot;&#39;&amp;</li>&lt;script&gt;&quot;&#39;&amp;</ul>',
    );
    assert.equal(String(h`${null}${undefined}${false}${3}`), '3');
});

test('the style sheet has a narrow-screen layout and a block of colours for every theme, and no paper or bios', () => {
    const css = fs.readFileSync('./static/admin.css', 'utf8');
    assert.match(css, /@media \(max-width: \d+px\)/);
    assert.match(css, /prefers-color-scheme: dark/);
    for (const { value } of THEMES) {
        if (value === 'auto' || value === 'light') continue;
        assert.match(css, new RegExp(`^:root\\[data-theme='${value}'\\] \\{\\n    color-scheme: `, 'm'), value);
    }
    // every theme named in the style sheet's rules is one that can be chosen
    const rules = css.slice(0, css.indexOf('/* ---- adding a theme ----'));
    for (const [, name] of rules.matchAll(/data-theme='(\w+)'/g)) {
        assert.ok(
            THEMES.some((theme) => theme.value === name),
            name,
        );
    }
    assert.ok(!/paper|bios/i.test(css));
    // the silly themes use the fonts of the device, and move only when motion is welcome
    assert.ok(!css.includes('@font-face'));
    const still = css
        .replace(/\/\*[^]*?\*\//g, '')
        .replace(/@media \(prefers-reduced-motion: no-preference\) \{[^]*?\n\}\n/g, '');
    assert.ok(!/animation|transition|@keyframes/.test(still), 'animation outside the reduced-motion guard');
    assert.match(css, /\.deco \{\n {4}display: none;/);
    assert.ok(css.includes("content: 'P100'"));
    assert.ok(css.includes('--accent: #81d4b8'), 'mint accent in the light theme');
    assert.ok(
        css.indexOf('#81d4b8') !== css.lastIndexOf('#81d4b8') || css.includes('--accent'),
        'mint accent kept in dark',
    );
    for (const colour of PALETTE) assert.ok(css.includes(`.c-${colour}`) && css.includes(`--c-${colour}`), colour);
    assert.ok(!/https?:\/\/|@import|url\(/.test(css), 'no external asset in the style sheet');
});

test('admin pages are only served with a path of their own and the verify port does not know them', async (t) => {
    const R = await startApp(t, { policy: policy() });
    for (const path of ['/admin/keys', '/admin/api/summary', '/admin/activity']) {
        await send({ port: R.port, path }).then((reply) => {
            assert.equal(reply.status, 404, path);
        });
    }
});

test('in the header modes the default whitelist is the default site, and addresses are shown escaped', async (t) => {
    const R = await startApp(t);
    await login(R, '2001:DB8::1').expect(200);
    await visit(R, '/verify', '::ffff:192.0.2.5', `/?${KEY_LIST_ONE[1]}`).set('x-nipw-key', KEY_LIST_ONE).expect(200);
    for (const path of ['/admin/', '/admin/services', '/admin/services/default', '/admin/keys', '/admin/activity']) {
        assertStrict(await get(R, path).expect(200), path);
    }
    const site = (await get(R, '/admin/services/default').expect(200)).text;
    assert.ok(site.includes('2001:db8::1') && site.includes('192.0.2.5'));
    assert.ok(!site.includes('::ffff'));
    assertStrict(await get(R, '/admin/visitor?service=default&ip=2001%3Adb8%3A%3A1').expect(200), 'visitor');
    await get(R, '/admin/visitor?service=default&ip=%3Cscript%3E').expect(404);
    assert.ok(!(await get(R, '/admin/visitor?service=%3Cb%3E&ip=1').expect(404)).text.includes('<b>'));
});

test('the pages of the services were under /admin/sites: the old addresses redirect for good, and "?site=" is still read', async (t) => {
    const { R } = await busyApp(t);
    const moved: [string, string][] = [
        ['/admin/sites', '/admin/services'],
        ['/admin/sites/', '/admin/services/'],
        ['/admin/sites/default', '/admin/services/default'],
        ['/admin/sites/default/', '/admin/services/default/'],
        ['/admin/sites/nope', '/admin/services/nope'],
        ['/admin/sites?live=1', '/admin/services?live=1'],
        ['/admin/sites/default?site=films&x=a%26b', '/admin/services/default?service=films&x=a%26b'],
    ];
    for (const [from, to] of moved) {
        const reply = await get(R, from).expect(301);
        assert.equal(reply.headers.location, to, from);
        assert.equal(reply.text, '', from);
    }
    // the redirect is behind the password, like the pages themselves
    await R.admin.get('/admin/sites').expect(401);
    // nothing else under the old name is served, and the new pages are not redirected
    await get(R, '/admin/sites/default/more').expect(404);
    await get(R, '/admin/sitesX').expect(404);
    await get(R, '/admin/services').expect(200);
    await get(R, '/admin/services/default').expect(200);

    // no page links to an old address or writes "?site=" into one
    for (const path of [...PAGES, '/admin/status', `/admin/visitor?service=default&ip=${IPV4_ONE}`]) {
        const { text } = await get(R, path).expect(200);
        assert.ok(!text.includes('/admin/sites'), `${path} links to /admin/sites`);
        assert.ok(!/[?&](?:amp;)?site=/.test(text), `${path} writes "?site="`);
    }

    // "?service=" and the older "?site=" name the same service; "service" wins when both are there
    const visitor = (query: string) => get(R, `/admin/visitor?${query}&ip=${IPV4_ONE}`);
    const byService = (await visitor('service=default').expect(200)).text;
    assert.equal(
        (await visitor('site=default').expect(200)).text.replace(/nonce-?[\w="-]+/g, ''),
        byService.replace(/nonce-?[\w="-]+/g, ''),
    );
    await visitor('service=default&site=nope').expect(200);
    await visitor('service=nope&site=default').expect(404);
    for (const page of ['/admin/setup', '/admin/status', '/admin/invites']) {
        const opened = (name: string, text: string) =>
            new RegExp(`<details class="fold[^"]*" id="[\\w-]*-${name}"[^>]* open>`).test(text);
        const closed = (await get(R, page).expect(200)).text;
        const asService = (await get(R, `${page}?service=films`).expect(200)).text;
        const asSite = (await get(R, `${page}?site=films`).expect(200)).text;
        assert.ok(!opened('films', closed), `${page}: films is open unasked`);
        assert.ok(opened('films', asService), `${page}?service=films`);
        assert.ok(opened('films', asSite), `${page}?site=films`);
    }
});

test("the Overview's cards: down and up on two lines, and the charts in a row of their own so they start level", async (t) => {
    const css = fs.readFileSync('static/admin.css', 'utf8');
    // the three rows of a card are the grid's own, shared by the cards of a line
    assert.match(css, /\.site-card \{[^}]*grid-row: span 3;[^}]*grid-template-rows: subgrid;/);
    for (const upload of [false, true]) {
        const counter = new TrafficCounter({ now: Date.now, upload });
        const { R } = await busyApp(t, counter);
        const page = (await get(R, '/admin/').expect(200)).text;
        const cards = page.split('<article class="card site-card">').slice(1);
        assert.ok(cards.length >= 3);
        for (const card of cards) {
            // name, figures, charts: exactly the three children the rows are for
            assert.match(
                card,
                /^\s*<h2>[^]*?<\/h2>\s*<dl class="stats">[^]*?<\/dl>\s*<div class="card-charts">[^]*?<\/div>\s*<\/article>/,
            );
            assert.equal(card.includes('<span class="updown stacked">'), upload);
            assert.ok(!card.includes('<span class="updown">'));
        }
    }
});

test('a long IPv6 address is shown as its /64 and its last group; short ones and IPv4 whole', () => {
    const cases: [string, string][] = [
        ['203.0.113.7', '203.0.113.7'],
        ['2001:db8::7', '2001:db8::7'],
        ['2a02:c7c:9a4e:1100::23', '2a02:c7c:9a4e:1100::23'],
        ['2a02:c7c:4a1b:9e00:1c2d:3e4f:5a6b:7f21', '2a02:c7c:4a1b:9e00:…:7f21'],
        ['2a02:c7c:4a1b:9e00:aaaa:bbbb:cccc:7f22', '2a02:c7c:4a1b:9e00:…:7f22'],
        ['2a02:c7c:4a1b:9e01:1c2d:3e4f:5a6b:7f21', '2a02:c7c:4a1b:9e01:…:7f21'],
        ['2001:db8:85a3::8a2e:370:7334', '2001:db8:85a3:0:…:7334'],
        ['fe80::1c2d:3e4f:5a6b:7f21', 'fe80:0:0:0:…:7f21'],
        // not an address: left as it is
        ['2a02:c7c:4a1b:9e00:zzzz:3e4f:5a6b:7f21', '2a02:c7c:4a1b:9e00:zzzz:3e4f:5a6b:7f21'],
    ];
    for (const [ip, shown] of cases) assert.equal(shortAddress(ip), shown, ip);
});

test('the address component: whole in its title and for a screen reader, a link, and a copy button for the script', () => {
    const long = '2a02:c7c:4a1b:9e00:1c2d:3e4f:5a6b:7f21';
    const linked = address(EN, long, '/admin/visitor?service=a&ip=x').toString();
    assert.ok(
        linked.startsWith(
            `<span class="addr"><a class="addr-text" href="/admin/visitor?service=a&amp;ip=x" title="${long}"><span aria-hidden="true">2a02:c7c:4a1b:9e00:…:7f21</span><span class="visually-hidden">${long}</span></a>`,
        ),
        linked,
    );
    // the button copies the whole address, says which, and is hidden until the script shows it
    assert.match(
        linked,
        new RegExp(
            `<button type="button" class="js-only copy-icon" data-copy-text="${long}" data-copy-quiet aria-label="Copy IP: ${long}" title="Copy IP: ${long}"><svg [^>]*stroke="currentColor"[^>]*aria-hidden="true"[^>]*>[^]*</svg></button></span>$`,
        ),
    );
    const plain = address(EN, '203.0.113.7').toString();
    assert.ok(
        plain.startsWith('<span class="addr"><span class="addr-text" title="203.0.113.7">203.0.113.7</span><button '),
    );
    assert.ok(!plain.includes('visually-hidden'));

    const css = fs.readFileSync('static/admin.css', 'utf8');
    assert.match(css, /td button\.copy-icon \{[^}]*display: none;/);
    assert.match(css, /html\.js button\.copy-icon \{\s*display: inline-flex;/);
    const js = fs.readFileSync('static/admin.js', 'utf8');
    assert.ok(js.includes('navigator.clipboard.writeText(text)'));
    assert.ok(js.includes("copyStatus.setAttribute('aria-live', 'polite')"));
});

test("a service's visitors: rows of one height, the name on one line beside its chip, the address with its copy button, down and up on two lines", async (t) => {
    for (const upload of [false, true]) {
        const counter = new TrafficCounter({ now: Date.now, upload });
        const { R } = await busyApp(t, counter);
        const page = (await get(R, '/admin/services/default').expect(200)).text;
        assert.ok(page.includes('<table class="visitors even cards">'));
        const rows = page.split('<tr data-ip="').slice(1);
        assert.ok(rows.length >= 3);
        for (const row of rows) {
            const ip = row.slice(0, row.indexOf('"'));
            // the address links to the visitor's page and is followed by its copy button
            assert.match(
                row,
                new RegExp(
                    `<td class="ip-cell" data-label="IP"><span class="addr"><a class="addr-text" href="/admin/visitor\\?service=default&amp;ip=[^"]+" title="${ip}">`,
                ),
            );
            assert.ok(row.includes(`data-copy-text="${ip}" data-copy-quiet`), ip);
            // the chip and the name are two neighbours of one line; an expiry note is the line under them
            assert.match(
                row,
                /<td class="two who-cell" data-label="Who"><span class="stack"><span class="line"><span class="who"><span class="chip c-\w+" aria-hidden="true"><\/span><span class="who-name" title="[^"]*">/,
            );
            assert.ok(!/data-label="Who">[^]*?<br>/.test(row.slice(0, row.indexOf('data-label="Country"'))));
            assert.equal(row.includes('<td class="two" data-label="Data"><span class="updown stacked">'), upload);
            assert.equal(row.includes('<td data-label="Data"><span data-live='), !upload);
        }
        // the heading stays "Data"; the two directions are its second line
        assert.equal(page.includes('<th scope="col">Data <span class="dir-key">'), upload);
        assert.equal(page.includes('<th scope="col">Data</th>'), !upload);

        // the visitor's own page shows the address with the same component
        const visitor = (await get(R, `/admin/visitor?service=default&ip=${IPV4_ONE}`).expect(200)).text;
        assert.ok(
            visitor.includes(
                `<dt>IP</dt><dd><span class="addr"><span class="addr-text" title="${IPV4_ONE}">${IPV4_ONE}</span><button type="button" class="js-only copy-icon" data-copy-text="${IPV4_ONE}"`,
            ),
        );
    }
    const css = fs.readFileSync('static/admin.css', 'utf8');
    assert.match(css, /table\.visitors \.who \{[^}]*flex-wrap: nowrap;/);
    assert.match(css, /table\.visitors \.who-name \{[^}]*text-overflow: ellipsis;[^}]*white-space: nowrap;/);
    assert.match(css, /th \.dir-key \{\s*display: block;/);
});

// ---- the Router theme ----

test('the Router theme is our own drawing: three columns, period controls, no brand and nothing fetched', async (t) => {
    const css = fs.readFileSync('./static/admin.css', 'utf8');
    const rules = (css.match(/[^{}]*:root\[data-theme='router'\][^{}]*\{[^{}]*\}/g) ?? []).join('\n');
    // a pastiche of a style, never of a maker: no name, mark or model number of any
    assert.ok(!/linksys|cisco|wrt\s*-?\d|netgear|d-?link|belkin|tp-?link/i.test(css), 'a brand in the style sheet');
    // device fonts only, and no image from anywhere, not even one written into the sheet
    assert.match(rules, /--font: Verdana, Tahoma, 'DejaVu Sans', Arial, var\(--cjk\), sans-serif;/);
    assert.ok(!/@font-face|url\(/.test(css));
    // the page: a black column, the content, a purple column; one column on a phone
    assert.match(rules, /main \{[^}]*grid-template-columns: var\(--side\) minmax\(0, 1fr\) var\(--help\);/);
    assert.match(rules, /main > section\.card \{[^}]*grid-template-columns: subgrid;/);
    const phone = css.slice(css.lastIndexOf('@media (max-width: 720px)'));
    assert.match(
        phone,
        /:root\[data-theme='router'\] main,\s*:root\[data-theme='router'\] main > section\.card \{\s*display: block;/,
    );
    // the controls of the time: a list with its arrow drawn here, bevels that turn over when pressed
    assert.match(rules, /select \{[^}]*appearance: none;[^}]*background-image:/);
    assert.match(rules, /:active \{[^}]*border-color: #404040 #ffffff #ffffff #404040;/);
    assert.match(rules, /input:is\(\[type='checkbox'\], \[type='radio'\]\) \{[^}]*appearance: none;/);
    // focus is dotted, as it was, and two pixels thick, so that it is found
    assert.match(rules, /:focus-visible \{\s*outline: 2px dotted #000000;/);
    // nothing of the theme moves, but the lamps, and those only when motion is welcome
    assert.ok(!/animation|transition/.test(rules.replace(/[^{}]*\.led\[data-state='traffic'\][^{}]*\{[^{}]*\}/g, '')));

    // the band: white on the purple of the band and of its darker strip is readable (AA)
    const colour = (name: string) => new RegExp(`--${name}: (#[0-9a-f]{6});`).exec(rules)?.[1] ?? '';
    const luminance = (hex: string): number => {
        const [r = 0, g = 0, b = 0] = [1, 3, 5]
            .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
            .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const onWhite = (hex: string) => 1.05 / (luminance(hex) + 0.05);
    for (const name of ['band', 'band-dark', 'select', 'link', 'muted']) {
        assert.ok(onWhite(colour(name)) >= 4.5, `${name} ${colour(name)} against white: ${onWhite(colour(name))}`);
    }

    // the page gives the theme what it needs and no more: the name and version for
    // the box at the end of the band, hidden from assistive technology and from
    // every other theme; and the texts that it sets in the help column
    const R = await startApp(t, { policy: policy() });
    const page = (await get(R, '/admin/').expect(200)).text;
    assert.match(
        page,
        /<span class="deco deco-title" aria-hidden="true"><span class="deco-name">Nginx Pinhole<\/span><span class="deco-version">v\d+\.\d+\.\d+[^<]*<\/span><\/span>/,
    );
    assert.match(css, /\n\.deco \{\s*display: none;\s*\}/);
    assert.match(page, /<p class="lead help">/);
    assert.match((await get(R, '/admin/keys').expect(200)).text, /<p class="note help">/);
    assert.match((await get(R, '/admin/status').expect(200)).text, /<p class="note help">/);
    assert.ok(
        !/\.help\b/.test(css.replace(/[^{}]*:root\[data-theme='router'\][^{}]*\{[^{}]*\}/g, '')),
        'only Router styles help',
    );
});
