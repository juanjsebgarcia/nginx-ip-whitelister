import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { parseRange } from '../lib/cidr.ts';
import { PRODUCT_NAME } from '../lib/admin_html.ts';
import { DEFAULT_LOCALE, LANGUAGE_COOKIE, LOCALES, TOKEN, findLocale, i18n, negotiate } from '../lib/i18n.ts';
import type { Locale } from '../lib/i18n.ts';
import { enGB } from '../lib/i18n/en-GB.ts';
import { filePolicyProvider, parseConfig } from '../lib/policy.ts';
import { readSettings } from '../lib/settings.ts';
import { parseInterval } from '../lib/time.ts';
import { TrafficCounter } from '../lib/traffic.ts';
import { ADMIN_AUTH, IPV4_ONE, IPV4_TWO, adminToken, startApp, visit } from './helpers.ts';
import type { Reply } from './helpers.ts';

const MUM_KEY = 'mum-key-0000000000000001';
const PLAIN_KEY = 'plain-key-0000000000000003';
const KINO_KEY = 'kino-key-000000000000004';
const NASTY = '<img src=x onerror=alert(1)>';

// The names of this configuration are data, not words of the pages: they stay
// as they are in every language.
const DATA = [
    // a setting the Status page names
    'PINHOLE_COMMIT',
    'Mum',
    'Oma',
    'default',
    'kino',
    'offen',
    'media.example.com',
    'https',
    'img',
    'src',
    'onerror',
    'alert',
];

const policy = () =>
    filePolicyProvider(
        parseConfig(
            JSON.stringify({
                services: {
                    default: {
                        keys: [
                            { label: 'Mum', key: MUM_KEY, colour: 'pink' },
                            { label: NASTY, key: PLAIN_KEY },
                            PLAIN_KEY + 'x',
                        ],
                        publicUrl: 'https://media.example.com',
                        fixedTimeout: '7d',
                        slidingTimeout: '2d',
                    },
                    kino: { keys: [{ label: 'Oma', key: KINO_KEY, expires: '2099-01-01' }] },
                    offen: { ipExclude: ['10.0.0.0/8'] },
                },
            }),
            parseInterval,
            parseRange,
        ).sites,
    );

type Started = Awaited<ReturnType<typeof startApp>>;

const get = (R: Started, path: string, locale?: string) => {
    const call = R.admin.get(path).set('authorization', ADMIN_AUTH);
    return locale === undefined ? call : call.set('cookie', `${LANGUAGE_COOKIE}=${locale}`);
};

// An instance with something of everything on its pages, and the page that
// shows a new invite once, in the language asked for.
const busy = async (t: TestContext) => {
    const clock = { now: Date.now() };
    const traffic = new TrafficCounter({ now: () => clock.now, upload: true });
    const R = await startApp(t, { policy: policy(), now: () => clock.now, traffic });
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    await visit(R, '/verify', IPV4_TWO, `/?${PLAIN_KEY}`).expect(200);
    await visit(R, '/verify', '2001:db8::7', `/?${PLAIN_KEY}x`).expect(200);
    await visit(R, '/verify?kino', '203.0.113.9', `/?${KINO_KEY}`).expect(200);
    await visit(R, '/verify', '198.51.100.9', '/?wrong-key').expect(403);
    await visit(R, '/verify?offen', '10.1.1.1', '/').expect(200);
    traffic.record({ site: 'default', ip: IPV4_ONE, bytes: 1_234_567, up: 2345 });
    traffic.record({ site: 'kino', ip: '203.0.113.9', bytes: 999 });
    const token = await adminToken(R);
    const invite = (locale: string, label = 'Oma') =>
        R.admin
            .post('/admin/invites/create')
            .set('authorization', ADMIN_AUTH)
            .set('cookie', `${LANGUAGE_COOKIE}=${locale}`)
            .form({ token, site: 'default', label, redeem: '48h', access: '24h', idle: 'default' });
    const first = await invite('en-GB').expect(200);
    const secret = /\?([\w-]{43})</.exec(first.text)?.[1] ?? '';
    await visit(R, '/verify', '192.0.2.77', `/?${secret}`).expect(200);
    await R.admin
        .post(`/admin/delete?ip=${IPV4_TWO}&whitelist=default&token=${token}`)
        .set('authorization', ADMIN_AUTH)
        .expect(303);
    clock.now += 2 * 60 * 60 * 1000;
    return { R, token, invite };
};

const PAGES = [
    '/admin/',
    '/admin/?map=all',
    '/admin/services',
    '/admin/services/default',
    '/admin/services/kino',
    '/admin/services/offen',
    `/admin/visitor?service=default&ip=${IPV4_ONE}`,
    '/admin/keys',
    '/admin/invites',
    '/admin/setup',
    '/admin/activity',
    '/admin/status',
];

// A page as the CSP would judge it, as in test/admin-panel.test.ts.
const assertStrict = (page: Reply, name: string) => {
    const csp = String(page.headers['content-security-policy'] ?? '');
    assert.match(csp, /default-src 'none'/, `${name}: no CSP`);
    assert.match(csp, /script-src 'nonce-[\w-]+'/, `${name}: scripts by nonce`);
    assert.match(csp, /style-src 'nonce-[\w-]+'/, `${name}: styles by nonce`);
    assert.ok(!/unsafe-inline|unsafe-eval/.test(csp), `${name}: unsafe CSP`);
    assert.equal(page.headers['cache-control'], 'no-store', name);
    const scripts = [...page.text.matchAll(/<script\b([^>]*)>/g)].map((match) => match[1] ?? '');
    for (const attributes of scripts) assert.match(attributes, /\snonce="[\w-]+"/, `${name}: a script without a nonce`);
    const body = page.text.replace(/<style[^>]*>[^]*?<\/style>/g, '').replace(/<script[^>]*>[^]*?<\/script>/g, '');
    assert.ok(!/<[^>]*\sstyle=/i.test(body), `${name}: inline style attribute`);
    assert.ok(!/<[^>]*\son[a-z]+\s*=/i.test(body.replace(/="[^"]*"/g, '=""')), `${name}: inline event handler`);
    assert.ok(!/(src|href)="https?:\/\/(?!media\.example\.com)/.test(body), `${name}: external asset`);
    assert.ok(!body.includes(NASTY), `${name}: unescaped label`);
};

const decode = (text: string): string =>
    text
        .replaceAll('&quot;', '"')
        .replaceAll('&#39;', "'")
        .replaceAll('&#x27;', "'")
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>')
        .replaceAll('&amp;', '&');

// What a person can read on a page: the text between the tags and the
// attributes that are shown or spoken. Code is left out (snippets, header
// names and settings are the same in every language), and so are the names of
// the languages in the menu, each of which is in its own language.
const visibleText = (html: string): string => {
    const body = html
        .replace(/<style[^>]*>[^]*?<\/style>/g, ' ')
        .replace(/<script[^>]*>[^]*?<\/script>/g, ' ')
        .replace(/<(pre|code|textarea|title)\b[^>]*>[^]*?<\/\1>/g, ' ')
        .replace(/(<details class="menu language"[^]*?)<ul class="menu-items">[^]*?<\/ul>/g, '$1 ')
        // the favicon is a drawing in an address
        .replace(/<link\b[^>]*>/g, ' ');
    const shown = [...body.matchAll(/\s(?:aria-label|title|placeholder|alt|data-confirm)="([^"]*)"/g)].map(
        (match) => match[1] ?? '',
    );
    // the words of the script: what it says, not the names it knows them by
    const words = JSON.parse(decode(/\sdata-words="([^"]*)"/.exec(body)?.[1] ?? '{}')) as Record<string, unknown>;
    const said = Object.values(words).flatMap((value) =>
        typeof value === 'string' ? [value] : Object.values(value as Record<string, string>),
    );
    return `${decode(`${body.replace(/<[^>]*>/g, ' ')} ${shown.join(' ')}`)} ${said.join(' ')}`;
};

const latinWords = (text: string): Set<string> => new Set(text.toLowerCase().match(/[a-z]{3,}/g) ?? []);

const strings = (messages: Record<string, string | Record<string, string>>): string[] =>
    Object.values(messages).flatMap((message) => (typeof message === 'string' ? [message] : Object.values(message)));

const tokensOf = (message: string): string => [...new Set(message.match(TOKEN) ?? [])].sort().join(' ');

test('every language has every message of the base and no other, of the same kind', () => {
    const keys = Object.keys(enGB).sort();
    assert.ok(keys.length > 300);
    assert.equal(LOCALES.length, 20);
    assert.deepEqual(
        LOCALES.map((locale) => locale.tag),
        'ja en-US fr es de it nl pt-PT ru ko zh-Hant zh-Hans fi sv da nb pl pt-BR en-GB tr'.split(' '),
    );
    for (const { tag, name, messages } of LOCALES) {
        assert.deepEqual(Object.keys(messages).sort(), keys, `${tag}: the keys differ from the base`);
        assert.ok(name.trim() !== '', tag);
        for (const [key, base] of Object.entries(enGB)) {
            const mine: unknown = (messages as Record<string, unknown>)[key];
            assert.equal(typeof mine, typeof base, `${tag} ${key}: a text where forms belong, or the reverse`);
            for (const text of typeof mine === 'string' ? [mine] : Object.values(mine as Record<string, string>)) {
                assert.ok(text.trim() !== '', `${tag} ${key}: empty`);
            }
        }
    }
});

test('every message names the same values as the base, in every form', () => {
    // a message with a number in it has forms, so that no language is left with "1 keys"
    for (const [key, base] of Object.entries(enGB)) {
        if (typeof base === 'string')
            assert.ok(!base.includes('{count}'), `${key}: a counted message needs plural forms`);
    }
    for (const { tag, messages } of LOCALES) {
        for (const [key, base] of Object.entries(enGB)) {
            const mine = (messages as Record<string, string | Record<string, string>>)[key] ?? '';
            const wanted = tokensOf(typeof base === 'string' ? base : base.other);
            const forms = typeof mine === 'string' ? { text: mine } : mine;
            for (const [form, text] of Object.entries(forms)) {
                assert.equal(tokensOf(text), wanted, `${tag} ${key} (${form}): the values differ from the base`);
                // what is opened is closed again, in that order
                const open: string[] = [];
                for (const [, slash, name = ''] of text.matchAll(TOKEN)) {
                    if (slash) assert.equal(open.pop(), name, `${tag} ${key} (${form}): {/${name}} closes nothing`);
                    else if (text.includes(`{/${name}}`)) open.push(name);
                }
                assert.deepEqual(open, [], `${tag} ${key} (${form}): left open`);
            }
        }
    }
});

test('every counted message has exactly the plural forms of its language', () => {
    const counted = Object.entries(enGB).filter(([, base]) => typeof base !== 'string');
    assert.ok(counted.length >= 15);
    for (const { tag, messages } of LOCALES) {
        const rules = new Intl.PluralRules(tag);
        const categories = [...rules.resolvedOptions().pluralCategories].sort();
        for (const [key] of counted) {
            const forms = (messages as Record<string, unknown>)[key] as Record<string, string>;
            assert.deepEqual(Object.keys(forms).sort(), categories, `${tag} ${key}`);
        }
        // and each number finds its form
        const { t } = i18n(tag);
        for (const count of [0, 1, 2, 3, 5, 11, 21, 22, 25, 100, 101, 1000, 1_000_000]) {
            const text = t('chart.requests', { count });
            assert.ok(!text.includes('{') && /\d|[٠-٩]/.test(text), `${tag} ${count}: ${text}`);
        }
    }
    assert.equal(i18n('en-GB').t('chart.requests', { count: 1 }), '1 request');
    assert.equal(i18n('en-GB').t('chart.requests', { count: 1234 }), '1,234 requests');
    assert.equal(i18n('de').t('chart.requests', { count: 1234 }).slice(0, 5), '1.234');
});

test('no message spells out the name of the product, so that it can change in one place', () => {
    assert.ok(i18n('en-GB').t('map.head.via').includes(PRODUCT_NAME));
    for (const { tag, messages } of LOCALES) {
        for (const [key, message] of Object.entries(messages as Record<string, string | Record<string, string>>)) {
            for (const text of typeof message === 'string' ? [message] : Object.values(message)) {
                assert.ok(!/niw|pinhole/i.test(text.replace(/x-nipw/gi, '')), `${tag} ${key}: names the product`);
                assert.ok(!text.includes(PRODUCT_NAME), `${tag} ${key}: names the product`);
                // nothing is hung on the name but the English "'s": it may become one of several words
                assert.ok(!/\{product\}(?!['’]s\b)[-'’:][\p{L}]/u.test(text), `${tag} ${key}: an ending on the name`);
                assert.ok(!/[\p{L}]-\{product\}/u.test(text), `${tag} ${key}: the name inside a compound`);
            }
        }
    }
});

test('the languages other than English are translations, each with its glossary', () => {
    const base = Object.entries(enGB).filter(([, text]) => typeof text === 'string' && /[a-z]{4}/.test(text));
    for (const { tag, messages } of LOCALES) {
        const source = fs.readFileSync(new URL(`../lib/i18n/${tag}.ts`, import.meta.url), 'utf8');
        assert.match(source.slice(0, 3000), /Glossary/i, `${tag}: no glossary at the top of the file`);
        if (tag.startsWith('en')) continue;
        const same = base.filter(([key, text]) => (messages as Record<string, unknown>)[key] === text);
        assert.ok(same.length < base.length / 10, `${tag}: ${same.length} messages are still in English`);
        assert.equal(i18n(tag).t('theme.hackerman'), 'Hackerman', tag);
    }
    // American English is the British text with its own spelling
    const us = i18n('en-US');
    assert.equal(us.t('col.colour'), 'Color');
    assert.equal(us.t('nav.overview'), i18n('en-GB').t('nav.overview'));
});

test('messages: values are escaped, markup only where asked for, numbers in the way of the language', () => {
    const en = i18n('en-GB');
    const event = { label: NASTY, site: 'a&b', ip: IPV4_ONE };
    assert.equal(
        en.h('event.login', event).value,
        `<strong>&lt;img src=x onerror=alert(1)&gt;</strong> logged in on a&amp;b from ${IPV4_ONE}`,
    );
    assert.equal(en.t('event.login', event), `${NASTY} logged in on a&b from ${IPV4_ONE}`);
    assert.equal(en.bytes(1_234_567), '1.2 MB');
    assert.equal(i18n('de').bytes(1_234_567), '1,2 MB');
    assert.equal(i18n('fr').bytes(999), '999 B');
    assert.equal(en.interval(((3 * 24 + 2) * 60 + 5) * 60 * 1000 + 9000), '3d 2h 5m 9s');
    assert.equal(en.words(26 * 60 * 60 * 1000), '1 day 2 hours');
    assert.equal(i18n('de').words(26 * 60 * 60 * 1000), '1 Tag 2 Stunden');
    assert.equal(i18n('ru').words(5 * 60 * 60 * 1000), '5 часов');
    // the 24-hour clock in every language, also where the custom is another
    const afternoon = new Date(2026, 11, 8, 14, 5, 9).getTime();
    const midnight = new Date(2026, 11, 8, 0, 5, 9).getTime();
    for (const { tag } of LOCALES) {
        const made = i18n(tag);
        assert.match(made.clock(afternoon), /^14\D05\D09$/, tag);
        assert.match(made.clock(midnight), /^00\D05\D09$/, tag);
        assert.match(made.dateTime(afternoon), /14\D05\D09/, tag);
        assert.ok(!/am|pm|오후|午後|下午/i.test(made.dateMinute(afternoon)), tag);
        assert.ok(made.dateMinute(afternoon).includes('2026'), tag);
    }
    assert.equal(en.who('key #3'), 'key #3');
    assert.equal(en.who('Mum'), 'Mum');
});

test('Accept-Language: q-values, regions and the fallbacks of each language', () => {
    const cases: [string | undefined, Locale | undefined][] = [
        [undefined, undefined],
        ['', undefined],
        ['*', undefined],
        ['xx, yy;q=0.5', undefined],
        ['de', 'de'],
        ['de-AT', 'de'],
        ['DE-ch, en;q=0.5', 'de'],
        ['fr-CA,fr;q=0.9,en;q=0.8', 'fr'],
        ['en;q=0.5, ja;q=0.9, de;q=0.7', 'ja'],
        ['ja;q=0, de', 'de'],
        ['xx, ko;q=0.3', 'ko'],
        // the order breaks a tie
        ['sv, da', 'sv'],
        ['da;q=0.8, sv;q=0.8', 'da'],
        // Portuguese is the European one unless Brazil is named
        ['pt', 'pt-PT'],
        ['pt-PT', 'pt-PT'],
        ['pt-AO', 'pt-PT'],
        ['pt-BR', 'pt-BR'],
        ['pt-BR, pt;q=0.9', 'pt-BR'],
        ['pt, pt-BR;q=0.9', 'pt-BR'],
        ['pt-PT, pt-BR;q=0.9', 'pt-PT'],
        // Chinese by script, and by region where no script is given
        ['zh', 'zh-Hans'],
        ['zh-CN', 'zh-Hans'],
        ['zh-SG', 'zh-Hans'],
        ['zh-TW', 'zh-Hant'],
        ['zh-HK', 'zh-Hant'],
        ['zh-Hant', 'zh-Hant'],
        ['zh-Hant-CN', 'zh-Hant'],
        ['zh-Hans-TW', 'zh-Hans'],
        // Norwegian, whatever it is called
        ['no', 'nb'],
        ['nb-NO', 'nb'],
        ['nn', 'nb'],
        // English is British unless the American one is asked for
        ['en', 'en-GB'],
        ['en-GB', 'en-GB'],
        ['en-AU', 'en-GB'],
        ['en-US', 'en-US'],
        ['en-US, en;q=0.9', 'en-US'],
        ['en, en-US;q=0.9', 'en-US'],
        ['en-GB, en-US;q=0.9, en;q=0.8', 'en-GB'],
        // what cannot be read is passed over, and nothing here throws
        ['de;q=banana, fi', 'fi'],
        ['de;q=2, tr', 'tr'],
        [';;;,,,q=1', undefined],
        ['<script>, pl', 'pl'],
        [`${'x,'.repeat(5000)}de`, undefined],
    ];
    for (const [header, expected] of cases) {
        assert.equal(negotiate(header), expected, `Accept-Language: ${String(header).slice(0, 40)}`);
    }
    assert.equal(findLocale('PT-br'), 'pt-BR');
    assert.equal(findLocale('zh-hant'), 'zh-Hant');
    assert.equal(findLocale('xx'), undefined);
});

test('the language of a page: the cookie, then Accept-Language, then the default, and always in <html lang>', async (t) => {
    const R = await startApp(t, { policy: policy() });
    const langOf = (page: Reply) => /<html lang="([^"]+)"/.exec(page.text)?.[1];
    const plain = await get(R, '/admin/').expect(200);
    assert.equal(langOf(plain), 'en-GB');
    assert.equal(plain.headers['content-language'], 'en-GB');
    // the quotation marks of a message are its own text and are not turned into entities
    assert.ok(
        (await get(R, '/admin/services/default').expect(200)).text.includes(
            '<h1><span class="h1-text">Service "default"</span></h1>',
        ),
    );
    const asked = await get(R, '/admin/').set('accept-language', 'fi-FI, en;q=0.5').expect(200);
    assert.equal(langOf(asked), 'fi');
    assert.equal(asked.headers['content-language'], 'fi');
    assert.equal(langOf(await get(R, '/admin/').set('accept-language', 'xx, *;q=0.1').expect(200)), 'en-GB');
    // the cookie wins over the header
    const chosen = await get(R, '/admin/', 'ja').set('accept-language', 'de').expect(200);
    assert.equal(langOf(chosen), 'ja');
    assert.ok(
        chosen.text.includes(
            '<button type="submit" class="menu-item" name="language" value="ja" lang="ja" aria-current="true">日本語</button>',
        ),
    );
    assert.ok(chosen.text.includes('<summary aria-label="言語：日本語" title="言語：日本語">'));
    // a cookie that names no language of ours is as good as none
    for (const bad of ['xx', 'JA', 'en', '"><script>', '']) {
        const page = await get(R, '/admin/', bad).set('accept-language', 'de').expect(200);
        assert.equal(langOf(page), 'de', `cookie ${bad}`);
        assertStrict(page, `cookie ${bad}`);
    }
    // every page, also the ones that say no
    for (const tag of ['ja', 'ru', 'pt-BR', 'zh-Hant']) {
        for (const path of [
            ...PAGES.filter((p) => !p.includes('kino') && !p.includes('visitor')),
            '/admin/services/nope',
        ]) {
            const page = await get(R, path, tag);
            assert.equal(langOf(page), tag, `${tag} ${path}`);
        }
    }
    // the selector lists every language under its own name, marked as that language
    for (const { tag, name } of LOCALES) {
        assert.match(
            plain.text,
            new RegExp(
                `<button type="submit" class="menu-item" name="language" value="${tag}" lang="${tag}"( aria-current="true")?>${name.replace(/[()]/g, '\\$&')}</button>`,
            ),
        );
    }
    // no language was chosen for `plain`: none of them is marked, "Automatic" is
    assert.equal(plain.text.match(/name="language" value="[^"]+" lang="[^"]+" aria-current="true"/g), null);
    assert.ok(plain.text.includes('name="language" value="auto" aria-current="true">Automatic</button>'));
    assert.match(
        plain.text,
        /<summary aria-label="Language: Automatic \(English \(UK\)\)" title="Language: Automatic \(English \(UK\)\)">/,
    );
    assert.equal(chosen.text.match(/name="language" value="[^"]+"[^>]* aria-current="true"/g)?.length, 1);
    assert.ok(chosen.text.includes('name="language" value="auto">自動</button>'));

    const other = await startApp(t, { policy: policy(), language: 'ko' });
    assert.equal(langOf(await get(other, '/admin/').expect(200)), 'ko');
    assert.equal(langOf(await get(other, '/admin/').set('accept-language', 'it').expect(200)), 'it');
    assert.equal(langOf(await get(other, '/admin/', 'sv').expect(200)), 'sv');
    assert.equal(langOf(await get(other, '/admin/status').expect(200)), 'ko');
});

test('choosing a language: a POST with the token, a cookie for the admin pages only, and a safe way back', async (t) => {
    const R = await startApp(t, { policy: policy() });
    const token = await adminToken(R);
    const post = (fields: Record<string, string>) =>
        R.admin.post('/admin/language').set('authorization', ADMIN_AUTH).form(fields);
    const done = await post({ token, language: 'pt-BR', next: '/admin/services/default?x=1' }).expect(303);
    assert.equal(done.headers.location, '/admin/services/default?x=1');
    assert.equal(
        String(done.headers['set-cookie']),
        'admin_lang=pt-BR; Path=/admin; Max-Age=31536000; SameSite=Strict; HttpOnly',
    );
    const secure = await post({ token, language: 'ja' }).set('x-forwarded-proto', 'https').expect(303);
    assert.match(String(secure.headers['set-cookie']), /^admin_lang=ja; .*HttpOnly; Secure$/);
    assert.equal(secure.headers.location, '/admin/');
    // nowhere but our own pages
    for (const next of [
        'https://evil.example/',
        '//evil.example/',
        '/\\evil.example',
        '/verify',
        'javascript:alert(1)',
    ]) {
        const reply = await post({ token, language: 'de', next }).expect(303);
        assert.equal(reply.headers.location, '/admin/', next);
    }
    // no token, a wrong one, or a language we do not have: nothing is set
    for (const fields of [
        { language: 'de' },
        { token: 'x'.repeat(token.length), language: 'de' },
        { token, language: 'xx' },
        { token, language: 'de; Path=/' },
        { token, language: 'DE' },
        { token },
    ] as Record<string, string>[]) {
        const refused = await post(fields).expect(403);
        assert.equal(refused.headers['set-cookie'], undefined);
    }
    await R.admin.get('/admin/language').set('authorization', ADMIN_AUTH).expect(405);
    await R.admin.post('/admin/language').form({ token, language: 'de' }).expect(401);
    // and it is not on the verify port
    const outside = await R.post('/admin/language').form({ token, language: 'de' });
    assert.notEqual(outside.status, 303);
    assert.equal(outside.headers['set-cookie'], undefined);
});

test('every page renders in every language, strict, with nothing left to fill in', async (t) => {
    const { R, invite } = await busy(t);
    for (const { tag } of LOCALES) {
        const pages: [string, Reply][] = [];
        for (const path of PAGES) pages.push([path, await get(R, path, tag).expect(200)]);
        pages.push(['/admin/services/nope', await get(R, '/admin/services/nope', tag).expect(404)]);
        pages.push(['a new invite', await invite(tag, `Oma ${tag}`).expect(200)]);
        pages.push(['a refused invite', await invite(tag, '').expect(400)]);
        for (const [path, page] of pages) {
            const name = `${tag} ${path}`;
            assertStrict(page, name);
            assert.ok(page.text.includes(`<html lang="${tag}"`), name);
            assert.match(page.text, /<h1>/, name);
            // the words of the script keep their {count}: the script puts the number in
            const text = visibleText(page.text.replace(/\sdata-words="[^"]*"/, ''));
            assert.ok(
                !/\{\/?[A-Za-z][A-Za-z0-9]*\}/.test(text),
                `${name}: ${/.{0,40}\{\/?[A-Za-z]\w*\}/.exec(text)?.[0]}`,
            );
            assert.ok(!text.includes('undefined') && !text.includes('[object'), name);
            // the words of the script are data in an attribute, and can be read back
            const words = /<body[^>]*\sdata-words="([^"]*)"/.exec(page.text)?.[1] ?? '';
            const parsed = JSON.parse(decode(words)) as Record<string, unknown>;
            assert.equal(parsed['copied'], i18n(tag).t('js.copied'), name);
            assert.equal(typeof (parsed['requests'] as Record<string, unknown>)['other'], 'string', name);
        }
    }
});

test('no English is left on a page in another language', async (t) => {
    const { R, invite } = await busy(t);
    const english = latinWords(strings(enGB).join(' ').replace(TOKEN, ' '));
    assert.ok(english.has('visitors') && english.has('invite') && english.has('refresh'));
    for (const tag of ['ja', 'ru', 'zh-Hans'] as const) {
        const messages = LOCALES.find((locale) => locale.tag === tag)?.messages ?? enGB;
        // what the language itself writes in Latin letters: names of products,
        // settings and headers, and the units
        const own = latinWords(`${strings(messages).join(' ')} ${DATA.join(' ')} ${tag}`);
        const pages: [string, Reply][] = [];
        for (const path of [...PAGES, '/admin/services/nope']) pages.push([path, await get(R, path, tag)]);
        pages.push(['a new invite', await invite(tag).expect(200)]);
        pages.push(['a refused invite', await invite(tag, '').expect(400)]);
        for (const [path, page] of pages) {
            const left = [...latinWords(visibleText(page.text))].filter((word) => english.has(word) && !own.has(word));
            assert.deepEqual(left, [], `${tag} ${path}: English words on the page`);
        }
    }
    // the check itself sees English where there is some
    const page = await get(R, '/admin/', 'en-GB').expect(200);
    const found = latinWords(visibleText(page.text));
    assert.ok(found.has('overview') && found.has('visitors') && found.has('language'));
});

test('the script holds no words of its own', () => {
    const script = fs.readFileSync(new URL('../static/admin.js', import.meta.url), 'utf8');
    const code = script.replace(/\/\*[^]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    // a sentence or a capitalised word in quotes would be one
    const literals = [...code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)].map((m) => m[1] ?? m[2] ?? '');
    const wordy = literals.filter(
        (text) => /^[A-Z][a-z]+(\s|$)/.test(text) || /[a-z]{2,} [a-z]{2,} [a-z]{2,}/.test(text),
    );
    // the name of a key of the keyboard is not a word of the page
    assert.deepEqual(
        wordy.filter((text) => !['Escape', 'Home', 'End'].includes(text)),
        [],
    );
    assert.ok(!/toLocaleString\('en|'en-GB'\)\s*\.format/.test(code));
    assert.ok(code.includes("getAttribute('data-words')") && code.includes('root.lang'));
});

test('ADMIN_LANGUAGE sets the default language and is checked at start-up', () => {
    const env = { CONFIG_FILE: 'x.json', ADMIN_PORT: '3001', ADMIN_PASSWORD: 'a-long-enough-password' };
    const read = (extra: Record<string, string>) =>
        readSettings(
            { ...env, ...extra },
            () => JSON.stringify({ services: { default: { keys: [MUM_KEY] } } }),
            parseInterval,
            parseRange,
        );
    assert.equal(read({}).admin?.language, DEFAULT_LOCALE);
    assert.equal(read({ ADMIN_LANGUAGE: '' }).admin?.language, 'en-GB');
    for (const { tag } of LOCALES) assert.equal(read({ ADMIN_LANGUAGE: tag }).admin?.language, tag);
    assert.equal(read({ ADMIN_LANGUAGE: ' PT-br ' }).admin?.language, 'pt-BR');
    assert.equal(read({ ADMIN_LANGUAGE: 'zh-hant' }).admin?.language, 'zh-Hant');
    assert.equal(read({ ADMIN_LANGUAGE: 'no' }).admin?.language, 'nb');
    for (const bad of ['xx', 'english', 'pt', 'zh', 'en', 'de-AT']) {
        assert.throws(
            () => read({ ADMIN_LANGUAGE: bad }),
            /ADMIN_LANGUAGE must be one of ja, en-US, fr, es, de, /,
            bad,
        );
    }
});

// What Pinhole protects is a "service" everywhere a person reads it. The word
// "site" survives only in names that proxies and stored data depend on, and
// none of those is in a message.
test('no English message calls a service a site', () => {
    for (const [key, message] of Object.entries(enGB)) {
        const texts = typeof message === 'string' ? [message] : Object.values(message);
        for (const text of texts) {
            assert.ok(!/\bsites?\b/i.test(text.replace(/\{\/?\w+\}/g, '')), `${key}: ${text}`);
        }
    }
    assert.equal(enGB['nav.sites'], 'Services');
    assert.equal(enGB['col.site'], 'Service');
});

test('every language has its own word for "Services" in the navigation, and none kept the word for a site', () => {
    const old: Record<string, RegExp> = {
        de: /Website/,
        fr: /\bsites?\b/i,
        es: /\bsitios?\b/i,
        it: /\bsit[oi]\b/i,
        nl: /\bsites?\b/i,
        'pt-PT': /\bsites?\b/i,
        'pt-BR': /\bsites?\b/i,
        sv: /webbplats/i,
        da: /websted/i,
        nb: /nettsted/i,
        fi: /sivusto/i,
        pl: /witryn/i,
        ru: /сайт/i,
        tr: /\bsite/i,
        ja: /サイト/,
        ko: /사이트/,
        'zh-Hans': /站点|网站/,
        'zh-Hant': /網站|站台/,
    };
    for (const { tag, messages } of LOCALES) {
        if (tag === 'en-GB' || tag === 'en-US') continue;
        const pattern = old[tag];
        assert.ok(pattern, `no pattern for ${tag}`);
        for (const [key, message] of Object.entries(messages)) {
            const texts = typeof message === 'string' ? [message] : Object.values(message);
            for (const text of texts) {
                assert.ok(!pattern.test(text.replace(/\{\/?\w+\}/g, '')), `${tag} ${key}: ${text}`);
            }
        }
    }
});
