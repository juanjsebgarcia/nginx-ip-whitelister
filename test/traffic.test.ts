import assert from 'node:assert/strict';
import dgram from 'node:dgram';
import { test } from 'node:test';
import { parseRange } from '../lib/cidr.ts';
import type { WhitelistEntry, WhitelistStore } from '../lib/context.ts';
import { filePolicyProvider, parseConfig } from '../lib/policy.ts';
import { readSettings } from '../lib/settings.ts';
import {
    TrafficCounter,
    formatBytes,
    parseSyslog,
    parseTrafficMessage,
    readTrafficSettings,
    startTrafficListener,
} from '../lib/traffic.ts';
import { parseInterval } from '../lib/time.ts';
import { ADMIN_AUTH, IPV4_ONE, IPV4_TWO, adminToken, login as headerLogin, sleep, startApp, visit } from './helpers.ts';

const JSON_LINE = '{"site":"films","ip":"1.2.3.4","bytes":1500,"status":200}';
// what nginx 1.30 really sends (see the README), with and without a hostname
const NGINX_NOHOST = `<190>Dec  8 19:45:42 niw: ${JSON_LINE}`;
const NGINX_HOST = `<190>Dec  8 19:45:42 2696e458282c niw: ${JSON_LINE}`;
const MUM = 'mums-secret-key-0123456789';
const PLAIN = 'a-plain-key-that-is-long-enough';

const policy = (keys: unknown[] = [{ label: 'Mum', key: MUM }, PLAIN]) =>
    filePolicyProvider(
        parseConfig(JSON.stringify({ sites: { films: { keys, keyIsolation: false } } }), parseInterval, parseRange)
            .sites,
    );

const counterRig = () => {
    const clock = { ms: 1_000_000 };
    const debug: string[] = [];
    const counter = new TrafficCounter({ now: () => clock.ms, debug: (m) => debug.push(m) });
    return { counter, clock, debug };
};

const login = (R: Parameters<typeof visit>[0], ip: string, key: string) =>
    visit(R, '/verify?films', ip, `/?${key}`).expect(200);

// ---- syslog lines ----

test('syslog: nginx format with and without hostname, other RFC 3164 shapes, RFC 5424', () => {
    assert.equal(parseSyslog(NGINX_NOHOST), JSON_LINE);
    assert.equal(parseSyslog(NGINX_HOST), JSON_LINE);
    assert.equal(parseSyslog('<190>Dec 18 19:45:42 host niw: {"a":1}\n'), '{"a":1}');
    assert.equal(parseSyslog('<190>Dec 18 19:45:42 host niw[12]: {"a":1}'), '{"a":1}');
    assert.equal(parseSyslog('<190>Dec 18 19:45:42 fe80::1 niw: {"a":1}'), '{"a":1}');
    assert.equal(parseSyslog('<190>1 2026-12-08T19:45:42Z host niw 123 - - {"a":1}'), '{"a":1}');
    assert.equal(parseSyslog('<190>1 2026-12-08T19:45:42Z host niw 123 ID1 [x@1 a="b\\]"] {"a":1}'), '{"a":1}');
});

test('syslog: what is not syslog is refused', () => {
    for (const bad of [
        '',
        'hello',
        '{"site":"x"}',
        '<999>Dec  8 19:45:42 niw: x',
        '<190>Dec  8 niw: x',
        '<190>Dec  8 19:45:42 nocolon',
    ]) {
        assert.equal(parseSyslog(bad), null, bad);
    }
});

test('the nginx JSON message: strict about shape, bytes, site and ip', () => {
    assert.deepEqual(parseTrafficMessage(JSON_LINE), { site: 'films', ip: '1.2.3.4', bytes: 1500 });
    assert.deepEqual(parseTrafficMessage('{"site":"","ip":"::ffff:1.2.3.4","bytes":0}'), {
        site: '',
        ip: '1.2.3.4',
        bytes: 0,
    });
    for (const bad of [
        'garbage',
        '[]',
        'null',
        '"x"',
        '{"site":"films","ip":"1.2.3.4"}',
        '{"site":"films","ip":"1.2.3.4","bytes":-1}',
        '{"site":"films","ip":"1.2.3.4","bytes":1.5}',
        '{"site":"films","ip":"1.2.3.4","bytes":"7"}',
        '{"site":"films","ip":"1.2.3.4","bytes":1e300}',
        '{"site":"films","ip":"1.2.3.4, 5.6.7.8","bytes":1}',
        '{"site":"films","ip":"nope","bytes":1}',
        '{"site":"a b","ip":"1.2.3.4","bytes":1}',
        '{"site":"<script>","ip":"1.2.3.4","bytes":1}',
        '{"site":5,"ip":"1.2.3.4","bytes":1}',
    ]) {
        assert.equal(parseTrafficMessage(bad), null, bad);
    }
});

test('formatBytes: decimal units with one decimal', () => {
    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(999), '999 B');
    assert.equal(formatBytes(1000), '1.0 kB');
    assert.equal(formatBytes(1_234_567), '1.2 MB');
    assert.equal(formatBytes(1_200_000_000), '1.2 GB');
    assert.equal(formatBytes(999_960), '1.0 MB');
    assert.equal(formatBytes(5e18), '5000.0 PB');
    assert.equal(formatBytes(-5), '0 B');
    assert.equal(formatBytes(NaN), '0 B');
});

// ---- settings ----

test('settings: off by default, validated when on', () => {
    assert.equal(readTrafficSettings({}, parseRange, ''), null);
    assert.deepEqual(readTrafficSettings({ TRAFFIC_SYSLOG_PORT: '5514' }, parseRange, '0.0.0.0'), {
        port: 5514,
        host: '0.0.0.0',
        allow: null,
    });
    const set = readTrafficSettings(
        { TRAFFIC_SYSLOG_PORT: '5514', TRAFFIC_SYSLOG_HOST: '10.0.0.5', TRAFFIC_SYSLOG_ALLOW: '10.0.0.0/8, ::1' },
        parseRange,
        '',
    );
    assert.ok(set);
    assert.equal(set.host, '10.0.0.5');
    assert.equal(set.allow?.length, 2);
    for (const env of [
        { TRAFFIC_SYSLOG_PORT: '0' },
        { TRAFFIC_SYSLOG_PORT: '70000' },
        { TRAFFIC_SYSLOG_PORT: 'abc' },
        { TRAFFIC_SYSLOG_HOST: '10.0.0.5' },
        { TRAFFIC_SYSLOG_ALLOW: '10.0.0.0/8' },
        { TRAFFIC_SYSLOG_PORT: '5514', TRAFFIC_SYSLOG_ALLOW: '10.0.0.0/8,' },
        { TRAFFIC_SYSLOG_PORT: '5514', TRAFFIC_SYSLOG_ALLOW: 'banana' },
        { TRAFFIC_SYSLOG_PORT: '5514', TRAFFIC_SYSLOG_HOST: 'a b' },
    ]) {
        assert.throws(() => readTrafficSettings(env, parseRange, ''), Error, JSON.stringify(env));
    }
    const all = readSettings(
        { HEADER_SECRET: 'abcdefghijklmnop', TRAFFIC_SYSLOG_PORT: '5514', HOST: '1.2.3.4' },
        () => '',
        parseInterval,
        parseRange,
    );
    assert.equal(all.traffic?.host, '1.2.3.4');
});

// ---- counting ----

test('ingest: only allowed sources count; default is private and loopback', () => {
    const { counter } = counterRig();
    assert.equal(counter.ingest(NGINX_HOST, '8.8.8.8', null), 'rejected-source');
    assert.equal(counter.ingest(NGINX_HOST, '172.18.0.2', null), 'recorded');
    assert.equal(counter.ingest(NGINX_HOST, '127.0.0.1', null), 'recorded');
    assert.equal(counter.ingest(NGINX_HOST, '::ffff:10.1.1.1', null), 'recorded');
    assert.equal(counter.ingest(NGINX_HOST, '::1', null), 'recorded');
    // an explicit list replaces the default
    const only = [parseRange('8.8.8.0/24')];
    assert.equal(counter.ingest(NGINX_HOST, '8.8.8.8', only), 'recorded');
    assert.equal(counter.ingest(NGINX_HOST, '172.18.0.2', only), 'rejected-source');
    assert.equal(counter.ingest('garbage', '172.18.0.2', null), 'unparsable');
    assert.equal(counter.ingest(NGINX_HOST + ' '.repeat(3000), '172.18.0.2', null), 'unparsable');
    assert.equal(counter.ignored, 4);
});

test('ingest: ignored messages are debug-logged at most once a minute', () => {
    const { counter, clock, debug } = counterRig();
    for (let i = 0; i < 5; i++) counter.ingest('garbage', '127.0.0.1', null);
    assert.equal(debug.length, 1);
    clock.ms += 61_000;
    counter.ingest('garbage', '127.0.0.1', null);
    assert.equal(debug.length, 2);
    assert.match(debug[1] ?? '', /6 ignored/);
});

test('counting: bytes go to the visitor entry and its key label; the rest is unattributed', async (t) => {
    const { counter, clock } = counterRig();
    const R = await startApp(t, { policy: policy(), traffic: counter });
    await login(R, IPV4_ONE, MUM);
    await login(R, IPV4_TWO, PLAIN);

    clock.ms = 2_000_000;
    counter.record({ site: 'films', ip: IPV4_ONE, bytes: 1000 });
    clock.ms = 3_000_000;
    counter.record({ site: 'films', ip: IPV4_ONE, bytes: 500 });
    counter.record({ site: 'films', ip: IPV4_TWO, bytes: 7 });
    counter.record({ site: 'films', ip: '9.9.9.9', bytes: 40 });
    counter.record({ site: 'unknown', ip: IPV4_ONE, bytes: 3 });

    assert.deepEqual(
        counter.labelsOf('films').map(([label, totals]) => [label, totals.bytes, totals.requests]),
        [
            ['Mum', 1500, 2],
            ['a-p..ugh', 7, 1],
        ],
    );
    assert.deepEqual(counter.labelsOf('films')[0]?.[1], {
        bytes: 1500,
        requests: 2,
        firstSeen: 2_000_000,
        lastSeen: 3_000_000,
    });
    assert.equal(counter.unattributedOf('films')?.bytes, 40);
    assert.equal(counter.unattributedOf('unknown')?.bytes, 3);
    assert.equal(counter.labelsOf('unknown').length, 0);
});

test('a key total survives its IP being removed, and a new entry starts from zero', async (t) => {
    const { counter } = counterRig();
    const R = await startApp(t, { policy: policy(), traffic: counter });
    await login(R, IPV4_ONE, MUM);
    counter.record({ site: 'films', ip: IPV4_ONE, bytes: 100 });
    const token = await adminToken(R);
    await R.admin
        .post(`/admin/delete?ip=${IPV4_ONE}&whitelist=films&token=${token}`)
        .set('authorization', ADMIN_AUTH)
        .expect(303);
    counter.record({ site: 'films', ip: IPV4_ONE, bytes: 5 });
    assert.equal(counter.labelsOf('films')[0]?.[1].bytes, 100);
    assert.equal(counter.unattributedOf('films')?.bytes, 5);
    await login(R, IPV4_ONE, MUM);
    counter.record({ site: 'films', ip: IPV4_ONE, bytes: 1 });
    assert.equal(counter.labelsOf('films')[0]?.[1].bytes, 101);
    const page = await R.admin.get('/admin/sites/films').set('authorization', ADMIN_AUTH).expect(200);
    assert.match(page.text, /data-live="v\|films\|1\.2\.3\.4\|data">1 B</, 'the new entry counts from zero');
    assert.match(page.text, /data-live="v\|films\|1\.2\.3\.4\|requests">1</);
});

test('memory is bounded: oldest sites and labels are dropped', () => {
    const clock = { ms: 0 };
    const counter = new TrafficCounter({ now: () => clock.ms, maxSites: 3, maxLabels: 4 });
    for (let i = 0; i < 10; i++) counter.record({ site: `s${i}`, ip: '1.1.1.1', bytes: 1 });
    assert.equal(counter.unattributedOf('s0'), undefined);
    assert.equal(counter.unattributedOf('s9')?.bytes, 1);
    assert.equal(counter.unattributedOf('s7')?.bytes, 1);

    const store: WhitelistStore = new Map();
    const whitelist = new Map<string, WhitelistEntry>();
    store.set('films', whitelist);
    counter.attach(store);
    for (let i = 0; i < 10; i++) {
        whitelist.set(`1.1.1.${i}`, { createdAt: 0, lastModifiedAt: 0, keyHash: 'k', label: `L${i}`, countryCode: '' });
        counter.record({ site: 'films', ip: `1.1.1.${i}`, bytes: 1 });
    }
    assert.deepEqual(
        counter
            .labelsOf('films')
            .map(([label]) => label)
            .sort(),
        ['L6', 'L7', 'L8', 'L9'],
    );
});

// ---- the admin page ----

test('admin page: Data, Requests and Last seen columns, and the By key table, only when on', async (t) => {
    const { counter } = counterRig();
    const R = await startApp(t, { policy: policy(), traffic: counter });
    await login(R, IPV4_ONE, MUM);
    await login(R, IPV4_TWO, PLAIN);
    counter.record({ site: 'films', ip: IPV4_ONE, bytes: 1_200_000_000 });
    counter.record({ site: 'films', ip: IPV4_ONE, bytes: 0 });
    counter.record({ site: 'films', ip: '9.9.9.9', bytes: 2000 });
    const page = await R.admin.get('/admin/sites/films').set('authorization', ADMIN_AUTH).expect(200);
    assert.match(page.text, /<th scope="col">Requests<\/th><th scope="col">Data<\/th>/);
    assert.match(page.text, /data-live="v\|films\|1\.2\.3\.4\|data">1\.2 GB</);
    assert.match(page.text, /data-live="v\|films\|1\.2\.3\.4\|requests">2</);
    assert.match(page.text, /data-live="v\|films\|5\.6\.7\.8\|data">-</, 'a visitor without traffic');
    assert.match(page.text, /<h2 id="bykey-title">By key<\/h2>/);
    assert.match(page.text, /<th scope="col">Key<\/th><th scope="col">Data<\/th><th scope="col">Requests<\/th>/);
    assert.match(
        page.text,
        /Mum<\/span><\/span><\/td>\s*<td data-label="Data"><span class="barcell">[^]*?<span class="barvalue">1\.2 GB</,
    );
    assert.match(page.text, /\(unattributed\)[^]*?<span class="barvalue">2\.0 kB</);
    assert.ok(!page.text.includes(' style="'), 'no inline style attributes (CSP)');

    const off = await startApp(t, { policy: policy() });
    await login(off, IPV4_ONE, MUM);
    const plain = await off.admin.get('/admin/sites/films').set('authorization', ADMIN_AUTH).expect(200);
    const body = plain.text.replace(/<style[^>]*>[^]*?<\/style>/, '').replace(/<script[^>]*>[^]*?<\/script>/, '');
    assert.ok(!/<th scope="col">Data|unattributed|\|data"/.test(body), 'the page changed with the feature off');
});

test('admin page escapes labels in the By key table', async (t) => {
    const { counter } = counterRig();
    const R = await startApp(t, { policy: policy([{ label: '<b>x</b>', key: MUM }]), traffic: counter });
    await login(R, IPV4_ONE, MUM);
    counter.record({ site: 'films', ip: IPV4_ONE, bytes: 1 });
    const page = await R.admin.get('/admin/sites/films').set('authorization', ADMIN_AUTH).expect(200);
    assert.ok(!page.text.includes('<b>x</b>'));
    assert.ok(page.text.includes('&lt;b&gt;x&lt;/b&gt;'));
});

// ---- the real UDP listener ----

test('the listener receives a datagram and counts it', async (t) => {
    const { counter } = counterRig();
    const R = await startApp(t, { policy: policy(), traffic: counter });
    await login(R, IPV4_ONE, MUM);
    const errors: Error[] = [];
    const listener = startTrafficListener({ port: 0, host: '127.0.0.1', allow: null }, counter, (e) => errors.push(e));
    t.after(() => {
        listener.close();
    });
    await new Promise<void>((resolve) => listener.once('listening', resolve));
    const { port } = listener.address();
    const client = dgram.createSocket('udp4');
    t.after(() => {
        client.close();
    });
    const line = `<190>Dec  8 19:45:42 niw: {"site":"films","ip":"${IPV4_ONE}","bytes":4242,"status":200}`;
    client.send(line, port, '127.0.0.1');
    for (let i = 0; i < 50 && counter.labelsOf('films').length === 0; i++) await sleep(20);
    assert.equal(counter.labelsOf('films')[0]?.[1].bytes, 4242);
    assert.deepEqual(errors, []);
});

test('the default whitelist is "default" or an empty site; a whitelist really named default keeps its name', async (t) => {
    const { counter } = counterRig();
    const R = await startApp(t, { traffic: counter });
    await headerLogin(R, IPV4_ONE).expect(200);
    counter.record({ site: 'default', ip: IPV4_ONE, bytes: 10 });
    counter.record({ site: '', ip: IPV4_ONE, bytes: 5 });
    assert.deepEqual(
        counter.labelsOf('').map(([, totals]) => [totals.bytes, totals.requests]),
        [[15, 2]],
    );
    assert.equal(counter.unattributedOf('default'), undefined);

    const named = counterRig().counter;
    const entry: WhitelistEntry = { createdAt: 0, lastModifiedAt: 0, keyHash: 'k', label: 'L', countryCode: '' };
    named.attach(new Map([['default', new Map([[IPV4_ONE, entry]])]]));
    named.record({ site: 'default', ip: IPV4_ONE, bytes: 7 });
    assert.equal(named.labelsOf('default')[0]?.[1].bytes, 7);
});
