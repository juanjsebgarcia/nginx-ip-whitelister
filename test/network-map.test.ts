import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { THEMES } from '../lib/admin_html.ts';
import { parseRange } from '../lib/cidr.ts';
import { DEVICE_KINDS, addDevice, deviceKind, devicesOf } from '../lib/devices.ts';
import {
    FOLD_ABOVE,
    GROUP_ID,
    MAP_VARIANTS,
    MAX_MAP_NODES,
    MAX_MAP_SITES,
    SITE_WIDTH,
    VISITOR_WIDTH,
    fit,
    layoutMap,
    lineWidth,
    nodeXOf,
} from '../lib/network_map.ts';
import type { LayoutRow, MapGeometry } from '../lib/network_map.ts';
import { filePolicyProvider, parseConfig } from '../lib/policy.ts';
import { parseInterval } from '../lib/time.ts';
import { TrafficCounter } from '../lib/traffic.ts';
import { ADMIN_AUTH, startApp, visit } from './helpers.ts';

const NASTY = '<img src=x onerror=alert(1)>';
const MINUTE = 60 * 1000;

// ---- the layout ----

const siteNames = (n: number): string[] => Array.from({ length: n }, (_, i) => `site${i}`);
const row = (id: string, ...sites: string[]): LayoutRow => ({ id, sites });

// lines of different sites cross when they leave in one order and arrive in the other
const crossings = (g: MapGeometry): number => {
    let count = 0;
    for (let i = 0; i < g.links.length; i++) {
        for (let j = i + 1; j < g.links.length; j++) {
            const a = g.links[i];
            const b = g.links[j];
            if (a && b && (a.from - b.from) * (a.to - b.to) < 0) count++;
        }
    }
    return count;
};

const orderOf = (g: MapGeometry): string[] => g.rows.map((placed) => placed.id);

test('layout: sites keep their order and visitors sit opposite the sites they use, so simple maps have no crossings', () => {
    for (const variant of MAP_VARIANTS) {
        // given in the worst order: everyone opposite the wrong site
        const g = layoutMap(siteNames(3), [row('c', 'site2'), row('b', 'site1'), row('a', 'site0')], variant);
        assert.deepEqual(
            g.sites.map((site) => site.name),
            siteNames(3),
        );
        assert.deepEqual(orderOf(g), ['a', 'b', 'c']);
        assert.equal(crossings(g), 0);

        // someone who uses two sites sits between those who use one of them
        const between = layoutMap(
            siteNames(2),
            [row('both', 'site0', 'site1'), row('low', 'site1'), row('high', 'site0')],
            variant,
        );
        assert.deepEqual(orderOf(between), ['high', 'both', 'low']);
        assert.equal(crossings(between), 0);

        // the lines of one site leave it in the order of where they go: they never cross each other
        const fan = layoutMap(
            siteNames(2),
            Array.from({ length: 9 }, (_, i) => row(`v${i}`, i % 2 === 0 ? 'site1' : 'site0')),
            variant,
        );
        assert.equal(crossings(fan), 0);
        for (const name of siteNames(2)) {
            const mine = fan.links.filter((link) => link.site === name);
            assert.deepEqual(
                mine.map((link) => link.from),
                mine.map((link) => link.from).sort((a, b) => a - b),
            );
            assert.deepEqual(
                mine.map((link) => link.to),
                mine.map((link) => link.to).sort((a, b) => a - b),
            );
        }
    }
});

test('layout: the same people give the same map, whatever order they come in, and the group node is last', () => {
    const rows = [
        row('a', 'site0'),
        row('b', 'site0', 'site2'),
        row('c', 'site1'),
        row('d', 'site2'),
        row('e', 'site1'),
    ];
    const one = layoutMap(siteNames(3), rows, 'wide');
    const again = layoutMap(siteNames(3), rows, 'wide');
    assert.deepEqual(one, again);
    // every row and line is named by what it stands for
    assert.deepEqual([...orderOf(one)].sort(), ['a', 'b', 'c', 'd', 'e']);
    assert.equal(one.links.length, 6);
    assert.ok(one.links.every((link) => rows.some((r) => r.id === link.row && r.sites.includes(link.site))));

    const grouped = layoutMap(siteNames(3), [{ id: GROUP_ID, sites: ['site0'], last: true }, ...rows], 'wide');
    assert.equal(orderOf(grouped).at(-1), GROUP_ID);
    assert.deepEqual(orderOf(grouped).slice(0, -1).sort(), ['a', 'b', 'c', 'd', 'e']);
});

const dense = (sites: number, visitors: number): LayoutRow[] =>
    Array.from({ length: visitors }, (_, i) =>
        row(`10.0.0.${i}`, `site${i % sites}`, ...(i % 3 === 0 ? [`site${(i * 7 + 3) % sites}`] : [])),
    );

for (const [sites, visitors] of [
    [2, 20],
    [8, 8],
    [20, 20],
    [20, 2],
    [1, 1],
    [MAX_MAP_SITES, MAX_MAP_NODES],
] as const) {
    test(`layout: ${sites} sites and ${visitors} visitors fit, in both widths`, () => {
        for (const variant of MAP_VARIANTS) {
            const started = performance.now();
            const g = layoutMap(siteNames(sites), dense(sites, visitors), variant);
            assert.ok(performance.now() - started < 50, 'the layout is quick');
            assert.equal(g.compact, visitors > FOLD_ABOVE || (variant === 'narrow' && visitors > 4));
            assert.equal(g.siteWidth, SITE_WIDTH[variant]);
            assert.equal(g.visitorWidth, VISITOR_WIDTH[variant][g.compact ? 'compact' : 'roomy']);
            assert.equal(g.nodeX, nodeXOf(variant, g.compact));
            assert.ok(g.height >= 200 && g.height <= 1400, `height ${g.height}`);
            assert.equal(g.sites.length, sites);
            assert.equal(g.rows.length, visitors);
            // boxes are inside the drawing and do not overlap
            let floor = 0;
            for (const box of g.sites) {
                assert.ok(box.y >= floor && box.y + box.height <= g.height, `site ${box.name}`);
                assert.ok(box.height >= 26);
                floor = box.y + box.height;
            }
            // nodes are inside it too, with room for the node and its label, and a row apart
            const below = g.compact ? g.radius : 56;
            let last = -Infinity;
            for (const placed of g.rows) {
                assert.ok(placed.y - g.radius >= 0 && placed.y + below <= g.height, `row ${placed.id} at ${placed.y}`);
                assert.ok(placed.y - last >= g.rowHeight - 0.2, `rows ${placed.y - last} apart`);
                last = placed.y;
            }
            assert.ok(g.nodeX - g.radius >= 0 && g.nodeX + g.radius <= g.visitorWidth);
            // every line leaves from inside its site's box and ends at its node
            for (const link of g.links) {
                const box = g.sites.find((site) => site.name === link.site);
                const placed = g.rows.find((r) => r.id === link.row);
                assert.ok(box && placed);
                assert.ok(link.from >= box.y && link.from <= box.y + box.height, `${link.site} to ${link.row}`);
                assert.equal(link.to, placed.y);
            }
            assert.ok(g.visitorChars >= 8 && g.siteChars >= 8);
        }
    });
}

test('line width: a log scale between a trickle and a film, one width without traffic accounting', () => {
    assert.equal(lineWidth(5e6, false), 1.5);
    assert.equal(lineWidth(0, false), 1.5);
    assert.equal(lineWidth(0, true), 1.2);
    assert.equal(lineWidth(1, true), 1.6);
    assert.equal(lineWidth(4e6, true), 6);
    assert.equal(lineWidth(1e12, true), 6);
    const widths = [1e4, 5e4, 2e5, 1e6, 3e6].map((rate) => lineWidth(rate, true));
    assert.deepEqual(
        widths,
        [...widths].sort((a, b) => a - b),
    );
    assert.ok(lineWidth(1e6, true, 0.75) < lineWidth(1e6, true));
});

test('labels are cut by characters, with an ellipsis', () => {
    assert.equal(fit('Mum', 10), 'Mum');
    assert.equal(fit('Lisbon flat TV (invite)', 12), 'Lisbon flat…');
    assert.equal(Array.from(fit('😀😀😀😀😀😀', 4)).length, 4);
});

// ---- devices ----

test('devices: a User-Agent becomes one of five kinds, and an entry keeps one bit for each', () => {
    const cases: [string, string | undefined][] = [
        ['Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0) AppleWebKit/537.36', 'tv'],
        ['Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36', 'tv'],
        ['Roku/DVP-12.5 (12.5.0.4178)', 'tv'],
        ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Mobile/15E148', 'phone'],
        ['Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0 Mobile Safari/537.36', 'phone'],
        ['Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15', 'tablet'],
        ['Mozilla/5.0 (Linux; Android 13; SM-X200) Chrome/131.0 Safari/537.36', 'tablet'],
        ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131.0 Safari/537.36', 'computer'],
        ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/133.0', 'computer'],
        ['Jellyfin-Media-Player/1.11.1', 'app'],
        ['curl/8.7.1', 'app'],
        ['', undefined],
        ['   ', undefined],
    ];
    for (const [agent, kind] of cases) assert.equal(deviceKind(agent), kind, agent);
    assert.equal(deviceKind(undefined), undefined);
    // only the start of a long header is looked at
    assert.equal(deviceKind(`${'x'.repeat(5000)} iPhone`), 'app');

    let seen: number | undefined;
    seen = addDevice(seen, undefined);
    assert.equal(seen, undefined);
    for (let i = 0; i < 1000; i++) seen = addDevice(seen, i % 2 ? 'Roku/DVP-12.5' : `curl/${i}`);
    assert.deepEqual(devicesOf(seen), ['tv', 'app']);
    assert.ok(Number.isInteger(seen) && (seen ?? 0) < 1 << DEVICE_KINDS.length);
    assert.deepEqual(devicesOf(undefined), []);
});

// ---- the map on the Overview ----

interface Person {
    label: string;
    ip: string;
    sites: string[];
    expires?: string;
}

const personAt = (crowd: readonly Person[], index: number): Person => {
    const person = crowd[index];
    assert.ok(person, `no person #${index}`);
    return person;
};

const keyOf = (index: number): string => `map-key-${String(index).padStart(3, '0')}-000000000000`;

const policyFor = (sites: readonly string[], people: readonly Person[]) => {
    const config: Record<string, unknown> = {};
    for (const name of sites) {
        const keys = people
            .map((person, index) => ({ person, index }))
            .filter(({ person }) => person.sites.includes(name))
            .map(({ person, index }) => ({
                label: person.label,
                key: keyOf(index),
                ...(person.expires ? { expires: person.expires } : {}),
            }));
        config[name] = {
            keys: keys.length > 0 ? keys : [`spare-key-${name}-0000000000`],
            fixedTimeout: '7d',
            slidingTimeout: '7d',
        };
    }
    return filePolicyProvider(parseConfig(JSON.stringify({ sites: config }), parseInterval, parseRange).sites);
};

const people = (count: number, sites: readonly string[]): Person[] =>
    Array.from({ length: count }, (_, i) => ({
        label: `Person ${i}`,
        ip: `203.0.113.${i + 1}`,
        sites: [
            sites[i % sites.length] ?? '',
            ...(i % 4 === 0 && sites.length > 1 ? [sites[(i + 1) % sites.length] ?? ''] : []),
        ],
    }));

const world = async (
    t: TestContext,
    sites: readonly string[],
    crowd: readonly Person[],
    traffic?: TrafficCounter,
    clock = { now: Date.now() },
) => {
    const R = await startApp(t, {
        policy: policyFor(sites, crowd),
        now: () => clock.now,
        ...(traffic ? { traffic } : {}),
    });
    const join = async (person: Person, agent?: string) => {
        const index = crowd.indexOf(person);
        for (const site of person.sites) {
            await visit(R, `/verify?${site}`, person.ip, `/?${keyOf(index)}`).expect(200);
            if (agent !== undefined)
                await visit(R, `/verify?${site}`, person.ip, '/').set('user-agent', agent).expect(200);
        }
    };
    const touch = (person: Person) => visit(R, `/verify?${person.sites[0] ?? ''}`, person.ip, '/').expect(200);
    const overview = async (path = '/admin/', theme?: string) => {
        const call = R.admin.get(path).set('authorization', ADMIN_AUTH);
        return (await (theme ? call.set('cookie', `admin_theme=${theme}`) : call).expect(200)).text;
    };
    return { R, clock, join, touch, overview };
};

// the part of a page that is one layout of the map
const stageOf = (page: string, variant: 'wide' | 'narrow'): string => {
    const from = page.indexOf(`<div class="nm-stage nm-${variant}`);
    const to = page.indexOf('</div>', from);
    assert.ok(from > 0 && to > from, `no ${variant} layout`);
    return page.slice(from, to);
};
const count = (text: string, pattern: RegExp): number => [...text.matchAll(pattern)].length;
const withoutAssets = (page: string): string =>
    page.replace(/<style[^>]*>[^]*?<\/style>/, '').replace(/<script[^>]*>[^]*?<\/script>/, '');

test('the map: empty without visitors, and not there at all without sites', async (t) => {
    const none = await startApp(t);
    const blank = (await none.admin.get('/admin/').set('authorization', ADMIN_AUTH).expect(200)).text;
    assert.ok(!withoutAssets(blank).includes('nm-'));

    const sites = ['films', 'photos'];
    const W = await world(t, sites, people(2, sites));
    const page = withoutAssets(await W.overview());
    assert.match(page, /<p class="note card nm-empty">Nobody is let in right now\.[^<]+<\/p>/);
    assert.ok(!page.includes('data-map') && !page.includes('<svg class="nm-'));
});

test('the map: a node for every site and address, a line for every site an address is let in to, and the same in words', async (t) => {
    const sites = ['films', 'photos', 'books'];
    const crowd: Person[] = [
        { label: 'Mum', ip: '203.0.113.24', sites: ['films', 'photos'] },
        { label: `Dave ${NASTY} & "co"`, ip: '2001:db8::7', sites: ['films'] },
        { label: 'A label that is far too long to be drawn in full on any map', ip: '198.51.100.7', sites: ['photos'] },
        {
            label: 'Ending',
            ip: '192.0.2.9',
            sites: ['photos'],
            expires: new Date(Date.now() + 3 * MINUTE).toISOString(),
        },
    ];
    const W = await world(t, sites, crowd);
    await W.join(personAt(crowd, 0), 'Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0)');
    await visit(W.R, '/verify?films', '203.0.113.24', '/')
        .set('user-agent', 'Mozilla/5.0 (iPhone) Mobile/15E148')
        .expect(200);
    for (const person of crowd.slice(1)) await W.join(person);
    const page = withoutAssets(await W.overview());

    // strict: no style attribute, no handler, nothing from elsewhere, and the label only ever escaped
    assert.ok(!/<[^>]*\sstyle=/i.test(page), 'inline style attribute');
    assert.ok(!/<[^>]*\son[a-z]+\s*=/i.test(page), 'inline event handler');
    assert.ok(!page.includes(NASTY) && !page.includes('"co"'));
    assert.ok(page.includes('Dave &lt;img src=x onerror=alert(1)&gt; &amp; &quot;co&quot;'));
    assert.ok(!/(src|href)="https?:/.test(page));

    assert.match(page, /<section class="card netmap" data-map aria-labelledby="map-title">/);
    assert.match(page, /let in through Nginx Pinhole · 4 now/);
    for (const variant of MAP_VARIANTS) {
        const stage = stageOf(page, variant);
        // the sites, in the order of the config file, each a link to its page
        assert.deepEqual(
            [...stage.matchAll(/class="nm-node site[^"]*" href="\/admin\/services\/(\w+)" data-key="s:(\w+)"/g)].map(
                (m) => m[1],
            ),
            sites,
        );
        assert.match(stage, /class="nm-node site dim quiet" href="\/admin\/services\/books"/);
        // the visitors, each a link to its page, with the address as the key that names the node
        const keys = [...stage.matchAll(/class="nm-node vis[^"]*" href="([^"]+)" data-key="v:([^"]+)"/g)];
        assert.deepEqual(keys.map((m) => m[2]).sort(), crowd.map((person) => person.ip).sort());
        assert.ok(keys.some((m) => m[1] === '/admin/visitor?service=films&amp;ip=2001%3Adb8%3A%3A7'));
        // one line per address and site, between the two keys, and hidden from screen readers
        assert.match(stage, /<svg class="nm-links"[^>]* aria-hidden="true" focusable="false">/);
        assert.equal(count(stage, /<g class="nm-link /g), 5);
        assert.match(stage, /data-from="s:films" data-to="v:203\.0\.113\.24"/);
        assert.match(stage, /data-from="s:photos" data-to="v:203\.0\.113\.24"/);
        // every line is the same level-ended curve, and its ends are kept as numbers for the script
        for (const [, a, b, d] of stage.matchAll(
            /data-a="([\d.]+)" data-b="([\d.]+)" data-w="1\.5"><path class="base" d="([^"]+)" stroke-width="1\.5"\/>/g,
        )) {
            assert.equal(d, `M0 ${a}C50 ${a} 62 ${b} 100 ${b}`);
        }
        // without traffic accounting: plain lines, no dots, no figures
        assert.ok(!stage.includes('class="dots"') && !/[kM]B\/s/.test(stage));
        // a node is named by its title; the drawn words are a short copy, hidden from screen readers
        assert.match(stage, /<title>Service films, 2 visitors<\/title>/);
        assert.match(stage, /<title>Mum, 203\.0\.113\.24, let in to films and photos, seen just now<\/title>/);
        assert.ok(!/<text(?![^>]*aria-hidden="true")/.test(stage));
        assert.ok(!stage.includes('aria-label="') || /role="group" aria-label="(Services|Visitors)"/.test(stage));
        // long labels are cut on the map and whole in the title
        assert.match(stage, /<title>A label that is far too long to be drawn in full on any map, 198/);
        assert.match(stage, />A label th[^<]*…<\/text>/);
        assert.ok(!stage.includes('>A label that is far too long to be drawn in full on any map</text>'));
        // two kinds of device behind one address: a television first, and a count
        assert.match(stage, /data-key="v:203\.0\.113\.24"[^]*?<g class="devb" aria-hidden="true"[^>]*>.*?>2<\/text>/);
        assert.equal(count(stage, /class="devb"/g), 1);
        // the key that ends in three minutes is marked, by a class and by a "!"
        assert.match(stage, /class="nm-node vis dim active warn"[^>]*data-key="v:192\.0\.2\.9"/);
        assert.equal(count(stage, /class="warnb"/g), 1);
        assert.match(stage, />[23]m left<\/text>/);
    }
    // the cards the script shows, made here so that nothing is put together in the browser
    assert.match(page, /<div class="nm-card" data-card="v:203\.0\.113\.24" hidden>/);
    assert.match(page, /<dt>Seen from<\/dt><dd>television, phone<\/dd>/);
    assert.match(
        page,
        /<div class="nm-card" data-card="s:books" hidden>[^]*?Nobody is let in to this service right now\./,
    );
    assert.equal(count(page, /<div class="nm-card" /g), sites.length + crowd.length);
    assert.ok(!/Lately|Down<\/th>|Data<\/th>/.test(page));
    // the list for people who do not see the drawing
    const words = page.slice(
        page.indexOf('<div class="visually-hidden"><h3>Services and the visitors let in to each</h3>'),
    );
    assert.match(
        words,
        /<li>films: 2 visitors<ul>(<li>[^<]+<\/li>)?<li>Mum, 203\.0\.113\.24, [^<]*left, last seen just now<\/li>/,
    );
    assert.match(words, /<li>books: no visitors<\/li>/);
    // the header never passes on a User-Agent, and no page shows one
    assert.ok(!page.includes('Tizen') && !page.includes('15E148'));
});

for (const mode of ['on', 'on with upload'] as const) {
    test(`the map with traffic ${mode}: lines as wide as their rate, dots on the ones that carry data, figures in the cards`, async (t) => {
        const upload = mode === 'on with upload';
        const clock = { now: Date.now() };
        const counter = new TrafficCounter({ now: () => clock.now, upload });
        const sites = ['films', 'photos'];
        const crowd: Person[] = [
            { label: 'Mum', ip: '203.0.113.24', sites: ['films', 'photos'] },
            { label: 'Dave', ip: '198.51.100.7', sites: ['films'] },
            { label: 'Quiet', ip: '192.0.2.61', sites: ['photos'] },
        ];
        const W = await world(t, sites, crowd, counter, clock);
        for (const person of crowd) await W.join(person);
        // a film for Dave; photos going up from Mum; a trickle for Mum on films
        counter.record({ site: 'films', ip: '198.51.100.7', bytes: 600_000_000, up: 1_000_000 });
        counter.record({ site: 'photos', ip: '203.0.113.24', bytes: 2_000_000, up: 300_000_000 });
        counter.record({ site: 'films', ip: '203.0.113.24', bytes: 3_000_000, up: 0 });
        const page = withoutAssets(await W.overview());
        assert.match(page, /<section class="card netmap t-on" data-map/);
        for (const variant of MAP_VARIANTS) {
            const stage = stageOf(page, variant);
            const line = (from: string, to: string) => {
                const m = new RegExp(
                    `<g class="nm-link dim( active| idle)( rev)?" data-from="s:${from}" data-to="v:${to.replaceAll('.', '\\.')}"[^>]* data-w="([\\d.]+)">(.*?)</g>`,
                ).exec(stage);
                assert.ok(m, `${from} ${to}`);
                return {
                    state: (m[1] ?? '').trim(),
                    rev: m[2] !== undefined,
                    width: Number(m[3]),
                    dots: (m[4] ?? '').includes('class="dots"'),
                };
            };
            const film = line('films', '198.51.100.7');
            const trickle = line('films', '203.0.113.24');
            const photos = line('photos', '203.0.113.24');
            const quiet = line('photos', '192.0.2.61');
            assert.deepEqual([film.state, film.rev, film.dots], ['active', false, true]);
            assert.ok(film.width > trickle.width && trickle.width > quiet.width, 'wider with more data');
            assert.ok(film.width <= 6 && quiet.width === 1.2);
            assert.deepEqual([quiet.state, quiet.dots], ['idle', false]);
            // more going up than coming down turns the dots round, when uploads are counted
            assert.equal(photos.rev, upload);
            assert.equal(photos.state, 'active');
            assert.match(stage, /MB\/s<\/text>/);
        }
        assert.match(page, /A wider line is carrying more data/);
        const mum = page.slice(page.indexOf('data-card="v:203.0.113.24"'));
        if (upload) {
            assert.match(
                mum,
                /<dt>Lately<\/dt><dd><span class="arrow" aria-hidden="true">↓<\/span>[\d.]+ kB\/s <span class="arrow" aria-hidden="true">↑<\/span>[\d.]+ kB\/s<\/dd>/,
            );
            assert.match(mum, /photos<\/a><\/th><td>[^<]+<\/td><td>2\.0 MB<\/td><td>300\.0 MB<\/td>/);
            assert.match(page, /<dt>From visitors<\/dt>/);
        } else {
            assert.match(mum, /<dt>Lately<\/dt><dd>[\d.]+ kB\/s<\/dd>/);
            assert.match(mum, /photos<\/a><\/th><td>[^<]+<\/td><td>2\.0 MB<\/td><\/tr>/);
            assert.ok(!page.includes('From visitors') && !page.includes('class="nm-link dim active rev"'));
        }
        // the rate is what moved lately: half an hour on, the lines are idle again
        clock.now += 30 * MINUTE;
        const later = withoutAssets(await W.overview());
        assert.ok(!later.includes('class="dots"') && !later.includes('nm-link dim active'));
    });
}

test('the map folds idle visitors away above ten, and "?map=all" draws them one by one', async (t) => {
    const sites = ['films', 'photos'];
    const crowd = people(13, sites);
    const W = await world(t, sites, crowd);
    // ten people, six of them long idle: nothing is folded at ten
    for (const person of crowd.slice(0, 6)) await W.join(person);
    W.clock.now += 20 * MINUTE;
    for (const person of crowd.slice(6, 10)) await W.join(person);
    const ten = withoutAssets(await W.overview());
    assert.equal(count(stageOf(ten, 'wide'), /class="nm-node vis/g), 10);
    assert.ok(!ten.includes('g:group') && !ten.includes('nm-compact"><svg class="nm-links" viewBox="0 0 100 0"'));
    assert.equal(count(stageOf(ten, 'wide'), /class="nm-node vis dim idle"/g), 6);
    assert.match(stageOf(ten, 'wide'), /<div class="nm-stage nm-wide">/);
    assert.match(stageOf(ten, 'narrow'), /<div class="nm-stage nm-narrow nm-compact">/);

    // eleven: the six idle ones become one node, joined to the sites they use
    await W.join(personAt(crowd, 10));
    const eleven = withoutAssets(await W.overview());
    for (const variant of MAP_VARIANTS) {
        const stage = stageOf(eleven, variant);
        assert.equal(count(stage, /class="nm-node vis/g), 6);
        assert.match(
            stage,
            /class="nm-node vis dim idle group" href="\/admin\/\?map=all" data-map-nav data-key="g:group"/,
        );
        assert.match(stage, /<title>6 idle visitors: show them on the map<\/title>/);
        assert.match(stage, />6 idle<\/text>/);
        assert.equal(count(stage, /data-to="g:group"/g), 2);
        // the group is the last node
        assert.ok(stage.lastIndexOf('class="nm-node') === stage.indexOf('class="nm-node vis dim idle group"'));
    }
    assert.match(eleven, /let in through Nginx Pinhole · 11 now/);
    assert.match(eleven, /<div class="nm-card" data-card="g:group" hidden>[^]*?6 idle visitors[^]*?Person 0/);
    assert.ok(!eleven.includes('Fold the idle visitors away'));
    // the list in words still names everyone
    assert.equal(
        count(eleven.slice(eleven.indexOf('Services and the visitors let in to each')), /<li>Person \d+, /g),
        14,
    );

    // unfolded, at its own address, which the page keeps for the theme form and the Live view
    const all = withoutAssets(await W.overview('/admin/?map=all'));
    assert.equal(count(stageOf(all, 'wide'), /class="nm-node vis/g), 11);
    assert.match(stageOf(all, 'wide'), /<div class="nm-stage nm-wide nm-compact">/);
    assert.ok(!all.includes('g:group'));
    assert.match(all, /<a href="\/admin\/" data-map-nav>Fold the idle visitors away<\/a>/);
    assert.match(all, /<input type="hidden" name="next" value="\/admin\/\?map=all" \/>/);
    assert.match(withoutAssets(await W.overview('/admin/?map=nonsense')), /g:group/);

    // one idle visitor alone is not worth a group: when five of the six come back, none is folded
    for (const person of crowd.slice(0, 5)) await W.touch(person);
    const back = withoutAssets(await W.overview());
    assert.ok(!back.includes('g:group'));
    assert.equal(count(stageOf(back, 'wide'), /class="nm-node vis/g), 11);
});

test('the map stays bounded: at most thirty nodes and thirty sites, however many there are', async (t) => {
    const sites = Array.from({ length: MAX_MAP_SITES + 3 }, (_, i) => `site${i}`);
    const crowd = Array.from({ length: MAX_MAP_NODES + 8 }, (_, i) => ({
        label: `Person ${i}`,
        ip: `203.0.113.${i + 1}`,
        sites: [sites[i % 20] ?? ''],
    }));
    const W = await world(t, sites, crowd);
    for (const person of crowd) {
        await W.join(person);
        W.clock.now += 1000;
    }
    const page = withoutAssets(await W.overview('/admin/?map=all'));
    for (const variant of MAP_VARIANTS) {
        const stage = stageOf(page, variant);
        assert.equal(count(stage, /class="nm-node site/g), MAX_MAP_SITES);
        assert.equal(count(stage, /class="nm-node vis/g), MAX_MAP_NODES);
        assert.match(stage, /class="nm-node vis dim idle group" href="\/admin\/services" data-key="g:group"/);
        assert.match(stage, />9 more<\/text>/);
        // the ones seen longest ago are the ones that give way
        assert.ok(!stage.includes('data-key="v:203.0.113.1"') && stage.includes('data-key="v:203.0.113.38"'));
    }
    assert.match(page, /3 more services did not fit on the map; all are on the Services page\./);
    assert.ok(page.length < 400_000, `page of ${page.length} bytes`);
});

test('the map at 2 sites and 20 visitors, 8 and 8, and 20 and 20: everything drawn, inside the drawing', async (t) => {
    for (const [siteCount, visitorCount] of [
        [2, 20],
        [8, 8],
        [20, 20],
    ] as const) {
        const sites = Array.from({ length: siteCount }, (_, i) => `site${i}`);
        const crowd = people(visitorCount, sites);
        const W = await world(t, sites, crowd, new TrafficCounter({ now: Date.now, upload: true }));
        for (const person of crowd) await W.join(person);
        const lines = crowd.reduce((sum, person) => sum + person.sites.length, 0);
        const page = withoutAssets(await W.overview());
        for (const variant of MAP_VARIANTS) {
            const stage = stageOf(page, variant);
            const height = Number(/<svg class="nm-links" viewBox="0 0 100 (\d+)" height="\1"/.exec(stage)?.[1]);
            assert.ok(height >= 240 && height <= 1000, `${siteCount}/${visitorCount} ${variant}: ${height} high`);
            assert.equal(count(stage, /class="nm-node site/g), siteCount);
            assert.equal(count(stage, /class="nm-node vis/g), visitorCount);
            assert.equal(count(stage, /<g class="nm-link /g), lines);
            for (const [, y] of stage.matchAll(/transform="translate\(\d+,([\d.]+)\)"/g)) {
                assert.ok(Number(y) >= 0 && Number(y) <= height);
            }
            for (const [, a, b] of stage.matchAll(/data-a="([\d.]+)" data-b="([\d.]+)"/g)) {
                assert.ok(Number(a) > 0 && Number(a) < height && Number(b) > 0 && Number(b) < height);
            }
        }
    }
});

test('the map is drawn in every theme, from the colours of the theme', async (t) => {
    const sites = ['films', 'photos'];
    const crowd = people(3, sites);
    const W = await world(t, sites, crowd);
    for (const person of crowd) await W.join(person);
    const plain = withoutAssets(await W.overview()).replace(/<header[^]*?<\/header>/, '');
    const mapOf = (page: string) => page.slice(page.indexOf('<section class="card netmap'), page.indexOf('</section>'));
    for (const { value } of THEMES) {
        const page = withoutAssets(await W.overview('/admin/', value));
        assert.equal(page.includes(`data-theme="${value}"`), value !== 'auto');
        assert.equal(count(page, /<div class="nm-stage /g), 2);
        // the drawing is the same in every theme: only the style sheet differs
        assert.equal(
            mapOf(page).replace(/\d+[smh] ago|just now/g, ''),
            mapOf(plain).replace(/\d+[smh] ago|just now/g, ''),
        );
        assert.ok(!/(fill|stroke|color)="/.test(mapOf(page)), 'no colour in the markup');
    }
    const css = fs.readFileSync('./static/admin.css', 'utf8');
    const variables = ['--map-line', '--map-flow', '--map-dot', '--map-hl', '--map-warn', '--map-ground'];
    for (const name of variables) {
        assert.match(
            css,
            new RegExp(`^    ${name}: var\\(--[\\w-]+\\);$`, 'm'),
            `${name} follows the theme by default`,
        );
    }
    // the rules of the map take colours from custom properties only
    const rules = css.slice(
        css.indexOf('/* ---- the network map of the Overview ----'),
        css.indexOf('/* ---- phones:'),
    );
    assert.ok(rules.length > 2000);
    const colours = rules.replace(/\/\*[^]*?\*\//g, '').match(/#[0-9a-f]{3,8}\b|rgb\([^)]*\)/gi) ?? [];
    assert.deepEqual(colours, ['rgb(0 0 0 / 18%)'], 'only the shadow of the card is a colour of its own');
    // a theme whose cards are see-through gives the nodes solid ground
    assert.match(css, /:root\[data-theme='rain'\] \{[^}]*--map-ground: #010c05;/);
});

test('the style sheet places the lines by the column widths of the layout', () => {
    const css = fs.readFileSync('./static/admin.css', 'utf8');
    const rule = (selector: string, variant: 'wide' | 'narrow', compact: boolean) => {
        const inset = VISITOR_WIDTH[variant][compact ? 'compact' : 'roomy'] - nodeXOf(variant, compact);
        const width = `width: calc(100% - ${SITE_WIDTH[variant]}px - ${inset}px);`;
        const at = css.indexOf(`\n${selector} {`);
        assert.ok(at > 0, selector);
        const body = css.slice(at, css.indexOf('}', at));
        assert.ok(body.includes(width), `${selector}: ${width}`);
        return body;
    };
    assert.ok(rule('.nm-links', 'wide', false).includes(`left: ${SITE_WIDTH.wide}px;`));
    rule('.nm-wide.nm-compact .nm-links', 'wide', true);
    assert.ok(rule('.nm-narrow .nm-links', 'narrow', false).includes(`left: ${SITE_WIDTH.narrow}px;`));
    rule('.nm-narrow.nm-compact .nm-links', 'narrow', true);
    // the narrow layout is the one shown on a phone, and a line keeps its width when stretched
    assert.match(css, /@media \(max-width: 720px\) \{[^]*?\.nm-stage\.nm-wide \{\n {8}display: none;/);
    assert.match(css, /\.nm-link path \{[^}]*vector-effect: non-scaling-stroke;/);
});

test('the script only adds to the map: highlight, card, and a glide when the Live view brings a new one', () => {
    const script = fs.readFileSync('./static/admin.js', 'utf8');
    // the Live view's swap asks the map what it looked like, then tells it that the new one is in
    assert.match(
        script,
        /const oldMap = mapBefore\(\);[^]*?main\.replaceChildren\([^\n]+\);[^]*?mapArrived\(oldMap\);/,
    );
    assert.ok(script.indexOf('mapArrived(oldMap);') - script.indexOf('const oldMap = mapBefore();') < 1500);
    // with reduced motion nothing is remembered to move from
    assert.ok(script.includes('stages: reducedMotion ? null : stagesOf(map)'));
    assert.match(script, /if \(!before\?\.stages\) return;/);
    assert.match(script, /if \(reducedMotion \|\| !map \|\| now === null\) return;/);
    // what moves is moved through attributes; the card is placed through the two properties the CSP test allows
    const map = script.slice(
        script.indexOf('// ---- the network map of the Overview ----'),
        script.indexOf('// ---- the Live view ----'),
    );
    assert.ok(map.includes("setAttribute('transform'") && map.includes("setAttribute('d'"));
    assert.deepEqual([...new Set(map.match(/\.style\.\w+/g))].sort(), ['.style.left', '.style.top']);
    assert.ok(!/innerHTML|insertAdjacentHTML|createElement\('style'\)|\.animate\(/.test(map));
    // the drift of the dots and of the nodes, and every fade, are inside the reduced-motion guard
    const css = fs.readFileSync('./static/admin.css', 'utf8');
    const guarded = css.match(/@media \(prefers-reduced-motion: no-preference\) \{[^]*?\n\}\n/g)?.join('') ?? '';
    for (const name of ['nm-flow', 'nm-bob', 'nm-enter', 'nm-leave'])
        assert.ok(guarded.includes(`@keyframes ${name}`), name);
});
