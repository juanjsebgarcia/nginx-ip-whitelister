// End-to-end tests: visitors talk to a real nginx configured as the README
// documents, which asks Nginx Pinhole's Docker image whether to let them through. Start
// the stack and run these with `npm run test:e2e`.
//
// One file on purpose: tests inside a file run one after another, and the last
// ones (logs, admin page, Nginx Pinhole down) rely on everything before them having run.
// Every test uses its own visitor addresses and its own keys, so the earlier
// ones do not influence each other.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { before, test } from 'node:test';
import { createTOTP } from '../lib/totp.ts';
import { PUBLISHED_PORT, compose, containerOf, inVisitor, run } from './stack.ts';

const config = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'pinhole.e2e.json'), 'utf8')) as {
    services: Record<string, { keys: (string | { label?: string; key: string })[]; totp?: string[] }>;
};
const allKeys = Object.values(config.services).flatMap((site) =>
    site.keys.map((key) => (typeof key === 'string' ? key : key.key)),
);
const ADMIN_PASSWORD = 'e2e-admin-password-not-a-secret';
const BACKEND = 'BACKEND';
const SUBNET = '172.29.250';

const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
        setTimeout(resolve, ms);
    });

// ---- visitors ----

// Private addresses on the shared subnet, one fresh one per use.
let nextHost = 100;
const freshIp = (): string => `${SUBNET}.${nextHost++}`;
const EXCLUDED_IP = `${SUBNET}.241`; // inside ipExclude of exclsite (172.29.250.240/28)
// Public-looking addresses with known countries in the bundled database.
const GB_IPS = ['81.2.69.142', '81.2.69.144', '2.125.160.216'];
const US_IP = '8.8.8.8';
const AU_IP = '1.1.1.1';

// addresses that were whitelisted at some point (for the admin page check)
const loggedIn = new Set<string>();

before(async () => {
    const addresses = [
        ...Array.from({ length: 70 }, (_, i) => `${SUBNET}.${100 + i}/24`),
        `${EXCLUDED_IP}/24`,
        ...[...GB_IPS, US_IP, AU_IP].map((ip) => `${ip}/32`),
    ];
    for (const address of addresses) {
        const added = await inVisitor(['ip', 'addr', 'add', address, 'dev', 'eth0'], 'root');
        assert.equal(added.code, 0, `adding ${address}: ${added.stderr}`);
    }
});

interface Visit {
    from: string;
    site: string;
    path?: string;
    headers?: Record<string, string>;
    timeoutSeconds?: number;
}
interface Seen {
    status: number; // 0 when the connection failed
    body: string;
}

// One request to nginx from the given source address.
const visit = async ({ from, site, path: urlPath = '/', headers = {}, timeoutSeconds = 15 }: Visit): Promise<Seen> => {
    const args = [
        'curl',
        '-sS',
        '--max-time',
        String(timeoutSeconds),
        '--path-as-is',
        '--interface',
        from,
        '-o',
        '-',
        '-w',
        '\n%{http_code}',
    ];
    args.push('-H', `Host: ${site}.e2e`);
    for (const [name, value] of Object.entries(headers)) args.push('-H', `${name}: ${value}`);
    args.push(`http://nginx${urlPath}`);
    const result = await inVisitor(args);
    const cut = result.stdout.lastIndexOf('\n');
    return { status: Number(result.stdout.slice(cut + 1)) || 0, body: result.stdout.slice(0, Math.max(cut, 0)) };
};

const allowed = (seen: Seen, site: string, message?: string) => {
    assert.equal(seen.status, 200, message ?? `expected the backend, got ${seen.status} ${seen.body}`);
    assert.equal(seen.body, `${BACKEND} ${site}\n`);
};
const refused = (seen: Seen, message?: string) => {
    assert.ok(seen.status !== 200, message ?? 'expected a refusal but got a 200');
    assert.ok(!seen.body.includes(BACKEND), message ?? 'the backend body was returned');
};

// Logs in with a key from the visitor's address; remembers who got in.
const login = async (from: string, site: string, key: string, extra: Partial<Visit> = {}): Promise<Seen> => {
    const seen = await visit({ from, site, path: `/?${key}`, ...extra });
    // entries on the short site expire within seconds, so they are not tracked
    if (seen.status === 200 && site !== 'short') loggedIn.add(from);
    return seen;
};
const keyless = (from: string, site: string, extra: Partial<Visit> = {}) => visit({ from, site, ...extra });

// ---- scenarios ----

test('a visitor with no key is refused and never sees the backend', async () => {
    const seen = await keyless(freshIp(), 'jellyfin');
    assert.equal(seen.status, 403);
    refused(seen);
});

test('the right key lets a visitor in, and the same visitor stays in; others do not', async () => {
    const [visitor, other] = [freshIp(), freshIp()];
    allowed(await login(visitor, 'jellyfin', 'jellyfin-key-basic-0000000001'), 'jellyfin');
    allowed(await keyless(visitor, 'jellyfin'), 'jellyfin');
    const stranger = await keyless(other, 'jellyfin');
    assert.equal(stranger.status, 403);
    refused(stranger);
});

test('a wrong key is refused', async () => {
    refused(await login(freshIp(), 'jellyfin', 'not-a-real-key-at-all'));
});

test('a key whose expiry date has passed is refused', async () => {
    const visitor = freshIp();
    refused(await login(visitor, 'default', 'default-key-expired-0000000004'));
    refused(await keyless(visitor, 'default'));
});

test('logging out removes the visitor', async () => {
    const visitor = freshIp();
    allowed(await login(visitor, 'jellyfin', 'jellyfin-key-logout-000000002'), 'jellyfin');
    allowed(await keyless(visitor, 'jellyfin'), 'jellyfin');
    refused(await visit({ from: visitor, site: 'jellyfin', path: '/?LOGOUT' }));
    loggedIn.delete(visitor);
    refused(await keyless(visitor, 'jellyfin'));
});

test('alerts: a login sends exactly one webhook with the label and never the key', async () => {
    const visitor = freshIp();
    const key = 'jellyfin-key-alerts-000000008';
    allowed(await login(visitor, 'jellyfin', key), 'jellyfin');
    allowed(await keyless(visitor, 'jellyfin'), 'jellyfin');
    // delivery is asynchronous: wait for the alert, then a little longer in
    // case a second one follows
    const fetchAlerts = async () => (await inVisitor(['curl', '-sS', 'http://webhook:8080/received'])).stdout;
    const forVisitor = (raw: string) =>
        (JSON.parse(raw) as Record<string, unknown>[]).filter((alert) => alert['ip'] === visitor);
    for (let attempt = 0; attempt < 20 && forVisitor(await fetchAlerts()).length === 0; attempt++) await sleep(250);
    await sleep(500);
    const raw = await fetchAlerts();
    const mine = forVisitor(raw);
    assert.equal(mine.length, 1, `expected one alert for ${visitor}: ${raw}`);
    const [alert] = mine;
    assert.ok(alert);
    assert.equal(alert['event'], 'login');
    assert.equal(alert['label'], 'Mum');
    assert.equal(alert['site'], 'jellyfin');
    assert.equal(alert['version'], 1);
    for (const secret of allKeys) assert.ok(!raw.includes(secret), `the key ${secret} was sent in an alert`);
});

test('sites are separate: a visitor whitelisted on one is refused on the other', async () => {
    const visitor = freshIp();
    allowed(await login(visitor, 'jellyfin', 'jellyfin-key-sites-0000000006'), 'jellyfin');
    refused(await keyless(visitor, 'default'));
});

// A key of one site, tried on another site.
const CROSS_SITE_KEY = 'jellyfin-key-cross-site-000007';

test('a key of one site does not open another site', async () => {
    refused(await login(freshIp(), 'default', CROSS_SITE_KEY));
});

test('policy headers sent by a visitor change nothing', async () => {
    // an exclusion of the whole internet
    refused(await keyless(freshIp(), 'default', { headers: { 'x-nipw-ip-exclude': '0.0.0.0/0' } }));
    refused(await keyless(freshIp(), 'default', { headers: { 'X-NIPW-IP-EXCLUDE': '0.0.0.0/0' } }));

    // a key of the visitor's own choosing
    refused(await login(freshIp(), 'default', 'mine', { headers: { 'x-nipw-key': 'mine' } }));

    // key isolation switched off: a second address still cannot share a key
    const [first, second] = [freshIp(), freshIp()];
    allowed(await login(first, 'jellyfin', 'jellyfin-key-headers-00000004'), 'jellyfin');
    refused(
        await login(second, 'jellyfin', 'jellyfin-key-headers-00000004', {
            headers: { 'x-nipw-key-isolation': 'disabled' },
        }),
    );

    // a longer timeout: the short site still lets the entry expire
    const timed = freshIp();
    allowed(
        await login(timed, 'short', 'short-key-headers-0000000002', {
            headers: { 'x-nipw-fixed-timeout': '9999d', 'x-nipw-sliding-timeout': '9999d' },
        }),
        'short',
    );
    await sleep(4500);
    refused(await keyless(timed, 'short', { headers: { 'x-nipw-fixed-timeout': '9999d' } }));
});

test('a spoofed X-Forwarded-For is replaced by nginx; the real address is what gets whitelisted', async () => {
    const [real, other] = [freshIp(), freshIp()];
    const spoof = { 'X-Forwarded-For': '1.2.3.4' };
    allowed(await login(real, 'jellyfin', 'jellyfin-key-spoofxff-0000003', { headers: spoof }), 'jellyfin');
    // the real address is in, with or without the spoofed header
    allowed(await keyless(real, 'jellyfin'), 'jellyfin');
    allowed(await keyless(real, 'jellyfin', { headers: { 'X-Forwarded-For': '9.9.9.9' } }), 'jellyfin');
    // a different visitor claiming to be the spoofed address is not let in ...
    refused(await keyless(other, 'jellyfin', { headers: spoof }));
    // ... and neither is one claiming to be the real, whitelisted address
    refused(await keyless(other, 'jellyfin', { headers: { 'X-Forwarded-For': real } }));
});

test('the $proxy_add_x_forwarded_for mistake is refused when the visitor sends an X-Forwarded-For', async () => {
    const visitor = freshIp();
    const key = 'xffsite-key-00000000000000001';
    for (const header of ['1.2.3.4', visitor, '1.2.3.4, 5.6.7.8']) {
        refused(await login(visitor, 'xffsite', key, { headers: { 'X-Forwarded-For': header } }));
    }
    refused(await keyless(visitor, 'xffsite', { headers: { 'X-Forwarded-For': '1.2.3.4' } }));
});

// Refusal happens only for requests that carry an X-Forwarded-For of their own
// (as the README says): without one nginx sends just the visitor's address,
// which is exactly one valid IP, so Nginx Pinhole cannot tell it from the documented
// setup and (rightly) accepts it. Nothing the visitor sends can get it past
// Nginx Pinhole with a chosen address.
test('the $proxy_add_x_forwarded_for site works for a visitor who sends no X-Forwarded-For', async () => {
    allowed(await login(freshIp(), 'xffsite', 'xffsite-key-00000000000000001'), 'xffsite');
});

test('key isolation: one key, one address at a time, until the first one times out', async () => {
    const [first, second] = [freshIp(), freshIp()];
    const key = 'short-key-isolate-0000000001';
    allowed(await login(first, 'short', key), 'short');
    refused(await login(second, 'short', key));
    await sleep(4500); // sliding timeout of the short site is 3 seconds
    refused(await keyless(first, 'short'));
    allowed(await login(second, 'short', key), 'short');
});

test('an entry on the short site expires after its sliding timeout', async () => {
    const visitor = freshIp();
    allowed(await login(visitor, 'short', 'short-key-expire-00000000003'), 'short');
    await sleep(1500);
    allowed(await keyless(visitor, 'short'), 'short'); // renews the entry
    await sleep(4500);
    refused(await keyless(visitor, 'short'));
});

test('TOTP: the key alone is refused, key and code let in, later requests need no code', async () => {
    const [visitor, other] = [freshIp(), freshIp()];
    const secret = config.services['totpsite']?.totp?.[0];
    assert.ok(secret);
    const key = 'totpsite-key-0000000000000001';
    refused(await login(visitor, 'totpsite', key));
    refused(await login(visitor, 'totpsite', `${key}:${wrongCode(secret)}`));
    // keep clear of a 30 second step boundary so the code is still valid on arrival
    const intoStep = Date.now() % 30_000;
    if (intoStep > 27_000) await sleep(30_000 - intoStep + 500);
    allowed(await login(visitor, 'totpsite', `${key}:${createTOTP(secret)}`), 'totpsite');
    allowed(await keyless(visitor, 'totpsite'), 'totpsite');
    refused(await keyless(other, 'totpsite'));
});

const wrongCode = (secret: string): string => (createTOTP(secret) === '123456' ? '654321' : '123456');

test('geo: a country that is not allowed is refused even with the key; an allowed one passes', async () => {
    const [gb, us, au] = [GB_IPS[0], US_IP, AU_IP];
    assert.ok(gb);
    refused(await login(us, 'geosite', 'geosite-key-00000000000000001'));
    refused(await login(au, 'geosite', 'geosite-key-00000000000000002'));
    allowed(await login(gb, 'geosite', 'geosite-key-00000000000000003'), 'geosite');
    allowed(await keyless(gb, 'geosite'), 'geosite');
    // a refused country stays refused for later keyless requests too
    refused(await keyless(us, 'geosite'));
    // the key from a refused country was not consumed: another allowed address can still use it
    allowed(await login(GB_IPS[1] ?? gb, 'geosite', 'geosite-key-00000000000000001'), 'geosite');
});

test('an address inside ipExclude passes without a key; one outside does not', async () => {
    allowed(await keyless(EXCLUDED_IP, 'exclsite'), 'exclsite');
    refused(await keyless(freshIp(), 'exclsite'));
});

// ---- invites ----

test('an invite made on the admin page lets one network in; a second network is refused and alerted', async () => {
    const [guest, forwarded] = [freshIp(), freshIp()];
    const admin = (...args: string[]) =>
        inVisitor(['curl', '-sS', '--max-time', '10', '-u', `admin:${ADMIN_PASSWORD}`, ...args]);

    const overview = await admin('http://nginx-pinhole:3001/admin/invites');
    const csrf = /name="token" value="([\w-]+)"/.exec(overview.stdout)?.[1];
    assert.ok(csrf, 'the admin page has forms with a token');
    const created = await admin(
        '--data-urlencode',
        `token=${csrf}`,
        '--data-urlencode',
        'site=invitesite',
        '--data-urlencode',
        'label=Holiday TV',
        '--data-urlencode',
        'redeem=1h',
        '--data-urlencode',
        'access=4h',
        '--data-urlencode',
        'idle=default',
        'http://nginx-pinhole:3001/admin/invites/create',
    );
    assert.ok(created.stdout.includes('This link is shown only once'), created.stdout);
    const link = /<code id="invite-link">([^<]*)<\/code>/.exec(created.stdout)?.[1] ?? '';
    const token = /\?([\w-]{43})$/.exec(link)?.[1];
    assert.ok(token, `no token in the link ${link}`);

    refused(await keyless(guest, 'invitesite'));
    allowed(await login(guest, 'invitesite', token), 'invitesite');
    allowed(await keyless(guest, 'invitesite'), 'invitesite');
    const second = await login(forwarded, 'invitesite', token);
    assert.equal(second.status, 403);
    refused(await keyless(forwarded, 'invitesite'));

    const fetchAlerts = async () => (await inVisitor(['curl', '-sS', 'http://webhook:8080/received'])).stdout;
    const eventsOf = (raw: string, event: string, ip: string) =>
        (JSON.parse(raw) as Record<string, unknown>[]).filter((a) => a['event'] === event && a['ip'] === ip);
    let raw = '';
    for (let attempt = 0; attempt < 20; attempt++) {
        raw = await fetchAlerts();
        if (eventsOf(raw, 'invite_redeemed', guest).length > 0 && eventsOf(raw, 'invite_reuse', forwarded).length > 0)
            break;
        await sleep(250);
    }
    assert.equal(eventsOf(raw, 'invite_redeemed', guest).length, 1, raw);
    const [reuse] = eventsOf(raw, 'invite_reuse', forwarded);
    assert.ok(reuse, 'an invite_reuse alert');
    assert.equal(reuse['boundIp'], guest);
    assert.equal(reuse['label'], 'Holiday TV');
    assert.ok(!raw.includes(token), 'the token was sent in an alert');
    const logs = await compose('logs', 'nginx-pinhole', '--no-color');
    assert.ok(!logs.stdout.includes(token), 'the token appears in the Nginx Pinhole log');
});

// ---- malformed input ----

const rawRequest = (payload: string): Promise<string> =>
    new Promise((resolve) => {
        const socket = net.connect(PUBLISHED_PORT, '127.0.0.1');
        let received = '';
        socket.setTimeout(5000, () => {
            socket.destroy();
        });
        socket.on('data', (chunk: Buffer) => {
            received += chunk.toString('latin1');
        });
        socket.on('error', () => undefined);
        socket.on('close', () => {
            resolve(received);
        });
        socket.write(payload, 'latin1');
    });

// ---- the setup checker of the admin pages ----

const adminCurl = (...args: string[]) =>
    inVisitor(['curl', '-sS', '--max-time', '10', '-u', `admin:${ADMIN_PASSWORD}`, ...args]);
// The section of one site on the Setup page.
const sitePage = async (site: string) => {
    const page = (await adminCurl('http://nginx-pinhole:3001/admin/setup')).stdout;
    return (
        new RegExp(`<details class="fold card setup" id="setup-${site}"[^]*?</details></div></details>`).exec(
            page,
        )?.[0] ?? ''
    );
};

// Presses "Check setup" for a site on the Setup page and returns the end of the link it shows.
const startCheck = async (site: string): Promise<{ link: string; token: string }> => {
    const csrf = /name="token" value="([\w-]+)"/.exec(await sitePage(site))?.[1];
    assert.ok(csrf, 'the Setup page has forms with a token');
    const started = await adminCurl(
        '-o',
        '/dev/null',
        '-w',
        '%{http_code} %{redirect_url}',
        '--data-urlencode',
        `token=${csrf}`,
        '--data-urlencode',
        `site=${site}`,
        'http://nginx-pinhole:3001/admin/setup-check',
    );
    assert.match(started.stdout, new RegExp(`^303 .*/admin/setup\\?service=${site}#setup-${site}$`));
    const link = new RegExp(`<code id="probe-link-${site}"[^>]*>([^<]*)</code>`).exec(await sitePage(site))?.[1] ?? '';
    const token = /^\/\?pinhole-probe=([\w-]{43})$/.exec(link)?.[1];
    assert.ok(token, `no probe link on the page: ${link}`);
    return { link, token };
};

// the rows of the checklist: id to state
const checksOf = (page: string): Record<string, string> =>
    Object.fromEntries(
        [...page.matchAll(/<li class="check ck-(\w+)" data-check="([\w-]+)"/g)].map((row) => [
            row[2] ?? '',
            row[1] ?? '',
        ]),
    );
const probeTokens: string[] = [];

test('setup check: the documented nginx block passes every check, and the link lets nobody in', async () => {
    const [phone] = GB_IPS;
    assert.ok(phone);
    assert.match(await sitePage('nourisite'), /data-last-request><span class="badge st-pending">Never/);
    const { link, token } = await startCheck('jellyfin');
    probeTokens.push(token);
    assert.match(await sitePage('jellyfin'), /data-probe="waiting"/);

    // a stranger with the link gets what any stranger gets, again and again
    for (let i = 0; i < 12; i++) {
        const seen = await visit({ from: phone, site: 'jellyfin', path: link });
        assert.equal(seen.status, 403);
        refused(seen);
    }
    refused(await keyless(phone, 'jellyfin'));

    const page = await sitePage('jellyfin');
    assert.match(page, /data-probe="seen"/);
    assert.match(page, /All checks passed/);
    assert.deepEqual(checksOf(page), {
        reached: 'pass',
        'original-uri': 'pass',
        site: 'pass',
        forwarded: 'pass',
        'visitor-address': 'pass',
        'policy-headers': 'pass',
        answer: 'info',
    });
    assert.ok(page.includes(`${phone} (GB)`), 'the address and country of the phone are shown');
    assert.ok(page.includes('Nginx Pinhole answered 403'));
    assert.ok(!page.includes(token), 'the token is still on the page after use');
    assert.match(page, /data-last-request>.*Looked right/);

    // twelve opens of the link did not count as wrong keys: the address can still log in
    allowed(await login(phone, 'jellyfin', 'jellyfin-key-probe-0000000010'), 'jellyfin');
    await visit({ from: phone, site: 'jellyfin', path: '/?LOGOUT' });
    loggedIn.delete(phone);
});

test('setup check: $proxy_add_x_forwarded_for is named when the visitor sends an X-Forwarded-For', async () => {
    const { link, token } = await startCheck('xffsite');
    probeTokens.push(token);
    const seen = await visit({
        from: freshIp(),
        site: 'xffsite',
        path: link,
        headers: { 'X-Forwarded-For': '1.2.3.4' },
    });
    assert.equal(seen.status, 403);
    const page = await sitePage('xffsite');
    assert.match(page, /data-probe="seen"/);
    assert.equal(checksOf(page)['forwarded'], 'fail');
    assert.match(page, /1 problem found/);
    assert.match(page, /X-Forwarded-For held 2 addresses/);
    assert.match(page, /not \$proxy_add_x_forwarded_for/);
});

test('setup check: a server block without X-Original-URI is found out', async () => {
    const { link, token } = await startCheck('nourisite');
    probeTokens.push(token);
    const seen = await visit({ from: freshIp(), site: 'nourisite', path: link });
    assert.equal(seen.status, 403);
    const page = await sitePage('nourisite');
    // Nginx Pinhole never saw the link, so the check is still waiting, but it saw the request
    assert.match(page, /data-probe="waiting"/);
    assert.deepEqual(checksOf(page), { reached: 'wait', 'original-uri': 'fail' });
    assert.match(page, /proxy_set_header X-Original-URI \$request_uri;/);
    assert.match(page, /data-last-request>.*Looked wrong.*no X-Original-URI/);
});

test('setup check: the tokens are in no log line of Nginx Pinhole and in no alert', async () => {
    const logs = await compose('logs', 'nginx-pinhole', '--no-color');
    assert.equal(logs.code, 0, logs.stderr);
    const alerts = (await inVisitor(['curl', '-sS', 'http://webhook:8080/received'])).stdout;
    assert.equal(probeTokens.length, 3);
    for (const token of probeTokens) {
        assert.ok(!logs.stdout.includes(token), 'a probe token appears in the Nginx Pinhole log');
        assert.ok(!alerts.includes(token), 'a probe token was sent in an alert');
    }
    assert.ok(!logs.stdout.includes('pinhole-probe'), 'the probe query appears in the Nginx Pinhole log');
});

test('malformed requests do not reach the backend and Nginx Pinhole stays up', async () => {
    for (const urlPath of [
        '//',
        '/%',
        '/%zz',
        '/%00',
        '/?%',
        '/?%zz%',
        '/%ff%fe',
        '/..%2f..%2f',
        '/' + 'a'.repeat(9000),
    ]) {
        const seen = await keyless(freshIp(), 'jellyfin', { path: urlPath });
        refused(seen, `${urlPath.slice(0, 20)} got ${seen.status}`);
    }
    for (const payload of [
        'GET /% HTTP/1.1\r\nHost: jellyfin.e2e\r\n\r\n',
        'GET / HTTP/1.1\r\nHost: jellyfin.e2e\r\nX-Forwarded-For: \x00\xff\r\n\r\n',
        'GET / HTTP/1.1\r\nHost: jelly fin.e2e:%\r\n\r\n',
        'GET\r\n\r\n',
        'GARBAGE\x00\x01\x02\r\n\r\n',
    ]) {
        const answer = await rawRequest(payload);
        assert.ok(!answer.includes(BACKEND), `backend answered ${JSON.stringify(payload)}`);
    }
    const alive = await inVisitor([
        'curl',
        '-s',
        '-o',
        '/dev/null',
        '-w',
        '%{http_code}',
        'http://nginx-pinhole:3000/approve',
    ]);
    assert.equal(alive.stdout, '200', 'Nginx Pinhole stopped answering');
    refused(await keyless(freshIp(), 'jellyfin'));
});

// ---- after everything else ----

// The query string is not logged at all, so the redaction marker only shows
// up when a key is somewhere else in the URL, such as a pasted path. This
// request makes sure that redaction itself is still exercised.
test('a key pasted into the path is refused, and is redacted in the log', async () => {
    refused(await visit({ from: freshIp(), site: 'jellyfin', path: '/jellyfin-key-basic-0000000001/page' }));
});

// Traffic accounting: nginx sends its access log over syslog and the admin
// page shows the bytes per visitor and per key, down (sent to the visitor) and
// up (received from it, TRAFFIC_UPLOAD) apart. UDP and the log are
// asynchronous, so the page is polled; the lower bounds allow for headers.
test('traffic accounting: bytes sent to and by a visitor show up for the visitor and for the key', async () => {
    const BLOB_BYTES = 102_400;
    const FETCHES = 3;
    const visitor = freshIp();
    allowed(await login(visitor, 'jellyfin', 'jellyfin-key-traffic-00000009'), 'jellyfin');
    for (let i = 0; i < FETCHES; i++) {
        const seen = await visit({ from: visitor, site: 'jellyfin', path: '/blob' });
        assert.equal(seen.status, 200);
        assert.equal(seen.body.length, BLOB_BYTES);
    }

    const toBytes = (amount: string, unit: string) =>
        Number(amount) * ({ B: 1, kB: 1e3, MB: 1e6, GB: 1e9 }[unit] ?? Number.NaN);
    const page = () =>
        inVisitor([
            'curl',
            '-s',
            '--max-time',
            '10',
            '-u',
            `admin:${ADMIN_PASSWORD}`,
            'http://nginx-pinhole:3001/admin/services/jellyfin',
        ]);
    let visitorBytes = 0;
    let keyBytes = 0;
    for (
        let attempt = 0;
        attempt < 20 && (visitorBytes < BLOB_BYTES * FETCHES || keyBytes < BLOB_BYTES * FETCHES);
        attempt++
    ) {
        await sleep(500);
        const html = (await page()).stdout;
        const mine = new RegExp(
            `data-live="v\\|jellyfin\\|${visitor.replaceAll('.', '\\.')}\\|data">([\\d.]+) (B|kB|MB|GB)<`,
        ).exec(html);
        visitorBytes = mine?.[1] && mine[2] ? toBytes(mine[1], mine[2]) : 0;
        const key = /class="who-name" title="Traffic">Traffic<\/span>[^]*?class="barvalue">([\d.]+) (B|kB|MB|GB)</.exec(
            html,
        );
        keyBytes = key?.[1] && key[2] ? toBytes(key[1], key[2]) : 0;
    }
    // at least the bodies of the three fetches (the display rounds to 0.1 of a unit)
    const lowerBound = BLOB_BYTES * FETCHES * 0.99;
    assert.ok(visitorBytes >= lowerBound, `the visitor shows ${visitorBytes} bytes`);
    assert.ok(keyBytes >= lowerBound, `the key shows ${keyBytes} bytes`);

    // upload: one POST with a body of a known size, through nginx to the backend
    const UPLOAD_BYTES = 200_000;
    const posted = await inVisitor([
        'sh',
        '-c',
        `head -c ${UPLOAD_BYTES} /dev/zero | curl -sS --max-time 15 --interface ${visitor} -H 'Host: jellyfin.e2e' -H 'Content-Type: application/octet-stream' --data-binary @- -o /dev/null -w '%{http_code}' http://nginx/`,
    ]);
    assert.equal(posted.stdout, '200', `the upload was not accepted: ${posted.stderr}`);
    let visitorUp = 0;
    let keyUp = 0;
    for (let attempt = 0; attempt < 20 && (visitorUp < UPLOAD_BYTES || keyUp < UPLOAD_BYTES); attempt++) {
        await sleep(500);
        const html = (await page()).stdout;
        const mine = new RegExp(
            `data-live="v\\|jellyfin\\|${visitor.replaceAll('.', '\\.')}\\|data-up">([\\d.]+) (B|kB|MB|GB)<`,
        ).exec(html);
        visitorUp = mine?.[1] && mine[2] ? toBytes(mine[1], mine[2]) : 0;
        const key =
            /class="who-name" title="Traffic">Traffic<\/span>[^]*?class="barvalue up">([\d.]+) (B|kB|MB|GB)</.exec(
                html,
            );
        keyUp = key?.[1] && key[2] ? toBytes(key[1], key[2]) : 0;
    }
    // at least the posted body; the request lines and headers of this visitor's
    // few requests come on top, and are far smaller than what it downloaded
    assert.ok(visitorUp >= UPLOAD_BYTES * 0.99, `the visitor shows ${visitorUp} bytes up`);
    assert.ok(keyUp >= UPLOAD_BYTES * 0.99, `the key shows ${keyUp} bytes up`);
    assert.ok(visitorUp < UPLOAD_BYTES + 20_000, `up is not the download count: ${visitorUp}`);
});

test('keys never appear in the logs of Nginx Pinhole; the redaction marker does', async () => {
    const logs = await compose('logs', 'nginx-pinhole', '--no-color');
    assert.equal(logs.code, 0, logs.stderr);
    const text = logs.stdout;
    assert.ok(text.includes('[REDACTED]'), 'no [REDACTED] in the Nginx Pinhole log');
    for (const key of allKeys.filter((key) => key !== CROSS_SITE_KEY)) {
        assert.ok(!text.includes(key), `the key ${key} appears in the Nginx Pinhole log`);
    }
});

// A key of another site that a visitor tries here (a typo between two sites,
// or a key passed around) must not be logged either.
test('a key of another site, tried on this one, is not logged either', async () => {
    const logs = await compose('logs', 'nginx-pinhole', '--no-color');
    assert.ok(!logs.stdout.includes(CROSS_SITE_KEY), 'the key of another site appears in the Nginx Pinhole log');
});

// Waits until Nginx Pinhole answers on its own port again after a stop or restart.
const waitForPinhole = async () => {
    let answer = '';
    for (let attempt = 0; attempt < 30 && answer !== '200'; attempt++) {
        answer = (
            await inVisitor([
                'curl',
                '-s',
                '-o',
                '/dev/null',
                '-w',
                '%{http_code}',
                'http://nginx-pinhole:3000/approve',
            ])
        ).stdout;
        if (answer !== '200') await sleep(500);
    }
    assert.equal(answer, '200', 'Nginx Pinhole did not come back');
};

test('a restart of Nginx Pinhole keeps the visitors who were let in, and lets nobody else in', async () => {
    const [visitor, stranger] = [freshIp(), freshIp()];
    allowed(await login(visitor, 'jellyfin', 'jellyfin-key-restart-0000008'), 'jellyfin');
    allowed(await keyless(visitor, 'jellyfin'), 'jellyfin');

    // the process starts afresh; only the state database on the volume carries the whitelist over
    const restart = await compose('restart', '--timeout', '5', 'nginx-pinhole');
    assert.equal(restart.code, 0, restart.stderr);
    await waitForPinhole();

    allowed(await keyless(visitor, 'jellyfin'), 'jellyfin', 'the visitor was locked out by the restart');
    refused(await keyless(stranger, 'jellyfin'));
});

test('admin: unreachable through nginx; the pages need the password and list the logged-in visitors', async () => {
    // nginx does not publish or forward the admin port
    for (const urlPath of ['/admin', '/admin/', '/admin/services/jellyfin']) {
        const seen = await keyless(freshIp(), 'jellyfin', { path: urlPath });
        refused(seen);
        assert.ok(!seen.body.includes('Visitors'), 'admin page content came through nginx');
    }
    const throughNginx = await inVisitor(['curl', '-sS', '--max-time', '5', 'http://nginx:3001/']);
    assert.notEqual(throughNginx.code, 0, 'nginx answers on the admin port');

    const page = (path: string, ...auth: string[]) =>
        inVisitor([
            'curl',
            '-s',
            '--max-time',
            '10',
            '-w',
            '\n%{http_code}',
            ...auth,
            `http://nginx-pinhole:3001${path}`,
        ]);
    const noPassword = await page('/admin/services/jellyfin');
    assert.ok(noPassword.stdout.endsWith('\n401'), noPassword.stdout);
    assert.ok(!noPassword.stdout.includes(SUBNET));
    const wrongPassword = await page('/admin/services/jellyfin', '-u', 'admin:wrong-password-here');
    assert.ok(wrongPassword.stdout.endsWith('\n401'), wrongPassword.stdout);

    const sites = Object.keys(config.services);
    let everything = '';
    for (const site of sites) {
        const withPassword = await page(`/admin/services/${site}`, '-u', `admin:${ADMIN_PASSWORD}`);
        assert.ok(withPassword.stdout.endsWith('\n200'), withPassword.stdout);
        everything += withPassword.stdout;
        if (site === 'jellyfin') assert.ok(withPassword.stdout.includes('Service "jellyfin"'));
    }
    assert.ok(loggedIn.size > 0);
    for (const ip of loggedIn) assert.ok(everything.includes(`>${ip}<`), `${ip} is not on the admin pages`);
    // the full keys are never shown
    for (const key of allKeys) assert.ok(!everything.includes(key));
});

// The Status page's button, pressed the way a browser does it: the form is
// posted with the page's token, and the redirect leads back to the page.
test('status: "Send test alert" delivers exactly one test event to the webhook receiver', async () => {
    const admin = (...args: string[]) =>
        inVisitor(['curl', '-sS', '--max-time', '15', '-u', `admin:${ADMIN_PASSWORD}`, ...args]);
    const received = async () =>
        JSON.parse((await inVisitor(['curl', '-sS', 'http://webhook:8080/received'])).stdout) as Record<
            string,
            unknown
        >[];
    const testsIn = (alerts: Record<string, unknown>[]) => alerts.filter((alert) => alert['event'] === 'test');
    assert.equal(testsIn(await received()).length, 0, 'a test event before the button was pressed');

    const status = await admin('http://nginx-pinhole:3001/admin/status');
    assert.ok(status.stdout.includes('<h1><span class="h1-text">Status</span></h1>'), status.stdout.slice(0, 300));
    // the destination is shown by scheme and host; its path is not
    assert.ok(status.stdout.includes('<code>http://webhook:8080</code>'), 'the webhook host is not on the page');
    assert.ok(!status.stdout.includes('webhook:8080/hook'), 'the webhook path is on the page');
    const csrf = /name="token" value="([\w-]+)"/.exec(status.stdout)?.[1];
    assert.ok(csrf, 'the status page has a form with a token');

    // without the token nothing is sent
    const refused = await admin(
        '-o',
        '/dev/null',
        '-w',
        '%{http_code}',
        '--data-urlencode',
        'destination=webhook',
        'http://nginx-pinhole:3001/admin/status/test-alert',
    );
    assert.equal(refused.stdout, '403');

    const pressed = await admin(
        '--location',
        '--data-urlencode',
        `token=${csrf}`,
        '--data-urlencode',
        'destination=webhook',
        'http://nginx-pinhole:3001/admin/status/test-alert',
    );
    // the answer is awaited, so the page that follows already knows how it went
    assert.ok(pressed.stdout.includes('Test alert sent to webhook:8080: OK'), pressed.stdout.slice(0, 300));

    // a little longer, in case a second one follows
    await sleep(500);
    const alerts = await received();
    const tests = testsIn(alerts);
    assert.equal(tests.length, 1, `expected one test event: ${JSON.stringify(alerts)}`);
    const [sent] = tests;
    assert.ok(sent);
    assert.equal(sent['version'], 1);
    assert.match(String(sent['message']), /^This is a test from the admin panel at /);

    const activity = await admin('http://nginx-pinhole:3001/admin/activity');
    assert.ok(activity.stdout.includes('Test alert sent to webhook:8080: OK'), 'the test is not in the activity feed');
});

// Every admin page, loaded from inside the network as a visitor container
// would: 200 and the strict CSP, and no key in any of them.
test('admin: every page loads with the password, with the strict CSP, and shows no key', async () => {
    const paths = [
        '/admin/',
        '/admin/services',
        '/admin/services/jellyfin',
        '/admin/services/default',
        '/admin/keys',
        '/admin/invites',
        '/admin/activity',
        '/admin/status',
    ];
    for (const path of paths) {
        const reply = await inVisitor([
            'curl',
            '-s',
            '-i',
            '--max-time',
            '10',
            '-u',
            `admin:${ADMIN_PASSWORD}`,
            `http://nginx-pinhole:3001${path}`,
        ]);
        assert.match(reply.stdout, /^HTTP\/1\.1 200 /, `${path}: ${reply.stdout.slice(0, 200)}`);
        assert.match(reply.stdout, /content-security-policy: default-src 'none'/i, `${path}: no CSP`);
        for (const key of allKeys) assert.ok(!reply.stdout.includes(key), `${path} shows a key`);
    }
});

test('with Nginx Pinhole down, nginx refuses everything; when it is back, it works again', async () => {
    const stop = await run('docker', ['stop', '--time', '5', containerOf('nginx-pinhole')]);
    assert.equal(stop.code, 0, stop.stderr);
    try {
        const visitor = freshIp();
        // the README snippet makes nginx give up connecting after 5 seconds
        // (its own default is 60), so a visitor is refused well within this
        const patient = { timeoutSeconds: 15 };
        const seen = await login(visitor, 'jellyfin', 'jellyfin-key-basic-0000000001', patient);
        refused(seen);
        assert.equal(seen.status, 500, 'nginx answers 500 when the auth subrequest fails');
    } finally {
        const start = await run('docker', ['start', containerOf('nginx-pinhole')]);
        assert.equal(start.code, 0, start.stderr);
    }
    await waitForPinhole();
    allowed(await keyless(EXCLUDED_IP, 'exclsite'), 'exclsite');
});
