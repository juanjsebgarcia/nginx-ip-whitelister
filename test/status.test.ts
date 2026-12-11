import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import {
    MAX_PER_WINDOW,
    TEST_INTERVAL_MS,
    createAlerter,
    createFetchSender,
    explainError,
    fetchSender,
} from '../lib/alerts.ts';
import type { AlertSettings, DeliveryRequest, Sender } from '../lib/alerts.ts';
import { createApp } from '../lib/app.ts';
import { parseRange } from '../lib/cidr.ts';
import { filePolicyProvider, headerPolicyProvider, parseConfig } from '../lib/policy.ts';
import { readSettings } from '../lib/settings.ts';
import { readCommit, readGeoipMonth } from '../lib/status.ts';
import { i18n } from '../lib/i18n.ts';
import type { StatusInfo } from '../lib/status.ts';
import { parseInterval } from '../lib/time.ts';
import { TrafficCounter } from '../lib/traffic.ts';
import {
    ADMIN_AUTH,
    ADMIN_PASSWORD,
    IPV4_ONE,
    IPV4_TWO,
    LEGACY_HEADERS,
    TOTP_SECRET,
    adminToken,
    clientFor,
    closeServer,
    portOf,
    startApp,
    visit,
} from './helpers.ts';

const DAY = 24 * 60 * 60 * 1000;
const MUM_KEY = 'mum-key-status-000000001';
const TV_KEY = 'tv-key-status-0000000002';
const PLAIN_KEY = 'plain-key-status-0000003';
const SOON_KEY = 'soon-key-status-00000004';
const OLD_KEY = 'old-key-status-000000005';
const FILM_KEY = 'film-key-status-00000006';
const SECOND_TOTP = 'KRSXG5CTMVRXEZLU';
const NASTY = '<img src=x onerror=alert(1)>';
const HOOK_PATH = 'hook-path-secret';
const HOOK_TOKEN = 'hook-token-secret';
const TOPIC = 'topic-name-secret';
const NTFY_TOKEN = 'tk_ntfytokensecret';
const WEBHOOK = `https://hooks.example.com/${HOOK_PATH}?token=${HOOK_TOKEN}`;
const NTFY = `https://ntfy.example.com:8443/${TOPIC}`;
const ALERTS: AlertSettings = { webhookUrl: WEBHOOK, ntfyUrl: NTFY, ntfyToken: NTFY_TOKEN };
const COMMIT = '0123456789abcdef0123456789abcdef01234567';
const START = Date.UTC(2030, 5, 15, 12);

const busySites = (now: number): Record<string, unknown> => ({
    default: {
        keys: [
            { label: 'Mum', key: MUM_KEY },
            { label: NASTY, key: TV_KEY },
            PLAIN_KEY,
            { label: 'Soon', key: SOON_KEY, expires: new Date(now + 2 * DAY).toISOString() },
            { label: 'Old', key: OLD_KEY, expires: new Date(now - 2 * DAY).toISOString() },
        ],
        totp: [TOTP_SECRET, SECOND_TOTP],
        geoAllow: ['GB', 'IE'],
        geoDeny: ['KP'],
        ipExclude: ['192.168.7.0/24'],
        publicUrl: 'https://media.example.com',
        fixedTimeout: '7d',
        slidingTimeout: '3h',
    },
    films: { keys: [FILM_KEY] },
    open: { ipExclude: ['10.0.0.0/8'] },
});

const filePolicy = (sites: unknown) =>
    filePolicyProvider(parseConfig(JSON.stringify({ sites }), parseInterval, parseRange).sites);

const tempDir = (t: TestContext): string => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pinhole-status-'));
    t.after(() => {
        fs.rmSync(dir, { recursive: true, force: true });
    });
    return dir;
};

type Started = Awaited<ReturnType<typeof startApp>>;
const get = (R: Started, urlPath: string) => R.admin.get(urlPath).set('authorization', ADMIN_AUTH);
const statusPage = async (R: Started, query = ''): Promise<string> =>
    (await get(R, `/admin/status${query}`).expect(200)).text;

// the page without its style sheet and script, where words like "token" are code
const bodyOf = (page: string): string =>
    page.replace(/<style[^>]*>[^]*?<\/style>/, '').replace(/<script[^>]*>[^]*?<\/script>/, '');

// the outcome of one line of the security checklist
const check = (page: string, title: string): string => {
    const found = new RegExp(
        `<li class="check-(ok|warn|info)"><span class="badge [\\w-]+">[\\w ]+</span> <strong>${title}</strong>`,
    ).exec(page);
    assert.ok(found?.[1], `no checklist line "${title}"`);
    return found[1];
};

// A recording sender whose answer the test chooses, and a clock it moves.
const alertRig = (settings: AlertSettings = ALERTS, answer: Sender = () => Promise.resolve()) => {
    const sent: DeliveryRequest[] = [];
    const warnings: string[] = [];
    const clock = { ms: START };
    const alerter = createAlerter(settings, {
        now: () => clock.ms,
        sender: (request) => {
            sent.push(request);
            return answer(request);
        },
        warn: (message) => warnings.push(message),
        schedule: () => undefined,
        testTimeoutMs: 100,
    });
    return { alerter, sent, warnings, clock };
};

const pressTest = (R: Started, token: string, destination: string) =>
    R.admin.post('/admin/status/test-alert').set('authorization', ADMIN_AUTH).form({ token, destination });

// ---- rendering ----

test('status: the page renders for a minimal instance and is the last item of the navigation', async (t) => {
    const R = await startApp(t);
    const reply = await get(R, '/admin/status').expect(200);
    const csp = String(reply.headers['content-security-policy'] ?? '');
    assert.match(csp, /default-src 'none'/);
    assert.ok(!/unsafe-inline|unsafe-eval/.test(csp));
    assert.equal(reply.headers['cache-control'], 'no-store');
    const page = reply.text;
    const body = bodyOf(page);
    assert.ok(!/<[^>]*\sstyle=/i.test(body), 'inline style attribute');
    assert.ok(!/<[^>]*\son[a-z]+\s*=/i.test(body), 'inline event handler');
    assert.ok(!/(src|href)="https?:\/\//.test(body), 'external asset');

    assert.match(page, /<h1><span class="h1-text">Status<\/span><\/h1>/);
    const nav = [...page.matchAll(/<a\s+href="(\/admin\/[a-z]*)"[^>]*>\s*([A-Za-z]+)\s*<\/a\s*>\s*<\/li>/g)];
    assert.deepEqual(
        nav.map((item) => item[2]),
        ['Overview', 'Services', 'Keys', 'Invites', 'Setup', 'Activity', 'Status'],
    );
    assert.equal(nav.find((item) => item[2] === 'Setup')?.[1], '/admin/setup');
    assert.equal(nav.at(-1)?.[2], 'Status');
    assert.equal(nav.at(-1)?.[1], '/admin/status');
    assert.match(page, /href="\/admin\/status"\s+aria-current="page"/);

    // nothing is configured: every feature says that it is off, and nothing can be sent
    assert.match(page, /Webhook<\/h3><p class="note">Off \(ALERT_WEBHOOK_URL is not set\)/);
    assert.match(page, /ntfy<\/h3><p class="note">Off \(ALERT_NTFY_URL is not set\)/);
    assert.ok(!page.includes('Send test alert<'), 'a test button without a destination');
    assert.match(page, /Off: whitelists and invites are kept in memory only/);
    assert.match(page, /Off \(TRAFFIC_SYSLOG_PORT is not set\)/);
    assert.match(page, /The policy of each service comes with every request/);
    assert.match(page, new RegExp(`<dt>Node\\.js</dt><dd>${process.version.replaceAll('.', '\\.')}</dd>`));
    assert.match(page, /<dt>Version<\/dt><dd>\d+\.\d+\.\d+<\/dd>/);
    assert.match(
        page,
        /<dt>Default theme<\/dt><dd>Automatic \(follow the device\) <span class="muted">\(auto\)<\/span><\/dd>/,
    );
    // the page is not served without the password, nor on the verify port
    await R.admin.get('/admin/status').expect(401);
    await R.get('/admin/status').expect(404);
});

const startBusy = async (t: TestContext) => {
    const rig = alertRig();
    const dir = tempDir(t);
    const stateFile = path.join(dir, 'pinhole-state.db');
    const configFile = path.join(dir, 'pinhole.json');
    const traffic = new TrafficCounter({ now: () => rig.clock.ms, upload: true });
    const info: StatusInfo = {
        commit: COMMIT,
        policy: { kind: 'file', path: configFile },
        admin: { port: 3001, host: '127.0.0.1' },
        traffic: { port: 5514, host: '10.1.2.3' },
        geoipMonth: '2030-05',
    };
    const R = await startApp(t, {
        policy: filePolicy(busySites(START)),
        now: () => rig.clock.ms,
        alerts: rig.alerter,
        stateFile,
        traffic,
        status: info,
    });
    R.app.persistence.start();
    return { R, ...rig, traffic, stateFile, configFile };
};

test('status: a busy instance shows its version, policy, features and checklist', async (t) => {
    const { R, clock, traffic, stateFile, configFile } = await startBusy(t);
    await visit(R, '/verify', IPV4_ONE, `/?${PLAIN_KEY}:000000`).expect(403);
    const token = await adminToken(R);
    for (const label of ['Guest one', 'Guest two']) {
        await R.admin
            .post('/admin/invites/create')
            .set('authorization', ADMIN_AUTH)
            .form({ token, site: 'films', label, redeem: '48h', access: '24h', idle: 'default' })
            .expect(200);
    }
    await visit(R, '/verify?films', IPV4_TWO, `/?${FILM_KEY}`).expect(200);
    R.app.persistence.flush();
    const line = (bytes: number) => `<190>Jan  1 10:00:00 nginx: {"site":"films","ip":"${IPV4_TWO}","bytes":${bytes}}`;
    assert.equal(traffic.ingest(line(1000), '10.0.0.1', null), 'recorded');
    assert.equal(traffic.ingest(line(2000), '10.0.0.1', null), 'recorded');
    assert.equal(traffic.ingest('rubbish', '10.0.0.1', null), 'unparsable');
    assert.equal(traffic.ingest(line(5), '8.8.8.8', null), 'rejected-source');
    clock.ms += 90 * 60 * 1000;

    const page = await statusPage(R);
    // version
    assert.match(
        page,
        /<dt>Built from commit<\/dt><dd><code title="0123456789abcdef0123456789abcdef01234567">0123456789ab<\/code>/,
    );
    assert.match(page, /\(up 1h 30m\)/);
    // GeoIP: one line of the version section, and no section of its own
    const version = /<section class="card" aria-labelledby="version-title">[^]*?<\/section>/.exec(page)?.[0] ?? '';
    assert.match(version, /<dt>GeoIP database<\/dt><dd>2030-05<\/dd>/);
    assert.ok(!page.includes('geoip-title'));
    assert.ok(!page.includes('<dt>Age</dt>'));
    // policy: the source on a line, then a card per site with labelled lines, and no table
    assert.ok(page.includes(`<p class="policy-source">Policy source: config file <code>${configFile}</code></p>`));
    const policy = /<section class="card" aria-labelledby="policy-title">[^]*?<\/section>/.exec(page)?.[0] ?? '';
    assert.ok(!policy.includes('<table'), 'the policy is a table again');
    assert.ok(!page.includes('<table'), 'a table on the Status page');
    // each site folds away under its name; with several, all are closed
    assert.equal(policy.match(/<details class="fold status-site"/g)?.length, 3);
    assert.ok(!/<details class="fold status-site"[^>]* open>/.test(policy));
    const card = (name: string) =>
        new RegExp(
            `<details class="fold status-site" id="policy-${name}" data-site="${name}">[^]*?</dl></div></details>`,
        ).exec(policy)?.[0] ?? '';
    const asked = (await R.admin.get('/admin/status?service=films').set('authorization', ADMIN_AUTH).expect(200)).text;
    assert.deepEqual(
        [...asked.matchAll(/<details class="fold status-site" id="policy-(\w+)" data-site="\w+" open>/g)].map(
            (match) => match[1],
        ),
        ['films'],
    );
    const fact = (text: string, label: string) =>
        new RegExp(`<dt>${label}</dt><dd>([^]*?)</dd>`).exec(text)?.[1]?.replace(/<[^>]+>/g, '');
    const main = card('default');
    assert.ok(
        main.includes(
            '<summary><h3 class="fold-title">Service default <span class="site-url">https://media.example.com</span></h3><span class="fold-state"><span class="tally">5 keys</span></span></summary>',
        ),
        main.slice(0, 400),
    );
    assert.equal(fact(main, 'Service'), 'default');
    assert.ok(main.includes('<dd><a href="/admin/services/default">default</a></dd>'));
    assert.equal(fact(main, 'Keys'), '5 keys: 4 labelled, 1 unlabelled; 1 expires within 7 days; 1 expired');
    assert.equal(fact(main, 'One-time codes'), 'on');
    assert.equal(fact(main, 'Countries'), 'allowed: GB, IE; denied: KP');
    assert.equal(fact(main, 'Always let in'), '192.168.7.0/24');
    assert.equal(fact(main, 'Access lasts'), '7 days');
    assert.equal(fact(main, 'Ends after idle'), '3 hours');
    assert.equal(fact(main, 'Live invites'), '0');
    const films = card('films');
    assert.match(
        films,
        /<h3 class="fold-title">Service films<\/h3><span class="fold-state"><span class="tally">1 key<\/span>/,
    );
    assert.equal(fact(films, 'Keys'), '1 key: 1 unlabelled');
    assert.equal(fact(films, 'One-time codes'), 'off');
    assert.equal(fact(films, 'Countries'), 'any');
    assert.equal(fact(films, 'Always let in'), 'none');
    assert.equal(fact(films, 'Access lasts'), '2 hours');
    assert.equal(fact(films, 'Ends after idle'), '5 minutes');
    assert.equal(fact(films, 'Live invites'), '2');
    const open = card('open');
    assert.match(fact(open, 'Keys') ?? '', /^none \(everyone/);
    assert.equal(fact(open, 'Live invites'), 'not available');
    // no setting names stand in for words
    for (const jargon of ['Fixed timeout', 'Sliding timeout', 'Excluded ranges']) {
        assert.ok(!page.includes(jargon), jargon);
    }
    // state file
    assert.ok(page.includes(`<dt>Path</dt><dd><code>${stateFile}</code>`));
    assert.match(page, /<dt>Last successful write<\/dt><dd><time datetime="2030-06-15T12:00:00\.000Z"/);
    assert.match(page, /<dt>Size<\/dt><dd>[\d.]+ (B|kB)<\/dd>/);
    assert.match(page, /<dt>Whitelist entries<\/dt><dd>1<\/dd>/);
    assert.match(page, /<dt>Invites<\/dt><dd>2<\/dd>/);
    // alerts: the scheme and the host, and nothing after it
    assert.match(page, /<dt>Destination<\/dt><dd><code>https:\/\/hooks\.example\.com<\/code>/);
    assert.match(page, /<dt>Destination<\/dt><dd><code>https:\/\/ntfy\.example\.com:8443<\/code>/);
    assert.equal(page.match(/>Send test alert<\/button>/g)?.length, 2);
    // the invites and the login were alerted, and the recording sender accepted them
    assert.equal(page.match(/<dt>Latest delivery<\/dt><dd><span class="badge st-ok">Delivered<\/span>/g)?.length, 2);
    assert.equal(page.match(/<dt>Latest test<\/dt><dd><span class="muted">nothing sent yet/g)?.length, 2);
    // traffic and admin
    assert.match(page, /<dt>Listening on \(UDP\)<\/dt><dd>10\.1\.2\.3, port 5514<\/dd>/);
    assert.match(page, /<dt>Upload counting<\/dt><dd>on<\/dd>/);
    assert.match(page, /<dt>Packets accepted<\/dt><dd>2<\/dd>/);
    assert.match(page, /<dt>Packets ignored<\/dt><dd>2<\/dd>/);
    assert.match(page, /<dt>Listening on<\/dt><dd>127\.0\.0\.1, port 3001<\/dd>/);
    // checklist: all is well
    for (const title of [
        'Admin password length',
        'Admin pages on a loopback or private address',
        'Policy source is not legacy headers',
        'HTTPS for alert destinations',
        'Lockout after wrong guesses',
    ]) {
        assert.equal(check(page, title), 'ok', title);
    }
    if (process.platform !== 'win32') assert.equal(check(page, 'State file permissions are 0600'), 'ok');
    assert.ok(!page.includes('class="note warn"'), 'a warning on a healthy instance');
    assert.ok(!page.includes(NASTY), 'unescaped label');
});

test('status: no key, TOTP secret, token, password, webhook path or ntfy topic is on the page', async (t) => {
    const { R, sent } = await startBusy(t);
    const token = await adminToken(R);
    const created = await R.admin
        .post('/admin/invites/create')
        .set('authorization', ADMIN_AUTH)
        .form({ token, site: 'default', label: 'Guest', redeem: '48h', access: '24h', idle: 'default' })
        .expect(200);
    const inviteToken = /\?([\w-]{43})</.exec(created.text)?.[1];
    assert.ok(inviteToken, 'the invite link was shown');
    await visit(R, '/verify?films', IPV4_ONE, `/?${FILM_KEY}`).expect(200);
    // tests to both destinations, so that their results are on the page too
    await pressTest(R, token, 'webhook').expect(303);
    await pressTest(R, token, 'ntfy').expect(303);
    assert.ok(sent.some((request) => request.url === WEBHOOK) && sent.some((request) => request.url === NTFY));

    const secrets = [
        MUM_KEY,
        TV_KEY,
        PLAIN_KEY,
        SOON_KEY,
        OLD_KEY,
        FILM_KEY,
        TOTP_SECRET,
        SECOND_TOTP,
        inviteToken,
        ADMIN_PASSWORD,
        Buffer.from(`admin:${ADMIN_PASSWORD}`).toString('base64'),
        HOOK_PATH,
        HOOK_TOKEN,
        TOPIC,
        NTFY_TOKEN,
    ];
    for (const query of ['', '?tested=webhook', '?tested=ntfy', '?limited=webhook', '?limited=ntfy']) {
        const page = await statusPage(R, query);
        for (const secret of secrets) {
            assert.ok(!page.includes(secret), `${JSON.stringify(secret)} is on /admin/status${query}`);
            assert.ok(!page.includes(encodeURIComponent(secret)), `${JSON.stringify(secret)} is there encoded`);
        }
        // nor anything that looks like the rest of a destination address
        assert.ok(!/example\.com(:\d+)?\/[^<\s"]/.test(bodyOf(page)), `a path follows a host on ${query}`);
    }
    // and the activity entries name the host only
    const activity = (await get(R, '/admin/activity').expect(200)).text;
    assert.match(activity, /Test alert sent to hooks\.example\.com: OK/);
    assert.match(activity, /Test alert sent to ntfy\.example\.com:8443: OK/);
    for (const secret of [HOOK_PATH, HOOK_TOKEN, TOPIC, NTFY_TOKEN]) assert.ok(!activity.includes(secret));
});

test('status: HEADER_SECRET is never shown, and legacy headers carry their warning', async (t) => {
    const secret = 'abcdefgh12345678secret';
    const settings = readSettings({ HEADER_SECRET: secret }, () => '', parseInterval, parseRange);
    assert.deepEqual(settings.policyOrigin, { kind: 'secret-headers' });
    const R = await startApp(t, {
        policy: headerPolicyProvider(`x-nipw-${secret}-`, parseInterval),
        status: { policy: settings.policyOrigin },
    });
    const page = await statusPage(R);
    assert.match(page, /request headers with a secret prefix \(HEADER_SECRET\)/);
    assert.ok(!page.includes(secret));
    assert.equal(check(page, 'Policy source is not legacy headers'), 'ok');

    const legacy = readSettings({ LEGACY_HEADERS: 'true' }, () => '', parseInterval, parseRange);
    assert.deepEqual(legacy.policyOrigin, { kind: 'legacy-headers' });
    const L = await startApp(t, { status: { policy: legacy.policyOrigin } });
    const legacyPage = await statusPage(L);
    assert.match(legacyPage, /plain <code>x-nipw-\*<\/code> request headers \(LEGACY_HEADERS\)/);
    assert.match(
        legacyPage,
        /<p class="note warn">LEGACY_HEADERS is on: visitors can send x-nipw-\* headers themselves/,
    );
    assert.equal(check(legacyPage, 'Policy source is not legacy headers'), 'warn');

    const file = readSettings(
        { CONFIG_FILE: '/etc/nginx-pinhole/pinhole.json' },
        () => JSON.stringify({ sites: busySites(START) }),
        parseInterval,
        parseRange,
    );
    assert.deepEqual(file.policyOrigin, { kind: 'file', path: '/etc/nginx-pinhole/pinhole.json' });
});

test('status: traffic accounting without upload counting says so', async (t) => {
    const traffic = new TrafficCounter({ now: Date.now });
    const page = await statusPage(await startApp(t, { traffic, status: { traffic: { port: 5514, host: '' } } }));
    assert.match(page, /<dt>Listening on \(UDP\)<\/dt><dd>all interfaces, port 5514<\/dd>/);
    assert.match(
        page,
        /<dt>Upload counting<\/dt><dd>off <span class="muted">\(TRAFFIC_UPLOAD is not on\)<\/span><\/dd>/,
    );
    assert.match(page, /<dt>Packets accepted<\/dt><dd>0<\/dd>/);
});

// ---- version and commit ----

test('status: the commit comes from PINHOLE_COMMIT and is "unknown" without it', async (t) => {
    assert.equal(readCommit({}), undefined);
    assert.equal(readCommit({ PINHOLE_COMMIT: '' }), undefined);
    assert.equal(readCommit({ PINHOLE_COMMIT: ` ${COMMIT.toUpperCase()}\n` }), COMMIT);
    assert.equal(readCommit({ PINHOLE_COMMIT: 'abc1234' }), 'abc1234');
    // anything that is not a commit id is not shown at all
    assert.equal(readCommit({ PINHOLE_COMMIT: '<script>alert(1)</script>' }), undefined);
    assert.equal(readCommit({ PINHOLE_COMMIT: 'main' }), undefined);

    const without = await statusPage(await startApp(t));
    assert.match(without, /<dt>Built from commit<\/dt><dd>unknown <span class="muted">\(not set/);
    const withCommit = await statusPage(await startApp(t, { status: { commit: COMMIT } }));
    assert.match(withCommit, /<dt>Built from commit<\/dt><dd><code title="[0-9a-f]{40}">0123456789ab<\/code>/);
    assert.ok(!withCommit.includes('>unknown <span class="muted">(not set'));
});

// ---- GeoIP ----

test('status: the GeoIP database is one line with its month, whatever its age', async (t) => {
    const clock = { ms: Date.UTC(2031, 7, 1, 12) };
    const R = await startApp(t, { now: () => clock.ms, status: { geoipMonth: '2030-05' } });
    const old = await statusPage(R);
    assert.match(old, /<dt>GeoIP database<\/dt><dd>2030-05<\/dd>/);
    assert.ok(!old.includes('months old'), 'an age warning');
    assert.ok(!old.includes('class="note warn"'), 'a warning');
    assert.ok(!/<dt>(Age|Month)<\/dt>/.test(old));

    // without an override the month is the one of the bundled database
    const bundled = fs.readFileSync('./dbip-country-lite.version', 'utf8').trim();
    assert.equal(readGeoipMonth(), bundled);
    assert.ok((await statusPage(await startApp(t))).includes(`<dt>GeoIP database</dt><dd>${bundled}</dd>`));
    assert.equal(readGeoipMonth(path.join(tempDir(t), 'missing')), undefined);
});

test('status: lengths of time are said in words', () => {
    assert.equal(i18n('en-GB').words(2 * 3600 * 1000), '2 hours');
    assert.equal(i18n('en-GB').words(5 * 60 * 1000), '5 minutes');
    assert.equal(i18n('en-GB').words(3600 * 1000), '1 hour');
    assert.equal(i18n('en-GB').words(36 * 3600 * 1000), '1 day 12 hours');
    assert.equal(i18n('en-GB').words(90 * 1000), '1 minute 30 seconds');
});

// ---- the checklist ----

// the padlock of the header, as it is in the page
const padlockOf = (page: string): string => /<a class="lock[^"]*"[^]*?<\/a>/.exec(page)?.[0] ?? '';

test('the padlock is closed and quiet when no line of the checklist is at Check, notes or not', async (t) => {
    const R = await startApp(t, { status: { policy: { kind: 'file', path: '/config.json' } } });
    const page = await statusPage(R);
    // nothing at Check; the unknown address and the alerts that are off are notes
    assert.ok(!page.includes('<li class="check-warn"'));
    assert.ok(page.includes('<li class="check-info"'));
    for (const where of ['/admin/', '/admin/keys', '/admin/status']) {
        const lock = padlockOf((await get(R, where).expect(200)).text);
        assert.match(
            lock,
            /^<a class="lock" href="\/admin\/status#security" data-lock="0" aria-label="Security checklist: no known problems" title="Security checklist: no known problems"><svg class="icon"[^>]*aria-hidden="true" focusable="false">[^]*<\/svg><\/a>$/,
            where,
        );
        assert.ok(!lock.includes('lock-count'));
    }
    // one line is "1 item needs", and the words follow the language of the page
    const one = await startApp(t, { status: { admin: { port: 3001, host: '8.8.8.8' } } });
    assert.match(
        padlockOf(await statusPage(one)),
        /data-lock="1" aria-label="Security checklist: 1 item needs attention"/,
    );
    const french = (await get(one, '/admin/').set('accept-language', 'fr').expect(200)).text;
    assert.match(padlockOf(french), /aria-label="Liste de contrôle de sécurité : 1 point à vérifier"/);
    // it never claims that anything is safe
    for (const locale of ['en-GB', 'en-US'] as const) {
        const say = i18n(locale);
        for (const words of [
            say.t('lock.ok'),
            say.t('lock.attention', { count: 1 }),
            say.t('lock.attention', { count: 3 }),
        ]) {
            assert.ok(!/\bsecure\b|\bsafe\b/i.test(words), words);
        }
    }
    // the script keeps it in step with the page the Live view fetches
    const script = fs.readFileSync(new URL('../static/admin.js', import.meta.url), 'utf8');
    assert.match(script, /syncLock\(doc\);/);
    // and it does not move: no animation on it in the style sheet
    const css = fs.readFileSync(new URL('../static/admin.css', import.meta.url), 'utf8');
    for (const rule of css.match(/[^{}]*\.lock[^{}]*\{[^}]*\}/g) ?? [])
        assert.ok(!/animation|transition/.test(rule), rule);
});

test('listening on every interface is a note inside a container and a Check outside one', async (t) => {
    const admin = { port: 3001, host: '0.0.0.0' };
    const policy = { kind: 'file', path: '/config.json' } as const;
    const inside = await startApp(t, { status: { policy, admin, container: true } });
    const page = await statusPage(inside);
    assert.equal(check(page, 'Admin pages on a loopback or private address'), 'info');
    // the same words about what to check: the port mapping decides who reaches it
    assert.match(page, /listen on every network interface \(0\.0\.0\.0\), port 3001: anyone who can reach that port/);
    assert.match(page, /Inside a container this is usual and fine as long as the port is not published/);
    assert.match(padlockOf(page), /class="lock" [^>]*data-lock="0"/);
    const outside = await startApp(t, { status: { policy, admin, container: false } });
    const bare = await statusPage(outside);
    assert.equal(check(bare, 'Admin pages on a loopback or private address'), 'warn');
    assert.match(padlockOf(bare), /class="lock warn" [^>]*data-lock="1"/);
    // a public address is a Check wherever it runs
    const open = await startApp(t, { status: { policy, admin: { port: 3001, host: '8.8.8.8' }, container: true } });
    assert.equal(check(await statusPage(open), 'Admin pages on a loopback or private address'), 'warn');
});

test('status: the checklist warns about an open admin port, legacy headers, loose file permissions and http alerts', async (t) => {
    const stateFile = path.join(tempDir(t), 'state.db');
    const rig = alertRig({ webhookUrl: 'http://homeassistant.local:8123/hook-path-secret', ntfyUrl: NTFY });
    const R = await startApp(t, {
        alerts: rig.alerter,
        stateFile,
        status: { policy: { kind: 'legacy-headers' }, admin: { port: 3001, host: '0.0.0.0' }, container: false },
    });
    R.app.persistence.start();
    if (process.platform !== 'win32') fs.chmodSync(stateFile, 0o644);
    const page = await statusPage(R);
    // the padlock of the header counts the lines at Check, on every page, and leads to the checklist
    const lines = process.platform === 'win32' ? 3 : 4;
    assert.equal(page.match(/<li class="check-warn"/g)?.length, lines);
    assert.ok(page.includes('<section class="card" id="security" aria-labelledby="checks-title">'));
    for (const where of [
        '/admin/',
        '/admin/services',
        '/admin/keys',
        '/admin/invites',
        '/admin/setup',
        '/admin/activity',
        '/admin/status',
    ]) {
        const lock = padlockOf((await get(R, where).expect(200)).text);
        assert.equal(
            lock,
            `<a class="lock warn" href="/admin/status#security" data-lock="${lines}" aria-label="Security checklist: ${lines} items need attention" title="Security checklist: ${lines} items need attention"><svg[^]*?</svg><span class="lock-count" aria-hidden="true">${lines}</span></a>`.replace(
                '<svg[^]*?</svg>',
                /<svg[^]*?<\/svg>/.exec(lock)?.[0] ?? '',
            ),
            where,
        );
    }
    assert.equal(check(page, 'Admin pages on a loopback or private address'), 'warn');
    assert.match(page, /listen on every network interface \(0\.0\.0\.0\), port 3001: anyone who can reach that port/);
    assert.match(page, /&quot;127\.0\.0\.1:3001:3001&quot;/);
    assert.equal(check(page, 'Policy source is not legacy headers'), 'warn');
    assert.equal(check(page, 'HTTPS for alert destinations'), 'warn');
    // a name on the local network is still plain http: the line says Check
    assert.match(
        page,
        /homeassistant\.local:8123 is reached over plain http, which Nginx Pinhole only accepts for private addresses and local names\./,
    );
    assert.ok(!page.includes('hook-path-secret'));
    if (process.platform !== 'win32') {
        assert.equal(check(page, 'State file permissions are 0600'), 'warn');
        assert.match(page, /The file has permissions 0644\./);
    }
    assert.equal(check(page, 'Admin password length'), 'ok');
    assert.equal(check(page, 'Lockout after wrong guesses'), 'ok');
    assert.match(page, /10 wrong keys, codes or invite links from one address within 10 minutes/);

    // the other answers of the bind check
    const bind = async (host: string) =>
        check(
            await statusPage(await startApp(t, { status: { admin: { port: 3001, host } } })),
            'Admin pages on a loopback or private address',
        );
    assert.equal(await bind(''), 'warn');
    assert.equal(await bind('::'), 'warn');
    assert.equal(await bind('8.8.8.8'), 'warn');
    assert.equal(await bind('127.0.0.1'), 'ok');
    assert.equal(await bind('::1'), 'ok');
    assert.equal(await bind('192.168.1.10'), 'ok');
    assert.equal(await bind('localhost'), 'ok');
    assert.equal(await bind('pinhole.internal'), 'info');
    // what the entry point did not say is not guessed
    const bare = await statusPage(await startApp(t));
    assert.equal(check(bare, 'Admin pages on a loopback or private address'), 'info');
    assert.equal(check(bare, 'Policy source is not legacy headers'), 'info');
    assert.equal(check(bare, 'State file permissions are 0600'), 'info');
    assert.equal(check(bare, 'HTTPS for alert destinations'), 'info');
});

test('status: a password that is too short is flagged without being shown', async (t) => {
    // readSettings refuses such a password; this is the app used on its own
    const app = createApp('crit', LEGACY_HEADERS, 'tooshort');
    assert.ok(app.admin);
    const server = app.admin.server;
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    t.after(() => closeServer(server));
    const page = await clientFor(portOf(server))
        .get('/admin/status')
        .set('authorization', 'Basic ' + Buffer.from('admin:tooshort').toString('base64'))
        .expect(200);
    assert.equal(check(page.text, 'Admin password length'), 'warn');
    assert.ok(!page.text.includes('tooshort'));
});

// ---- the test alert ----

test('test alert: one marked notification per press, through the normal sender, and the page says OK', async (t) => {
    const rig = alertRig();
    const R = await startApp(t, { alerts: rig.alerter, now: () => rig.clock.ms });
    const token = await adminToken(R);

    const reply = await pressTest(R, token, 'webhook').expect(303);
    assert.equal(reply.headers.location, '/admin/status?tested=webhook#alerts-title');
    assert.equal(rig.sent.length, 1, 'only the chosen destination gets the test');
    const [hook] = rig.sent;
    assert.ok(hook);
    assert.equal(hook.destination, 'webhook');
    assert.equal(hook.url, WEBHOOK);
    assert.equal(hook.headers['Content-Type'], 'application/json');
    const document = JSON.parse(hook.body) as Record<string, unknown>;
    assert.deepEqual(Object.keys(document).sort(), ['event', 'message', 'time', 'version']);
    assert.equal(document['version'], 1);
    assert.equal(document['event'], 'test');
    assert.equal(document['time'], new Date(START).toISOString());
    assert.match(
        String(document['message']),
        /^This is a test from the admin panel at \d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.$/,
    );

    await pressTest(R, token, 'ntfy').expect(303);
    assert.equal(rig.sent.length, 2);
    const ntfy = rig.sent[1];
    assert.ok(ntfy);
    assert.equal(ntfy.destination, 'ntfy');
    assert.equal(ntfy.url, NTFY);
    assert.equal(ntfy.headers['Title'], 'Nginx Pinhole: test alert');
    assert.equal(ntfy.headers['Priority'], 'low');
    assert.equal(ntfy.headers['Authorization'], `Bearer ${NTFY_TOKEN}`);
    assert.match(ntfy.body, /^This is a test from the admin panel at \d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.$/);

    const page = await statusPage(R, '?tested=webhook');
    assert.match(page, /<p class="note ok" role="status">Test alert sent to hooks\.example\.com: OK\./);
    assert.ok(!page.includes('Test alert sent to ntfy.example.com:8443'), 'only the destination asked about');
    assert.equal(page.match(/<dt>Latest test<\/dt><dd><span class="badge st-ok">Delivered<\/span>/g)?.length, 2);
    // without the query the results stay, the banner does not
    assert.ok(!(await statusPage(R)).includes('role="status"'));

    const activity = (await get(R, '/admin/activity').expect(200)).text;
    assert.match(
        activity,
        /<span class="badge sv-info">Info<\/span> <span class="what">Test alert sent to hooks\.example\.com: OK</,
    );
    assert.match(activity, /Test alert sent to ntfy\.example\.com:8443: OK/);
    assert.deepEqual(rig.warnings, []);
});

test('test alert: an HTTP error is reported in plain words and recorded as failed', async (t) => {
    const rig = alertRig(ALERTS, () => Promise.reject(new Error('HTTP 503')));
    const R = await startApp(t, { alerts: rig.alerter, now: () => rig.clock.ms });
    const token = await adminToken(R);
    await pressTest(R, token, 'webhook').expect(303);
    const page = await statusPage(R, '?tested=webhook');
    assert.match(
        page,
        /<p class="error" role="status">Test alert sent to hooks\.example\.com: failed\. The destination answered with HTTP status 503\.<\/p>/,
    );
    assert.match(page, /<dt>Latest test<\/dt><dd><span class="badge sv-alert">Failed<\/span>/);
    const activity = (await get(R, '/admin/activity').expect(200)).text;
    assert.match(
        activity,
        /<span class="badge sv-warning">Warning<\/span> <span class="what">Test alert sent to hooks\.example\.com: failed</,
    );
    // the log line names the host, never the rest of the address
    assert.equal(rig.warnings.length, 1);
    assert.match(rig.warnings[0] ?? '', /^Test alert to webhook at https:\/\/hooks\.example\.com failed: HTTP 503$/);
});

test('test alert: a destination that does not answer is a timeout, and the page does not hang', async (t) => {
    // a sender without a timeout of its own: the test send gives up by itself
    const never = alertRig(ALERTS, () => new Promise<void>(() => undefined));
    const R = await startApp(t, { alerts: never.alerter, now: () => never.clock.ms });
    await pressTest(R, await adminToken(R), 'ntfy').expect(303);
    assert.match(
        await statusPage(R, '?tested=ntfy'),
        /Test alert sent to ntfy\.example\.com:8443: failed\. The destination did not answer within 5 seconds \(timeout\)\./,
    );

    // the real transport against a server that accepts and stays silent
    const silent = http.createServer(() => undefined);
    await new Promise<void>((resolve) => silent.listen(0, '127.0.0.1', resolve));
    t.after(() => closeServer(silent));
    const host = `127.0.0.1:${portOf(silent)}`;
    const warnings: string[] = [];
    const alerter = createAlerter(
        { webhookUrl: `http://${host}/${HOOK_PATH}?token=${HOOK_TOKEN}` },
        { now: Date.now, sender: createFetchSender(150), warn: (message) => warnings.push(message) },
    );
    const outcome = await alerter.sendTest('webhook');
    assert.deepEqual(outcome.status === 'sent' ? [outcome.host, outcome.result.ok, outcome.result.error] : [], [
        host,
        false,
        'The destination did not answer within 5 seconds (timeout).',
    ]);
    assert.equal(warnings.length, 1);
    assert.ok(!warnings.join().includes(HOOK_PATH) && !warnings.join().includes(HOOK_TOKEN));
});

test('test alert: the real transport delivers one test document and reports a refused connection', async (t) => {
    const bodies: string[] = [];
    const server = http.createServer((req, res) => {
        let body = '';
        req.setEncoding('utf8');
        req.on('data', (chunk: string) => {
            body += chunk;
        });
        req.on('end', () => {
            bodies.push(body);
            res.statusCode = req.url?.startsWith('/missing') ? 404 : 200;
            res.end();
        });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    t.after(() => closeServer(server));
    const make = (urlPath: string, port = portOf(server)) =>
        createAlerter(
            { webhookUrl: `http://127.0.0.1:${port}${urlPath}` },
            { now: Date.now, sender: fetchSender, warn: () => undefined },
        );

    const good = await make(`/${HOOK_PATH}`).sendTest('webhook');
    assert.ok(good.status === 'sent' && good.result.ok);
    assert.equal(bodies.length, 1);
    assert.equal((JSON.parse(bodies[0] ?? '') as Record<string, unknown>)['event'], 'test');

    const missing = await make(`/missing/${HOOK_PATH}`).sendTest('webhook');
    assert.ok(missing.status === 'sent' && !missing.result.ok);
    assert.equal(missing.result.error, 'The destination answered with HTTP status 404.');

    // a port that nothing listens on: one that was open a moment ago and never used
    const closed = http.createServer();
    await new Promise<void>((resolve) => closed.listen(0, '127.0.0.1', resolve));
    const closedPort = portOf(closed);
    await closeServer(closed);
    const refused = await make(`/${HOOK_PATH}`, closedPort).sendTest('webhook');
    assert.ok(refused.status === 'sent' && !refused.result.ok);
    assert.equal(refused.result.error, 'The connection was refused: nothing is listening at that host and port.');
});

test('explainError: DNS, TLS, redirects and unknown errors, never the text of the error itself', () => {
    const failed = (code: string, message = `something about https://x.example/${HOOK_PATH}`) =>
        new TypeError('fetch failed', { cause: Object.assign(new Error(message), { code }) });
    assert.equal(explainError(failed('ENOTFOUND')), 'The host name could not be found (DNS failure, ENOTFOUND).');
    assert.equal(explainError(failed('EAI_AGAIN')), 'The host name could not be found (DNS failure, EAI_AGAIN).');
    for (const code of ['CERT_HAS_EXPIRED', 'DEPTH_ZERO_SELF_SIGNED_CERT', 'ERR_TLS_CERT_ALTNAME_INVALID']) {
        assert.equal(explainError(failed(code)), `The secure connection could not be made (TLS failure, ${code}).`);
    }
    assert.equal(explainError(failed('UNABLE_TO_VERIFY_LEAF_SIGNATURE')).includes('TLS failure'), true);
    assert.equal(explainError(failed('ECONNRESET')), 'The destination closed the connection (ECONNRESET).');
    assert.equal(explainError(failed('EHOSTUNREACH')), 'The host could not be reached (EHOSTUNREACH).');
    assert.equal(explainError(failed('UND_ERR_CONNECT_TIMEOUT')).includes('(timeout)'), true);
    assert.equal(explainError(failed('E_SOMETHING_NEW')), 'The delivery failed (E_SOMETHING_NEW).');
    assert.equal(
        explainError(new TypeError('fetch failed', { cause: new Error('unexpected redirect') })),
        'The destination answered with a redirect, which is never followed.',
    );
    // a code that is not a plain code, and a message with a secret in it, are not repeated
    for (const error of [
        failed(`/${HOOK_PATH}`),
        new Error(`cannot post to https://hooks.example.com/${HOOK_PATH}?token=${HOOK_TOKEN}`),
        `a string with ${TOPIC}`,
        undefined,
    ]) {
        assert.equal(explainError(error), 'The delivery failed; the log has the details.');
    }
    assert.equal(explainError(new DOMException('aborted', 'TimeoutError')).includes('(timeout)'), true);
});

test('test alert: at most one per destination every 10 seconds', async (t) => {
    const rig = alertRig();
    const R = await startApp(t, { alerts: rig.alerter, now: () => rig.clock.ms });
    const token = await adminToken(R);
    await pressTest(R, token, 'webhook').expect(303);
    rig.clock.ms += TEST_INTERVAL_MS - 1;
    const limited = await pressTest(R, token, 'webhook').expect(303);
    assert.equal(limited.headers.location, '/admin/status?limited=webhook#alerts-title');
    assert.equal(rig.sent.length, 1, 'a second test went out within 10 seconds');
    const page = await statusPage(R, '?limited=webhook');
    assert.match(
        page,
        /<p class="note warn" role="status">No test was sent: one went to hooks\.example\.com less than 10 seconds ago\./,
    );
    // the limit is per destination
    await pressTest(R, token, 'ntfy').expect(303);
    assert.equal(rig.sent.length, 2);
    rig.clock.ms += 1;
    assert.equal(
        (await pressTest(R, token, 'webhook').expect(303)).headers.location,
        '/admin/status?tested=webhook#alerts-title',
    );
    assert.equal(rig.sent.length, 3);
    // only the tests that went out are in the feed
    const activity = (await get(R, '/admin/activity').expect(200)).text;
    assert.equal(activity.match(/Test alert sent to hooks\.example\.com: OK/g)?.length, 2);
    assert.equal(TEST_INTERVAL_MS, 10_000);
});

test('test alert: it is a POST that needs the password and the token, for a destination that exists', async (t) => {
    const rig = alertRig({ webhookUrl: WEBHOOK });
    const R = await startApp(t, { alerts: rig.alerter, now: () => rig.clock.ms });
    const token = await adminToken(R);
    const route = '/admin/status/test-alert';
    await R.admin.post(route).form({ token, destination: 'webhook' }).expect(401);
    await R.admin.get(`${route}?token=${token}&destination=webhook`).set('authorization', ADMIN_AUTH).expect(405);
    await R.admin
        .post(route)
        .set('authorization', ADMIN_AUTH)
        .form({ destination: 'webhook' })
        .expect(403, 'BAD TOKEN');
    await pressTest(R, 'not-the-token', 'webhook').expect(403, 'BAD TOKEN');
    // the token in the query is not enough: it must be in the body
    await R.admin
        .post(`${route}?token=${token}&destination=webhook`)
        .set('authorization', ADMIN_AUTH)
        .expect(403, 'BAD TOKEN');
    await pressTest(R, token, 'ntfy').expect(400, 'NO SUCH DESTINATION');
    await pressTest(R, token, 'email').expect(400, 'NO SUCH DESTINATION');
    await R.post(route).form({ token, destination: 'webhook' }).expect(405);
    assert.equal(rig.sent.length, 0, 'a refused request sent a test');
    assert.ok(!(await get(R, '/admin/activity').expect(200)).text.includes('Test alert'));
    // and with alerts off there is nothing to press and nothing to send to
    const off = await startApp(t);
    await pressTest(off, await adminToken(off), 'webhook').expect(400, 'NO SUCH DESTINATION');

    await pressTest(R, token, 'webhook').expect(303);
    assert.equal(rig.sent.length, 1);
});

test('test alert: normal alerts are sent, limited and logged exactly as before', async (t) => {
    const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
    const rig = alertRig({ webhookUrl: WEBHOOK });
    const R = await startApp(t, {
        alerts: rig.alerter,
        now: () => rig.clock.ms,
        policy: filePolicy({ default: { keys: [{ label: 'Mum', key: MUM_KEY }], keyIsolation: false } }),
    });
    await pressTest(R, await adminToken(R), 'webhook').expect(303);
    // a test does not use up the 30 a minute of the ordinary notifications
    // (logouts here: logins are never held back)
    for (let i = 0; i < MAX_PER_WINDOW + 2; i++) {
        await visit(R, '/verify', `81.2.69.${i + 1}`, `/?${MUM_KEY}`).expect(200);
        await visit(R, '/verify', `81.2.69.${i + 1}`, '/?LOGOUT').expect(403);
    }
    await settle();
    const events = rig.sent.map((request) => (JSON.parse(request.body) as Record<string, unknown>)['event']);
    assert.equal(events.filter((event) => event === 'test').length, 1);
    assert.equal(events.filter((event) => event === 'login').length, MAX_PER_WINDOW + 2);
    assert.equal(events.filter((event) => event === 'logout').length, MAX_PER_WINDOW);
    assert.equal(rig.sent.length, 2 * MAX_PER_WINDOW + 3);

    // a failing delivery is still only logged, and the page shows it as the latest delivery
    const failing = alertRig({ webhookUrl: WEBHOOK }, () => Promise.reject(new Error('HTTP 500')));
    failing.alerter.logout('', 'Mum', IPV4_ONE);
    await settle();
    assert.equal(failing.warnings.length, 1);
    assert.match(
        failing.warnings[0] ?? '',
        /^Alert delivery to webhook at https:\/\/hooks\.example\.com failed: HTTP 500$/,
    );
    const [destination] = failing.alerter.destinations();
    assert.deepEqual(destination, {
        kind: 'webhook',
        origin: 'https://hooks.example.com',
        host: 'hooks.example.com',
        https: true,
        lastDelivery: { at: START, ok: false, error: 'The destination answered with HTTP status 500.' },
    });
});
