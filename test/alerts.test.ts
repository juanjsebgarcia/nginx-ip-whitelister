import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';
import { MAX_FAILURES_PER_WINDOW, createAlerter, fetchSender, readAlertSettings } from '../lib/alerts.ts';
import type { AlertSettings, DeliveryRequest, Sender } from '../lib/alerts.ts';
import { parseRange } from '../lib/cidr.ts';
import { filePolicyProvider, parseConfig } from '../lib/policy.ts';
import { readSettings } from '../lib/settings.ts';
import { parseInterval } from '../lib/time.ts';
import { createTOTP } from '../lib/totp.ts';
import {
    ADMIN_AUTH,
    BAD_KEY,
    IPV4_ONE,
    IPV4_TWO,
    TOTP_SECRET,
    closeServer,
    portOf,
    startApp,
    visit,
} from './helpers.ts';

const MUM_KEY = 'mums-secret-key-0123456789';
const DAVE_KEY = 'daves-tv-secret-9876543210';
const PLAIN_KEY = 'a-plain-key-that-is-long-enough';
const KEYS = [MUM_KEY, DAVE_KEY, PLAIN_KEY];
const WEBHOOK = 'https://hooks.example.com/pinhole?token=hook-secret-1';
const NTFY = 'https://ntfy.example.com/my-secret-topic';
const TOKEN = 'tk_ntfytokensecret';
const ALL_SETTINGS: AlertSettings = { webhookUrl: WEBHOOK, ntfyUrl: NTFY, ntfyToken: TOKEN };

const policy = (extra: Record<string, unknown> = {}) =>
    filePolicyProvider(
        parseConfig(
            JSON.stringify({
                services: {
                    default: {
                        keys: [{ label: 'Mum', key: MUM_KEY }, { label: "Dave's TV", key: DAVE_KEY }, PLAIN_KEY],
                        keyIsolation: false,
                        ...extra,
                    },
                },
            }),
            parseInterval,
            parseRange,
        ).sites,
    );

// A recording sender, a clock the test moves, and a way to wait for the
// microtask that does the sending.
const rig = (settings: AlertSettings | null = ALL_SETTINGS, sender?: Sender) => {
    const sent: DeliveryRequest[] = [];
    const warnings: string[] = [];
    const timers: { fn: () => void; ms: number }[] = [];
    const clock = { ms: Date.UTC(2030, 0, 1) };
    const alerter = createAlerter(settings, {
        now: () => clock.ms,
        sender:
            sender ??
            ((request) => {
                sent.push(request);
                return Promise.resolve();
            }),
        warn: (message) => warnings.push(message),
        schedule: (fn, ms) => timers.push({ fn, ms }),
        countryOf: (ip) => (ip.startsWith('81.2.69.') ? 'GB' : ip.startsWith('8.8.8.') ? 'US' : undefined),
    });
    const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
    const hooks = () =>
        sent.filter((r) => r.destination === 'webhook').map((r) => JSON.parse(r.body) as Record<string, unknown>);
    return { alerter, sent, warnings, timers, clock, settle, hooks };
};

const loginAlert = (ip: string, key = MUM_KEY, label: string | undefined = 'Mum') => ({
    site: '',
    key,
    keyIndex: 0,
    label,
    ip,
    country: '',
    fixedTimeout: 2 * 3600 * 1000,
    slidingTimeout: 5 * 60 * 1000,
});

// ---- settings ----

test('alert settings: off when nothing is set, and valid URLs are accepted', () => {
    assert.equal(readAlertSettings({}), null);
    assert.equal(readAlertSettings({ ALERT_WEBHOOK_URL: ' ', ALERT_NTFY_URL: '' }), null);
    assert.deepEqual(readAlertSettings({ ALERT_WEBHOOK_URL: WEBHOOK, ALERT_NTFY_URL: NTFY, ALERT_NTFY_TOKEN: TOKEN }), {
        webhookUrl: WEBHOOK,
        ntfyUrl: NTFY,
        ntfyToken: TOKEN,
    });
    assert.deepEqual(readAlertSettings({ ALERT_NTFY_URL: NTFY }), { ntfyUrl: NTFY });
});

test('alert settings: http is only accepted for private addresses and local names', () => {
    for (const url of [
        'http://localhost:8080/x',
        'http://webhook:8080/x',
        'http://127.0.0.1/x',
        'http://10.1.2.3/x',
        'http://192.168.1.5:8080/x',
        'http://[::1]:8080/x',
        'http://[fd00::5]/x',
        'http://webhook./x',
        'http://ntfy.local/x',
        'http://homeassistant.local:8123/api/webhook/x',
        'http://nas.lan/x',
        'http://router.home.arpa/x',
        'http://hooks.corp.internal/x',
        'http://a.b.local./x',
    ]) {
        assert.ok(readAlertSettings({ ALERT_WEBHOOK_URL: url }), `refused ${url}`);
        assert.ok(readAlertSettings({ ALERT_NTFY_URL: url }), `refused ${url}`);
    }
    // the scheme and the name are matched whatever their case
    assert.deepEqual(readAlertSettings({ ALERT_NTFY_URL: 'HTTP://NAS.LAN' }), { ntfyUrl: 'http://nas.lan/' });
    for (const url of [
        'http://example.com/x',
        'http://8.8.8.8/x',
        'http://[2606:4700::1]/x',
        // a local suffix counts only as the end of the name, and as whole labels
        'http://evil.local.example.com/x',
        'http://nas.lan.example.com./x',
        'http://foolocal.example/x',
        'http://example.foolocal/x',
        'http://example.xlan/x',
        'http://example.arpa/x',
        'http://home.example.arpa/x',
    ]) {
        assert.throws(
            () => readAlertSettings({ ALERT_WEBHOOK_URL: url }),
            /^Error: ALERT_WEBHOOK_URL must use https:\/\/ \(http:\/\/ is only accepted for private addresses, names without dots, and names ending in \.local, \.lan, \.home\.arpa or \.internal\)\.$/,
            `accepted ${url}`,
        );
        assert.throws(() => readAlertSettings({ ALERT_NTFY_URL: url }), /ALERT_NTFY_URL must use https/);
    }
    // https is accepted for any name
    for (const url of ['https://example.com/x', 'https://evil.local.example.com/x', 'https://nas.lan/x']) {
        assert.deepEqual(readAlertSettings({ ALERT_WEBHOOK_URL: url }), { webhookUrl: url });
    }
});

test('alert settings: malformed values are refused without repeating the URL or token', () => {
    const bad: [Record<string, string>, RegExp][] = [
        [{ ALERT_WEBHOOK_URL: 'not a url' }, /ALERT_WEBHOOK_URL is not a valid URL/],
        [{ ALERT_NTFY_URL: 'ftp://ntfy.example.com/secret-topic' }, /ALERT_NTFY_URL must start with https/],
        [{ ALERT_NTFY_URL: 'https://user:pw@ntfy.example.com/secret-topic' }, /user name or password/],
        [{ ALERT_NTFY_TOKEN: TOKEN }, /ALERT_NTFY_TOKEN is set but ALERT_NTFY_URL is not/],
        [{ ALERT_NTFY_URL: NTFY, ALERT_NTFY_TOKEN: 'two words' }, /printable ASCII/],
    ];
    for (const [env, message] of bad) {
        assert.throws(
            () => readAlertSettings(env),
            (error: Error) => {
                assert.match(error.message, message);
                for (const secret of ['secret-topic', 'pw@', TOKEN, 'two words', 'not a url']) {
                    assert.ok(!error.message.includes(secret), `the message repeats ${secret}`);
                }
                return true;
            },
        );
    }
});

test('alert settings: readSettings refuses to start on a bad URL and passes good ones on', () => {
    const read = () => JSON.stringify({ services: { default: { keys: [PLAIN_KEY] } } });
    const settings = (env: Record<string, string>) =>
        readSettings({ CONFIG_FILE: '/x', ...env }, read, parseInterval, parseRange);
    assert.equal(settings({}).alerts, null);
    assert.equal(settings({ ALERT_NTFY_URL: NTFY }).alerts?.ntfyUrl, NTFY);
    assert.throws(() => settings({ ALERT_WEBHOOK_URL: 'http://example.com/x' }), /ALERT_WEBHOOK_URL/);
});

// ---- the alerter ----

test('alerts off: nothing is sent', async () => {
    const { alerter, sent, settle } = rig(null);
    alerter.login(loginAlert(IPV4_ONE));
    alerter.adminLockout(IPV4_ONE);
    await settle();
    assert.equal(sent.length, 0);
});

test('login: webhook document and ntfy request', async () => {
    const { alerter, sent, hooks, settle } = rig();
    alerter.login({ ...loginAlert('81.2.69.160'), country: 'GB' });
    await settle();
    assert.equal(sent.length, 2);
    assert.deepEqual(hooks()[0], {
        version: 1,
        event: 'login',
        time: '2030-01-01T00:00:00.000Z',
        site: 'default',
        label: 'Mum',
        keyIndex: 0,
        ip: '81.2.69.160',
        network: '81.2.69.0/24',
        country: 'GB',
        newNetwork: false,
        newCountry: false,
        firstUseSinceStart: true,
        fixedExpiresAt: '2030-01-01T02:00:00.000Z',
        slidingExpiresAt: '2030-01-01T00:05:00.000Z',
    });
    const ntfy = sent.find((r) => r.destination === 'ntfy');
    assert.ok(ntfy);
    assert.equal(ntfy.url, NTFY);
    assert.ok(ntfy.body.startsWith('Mum logged in on default from 81.2.69.160 (GB)\n'), ntfy.body);
    assert.equal(ntfy.headers['Title'], 'Nginx Pinhole: login');
    assert.equal(ntfy.headers['Priority'], 'default');
    assert.equal(ntfy.headers['Tags'], 'key');
    assert.equal(ntfy.headers['Authorization'], `Bearer ${TOKEN}`);
    const hook = sent.find((r) => r.destination === 'webhook');
    assert.equal(hook?.headers['Authorization'], undefined, 'the ntfy token is not sent to the webhook');
    assert.equal(hook?.headers['Content-Type'], 'application/json');
});

test('login: an unlabelled key is called "key #N", and the country is looked up when the policy did not', async () => {
    const { alerter, hooks, settle } = rig({ webhookUrl: WEBHOOK });
    alerter.login({ ...loginAlert('81.2.69.160', PLAIN_KEY), label: undefined, keyIndex: 2 });
    alerter.login({ ...loginAlert('192.168.1.7', PLAIN_KEY), label: undefined, keyIndex: 2 });
    await settle();
    assert.equal(hooks()[0]?.['label'], 'key #2');
    assert.equal(hooks()[0]?.['country'], 'GB');
    assert.equal(hooks()[1]?.['country'], null, 'private addresses have no country');
});

test('new network and new country are flagged on the one login notification, per key', async () => {
    const { alerter, sent, hooks, settle } = rig();
    alerter.login(loginAlert('81.2.69.160')); // first use since start: nothing to compare with
    alerter.login(loginAlert('81.2.69.200')); // same /24
    alerter.login(loginAlert('81.2.70.5')); // new /24, no country found
    alerter.login(loginAlert('8.8.8.8')); // new network and new country
    alerter.login(loginAlert('81.2.69.77', DAVE_KEY, "Dave's TV")); // another key has its own memory
    await settle();
    assert.deepEqual(
        hooks().map((h) => [h['newNetwork'], h['newCountry']]),
        [
            [false, false],
            [false, false],
            [true, false],
            [true, true],
            [false, false],
        ],
    );
    assert.equal(hooks().length, 5, 'one notification per login');
    const ntfy = sent.filter((r) => r.destination === 'ntfy');
    assert.equal(ntfy[2]?.headers['Priority'], 'high');
    assert.equal(ntfy[2].headers['Tags'], 'key,warning');
    assert.ok(ntfy[2].body.includes('new network'), ntfy[2].body);
    assert.ok(ntfy[3]?.body.includes('new country'), ntfy[3]?.body);
    assert.equal(ntfy[0]?.headers['Priority'], 'default');
});

test('IPv6 is compared by /64', async () => {
    const { alerter, hooks, settle } = rig({ webhookUrl: WEBHOOK });
    alerter.login(loginAlert('2001:db8:1:2::1'));
    alerter.login(loginAlert('2001:db8:1:2:ffff::9'));
    alerter.login(loginAlert('2001:db8:1:3::1'));
    await settle();
    assert.deepEqual(
        hooks().map((h) => h['newNetwork']),
        [false, false, true],
    );
    assert.equal(hooks()[0]?.['network'], '2001:db8:1:2::/64');
});

test('the seen-before memory is bounded', async () => {
    const { alerter, hooks, clock, settle } = rig({ webhookUrl: WEBHOOK });
    // 70 networks for one key: the oldest are forgotten, so memory does not grow
    for (let i = 0; i < 70; i++) {
        alerter.login(loginAlert(`9.${i}.0.1`));
        await settle();
        clock.ms += 61 * 1000; // stay under the rate limit
    }
    alerter.login(loginAlert('9.0.0.1')); // forgotten, so new again
    alerter.login(loginAlert('9.69.0.1')); // recent, so known
    await settle();
    const last = hooks().slice(-2);
    assert.equal(last[0]?.['newNetwork'], true);
    assert.equal(last[1]?.['newNetwork'], false);
});

test('failures: one alert when an IP reaches 10 within the window, not one per failure', async () => {
    const { alerter, hooks, clock, settle } = rig({ webhookUrl: WEBHOOK });
    for (let i = 0; i < 9; i++) alerter.failure(IPV4_ONE, '');
    await settle();
    assert.equal(hooks().length, 0);
    for (let i = 0; i < 15; i++) alerter.failure(IPV4_ONE, '');
    await settle();
    assert.equal(hooks().length, 1);
    assert.deepEqual(hooks()[0], {
        version: 1,
        event: 'failures',
        time: '2030-01-01T00:00:00.000Z',
        site: 'default',
        ip: IPV4_ONE,
        network: IPV4_ONE,
        attempts: 10,
        windowSeconds: 600,
    });
    // another IP is counted separately
    for (let i = 0; i < 10; i++) alerter.failure(IPV4_TWO, '');
    // after the window the same IP can raise a new alert
    clock.ms += 10 * 60 * 1000 + 1;
    for (let i = 0; i < 10; i++) alerter.failure(IPV4_ONE, '');
    await settle();
    assert.equal(hooks().length, 3);
});

test('failures: an IPv6 address is counted with its /64', async () => {
    const { alerter, hooks, settle } = rig({ webhookUrl: WEBHOOK });
    for (let i = 0; i < 10; i++) alerter.failure(`2001:db8:5:6:${i}::1`, '');
    await settle();
    assert.equal(hooks().length, 1);
    assert.equal(hooks()[0]?.['network'], '2001:db8:5:6::/64');
});

test('logout and admin lockout documents', async () => {
    const { alerter, sent, hooks, settle } = rig();
    alerter.logout('', "Dave's TV", IPV4_ONE);
    alerter.adminLockout(IPV4_TWO);
    await settle();
    const [logout, lockout] = hooks();
    assert.deepEqual(logout, {
        version: 1,
        event: 'logout',
        time: '2030-01-01T00:00:00.000Z',
        site: 'default',
        label: "Dave's TV",
        ip: IPV4_ONE,
    });
    assert.equal(lockout?.['event'], 'admin_lockout');
    assert.equal(lockout['ip'], IPV4_TWO);
    const ntfy = sent.filter((r) => r.destination === 'ntfy');
    assert.equal(ntfy[0]?.headers['Priority'], 'low');
    assert.equal(ntfy[1]?.headers['Priority'], 'high');
});

test('rate limit: 30 per minute per destination, then one summary when the window rolls over', async () => {
    const { alerter, sent, hooks, timers, clock, settle } = rig({ webhookUrl: WEBHOOK, ntfyUrl: NTFY });
    for (let i = 0; i < 100; i++) alerter.logout('', 'Mum', IPV4_ONE);
    await settle();
    assert.equal(sent.filter((r) => r.destination === 'webhook').length, 30);
    assert.equal(sent.filter((r) => r.destination === 'ntfy').length, 30);
    assert.equal(timers.length, 2, 'one summary timer per destination');
    // the timer fires after the window: the summary goes out without another event
    clock.ms += 60 * 1000 + 5;
    for (const timer of timers) timer.fn();
    const summary = hooks().at(-1);
    assert.equal(summary?.['event'], 'suppressed');
    assert.equal(summary['suppressed'], 70);
    assert.equal(hooks().length, 31);
    const ntfy = sent.filter((r) => r.destination === 'ntfy').at(-1);
    assert.ok(ntfy?.body.startsWith('70 further events'), ntfy?.body);
    // the new window works normally and counts the summary as one of its 30
    for (let i = 0; i < 40; i++) alerter.logout('', 'Mum', IPV4_ONE);
    await settle();
    assert.equal(hooks().length, 31 + 29);
});

test('rate limit: the summary also goes out with the first event after the window', async () => {
    const { alerter, hooks, clock, settle } = rig({ webhookUrl: WEBHOOK });
    for (let i = 0; i < 35; i++) alerter.logout('', 'Mum', IPV4_ONE);
    await settle();
    clock.ms += 61 * 1000;
    alerter.logout('', 'Mum', IPV4_TWO);
    await settle();
    const events = hooks().map((h) => h['event']);
    assert.equal(events.length, 32);
    assert.equal(events[30], 'suppressed');
    assert.equal(hooks()[30]?.['suppressed'], 5);
});

test('priorities: logins, invite use and admin lockouts are never held back by a flood', async () => {
    const { alerter, hooks, settle } = rig({ webhookUrl: WEBHOOK });
    // the ordinary allowance is used up first
    for (let i = 0; i < 40; i++) alerter.logout('', 'Mum', IPV4_ONE);
    for (let i = 0; i < 50; i++) alerter.login(loginAlert(`81.2.69.${i + 1}`));
    alerter.inviteRedeemed({ site: '', label: 'Guest', ip: IPV4_TWO, country: '', accessEndsAt: Date.UTC(2030, 0, 2) });
    alerter.inviteReuse({ site: '', label: 'Guest', boundIp: IPV4_TWO, ip: IPV4_ONE, country: '' });
    alerter.adminLockout(IPV4_ONE);
    await settle();
    const count = (event: string) => hooks().filter((h) => h['event'] === event).length;
    assert.equal(count('logout'), 30);
    assert.equal(count('login'), 50);
    assert.equal(count('invite_redeemed'), 1);
    assert.equal(count('invite_reuse'), 1);
    assert.equal(count('admin_lockout'), 1);
});

test('priorities: failed-attempt alerts have an allowance of their own, and do not use up the ordinary one', async () => {
    const { alerter, hooks, timers, clock, settle } = rig({ webhookUrl: WEBHOOK });
    // 15 addresses reach the limit: 15 `failures` alerts, 10 of them sent
    for (let n = 0; n < 15; n++) for (let i = 0; i < 10; i++) alerter.failure(`198.51.100.${n + 1}`, '');
    for (let i = 0; i < 30; i++) alerter.logout('', 'Mum', IPV4_ONE);
    await settle();
    const count = (event: string) => hooks().filter((h) => h['event'] === event).length;
    assert.equal(count('failures'), MAX_FAILURES_PER_WINDOW);
    assert.equal(count('logout'), 30);
    // the summary says how many of the held-back ones were failures
    clock.ms += 61 * 1000;
    for (const timer of timers) timer.fn();
    const summary = hooks().at(-1);
    assert.equal(summary?.['event'], 'suppressed');
    assert.equal(summary['suppressed'], 5);
    assert.equal(summary['failures'], 5);
});

test('no key in any request', async () => {
    const { alerter, sent, settle } = rig();
    alerter.login(loginAlert('81.2.69.160', MUM_KEY, 'Mum'));
    alerter.login(loginAlert('81.2.70.1', DAVE_KEY, "Dave's TV"));
    alerter.login({ ...loginAlert('81.2.70.2', PLAIN_KEY), label: undefined, keyIndex: 2 });
    for (let i = 0; i < 10; i++) alerter.failure(IPV4_ONE, '');
    alerter.logout('', 'Mum', IPV4_ONE);
    await settle();
    assert.ok(sent.length >= 10);
    for (const request of sent) {
        const text = JSON.stringify([request.headers, request.body]);
        for (const key of KEYS) assert.ok(!text.includes(key), `a key is in a ${request.destination} request`);
        if (request.destination === 'webhook') assert.ok(!text.includes(TOKEN));
    }
});

test('fire and forget: a sender that never resolves or throws holds nothing up', async () => {
    const never: Sender = () => new Promise(() => undefined);
    const throwing: Sender = () => {
        throw new Error('sender blew up');
    };
    for (const sender of [never, throwing]) {
        const { alerter, warnings, settle } = rig({ webhookUrl: WEBHOOK }, sender);
        const before = Date.now();
        alerter.login(loginAlert(IPV4_ONE));
        assert.ok(Date.now() - before < 50, 'login() returned at once');
        await settle();
        if (sender === throwing) assert.equal(warnings.length, 1);
    }
});

test('delivery errors are logged at most once a minute per destination, without the URL or token', async () => {
    const failing: Sender = (request) =>
        Promise.reject(new Error(`boom ${request.url} Bearer ${TOKEN} ${request.headers['Authorization'] ?? ''}`));
    const { alerter, warnings, clock, settle } = rig(ALL_SETTINGS, failing);
    for (let i = 0; i < 10; i++) alerter.logout('', 'Mum', IPV4_ONE);
    await settle();
    assert.equal(warnings.length, 2, 'one line for the webhook, one for ntfy');
    for (const line of warnings) {
        for (const secret of [WEBHOOK, NTFY, TOKEN, 'my-secret-topic', 'hook-secret-1']) {
            assert.ok(!line.includes(secret), `the log line shows ${secret}: ${line}`);
        }
    }
    assert.ok(warnings[0]?.includes('https://hooks.example.com'), 'the host is shown');
    clock.ms += 61 * 1000;
    alerter.logout('', 'Mum', IPV4_ONE);
    await settle();
    assert.equal(warnings.length, 4);
    assert.ok(warnings[2]?.includes('9 more failures'), warnings[2]);
});

// ---- the real transport, against a local server ----

test('fetchSender: posts the body and headers, rejects on an error status and never follows a redirect', async (t) => {
    const received: {
        method: string | undefined;
        url: string | undefined;
        headers: Record<string, unknown>;
        body: string;
    }[] = [];
    const server = http.createServer((req, res) => {
        let body = '';
        req.setEncoding('utf8');
        req.on('data', (chunk: string) => {
            body += chunk;
        });
        req.on('end', () => {
            received.push({ method: req.method, url: req.url, headers: req.headers, body });
            if (req.url === '/redirect') res.writeHead(302, { Location: '/ok' });
            else res.statusCode = req.url === '/fail' ? 500 : 200;
            res.end();
        });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    t.after(() => closeServer(server));
    const base = `http://127.0.0.1:${portOf(server)}`;
    const request = (path: string): DeliveryRequest => ({
        destination: 'ntfy',
        url: base + path,
        headers: { Title: 'Nginx Pinhole: login', Authorization: 'Bearer abc' },
        body: 'Mum logged in',
    });

    await fetchSender(request('/ok'));
    assert.equal(received[0]?.method, 'POST');
    assert.equal(received[0].body, 'Mum logged in');
    assert.equal(received[0].headers['title'], 'Nginx Pinhole: login');
    assert.equal(received[0].headers['authorization'], 'Bearer abc');
    await assert.rejects(fetchSender(request('/fail')), /HTTP 500/);
    await assert.rejects(fetchSender(request('/redirect')));
    assert.equal(received.length, 3, 'the redirect target was not requested');
});

// ---- wired into the app ----

const appRig = async (t: Parameters<typeof startApp>[0], extra: Record<string, unknown> = {}) => {
    const r = rig();
    const R = await startApp(t, { policy: policy(extra), alerts: r.alerter });
    return { R, ...r };
};

test('app: a login sends one login alert; later requests, health checks and test endpoints send nothing', async (t) => {
    const { R, hooks, sent, settle } = await appRig(t);
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    await visit(R, '/verify', IPV4_ONE, '/page').expect(200);
    await visit(R, '/verify', IPV4_ONE, '/page').expect(200);
    await R.get('/healthz').expect(200);
    await R.get('/approve').expect(200);
    await R.get('/reject').expect(403);
    await visit(R, '/verify', IPV4_TWO, '/').expect(403); // a plain visit without a key
    await settle();
    assert.equal(hooks().length, 1);
    assert.equal(hooks()[0]?.['event'], 'login');
    assert.equal(hooks()[0]?.['label'], 'Mum');
    assert.equal(hooks()[0]?.['ip'], IPV4_ONE);
    assert.equal(hooks()[0]?.['keyIndex'], 0);
    for (const request of sent) for (const key of KEYS) assert.ok(!JSON.stringify(request).includes(key));
});

test('app: an unlabelled key is reported as key #N', async (t) => {
    const { R, hooks, settle } = await appRig(t);
    await visit(R, '/verify', IPV4_ONE, `/?${PLAIN_KEY}`).expect(200);
    await settle();
    assert.equal(hooks()[0]?.['label'], 'key #2');
});

test('app: the response does not wait for a sender that never answers', async (t) => {
    const never: Sender = () => new Promise(() => undefined);
    const alerter = createAlerter(ALL_SETTINGS, { now: Date.now, sender: never });
    const R = await startApp(t, { policy: policy(), alerts: alerter });
    const started = Date.now();
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    await visit(R, '/verify', IPV4_TWO, `/?${MUM_KEY}`).expect(200);
    assert.ok(Date.now() - started < 1000, 'verify answered without waiting for delivery');
});

test('app: ten wrong keys raise one failures alert; a plain visit is not an attempt', async (t) => {
    const { R, hooks, settle } = await appRig(t);
    for (let i = 0; i < 12; i++) await visit(R, '/verify', IPV4_TWO, '/').expect(403);
    for (let i = 0; i < 9; i++) await visit(R, '/verify', IPV4_TWO, `/?${BAD_KEY}`).expect(403);
    await settle();
    assert.equal(hooks().length, 0);
    for (let i = 0; i < 4; i++) await visit(R, '/verify', IPV4_TWO, `/?${BAD_KEY}`).expect(403);
    await settle();
    assert.equal(hooks().length, 1);
    assert.equal(hooks()[0]?.['event'], 'failures');
    assert.equal(hooks()[0]?.['ip'], IPV4_TWO);
    assert.ok(!JSON.stringify(hooks()).includes(BAD_KEY), 'the wrong key is not repeated');
});

test('app: wrong TOTP codes count as failures too', async (t) => {
    const r = rig({ webhookUrl: WEBHOOK });
    const R = await startApp(t, { policy: policy({ totp: [TOTP_SECRET] }), alerts: r.alerter });
    const real = createTOTP(TOTP_SECRET);
    const wrong = real === '000000' ? '000001' : '000000';
    for (let i = 0; i < 10; i++) await visit(R, '/verify', IPV4_TWO, `/?${MUM_KEY}:${wrong}`).expect(403);
    await r.settle();
    assert.deepEqual(
        r.hooks().map((h) => h['event']),
        ['failures'],
    );
});

test('app: logout alerts only when it removed an entry', async (t) => {
    const { R, hooks, settle } = await appRig(t);
    await visit(R, '/verify', IPV4_TWO, '/?LOGOUT').expect(403); // nothing to remove
    await visit(R, '/verify', IPV4_ONE, `/?${DAVE_KEY}`).expect(200);
    await visit(R, '/verify', IPV4_ONE, '/?LOGOUT').expect(403);
    await settle();
    assert.deepEqual(
        hooks().map((h) => [h['event'], h['label']]),
        [
            ['login', "Dave's TV"],
            ['logout', "Dave's TV"],
        ],
    );
});

test('app: the admin lockout raises one alert', async (t) => {
    const { R, hooks, settle } = await appRig(t);
    const wrong = 'Basic ' + Buffer.from('admin:wrong-password-here').toString('base64');
    for (let i = 0; i < 9; i++) await R.admin.get('/admin/').set('authorization', wrong).expect(401);
    await settle();
    assert.equal(hooks().length, 0);
    await R.admin.get('/admin/').set('authorization', wrong).expect(401);
    // the right password is never refused
    await R.admin.get('/admin/').set('authorization', ADMIN_AUTH).expect(200);
    await settle();
    assert.deepEqual(
        hooks().map((h) => h['event']),
        ['admin_lockout'],
    );
});

// ---- key expiry ----

test('login: fixedExpiresAt is capped at the key expiry, which is reported as keyExpiresAt', async () => {
    const { alerter, sent, hooks, clock, settle } = rig();
    const keyExpiresAt = clock.ms + 30 * 60 * 1000; // sooner than the 2h fixed timeout
    alerter.login({ ...loginAlert('81.2.69.160'), keyExpiresAt });
    alerter.login({ ...loginAlert('81.2.69.161', DAVE_KEY, "Dave's TV"), keyExpiresAt: clock.ms + 3 * 3600 * 1000 });
    alerter.login({ ...loginAlert('81.2.69.162', PLAIN_KEY), keyExpiresAt: clock.ms + 30 * 24 * 3600 * 1000 });
    alerter.login(loginAlert('81.2.69.163', 'another-key-of-no-expiry-0000'));
    await settle();
    const [capped, later, far, none] = hooks();
    assert.ok(capped && later && far && none);
    assert.equal(capped['fixedExpiresAt'], '2030-01-01T00:30:00.000Z');
    assert.equal(capped['keyExpiresAt'], '2030-01-01T00:30:00.000Z');
    assert.equal(later['fixedExpiresAt'], '2030-01-01T02:00:00.000Z', 'a later key expiry does not extend the entry');
    assert.equal(later['keyExpiresAt'], '2030-01-01T03:00:00.000Z');
    assert.equal(far['keyExpiresAt'], '2030-01-31T00:00:00.000Z');
    assert.ok(!('keyExpiresAt' in none), 'no keyExpiresAt for a key without expiry');
    const [n0, n1, n2, n3] = sent.filter((r) => r.destination === 'ntfy');
    assert.ok(n0 && n1 && n2 && n3);
    assert.ok(n0.body.includes('Access ends 30m after login'), n0.body);
    assert.ok(n0.body.includes('This key expires in 30m'), n0.body);
    assert.ok(n1.body.includes('This key expires in 3h'), n1.body);
    assert.ok(!n2.body.includes('expires'), 'a key more than 7 days away is not mentioned');
    assert.ok(!n3.body.includes('expires'));
});

test('app: a login with an expiring key reports its expiry', async (t) => {
    const r = rig({ webhookUrl: WEBHOOK });
    const expires = new Date(r.clock.ms + 60 * 60 * 1000).toISOString();
    const keys = [{ label: 'Mum', key: MUM_KEY, expires }, PLAIN_KEY];
    const provider = filePolicyProvider(
        parseConfig(JSON.stringify({ services: { default: { keys } } }), parseInterval, parseRange).sites,
    );
    const R = await startApp(t, { policy: provider, alerts: r.alerter, now: () => r.clock.ms });
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    await visit(R, '/verify', IPV4_TWO, `/?${PLAIN_KEY}`).expect(200);
    await r.settle();
    assert.equal(r.hooks()[0]?.['keyExpiresAt'], expires);
    assert.equal(r.hooks()[0]?.['fixedExpiresAt'], expires);
    assert.ok(!('keyExpiresAt' in (r.hooks()[1] ?? {})));
});
