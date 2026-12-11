import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { test } from 'node:test';
import { parseRange } from '../lib/cidr.ts';
import { createCountryLookup } from '../lib/geo.ts';
import { embeddedIPv4, normaliseIP, parseIP } from '../lib/ip.ts';
import { keyDigest, matchingKeys } from '../lib/keys.ts';
import { filePolicyProvider, parseConfig } from '../lib/policy.ts';
import { NGINX_LOG_FORMAT, nginxAuthSnippet } from '../lib/snippets.ts';
import { parseInterval } from '../lib/time.ts';
import { IPV4_ONE, IPV4_US, KEY_LIST_ONE, login, startApp, visit } from './helpers.ts';

// Runs `action` and returns every line it printed with console.log.
const captureLogs = async (action: () => unknown): Promise<string[]> => {
    const lines: string[] = [];
    const original = console.log;
    const originalError = console.error;
    console.log = (line) => lines.push(String(line));
    console.error = (line) => lines.push(String(line));
    try {
        await action();
    } finally {
        console.log = original;
        console.error = originalError;
    }
    return lines;
};

// ---- addresses: one canonical form, transition forms placed by their IPv4 ----

test('every spelling of an address has one canonical form', () => {
    for (const [spelling, canonical] of [
        ['1.2.3.4', '1.2.3.4'],
        [' 1.2.3.4 ', '1.2.3.4'],
        ['2001:DB8:0:0:0:0:0:1', '2001:db8::1'],
        ['2001:0db8::0:1', '2001:db8::1'],
        ['2001:db8:0:0:1:0:0:1', '2001:db8::1:0:0:1'],
        ['2001:db8:0:1:0:0:0:1', '2001:db8:0:1::1'],
        ['0:0:0:0:0:0:0:0', '::'],
        ['0:0:0:0:0:0:0:1', '::1'],
        ['1:0:0:0:0:0:0:0', '1::'],
        ['1:2:3:4:5:6:7:8', '1:2:3:4:5:6:7:8'],
        ['1:0:2:3:4:5:6:7', '1:0:2:3:4:5:6:7'],
        ['::ffff:8.8.8.8', '8.8.8.8'],
        ['::FFFF:808:808', '8.8.8.8'],
        ['0:0:0:0:0:ffff:808:808', '8.8.8.8'],
        ['0:0:0:0:0:FFFF:8.8.8.8', '8.8.8.8'],
        ['64:ff9b::8.8.8.8', '64:ff9b::808:808'],
        ['::1.2.3.4', '::102:304'],
    ]) {
        assert.equal(normaliseIP(spelling), canonical, spelling);
    }
});

test('zone ids and anything else that is not one address are refused', () => {
    for (const bad of [
        'fe80::1%eth0',
        'fe80::1%25eth0',
        '::1%1',
        '1.2.3.4%eth0',
        '',
        'nonsense',
        '1.2.3',
        '01.2.3.4',
        '1.2.3.4, 5.6.7.8',
        '[::1]',
        '1::2::3',
        undefined,
    ]) {
        assert.equal(normaliseIP(bad), null, String(bad));
        if (bad !== undefined) assert.equal(parseIP(bad), null, bad);
    }
});

test('NAT64, 6to4 and Teredo addresses give the IPv4 address they carry', () => {
    assert.equal(embeddedIPv4('64:ff9b::808:808'), '8.8.8.8');
    assert.equal(embeddedIPv4('64:ff9b:0:0:0:0:8.8.8.8'), '8.8.8.8');
    assert.equal(embeddedIPv4('2002:808:808::1'), '8.8.8.8');
    assert.equal(embeddedIPv4('2002:808:808:1234:5678::'), '8.8.8.8');
    // Teredo keeps the client's address inverted: f7f7:f7f7 is 8.8.8.8
    assert.equal(embeddedIPv4('2001:0:4136:e378:8000:63bf:f7f7:f7f7'), '8.8.8.8');
    for (const other of ['2001:db8::1', '64:ff9b:1::808:808', '8.8.8.8', '::1', 'nonsense']) {
        assert.equal(embeddedIPv4(other), null, other);
    }
});

test('the country of a transition address is the country of its IPv4 address', () => {
    const countryOf = createCountryLookup(fs.readFileSync('./dbip-country-lite.mmdb'));
    const us = countryOf(IPV4_US);
    assert.equal(us, 'US');
    for (const form of [
        '64:ff9b::808:808',
        '64:ff9b::8.8.8.8',
        '2002:808:808::1',
        '2001:0:4136:e378:8000:63bf:f7f7:f7f7',
    ]) {
        assert.equal(countryOf(form), us, form);
    }
});

test('geoDeny cannot be dodged with NAT64, 6to4, Teredo or mapped forms', async (t) => {
    const R = await startApp(t);
    for (const form of [
        IPV4_US,
        '64:ff9b::808:808',
        '64:FF9B:0:0:0:0:808:808',
        '2002:808:808::1',
        '2001:0:4136:e378:8000:63bf:f7f7:f7f7',
        '::ffff:8.8.8.8',
        '0:0:0:0:0:ffff:808:808',
    ]) {
        await R.get('/verify').set('x-nipw-geoip-deny', 'US').set('x-forwarded-for', form).expect(403);
    }
    // the deny-list still lets others in
    await R.get('/verify').set('x-nipw-geoip-deny', 'US').set('x-forwarded-for', '81.2.69.160').expect(200);
});

test('a visitor admitted in one spelling of an address is admitted in every other', async (t) => {
    const R = await startApp(t);
    await login(R, '2001:DB8:0:0:0:0:0:1').expect(200);
    for (const spelling of ['2001:db8::1', '2001:0db8::0001', '2001:db8:0:0::1']) {
        await R.get('/verify').set('x-nipw-key', KEY_LIST_ONE).set('x-forwarded-for', spelling).expect(200);
    }
    // and a logout in another spelling removes it
    await visit(R, '/verify', '2001:db8:0::1', '/?LOGOUT').set('x-nipw-key', KEY_LIST_ONE).expect(403);
    await R.get('/verify').set('x-nipw-key', KEY_LIST_ONE).set('x-forwarded-for', '2001:db8::1').expect(403);
});

// ---- headers that must arrive once, and h2c ----

test('X-Forwarded-For or X-Original-URI in two header lines is refused, with one log line', async (t) => {
    const R = await startApp(t, { logLevel: 'info' });
    // an address already admitted, named first
    await login(R, IPV4_ONE).expect(200);
    let lines = await captureLogs(() =>
        R.get('/verify').set('x-nipw-key', KEY_LIST_ONE).set('x-forwarded-for', [IPV4_ONE, IPV4_US]).expect(403),
    );
    assert.equal(lines.length, 1);
    assert.match(lines[0] ?? '', /X-Forwarded-For arrived as 2 header lines/);
    // the same address twice is still two lines
    await captureLogs(() =>
        R.get('/verify').set('x-nipw-key', KEY_LIST_ONE).set('x-forwarded-for', [IPV4_ONE, IPV4_ONE]).expect(403),
    );

    lines = await captureLogs(() =>
        R.get('/verify')
            .set('x-nipw-key', KEY_LIST_ONE)
            .set('x-forwarded-for', IPV4_US)
            .set('x-original-uri', [`/?${KEY_LIST_ONE[0]}`, '/'])
            .expect(403),
    );
    assert.equal(lines.length, 1);
    assert.match(lines[0] ?? '', /X-Original-URI arrived as 2 header lines/);
    // nobody was admitted by it
    await R.get('/verify').set('x-nipw-key', KEY_LIST_ONE).set('x-forwarded-for', IPV4_US).expect(403);
    // one line of each still works
    await R.get('/verify').set('x-nipw-key', KEY_LIST_ONE).set('x-forwarded-for', IPV4_ONE).expect(200);
});

test('an h2c upgrade is refused, even for an admitted visitor; WebSocket upgrades are not', async (t) => {
    const R = await startApp(t, { logLevel: 'info' });
    await login(R, IPV4_ONE).expect(200);
    const admitted = () => R.get('/verify').set('x-nipw-key', KEY_LIST_ONE).set('x-forwarded-for', IPV4_ONE);
    // what nginx passes on (it drops Upgrade and keeps HTTP2-Settings) and what Caddy does
    const lines = await captureLogs(() => admitted().set('http2-settings', 'AAMAAABkAARAAAAAAAIAAAAA').expect(403));
    assert.equal(lines.length, 1);
    assert.match(lines[0] ?? '', /h2c upgrade refused/);
    await admitted().set('upgrade', 'h2c').expect(403);
    await admitted().set('upgrade', 'H2C').expect(403);
    await admitted().set('upgrade', 'websocket, h2c').expect(403);
    await admitted().set('http2-settings', '').expect(403);
    await admitted().set('upgrade', 'websocket').expect(200);
    await admitted().expect(200);
});

// ---- odd input: a refusal and one log line, never a server error ----

test('odd input is refused with one log line and no server error', async (t) => {
    const R = await startApp(t, { logLevel: 'debug' });
    const cases: [string, () => PromiseLike<unknown>][] = [
        ['an X-Original-URI that is no URL', () => visit(R, '/verify', IPV4_US, 'http://[').expect(403)],
        ['another', () => visit(R, '/verify', IPV4_US, 'http://[::1/?x').expect(403)],
        ['a zone id with a key', () => login(R, 'fe80::1%eth0').expect(403)],
        ['a zone id with an IPv4 address', () => login(R, '1.2.3.4%25eth0').expect(403)],
        [
            'an ip-exclude header that is no range',
            () => login(R, IPV4_US).set('x-nipw-ip-exclude', 'not-a-range').expect(403),
        ],
    ];
    for (const [name, request] of cases) {
        const lines = await captureLogs(request);
        const decisions = lines.filter((line) => !line.includes('"debug"'));
        assert.equal(decisions.length, 1, `${name}: ${lines.join('\n')}`);
        assert.ok(!/"crit"|Server error|\n\s+at /.test(lines.join('\n')), `${name}: ${lines.join('\n')}`);
    }
});

test('a path that starts with two slashes is judged like any other', async (t) => {
    const R = await startApp(t, { logLevel: 'debug' });
    for (const path of ['//', '/\\', '//System/Info/Public', '//web/main.css?x=1']) {
        const lines = await captureLogs(() =>
            visit(R, '/verify', IPV4_US, path).set('x-nipw-key', KEY_LIST_ONE).expect(403),
        );
        assert.ok(!lines.join('\n').includes('"crit"'), path);
    }
    // a key after such a path still logs in, and the admitted visitor loads it
    await visit(R, '/verify', IPV4_US, `//?${KEY_LIST_ONE[0]}`).set('x-nipw-key', KEY_LIST_ONE).expect(200);
    await visit(R, '/verify', IPV4_US, '//System/Info/Public').set('x-nipw-key', KEY_LIST_ONE).expect(200);
});

// ---- keys: compared in constant time, every key every time ----

test('matchingKeys finds every key equal to the one presented, and only those', () => {
    const keys = [
        { key: 'alpha-key-0000000000000001' },
        { key: 'beta-key-00000000000000001' },
        { key: 'alpha-key-0000000000000001' },
    ];
    assert.deepEqual(matchingKeys(keys, 'alpha-key-0000000000000001'), [0, 2]);
    assert.deepEqual(matchingKeys(keys, 'beta-key-00000000000000001'), [1]);
    for (const wrong of [
        'alpha-key-000000000000000',
        'alpha-key-00000000000000012',
        'ALPHA-key-0000000000000001',
        '',
    ]) {
        assert.deepEqual(matchingKeys(keys, wrong), [], wrong);
    }
    assert.deepEqual(matchingKeys([], 'x'), []);
});

test('every configured key is compared by digest, whether or not an earlier one matched', (t) => {
    const keys = [
        { key: 'one-key-000000000000000001' },
        { key: 'two-key-000000000000000002' },
        { key: 'three-key-0000000000000003' },
    ];
    const compare = t.mock.method(crypto, 'timingSafeEqual');
    matchingKeys(keys, 'one-key-000000000000000001');
    assert.equal(compare.mock.callCount(), 3);
    for (const call of compare.mock.calls) {
        const [a, b] = call.arguments as [Buffer, Buffer];
        assert.equal(a.length, 32);
        assert.equal(b.length, 32);
    }
    // a configured key is hashed once
    assert.equal(keyDigest(keys[0] ?? { key: '' }), keyDigest(keys[0] ?? { key: '' }));
});

test('file mode: keys, labels and expiry work as before with the digest comparison', async (t) => {
    const now = { ms: Date.UTC(2026, 0, 1) };
    const sites = parseConfig(
        JSON.stringify({
            services: {
                default: {
                    keys: [
                        { label: 'Old', key: 'old-key-000000000000000001', expires: '2025-01-01' },
                        { label: 'Mum', key: 'mum-key-000000000000000001' },
                    ],
                },
            },
        }),
        parseInterval,
        parseRange,
    ).sites;
    const R = await startApp(t, { policy: filePolicyProvider(sites), now: () => now.ms, logLevel: 'info' });
    const lines = await captureLogs(async () => {
        await visit(R, '/verify', IPV4_ONE, '/?old-key-000000000000000001').expect(403);
        await visit(R, '/verify', IPV4_US, '/?mum-key-000000000000000001').expect(200);
    });
    assert.match(lines.join('\n'), /the key presented has expired/);
    assert.match(lines.join('\n'), /"key_label":"Mum"/);
});

// ---- the snippets ----

test('the nginx snippet and log format use the address of the connection', () => {
    const snippet = nginxAuthSnippet('jellyfin', 'http://nginx-pinhole:3000');
    assert.match(snippet, /\n {2}proxy_set_header X-Forwarded-For \$realip_remote_addr;\n/);
    assert.match(snippet, /\n {2}proxy_set_header X-Pinhole-Remote-Addr \$remote_addr;\n/);
    assert.ok(!snippet.includes('X-Forwarded-For $remote_addr'));
    assert.match(NGINX_LOG_FORMAT, /"ip":"\$realip_remote_addr"/);
});
