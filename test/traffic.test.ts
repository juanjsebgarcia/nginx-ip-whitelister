import assert from 'node:assert/strict';
import dgram from 'node:dgram';
import { test } from 'node:test';
import { parseRange } from '../lib/cidr.ts';
import type { WhitelistEntry, WhitelistStore } from '../lib/context.ts';
import { BUCKET_COUNT, BUCKET_MS, History, sumSince } from '../lib/history.ts';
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
const NGINX_NOHOST = `<190>Dec  8 19:45:42 pinhole: ${JSON_LINE}`;
const NGINX_HOST = `<190>Dec  8 19:45:42 2696e458282c pinhole: ${JSON_LINE}`;
const MUM = 'mums-secret-key-0123456789';
const PLAIN = 'a-plain-key-that-is-long-enough';

const policy = (keys: unknown[] = [{ label: 'Mum', key: MUM }, PLAIN]) =>
    filePolicyProvider(
        parseConfig(JSON.stringify({ services: { films: { keys, keyIsolation: false } } }), parseInterval, parseRange)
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
    assert.equal(parseSyslog('<190>Dec 18 19:45:42 host pinhole: {"a":1}\n'), '{"a":1}');
    assert.equal(parseSyslog('<190>Dec 18 19:45:42 host niw[12]: {"a":1}'), '{"a":1}');
    assert.equal(parseSyslog('<190>Dec 18 19:45:42 fe80::1 pinhole: {"a":1}'), '{"a":1}');
    assert.equal(parseSyslog('<190>1 2026-12-08T19:45:42Z host niw 123 - - {"a":1}'), '{"a":1}');
    assert.equal(parseSyslog('<190>1 2026-12-08T19:45:42Z host niw 123 ID1 [x@1 a="b\\]"] {"a":1}'), '{"a":1}');
});

test('syslog: what is not syslog is refused', () => {
    for (const bad of [
        '',
        'hello',
        '{"site":"x"}',
        '<999>Dec  8 19:45:42 pinhole: x',
        '<190>Dec  8 pinhole: x',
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
        upload: false,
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
    const page = await R.admin.get('/admin/services/films').set('authorization', ADMIN_AUTH).expect(200);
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
    const page = await R.admin.get('/admin/services/films').set('authorization', ADMIN_AUTH).expect(200);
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
    const plain = await off.admin.get('/admin/services/films').set('authorization', ADMIN_AUTH).expect(200);
    const body = plain.text.replace(/<style[^>]*>[^]*?<\/style>/, '').replace(/<script[^>]*>[^]*?<\/script>/, '');
    assert.ok(!/<th scope="col">Data|unattributed|\|data"/.test(body), 'the page changed with the feature off');
});

test('admin page escapes labels in the By key table', async (t) => {
    const { counter } = counterRig();
    const R = await startApp(t, { policy: policy([{ label: '<b>x</b>', key: MUM }]), traffic: counter });
    await login(R, IPV4_ONE, MUM);
    counter.record({ site: 'films', ip: IPV4_ONE, bytes: 1 });
    const page = await R.admin.get('/admin/services/films').set('authorization', ADMIN_AUTH).expect(200);
    assert.ok(!page.text.includes('<b>x</b>'));
    assert.ok(page.text.includes('&lt;b&gt;x&lt;/b&gt;'));
});

// ---- the real UDP listener ----

test('the listener receives a datagram and counts it', async (t) => {
    const { counter } = counterRig();
    const R = await startApp(t, { policy: policy(), traffic: counter });
    await login(R, IPV4_ONE, MUM);
    const errors: Error[] = [];
    const listener = startTrafficListener({ port: 0, host: '127.0.0.1', allow: null, upload: false }, counter, (e) =>
        errors.push(e),
    );
    t.after(() => {
        listener.close();
    });
    await new Promise<void>((resolve) => listener.once('listening', resolve));
    const { port } = listener.address();
    const client = dgram.createSocket('udp4');
    t.after(() => {
        client.close();
    });
    const line = `<190>Dec  8 19:45:42 pinhole: {"site":"films","ip":"${IPV4_ONE}","bytes":4242,"status":200}`;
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

// ---- upload counting (TRAFFIC_UPLOAD) ----

const UP_LINE = '{"site":"films","ip":"1.2.3.4","bytes":1500,"up":700,"status":200}';

const uploadRig = () => {
    const clock = { ms: 1_000_000 };
    return { counter: new TrafficCounter({ now: () => clock.ms, upload: true }), clock };
};

const adminGet = (R: Awaited<ReturnType<typeof startApp>>, path: string) =>
    R.admin.get(path).set('authorization', ADMIN_AUTH).expect(200);

// the page without its style sheet and script
const bodyOf = (html: string) =>
    html.replace(/<style[^>]*>[^]*?<\/style>/, '').replace(/<script[^>]*>[^]*?<\/script>/, '');

const UPLOAD_MARKS = /data-up"|up-today|\|up"|[↑↓]|Data up|Data down|dir-key|barpair|class="[^"]*\bup\b/;

test('settings: TRAFFIC_UPLOAD is off by default, needs the listener, and takes only true or false', () => {
    const read = (env: Record<string, string>) => readTrafficSettings(env, parseRange, '');
    assert.equal(read({ TRAFFIC_SYSLOG_PORT: '5514' })?.upload, false);
    for (const off of ['', 'false', 'no', '0', 'off', ' False ']) {
        assert.equal(read({ TRAFFIC_SYSLOG_PORT: '5514', TRAFFIC_UPLOAD: off })?.upload, false, off);
    }
    for (const on of ['true', 'TRUE', 'yes', '1', 'on', ' true ']) {
        assert.equal(read({ TRAFFIC_SYSLOG_PORT: '5514', TRAFFIC_UPLOAD: on })?.upload, true, on);
    }
    assert.equal(read({ TRAFFIC_UPLOAD: 'false' }), null);
    assert.throws(() => read({ TRAFFIC_UPLOAD: 'true' }), /TRAFFIC_UPLOAD needs TRAFFIC_SYSLOG_PORT/);
    assert.throws(() => read({ TRAFFIC_SYSLOG_PORT: '5514', TRAFFIC_UPLOAD: 'maybe' }), /must be true or false/);
});

test('the "up" field: optional, read only when upload counting is on, strict then', () => {
    // on: with the field, and an old line without it
    assert.deepEqual(parseTrafficMessage(UP_LINE, true), { site: 'films', ip: '1.2.3.4', bytes: 1500, up: 700 });
    assert.deepEqual(parseTrafficMessage(JSON_LINE, true), { site: 'films', ip: '1.2.3.4', bytes: 1500 });
    assert.equal(parseTrafficMessage('{"site":"films","ip":"1.2.3.4","bytes":1,"up":0}', true)?.up, 0);
    for (const bad of ['-1', '1.5', '"7"', '1e300', 'null', '[]', 'true']) {
        const line = `{"site":"films","ip":"1.2.3.4","bytes":1,"up":${bad}}`;
        assert.equal(parseTrafficMessage(line, true), null, bad);
        // off: the field is not looked at, whatever it holds
        assert.deepEqual(parseTrafficMessage(line), { site: 'films', ip: '1.2.3.4', bytes: 1 }, bad);
    }
    assert.deepEqual(parseTrafficMessage(UP_LINE), { site: 'films', ip: '1.2.3.4', bytes: 1500 });
    assert.deepEqual(parseTrafficMessage(UP_LINE, false), { site: 'films', ip: '1.2.3.4', bytes: 1500 });
});

test('upload off: "up" in a log line or a record changes nothing', async (t) => {
    const { counter } = counterRig();
    assert.equal(counter.upload, false);
    const R = await startApp(t, { policy: policy(), traffic: counter });
    await login(R, IPV4_ONE, MUM);
    assert.equal(counter.ingest(`<190>Dec  8 19:45:42 pinhole: ${UP_LINE}`, '127.0.0.1', null), 'recorded');
    counter.record({ site: 'films', ip: IPV4_ONE, bytes: 1, up: 999 });
    counter.record({ site: 'films', ip: '9.9.9.9', bytes: 1, up: 999 });
    const totals = counter.labelsOf('films')[0]?.[1];
    assert.equal(totals?.bytes, 1501);
    assert.ok(!('up' in totals));
    const unattributed = counter.unattributedOf('films');
    assert.ok(unattributed && !('up' in unattributed));
});

test('upload on: up bytes go to the visitor, its key and the unattributed total; old lines count download only', async (t) => {
    const { counter } = uploadRig();
    assert.equal(counter.upload, true);
    const R = await startApp(t, { policy: policy(), traffic: counter });
    await login(R, IPV4_ONE, MUM);
    await login(R, IPV4_TWO, PLAIN);
    assert.equal(counter.ingest(`<190>Dec  8 19:45:42 pinhole: ${UP_LINE}`, '127.0.0.1', null), 'recorded');
    // a line from a log_format without the field
    assert.equal(counter.ingest(NGINX_NOHOST, '127.0.0.1', null), 'recorded');
    assert.equal(
        counter.ingest(
            '<190>Dec  8 19:45:42 pinhole: {"site":"films","ip":"1.2.3.4","bytes":1,"up":-5}',
            '127.0.0.1',
            null,
        ),
        'unparsable',
    );
    counter.record({ site: 'films', ip: IPV4_ONE, bytes: 0, up: 300 });
    counter.record({ site: 'films', ip: IPV4_TWO, bytes: 7, up: 2_000_000 });
    counter.record({ site: 'films', ip: '9.9.9.9', bytes: 40, up: 60 });

    assert.deepEqual(
        counter.labelsOf('films').map(([label, totals]) => [label, totals.bytes, totals.up, totals.requests]),
        [
            ['Mum', 3000, 1000, 3],
            ['a-p..ugh', 7, 2_000_000, 1],
        ],
    );
    assert.deepEqual(counter.unattributedOf('films'), {
        bytes: 40,
        up: 60,
        requests: 1,
        firstSeen: 1_000_000,
        lastSeen: 1_000_000,
    });

    const page = (await adminGet(R, '/admin/services/films')).text;
    assert.match(page, /data-live="v\|films\|1\.2\.3\.4\|data">3\.0 kB</);
    assert.match(page, /data-live="v\|films\|1\.2\.3\.4\|data-up">1\.0 kB</);
    assert.match(page, /data-live="v\|films\|5\.6\.7\.8\|data-up">2\.0 MB</);
});

test('upload on: every page shows down and up apart, with arrows and words', async (t) => {
    const { counter } = uploadRig();
    const R = await startApp(t, { policy: policy(), traffic: counter });
    await login(R, IPV4_ONE, MUM);
    await login(R, IPV4_TWO, PLAIN);
    counter.record({ site: 'films', ip: IPV4_ONE, bytes: 1_200_000_000, up: 34_000_000 });
    counter.record({ site: 'films', ip: '9.9.9.9', bytes: 2000, up: 500 });
    const downThenUp = (down: string, up: string) =>
        new RegExp(
            `<span class="arrow" aria-hidden="true">↓</span><span class="visually-hidden">down </span><span data-live="${down}</span></span> ` +
                `<span class="dir up"><span class="arrow" aria-hidden="true">↑</span><span class="visually-hidden">up </span><span data-live="${up}</span>`,
        );
    const mumDown = 'v\\|films\\|1\\.2\\.3\\.4\\|data">1\\.2 GB';
    const mumUp = 'v\\|films\\|1\\.2\\.3\\.4\\|data-up">34\\.0 MB';

    const site = (await adminGet(R, '/admin/services/films')).text;
    // visitor rows
    assert.match(site, /<th scope="col">Requests<\/th><th scope="col">Data <span class="dir-key">/);
    assert.match(site, /class="dir-key">[^]*?↓<\/span>down [^]*?↑<\/span>up<\/span>/);
    assert.match(site, downThenUp(mumDown, mumUp));
    assert.match(site, /data-live="v\|films\|5\.6\.7\.8\|data-up">-</, 'a visitor without traffic');
    // by key: two bars per row on one scale, and a sentence that says which is which
    assert.match(
        site,
        /Mum<\/span><\/span><\/td>\s*<td data-label="Data"><span class="barpair"><span class="barcell">[^]*?<span class="barvalue">1\.2 GB<[^]*?<span class="barvalue up">34\.0 MB</,
    );
    assert.match(site, /class="bar-fill c-\w+ " width="100\.0"/, 'the biggest amount fills its bar');
    assert.match(site, /class="bar-fill c-\w+ up" width="2\.8"/, 'the up bar is on the same scale');
    assert.match(site, /\(unattributed\)[^]*?<span class="barvalue">2\.0 kB<[^]*?<span class="barvalue up">500 B</);
    assert.match(site, /the upper bar, [^]*?down, is what was sent to its visitors[^]*?up, what they sent/);
    // charts: a series each
    assert.match(site, /↓<\/span>Data down, last 24 hours<\/figcaption>/);
    assert.match(site, /↑<\/span>Data up, last 24 hours<\/figcaption>/);
    assert.match(
        site,
        /class="spark bytes up"[^>]*aria-label="Last 24 hours: 34\.0 MB received from visitors in total/,
    );
    assert.match(site, /aria-label="Last 24 hours: 1\.2 GB sent to visitors in total/);
    assert.match(site, /data-chart="c\|films\|up"\s+data-values="[\d,]*34000500"/);
    assert.ok(!/<[^>]*\sstyle=/i.test(bodyOf(site)), 'no inline style attributes (CSP)');

    const visitor = (await adminGet(R, `/admin/visitor?service=films&ip=${IPV4_ONE}`)).text;
    assert.match(visitor, /<dt>Data<\/dt><dd><span class="updown">/);
    assert.match(visitor, downThenUp(mumDown, mumUp));

    const overview = (await adminGet(R, '/admin/')).text;
    assert.match(overview, /<dt>Data today<\/dt><dd><span class="updown stacked">/);
    assert.match(overview, downThenUp('s\\|films\\|data-today">1\\.2 GB', 's\\|films\\|up-today">34\\.0 MB'));
    assert.ok(overview.includes('data-chart="c|films|bytes"') && overview.includes('data-chart="c|films|up"'));

    const keys = (await adminGet(R, '/admin/keys')).text;
    assert.match(keys, /<th scope="col">Data <span class="dir-key">/);
    assert.match(keys, downThenUp('k\\|films\\|0\\|data">1\\.2 GB', 'k\\|films\\|0\\|data-up">34\\.0 MB'));
    // on the Keys page the two are on two lines, down over up
    assert.match(keys, /<td class="two" data-label="Data"><span class="updown stacked">/);
    assert.match(keys, downThenUp('k\\|films\\|1\\|data">0 B', 'k\\|films\\|1\\|data-up">0 B'));

    for (const path of ['/admin/services', '/admin/activity', '/admin/invites']) await adminGet(R, path);
});

test('upload off: nothing about uploads on any page, with or without traffic accounting', async (t) => {
    for (const withTraffic of [true, false]) {
        const { counter } = counterRig();
        const R = await startApp(t, { policy: policy(), ...(withTraffic ? { traffic: counter } : {}) });
        await login(R, IPV4_ONE, MUM);
        if (withTraffic) {
            counter.record({ site: 'films', ip: IPV4_ONE, bytes: 1000, up: 5000 });
            counter.record({ site: 'films', ip: '9.9.9.9', bytes: 10, up: 5000 });
        }
        for (const path of [
            '/admin/',
            '/admin/services',
            '/admin/services/films',
            `/admin/visitor?service=films&ip=${IPV4_ONE}`,
            '/admin/keys',
            '/admin/invites',
            '/admin/activity',
        ]) {
            const body = bodyOf((await adminGet(R, path)).text);
            const found = UPLOAD_MARKS.exec(body)?.[0] ?? '';
            assert.equal(found, '', `${path} (traffic ${withTraffic ? 'on' : 'off'})`);
        }
        if (withTraffic) {
            const site = (await adminGet(R, '/admin/services/films')).text;
            assert.match(site, /<th scope="col">Requests<\/th><th scope="col">Data<\/th>/);
            assert.match(site, /<figcaption>Data, last 24 hours<\/figcaption>/);
            assert.match(site, /Since Nginx Pinhole started, by data sent\./);
            assert.match(site, /data-live="v\|films\|1\.2\.3\.4\|data">1\.0 kB</);
            // the Keys page: one amount, on one line
            const keys = (await adminGet(R, '/admin/keys')).text;
            assert.match(keys, /<th scope="col">Requests<\/th><th scope="col">Data<\/th><\/tr>/);
            assert.match(keys, /<td data-label="Data"><span data-live="k\|films\|0\|data">1\.0 kB<\/span><\/td>/);
        } else {
            // Without traffic accounting no page has a data column. Requests stay
            // where /verify counts them (per site and per key); a visitor's own
            // requests are counted from the access log only, so they go as well.
            const keys = (await adminGet(R, '/admin/keys')).text;
            assert.match(keys, /<th scope="col">Active IPs<\/th><th scope="col">Requests<\/th><\/tr>/);
            assert.ok(!keys.includes('data-label="Data"') && !keys.includes('|data"'));
            assert.match(keys, /<td data-label="Requests"><span data-live="k\|films\|0\|requests">/);
            const site = (await adminGet(R, '/admin/services/films')).text;
            assert.match(site, /<th scope="col">Last seen<\/th><th scope="col"><span class="visually-hidden">Actions/);
            assert.match(
                site,
                /<th scope="col">Key<\/th><th scope="col">Requests<\/th><th scope="col">Active IPs<\/th>/,
            );
            assert.ok(!site.includes('data-label="Data"') && !site.includes('>Data, last 24 hours<'));
            const visitor = (await adminGet(R, `/admin/visitor?service=films&ip=${IPV4_ONE}`)).text;
            assert.ok(!visitor.includes('<dt>Data</dt>') && !visitor.includes('<dt>Requests</dt>'));
            assert.match((await adminGet(R, '/admin/')).text, /<dt>Requests today<\/dt>/);
        }
    }
});

test('history: an upload series only when asked for, in the same buckets and under the same caps', () => {
    const DAY = 24 * 3600 * 1000;
    const clock = { now: 10 * DAY };
    const plain = new History(() => clock.now);
    plain.add('a', 'Mum', 1, 100, 55);
    const without = plain.site('a');
    assert.ok(without && !('up' in without), 'no third array when upload is off');
    assert.equal(without.totalUp, 0);
    assert.equal(sumSince(without, 0).up, 0);

    const history = new History(() => clock.now, { maxSites: 3, maxKeys: 4, upload: true });
    history.add('a', 'Mum', 1, 100, 40);
    history.add('a', undefined, 1, 0, 2);
    const first = history.site('a');
    assert.equal(first?.up?.length, BUCKET_COUNT);
    assert.equal(first.up.at(-1), 42);
    assert.equal(first.bytes.at(-1), 100);
    assert.equal(history.key('a', 'Mum')?.up?.at(-1), 40);
    clock.now += 3 * BUCKET_MS;
    history.add('a', 'Mum', 1, 5, 8);
    const later = history.site('a');
    assert.equal(later?.up?.at(-1), 8);
    assert.equal(later.up.at(-4), 42);
    assert.deepEqual(sumSince(later, clock.now - BUCKET_MS), { requests: 1, bytes: 5, up: 8 });
    assert.equal(sumSince(later, 0).up, 50);
    // a day later the buckets have been emptied, the total has not
    clock.now += DAY;
    const old = history.site('a');
    assert.equal(
        old?.up?.reduce((a, b) => a + b, 0),
        0,
    );
    assert.equal(old.totalUp, 50);
    // the caps count series, whatever a series holds
    for (let i = 0; i < 10; i++) history.add(`s${i}`, `L${i}`, 1, 1, 1);
    assert.deepEqual(history.size, { sites: 3, keys: 4 });
});

test('memory stays bounded with upload on: oldest sites and labels are dropped', () => {
    const counter = new TrafficCounter({ now: () => 0, maxSites: 3, maxLabels: 4, upload: true });
    for (let i = 0; i < 10; i++) counter.record({ site: `s${i}`, ip: '1.1.1.1', bytes: 1, up: 1 });
    assert.equal(counter.unattributedOf('s0'), undefined);
    assert.equal(counter.unattributedOf('s9')?.up, 1);
    const whitelist = new Map<string, WhitelistEntry>();
    counter.attach(new Map([['films', whitelist]]));
    for (let i = 0; i < 10; i++) {
        whitelist.set(`1.1.1.${i}`, { createdAt: 0, lastModifiedAt: 0, keyHash: 'k', label: `L${i}`, countryCode: '' });
        counter.record({ site: 'films', ip: `1.1.1.${i}`, bytes: 1, up: 1 });
    }
    assert.equal(counter.labelsOf('films').length, 4);
});

test('the listener counts the up field of a real datagram when upload is on', async (t) => {
    const { counter } = uploadRig();
    const R = await startApp(t, { policy: policy(), traffic: counter });
    await login(R, IPV4_ONE, MUM);
    const errors: Error[] = [];
    const settings = { port: 0, host: '127.0.0.1', allow: null, upload: true };
    const listener = startTrafficListener(settings, counter, (e) => errors.push(e));
    t.after(() => {
        listener.close();
    });
    await new Promise<void>((resolve) => listener.once('listening', resolve));
    const client = dgram.createSocket('udp4');
    t.after(() => {
        client.close();
    });
    client.send(`<190>Dec  8 19:45:42 pinhole: ${UP_LINE}`, listener.address().port, '127.0.0.1');
    for (let i = 0; i < 50 && counter.labelsOf('films').length === 0; i++) await sleep(20);
    assert.deepEqual(
        counter.labelsOf('films').map(([, totals]) => [totals.bytes, totals.up]),
        [[1500, 700]],
    );
    assert.deepEqual(errors, []);
});
