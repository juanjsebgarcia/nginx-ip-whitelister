import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { noAlerts } from '../lib/alerts.ts';
import type { Alerter } from '../lib/alerts.ts';
import { i18n } from '../lib/i18n.ts';
import { parseRange } from '../lib/cidr.ts';
import { filePolicyProvider, headerPolicyProvider, parseConfig } from '../lib/policy.ts';
import {
    MAX_LIVE_PROBES,
    PROBE_TTL_MS,
    ProbeStore,
    browserFamily,
    probeChecks,
    probeState,
    requestProblems,
} from '../lib/probes.ts';
import type { Check, Observation, Probe } from '../lib/probes.ts';
import { parseInterval } from '../lib/time.ts';
import { ADMIN_AUTH, IPV4_ONE, IPV4_US, adminToken, dumpDatabase, startApp, visit } from './helpers.ts';

const MUM_KEY = 'mum-key-0000000000000001';
const FILMS_KEY = 'films-key-000000000000004';
const TOTP = 'JBSWY3DPEHPK3PXP';
const SITES = {
    default: { keys: [{ label: 'Mum', key: MUM_KEY }], publicUrl: 'https://media.example.com' },
    films: { keys: [FILMS_KEY] },
    codes: { keys: ['codes-key-000000000000005'], totp: [TOTP] },
    open: { ipExclude: ['10.0.0.0/8'] },
};
const policy = (sites: Record<string, unknown> = SITES) =>
    filePolicyProvider(parseConfig(JSON.stringify({ sites }), parseInterval, parseRange).sites);

const EN = i18n('en-GB');

type Started = Awaited<ReturnType<typeof startApp>>;
const PHONE_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36';

// The section of one site on the Setup page.
const sitePage = async (R: Started, site: string): Promise<string> => {
    const page = (await R.admin.get('/admin/setup').set('authorization', ADMIN_AUTH).expect(200)).text;
    const section = new RegExp(
        `<details class="fold card setup" id="setup-${site}"[^]*?</details></div></details>`,
    ).exec(page)?.[0];
    assert.ok(section, `no section for ${site} on the Setup page`);
    return section;
};

// Presses "Check setup" and reads the link off the Setup page.
const startCheck = async (R: Started, site: string): Promise<{ link: string; token: string; uri: string }> => {
    const started = await R.admin
        .post('/admin/setup-check')
        .set('authorization', ADMIN_AUTH)
        .form({ token: await adminToken(R), site })
        .expect(303);
    assert.equal(started.headers.location, `/admin/setup?service=${site}#setup-${site}`);
    const link =
        new RegExp(`<code id="probe-link-${site}"[^>]*>([^<]*)</code>`).exec(await sitePage(R, site))?.[1] ?? '';
    const token = /\/\?pinhole-probe=([\w-]{43})$/.exec(link)?.[1];
    assert.ok(token, `no probe link on the page: ${link}`);
    return { link, token, uri: `/?pinhole-probe=${token}` };
};

const checksOf = (page: string): Record<string, string> =>
    Object.fromEntries(
        [...page.matchAll(/<li class="check ck-(\w+)" data-check="([\w-]+)"/g)].map((row) => [
            row[2] ?? '',
            row[1] ?? '',
        ]),
    );

const captureLogs = async (action: () => unknown): Promise<string> => {
    const lines: string[] = [];
    const original = console.log;
    console.log = (line) => lines.push(String(line));
    try {
        await action();
    } finally {
        console.log = original;
    }
    return lines.join('\n');
};

// ---- the store ----

test('probe lifecycle: made, matched, recorded once, expired', () => {
    const clock = { now: 1_000_000 };
    const store = new ProbeStore(() => clock.now);
    assert.equal(store.forSite('films'), undefined);
    const made = store.create('films');
    assert.ok(made);
    const { probe, token } = made;
    // 32 random bytes, base64url
    assert.match(token, /^[\w-]{43}$/);
    assert.equal(Buffer.from(token, 'base64url').length, 32);
    assert.notEqual(store.create('other')?.token, token);
    assert.equal(probe.expiresAt - probe.createdAt, PROBE_TTL_MS);
    assert.equal(PROBE_TTL_MS, 10 * 60 * 1000);
    assert.equal(probeState(probe, clock.now), 'waiting');
    assert.equal(store.forSite('films'), probe);

    // only the whole token, in the query, under its name
    assert.equal(store.match(`/?pinhole-probe=${token}`), probe);
    assert.equal(store.match(`/some/page?a=1&pinhole-probe=${token}&b=2`), probe);
    for (const uri of [
        '',
        '/',
        `/?${token}`,
        `/pinhole-probe=${token}`,
        `/?pinhole-probe=${token.slice(0, -1)}`,
        `/?pinhole-probe=${token}x`,
        `/?pinhole-probe=`,
        `/?other=${token}`,
        '/?pinhole-probe=%',
    ]) {
        assert.equal(store.match(uri), undefined, uri);
    }

    // single use: the first request is the one that is kept
    const first = observation({ at: clock.now + 5 });
    assert.equal(store.record(probe, first), true);
    assert.equal(probe.token, undefined, 'the token is kept after use');
    assert.equal(store.record(probe, observation({ at: clock.now + 9 })), false);
    assert.equal(probe.seen, first);
    assert.equal(probeState(probe, clock.now), 'seen');
    // still recognised until its time is up, so that a reload is not taken for a wrong key
    assert.equal(store.match(`/?pinhole-probe=${token}`), probe);

    clock.now += PROBE_TTL_MS - 1;
    assert.equal(store.match(`/?pinhole-probe=${token}`), probe);
    clock.now += 1;
    assert.equal(store.match(`/?pinhole-probe=${token}`), undefined);
    assert.equal(store.liveCount, 0);
    assert.equal(probeState(probe, clock.now), 'seen');

    // one that nobody opened expires, and its token is forgotten
    const unused = store.create('films');
    assert.ok(unused);
    clock.now += PROBE_TTL_MS;
    assert.equal(store.match(`/?pinhole-probe=${unused.token}`), undefined);
    assert.equal(probeState(unused.probe, clock.now), 'expired');
    assert.equal(store.forSite('films')?.token, undefined);
});

test('probes are bounded: 20 live at most, one per site', () => {
    const clock = { now: 5_000_000 };
    const store = new ProbeStore(() => clock.now);
    const tokens: string[] = [];
    for (let i = 0; i < MAX_LIVE_PROBES; i++) {
        const made = store.create(`site${i}`);
        assert.ok(made);
        tokens.push(made.token);
    }
    assert.equal(MAX_LIVE_PROBES, 20);
    assert.equal(store.liveCount, 20);
    assert.equal(store.create('onemore'), null);
    assert.equal(store.forSite('onemore'), undefined);

    // a second check of a site replaces its first: the old link is dead at once
    const again = store.create('site3');
    assert.ok(again);
    assert.equal(store.liveCount, 20);
    assert.equal(store.match(`/?pinhole-probe=${tokens[3] ?? ''}`), undefined);
    assert.equal(store.match(`/?pinhole-probe=${again.token}`)?.site, 'site3');

    // a used one still holds its place until it expires; then there is room again
    const used = store.match(`/?pinhole-probe=${tokens[0] ?? ''}`);
    assert.ok(used);
    store.record(used, observation({}));
    assert.equal(store.create('onemore'), null);
    clock.now += PROBE_TTL_MS;
    assert.ok(store.create('onemore'));
    assert.equal(store.liveCount, 1);

    // what is remembered per site is bounded too
    for (let i = 0; i < 500; i++) {
        store.note(`s${i}`, observation({}));
        clock.now += PROBE_TTL_MS;
        store.create(`p${i}`);
    }
    assert.equal(store.lastRequest('s0'), undefined);
    assert.ok(store.lastRequest('s499'));
    assert.equal(store.forSite('p0'), undefined);
    assert.ok(store.forSite('p499'));
});

// ---- the checklist ----

const observation = (over: Partial<Observation>): Observation => ({
    at: 1_000_000,
    forwarded: { kind: 'ip', ip: '81.2.69.160', isPrivate: false, country: 'GB' },
    fromProxyItself: false,
    hasOriginalUri: true,
    requestedName: 'jellyfin',
    requestedSite: 'jellyfin',
    siteKnown: true,
    policyHeaders: 0,
    browser: 'Chrome on Android',
    status: 403,
    ...over,
});

const probeWith = (over: Partial<Probe>): Probe => ({
    site: 'jellyfin',
    createdAt: 1_000_000,
    expiresAt: 1_000_000 + PROBE_TTL_MS,
    otherRequests: 0,
    ...over,
});

// the rows of a checklist, by id; asking for one that is not there fails the test
const byId = (checks: Check[]) => {
    const row = (id: string): Check => {
        const found = checks.find((check) => check.id === id);
        assert.ok(found, `no "${id}" row`);
        return found;
    };
    return Object.assign(row, { ids: checks.map((check) => check.id) });
};
const seen = (over: Partial<Observation>, fileMode = true) =>
    byId(probeChecks(probeWith({ seen: observation(over) }), 1_000_100, fileMode, EN));

test('checklist: a correctly wired proxy passes everything', () => {
    const checks = probeChecks(probeWith({ seen: observation({}) }), 1_000_100, true, EN);
    assert.deepEqual(
        checks.map((check) => [check.id, check.state]),
        [
            ['reached', 'pass'],
            ['original-uri', 'pass'],
            ['site', 'pass'],
            ['forwarded', 'pass'],
            ['visitor-address', 'pass'],
            ['policy-headers', 'pass'],
            ['answer', 'info'],
        ],
    );
    const rows = byId(checks);
    assert.match(rows('reached').detail, /from Chrome on Android/);
    assert.equal(rows('site').detail, '/verify?jellyfin');
    assert.match(rows('visitor-address').detail, /^81\.2\.69\.160 \(GB\)/);
    assert.match(rows('answer').title, /answered 403/);
    assert.match(rows('answer').detail, /lets nobody in/);
    // an address that was let in before sees the site; the row says why
    assert.match(seen({ status: 200 })('answer').detail, /already let in/);
    assert.match(
        seen({ forwarded: { kind: 'ip', ip: '81.2.69.160', isPrivate: false, country: '' } })('visitor-address').detail,
        /country unknown/,
    );
});

test('checklist: every X-Forwarded-For mistake has its own row and fix', () => {
    const missing = seen({ forwarded: { kind: 'missing' } });
    assert.equal(missing('forwarded').state, 'fail');
    assert.match(missing('forwarded').detail, /proxy_set_header X-Forwarded-For \$realip_remote_addr;/);
    assert.ok(!missing.ids.includes('visitor-address'));

    const many = seen({ forwarded: { kind: 'many', shown: '1.2.3.4, 172.18.0.9', count: 2 } });
    assert.equal(many('forwarded').state, 'fail');
    assert.equal(many('forwarded').title, 'X-Forwarded-For held 2 addresses');
    assert.match(many('forwarded').detail, /"1\.2\.3\.4, 172\.18\.0\.9".*not \$proxy_add_x_forwarded_for/);

    const invalid = seen({ forwarded: { kind: 'invalid', shown: 'unknown' } });
    assert.equal(invalid('forwarded').state, 'fail');
    assert.match(invalid('forwarded').detail, /It was "unknown"/);

    const proxy = seen({
        forwarded: { kind: 'ip', ip: '172.18.0.5', isPrivate: true, country: '' },
        fromProxyItself: true,
    });
    assert.equal(proxy('forwarded').state, 'pass');
    assert.equal(proxy('visitor-address').state, 'fail');
    assert.match(
        proxy('visitor-address').detail,
        /^X-Forwarded-For was 172\.18\.0\.5, which is your proxy's own address: use "proxy_set_header X-Forwarded-For \$realip_remote_addr;"/,
    );

    const home = seen({ forwarded: { kind: 'ip', ip: '192.168.1.20', isPrivate: true, country: '' } });
    assert.equal(home('visitor-address').state, 'warn');
    assert.match(home('visitor-address').detail, /192\.168\.1\.20.*mobile data.*real_ip/);
});

test('checklist: the wrong site name is spelled out', () => {
    const other = seen({ requestedName: 'default', requestedSite: 'default' });
    assert.equal(other('site').state, 'fail');
    assert.match(
        other('site').detail,
        /^Request reached Nginx Pinhole as \/verify\?default, which is the default service, but this is the jellyfin service\. Change the end of the proxy_pass line to \/verify\?jellyfin\./,
    );
    const plain = seen({ requestedName: '', requestedSite: 'default' });
    assert.match(plain('site').detail, /^Request reached Nginx Pinhole as \/verify, which is the default service/);
    const unknown = seen({ requestedName: 'jelyfin', requestedSite: 'jelyfin', siteKnown: false });
    assert.match(
        unknown('site').detail,
        /\/verify\?jelyfin, which is not a service Nginx Pinhole knows, but this is the jellyfin/,
    );
    const impossible = seen({ requestedName: 'jelly fin', requestedSite: null, siteKnown: false });
    assert.equal(impossible('site').state, 'fail');
    assert.match(impossible('site').detail, /not a possible service name/);
});

test('checklist: x-nipw-* headers are judged by where the policy comes from', () => {
    assert.equal(seen({ policyHeaders: 0 })('policy-headers').state, 'pass');
    const passed = seen({ policyHeaders: 2 })('policy-headers');
    assert.equal(passed.state, 'warn');
    assert.match(passed.detail, /2 x-nipw-\* headers.*harmless here.*LEGACY_HEADERS/);
    assert.equal(seen({ policyHeaders: 3 }, false)('policy-headers').state, 'info');
    const none = seen({ policyHeaders: 0 }, false)('policy-headers');
    assert.equal(none.state, 'fail');
    assert.match(none.detail, /none came with the request/);
});

test('checklist: waiting, expired, and what was noticed meanwhile', () => {
    const waiting = probeChecks(probeWith({ token: 'x' }), 1_000_100, true, EN);
    assert.deepEqual(
        waiting.map((check) => [check.id, check.state]),
        [['reached', 'wait']],
    );
    const expired = probeChecks(probeWith({}), 1_000_000 + PROBE_TTL_MS, true, EN);
    assert.deepEqual(
        expired.map((check) => [check.id, check.state]),
        [['reached', 'fail']],
    );
    assert.match(expired[0]?.detail ?? '', /proxy_pass.*host not found/);

    for (const nowMs of [1_000_100, 1_000_000 + PROBE_TTL_MS]) {
        const noUri = byId(probeChecks(probeWith({ noUriAt: 1_000_050, otherRequests: 4 }), nowMs, true, EN));
        assert.equal(noUri('original-uri').state, 'fail');
        assert.equal(noUri('original-uri').title, 'No X-Original-URI');
        assert.match(noUri('original-uri').detail, /Add "proxy_set_header X-Original-URI \$request_uri;"/);
        assert.ok(!noUri.ids.includes('other-requests'));

        const others = byId(probeChecks(probeWith({ otherRequests: 4 }), nowMs, true, EN));
        assert.equal(others('other-requests').state, 'info');
        assert.match(others('other-requests').detail, /^4 requests for this service have.*\$request_uri \(not \$uri/);
        assert.match(
            byId(probeChecks(probeWith({ otherRequests: 1 }), nowMs, true, EN))('other-requests').detail,
            /^1 request for this service has /,
        );
    }
});

test('an ordinary request is judged by what the proxy alone decides', () => {
    assert.deepEqual(requestProblems(observation({}), EN), []);
    assert.deepEqual(requestProblems(observation({ policyHeaders: 5, requestedSite: 'other' }), EN), []);
    assert.deepEqual(requestProblems(observation({ forwarded: { kind: 'missing' }, hasOriginalUri: false }), EN), [
        'no X-Forwarded-For',
        'no X-Original-URI',
    ]);
    assert.deepEqual(requestProblems(observation({ forwarded: { kind: 'many', shown: 'a, b, c', count: 3 } }), EN), [
        'X-Forwarded-For held 3 addresses',
    ]);
    assert.deepEqual(requestProblems(observation({ forwarded: { kind: 'invalid', shown: 'x' } }), EN), [
        'X-Forwarded-For was not an IP address',
    ]);
    assert.deepEqual(requestProblems(observation({ fromProxyItself: true }), EN), [
        "X-Forwarded-For was the proxy's own address",
    ]);
});

test('the browser family is a few words, never the User-Agent itself', () => {
    assert.equal(browserFamily(PHONE_UA), 'Chrome on Android');
    assert.equal(
        browserFamily(
            'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1',
        ),
        'Safari on iOS',
    );
    assert.equal(
        browserFamily('Mozilla/5.0 (Windows NT 10.0; rv:127.0) Gecko/20100101 Firefox/127.0'),
        'Firefox on Windows',
    );
    assert.equal(
        browserFamily('Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/126.0 Safari/537.36 Edg/126.0'),
        'Edge on macOS',
    );
    assert.equal(browserFamily('curl/8.11.1'), 'curl');
    assert.equal(browserFamily('<script>alert(1)</script>'), 'another client');
    assert.equal(browserFamily(undefined), 'unknown (no User-Agent)');
});

// ---- through the app ----

test('a correct request passes every check on the site page, and the link lets nobody in', async (t) => {
    const R = await startApp(t, { policy: policy() });
    assert.match(await sitePage(R, 'default'), /data-last-request><span class="badge st-pending">Never/);
    assert.ok(!(await sitePage(R, 'default')).includes('data-probe='));

    const { link, token, uri } = await startCheck(R, 'default');
    // the site has a publicUrl, so the link is whole
    assert.equal(link, `https://media.example.com/?pinhole-probe=${token}`);
    const waiting = await sitePage(R, 'default');
    assert.match(waiting, /data-probe="waiting"/);
    assert.match(waiting, /mobile data, with Wi-Fi off/);
    assert.deepEqual(checksOf(waiting), { reached: 'wait' });

    // the proxy's question about the stranger who opened the link: refused, as for any stranger
    await visit(R, '/verify', IPV4_US, uri).set('user-agent', PHONE_UA).expect(403);
    await visit(R, '/verify', IPV4_US, '/').expect(403);
    assert.equal(R.app.admin && [...(await whitelists(R)).values()].flat().length, 0);

    const page = await sitePage(R, 'default');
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
    assert.ok(page.includes(`${IPV4_US} (US)`));
    assert.ok(page.includes('from Chrome on Android'));
    assert.ok(page.includes('Nginx Pinhole answered 403'));
    assert.ok(!page.includes(token), 'the token is still shown after use');
    assert.ok(!page.includes(PHONE_UA), 'the raw User-Agent is shown');
    assert.match(page, /data-last-request>.*Looked right/);
    assert.match(page, />Check again</);

    // the sites list has the same column
    const sites = (await R.admin.get('/admin/services').set('authorization', ADMIN_AUTH).expect(200)).text;
    assert.equal(sites.match(/Looked right/g)?.length, 1);
    assert.equal(sites.match(/<span class="badge st-pending">Never/g)?.length, 3);
});

// the addresses on each whitelist, by name
const whitelists = async (R: Started): Promise<Map<string, string[]>> => {
    const found = new Map<string, string[]>();
    for (const site of Object.keys(SITES)) {
        const page = (await R.admin.get(`/admin/services/${site}`).set('authorization', ADMIN_AUTH).expect(200)).text;
        found.set(
            site,
            [...page.matchAll(/<tr data-ip="([^"]+)"/g)].map((row) => row[1] ?? ''),
        );
    }
    return found;
};

test('a site without publicUrl shows the end of the link and says what to put in front', async (t) => {
    const R = await startApp(t, { policy: policy() });
    const { link, token } = await startCheck(R, 'films');
    assert.equal(link, `/?pinhole-probe=${token}`);
    assert.match(await sitePage(R, 'films'), /has no <code>publicUrl<\/code> setting/);
});

test('the probe never admits: with it, every kind of site answers as it would without', async (t) => {
    const R = await startApp(t, { policy: policy() });
    for (const site of ['default', 'films', 'codes']) {
        const { uri } = await startCheck(R, site);
        // a stranger: refused, first time and every time after
        for (let i = 0; i < 3; i++) await visit(R, `/verify?${site}`, IPV4_US, uri).expect(403);
        await visit(R, `/verify?${site}`, IPV4_US, '/').expect(403);
    }
    assert.deepEqual([...(await whitelists(R)).values()].flat(), []);

    // somebody already let in stays in (and the row says so); nobody else gets in on their link
    await visit(R, '/verify?films', IPV4_ONE, `/?${FILMS_KEY}`).expect(200);
    const { uri } = await startCheck(R, 'films');
    await visit(R, '/verify?films', IPV4_ONE, uri).expect(200);
    await visit(R, '/verify?films', IPV4_US, uri).expect(403);
    assert.match(await sitePage(R, 'films'), /Nginx Pinhole answered 200/);
    assert.deepEqual((await whitelists(R)).get('films'), [IPV4_ONE]);

    // a key next to the token does not log in either: the request presents nothing
    const mixed = await startCheck(R, 'default');
    await visit(R, '/verify', IPV4_US, `/?${MUM_KEY}&pinhole-probe=${mixed.token}`).expect(403);
    await visit(R, '/verify', IPV4_US, `/?pinhole-probe=${mixed.token}&${MUM_KEY}`).expect(403);
    assert.deepEqual((await whitelists(R)).get('default'), []);

    // a site without keys lets everyone in already, and does so with or without the link
    const open = await startCheck(R, 'open');
    await visit(R, '/verify?open', IPV4_US, '/').expect(200);
    await visit(R, '/verify?open', IPV4_US, open.uri).expect(200);
});

const spyAlerts = (): { alerts: Alerter; calls: string[] } => {
    const calls: string[] = [];
    const note =
        (name: string) =>
        (...args: unknown[]) => {
            calls.push(`${name} ${JSON.stringify(args)}`);
        };
    return {
        calls,
        alerts: {
            ...noAlerts(),
            login: note('login'),
            failure: note('failure'),
            adminLockout: note('adminLockout'),
            logout: note('logout'),
            inviteCreated: note('inviteCreated'),
            inviteRedeemed: note('inviteRedeemed'),
            inviteReuse: note('inviteReuse'),
        },
    };
};

test('the probe is not a wrong secret: no count towards the lockout, no alert, no event', async (t) => {
    const { alerts, calls } = spyAlerts();
    const R = await startApp(t, { policy: policy(), alerts });
    for (const [site, key] of [
        ['default', MUM_KEY],
        ['codes', 'codes-key-000000000000005'],
    ] as const) {
        const { uri } = await startCheck(R, site);
        // far more than the 10 wrong guesses that lock an address out
        for (let i = 0; i < 25; i++) await visit(R, `/verify?${site}`, IPV4_US, uri).expect(403);
        assert.deepEqual(calls, [], 'the probe raised an alert');
        const activity = (await R.admin.get('/admin/activity').set('authorization', ADMIN_AUTH).expect(200)).text;
        assert.ok(!activity.includes('A wrong key or code was tried'), 'the probe is in the feed as a wrong key');
        assert.match(activity, /Nothing has happened since Nginx Pinhole started/);
        assert.ok(key);
    }
    assert.equal(calls.filter((call) => call.startsWith('failure')).length, 0);
    // the address is not locked out: the right key still works
    await visit(R, '/verify', IPV4_US, `/?${MUM_KEY}`).expect(200);
});

test('a token that is not live is a wrong key like any other', async (t) => {
    const clock = { now: Date.now() };
    const { alerts, calls } = spyAlerts();
    const R = await startApp(t, { policy: policy(), alerts, now: () => clock.now });
    const { uri } = await startCheck(R, 'default');
    clock.now += PROBE_TTL_MS;
    // unknown
    await visit(R, '/verify', IPV4_US, `/?pinhole-probe=${'A'.repeat(43)}`).expect(403);
    assert.equal(calls.filter((call) => call.startsWith('failure')).length, 1);
    // expired
    for (let i = 0; i < 9; i++) await visit(R, '/verify', IPV4_US, uri).expect(403);
    assert.equal(calls.filter((call) => call.startsWith('failure')).length, 10);
    const page = await sitePage(R, 'default');
    assert.match(page, /data-probe="expired"/);
    assert.deepEqual(checksOf(page), { reached: 'fail' });
    // ten wrong guesses: the address is locked out, even with the right key
    await visit(R, '/verify', IPV4_US, `/?${MUM_KEY}`).expect(403);
    // a replaced link is dead too
    const first = await startCheck(R, 'films');
    const second = await startCheck(R, 'films');
    assert.notEqual(first.token, second.token);
    await visit(R, '/verify?films', IPV4_ONE, first.uri).expect(403);
    assert.match(await sitePage(R, 'films'), /data-probe="waiting"/);
    assert.ok(calls.some((call) => call.startsWith(`failure ["${IPV4_ONE}"`)));
});

const tempDir = (t: TestContext): string => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pinhole-probe-'));
    t.after(() => {
        fs.rmSync(dir, { recursive: true, force: true });
    });
    return dir;
};

test('the token is in no log line, state file, alert or activity event', async (t) => {
    const stateFile = path.join(tempDir(t), 'state.db');
    const { alerts, calls } = spyAlerts();
    let tokens: string[] = [];
    const R = await startApp(t, { policy: policy(), alerts, stateFile, logLevel: 'debug' });
    R.app.persistence.start();
    const logs = await captureLogs(async () => {
        const used = await startCheck(R, 'default');
        const unused = await startCheck(R, 'films');
        const wrongSite = await startCheck(R, 'codes');
        tokens = [used.token, unused.token, wrongSite.token];
        await visit(R, '/verify', IPV4_US, used.uri).expect(403);
        await visit(R, '/verify', IPV4_US, used.uri).expect(403);
        // refused before the policy is even looked up: still nothing is logged
        await R.get('/verify').set('x-original-uri', used.uri).expect(403);
        await visit(R, '/verify?nosuchsite', IPV4_US, wrongSite.uri).expect(403);
        await visit(R, '/verify?bad%20name', IPV4_US, wrongSite.uri).expect(403);
        // a login in between, so that the state file and the alerts have something in them
        await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
        await visit(R, '/verify', IPV4_ONE, used.uri).expect(200);
        for (const path of [
            '/admin/',
            '/admin/services',
            '/admin/activity',
            '/admin/invites',
            '/admin/keys',
            '/admin/status',
        ]) {
            const page = await R.admin.get(path).set('authorization', ADMIN_AUTH).expect(200);
            for (const token of tokens) assert.ok(!page.text.includes(token), `${path} shows a probe token`);
        }
    });
    R.app.persistence.flush();
    const saved = dumpDatabase(stateFile);
    assert.ok(saved.includes(IPV4_ONE), 'the state database was not written');
    assert.ok(logs.includes('"setup_check":"default"'), 'the probe request is not marked in the log');
    assert.ok(logs.includes('Setup check started.'));
    assert.equal(calls.length, 1, calls.join('\n'));
    for (const token of tokens) {
        assert.ok(!logs.includes(token), 'a probe token is in a log line');
        assert.ok(!saved.includes(token), 'a probe token is in the state file');
        assert.ok(!calls.join('\n').includes(token), 'a probe token is in an alert');
    }
    for (const text of [logs, saved, calls.join('\n')]) assert.ok(!text.includes('pinhole-probe'));
    // a probe that is waiting is on its own site's page only (that is where the link is shown)
    assert.ok((await sitePage(R, 'films')).includes(tokens[1] ?? '-'));
    assert.ok(!(await sitePage(R, 'default')).includes(tokens[1] ?? '-'));
});

test('what the proxy got wrong shows on the page, with the fix', async (t) => {
    const R = await startApp(t, { policy: policy() });
    const check = async (site: string, request: (uri: string) => PromiseLike<unknown>) => {
        const { uri } = await startCheck(R, site);
        await request(uri);
        return sitePage(R, site);
    };

    // $proxy_add_x_forwarded_for, for a visitor who sent a header of their own
    let page = await check('default', (uri) => visit(R, '/verify', `1.2.3.4, ${IPV4_US}`, uri).expect(403));
    assert.equal(checksOf(page)['forwarded'], 'fail');
    assert.match(page, /1 problem found/);
    assert.match(page, /X-Forwarded-For held 2 addresses/);
    assert.match(page, /&quot;1\.2\.3\.4, 8\.8\.8\.8&quot;/);
    assert.match(page, /data-last-request>.*Looked wrong.*X-Forwarded-For held 2 addresses/);
    // the same as two header lines
    page = await check('default', (uri) =>
        R.get('/verify').set('x-forwarded-for', ['1.2.3.4', IPV4_US]).set('x-original-uri', uri).expect(403),
    );
    assert.match(page, /X-Forwarded-For held 2 addresses/);

    // no X-Forwarded-For at all, and one that is not an address (escaped on the page)
    page = await check('default', (uri) => R.get('/verify').set('x-original-uri', uri).expect(403));
    assert.match(page, /<strong>No X-Forwarded-For<\/strong>/);
    page = await check('default', (uri) => visit(R, '/verify', '<b>unknown</b>', uri).expect(403));
    assert.match(page, /X-Forwarded-For was not an IP address/);
    assert.ok(page.includes('&lt;b&gt;unknown&lt;/b&gt;') && !page.includes('<b>unknown</b>'));

    // the proxy's own address (the tests connect from 127.0.0.1)
    page = await check('default', (uri) => visit(R, '/verify', '127.0.0.1', uri).expect(403));
    assert.equal(checksOf(page)['visitor-address'], 'fail');
    assert.match(page, /X-Forwarded-For was 127\.0\.0\.1, which is your proxy&#39;s own address: use/);
    page = await check('default', (uri) => visit(R, '/verify', '::ffff:127.0.0.1', uri).expect(403));
    assert.equal(checksOf(page)['visitor-address'], 'fail');

    // a private address: a warning
    page = await check('default', (uri) => visit(R, '/verify', '192.168.1.20', uri).expect(403));
    assert.equal(checksOf(page)['visitor-address'], 'warn');
    assert.match(page, /The proxy reaches Nginx Pinhole, with 1 warning/);

    // the wrong site name, a name that is not in the file, and one that cannot be a name
    page = await check('films', (uri) => visit(R, '/verify?default', IPV4_US, uri).expect(403));
    assert.equal(checksOf(page)['site'], 'fail');
    assert.match(
        page,
        /Request reached Nginx Pinhole as \/verify\?default, which is the default service, but this is the films service/,
    );
    page = await check('films', (uri) => visit(R, '/verify', IPV4_US, uri).expect(403));
    assert.match(
        page,
        /Request reached Nginx Pinhole as \/verify, which is the default service, but this is the films service/,
    );
    page = await check('films', (uri) => visit(R, '/verify?filmz', IPV4_US, uri).expect(403));
    assert.match(page, /\/verify\?filmz, which is not a service Nginx Pinhole knows/);
    page = await check('films', (uri) => visit(R, '/verify?<i>', IPV4_US, uri).expect(403));
    assert.match(page, /not a possible service name/);
    assert.ok(!page.includes('<i>'));
    // /verify and /verify?default are one site
    page = await check('default', (uri) => visit(R, '/verify?default', IPV4_US, uri).expect(403));
    assert.equal(checksOf(page)['site'], 'pass');

    // x-nipw-* headers passed through, with a config file: a warning, and never their names
    page = await check('default', (uri) =>
        visit(R, '/verify', IPV4_US, uri).set('x-nipw-ip-exclude', '0.0.0.0/0').set('x-nipw-key', 'mine').expect(403),
    );
    assert.equal(checksOf(page)['policy-headers'], 'warn');
    assert.match(page, /2 x-nipw-\* headers came with the request/);
    assert.ok(!page.includes('x-nipw-ip-exclude') && !page.includes('0.0.0.0/0'));

    // no X-Original-URI: the link cannot be seen, but the request for the site is
    const { uri } = await startCheck(R, 'films');
    await R.get('/verify?films').set('x-forwarded-for', IPV4_US).expect(403);
    page = await sitePage(R, 'films');
    assert.match(page, /data-probe="waiting"/);
    assert.deepEqual(checksOf(page), { reached: 'wait', 'original-uri': 'fail' });
    assert.match(page, /Add &quot;proxy_set_header X-Original-URI \$request_uri;&quot;/);
    assert.match(page, /data-last-request>.*Looked wrong.*no X-Original-URI/);
    // X-Original-URI without the query ($uri): requests arrive, the link does not
    const again = await startCheck(R, 'films');
    assert.notEqual(again.uri, uri);
    await visit(R, '/verify?films', IPV4_US, '/').expect(403);
    await visit(R, '/verify?films', IPV4_US, '/').expect(403);
    page = await sitePage(R, 'films');
    assert.deepEqual(checksOf(page), { reached: 'wait', 'other-requests': 'info' });
    assert.match(page, /2 requests for this service have reached Nginx Pinhole since the check started/);
});

test('header modes: the check works for a whitelist in use, and counts headers without naming them', async (t) => {
    const secret = 'k3j9x7q2m5v8b1n4';
    const prefix = `x-nipw-${secret}-`;
    const R = await startApp(t, { policy: headerPolicyProvider(prefix, parseInterval) });
    const token = await adminToken(R);
    // no such site until somebody is on it
    await R.admin
        .post('/admin/setup-check')
        .set('authorization', ADMIN_AUTH)
        .form({ token, site: 'default' })
        .expect(400);
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).set(`${prefix}key`, MUM_KEY).expect(200);

    const good = await startCheck(R, 'default');
    assert.equal(good.link, good.uri);
    await visit(R, '/verify', IPV4_US, good.uri).set(`${prefix}key`, MUM_KEY).expect(403);
    let page = await sitePage(R, 'default');
    assert.deepEqual(checksOf(page), {
        reached: 'pass',
        'original-uri': 'pass',
        site: 'pass',
        forwarded: 'pass',
        'visitor-address': 'pass',
        'policy-headers': 'info',
        answer: 'info',
    });
    assert.match(page, /All checks passed/);
    assert.ok(!page.includes(secret) && !page.includes(MUM_KEY));

    // a proxy host that sends no policy headers is refused, and the row says why
    const bare = await startCheck(R, 'default');
    await visit(R, '/verify', IPV4_US, bare.uri).expect(403);
    page = await sitePage(R, 'default');
    assert.equal(checksOf(page)['policy-headers'], 'fail');
    assert.match(page, /No policy headers arrived/);
});

test('starting a check: POST with the token, for a site that exists, and at most 20 at a time', async (t) => {
    const many = Object.fromEntries(
        Array.from({ length: 22 }, (_, i) => [`site${i}`, { keys: [`key-of-site-number-${i}`] }]),
    );
    const R = await startApp(t, { policy: policy(many) });
    const token = await adminToken(R);
    const post = (fields: Record<string, string>) =>
        R.admin.post('/admin/setup-check').set('authorization', ADMIN_AUTH).form(fields);

    await R.admin.post('/admin/setup-check').form({ token, site: 'site0' }).expect(401);
    const viaGet = await R.admin.get(`/admin/setup-check?token=${token}&site=site0`).set('authorization', ADMIN_AUTH);
    assert.equal(viaGet.status, 405);
    await post({ site: 'site0' }).expect(403, 'BAD TOKEN');
    await post({ token: 'wrong', site: 'site0' }).expect(403, 'BAD TOKEN');
    await post({ token }).expect(400, 'NO SUCH SITE');
    await post({ token, site: 'nosuchsite' }).expect(400, 'NO SUCH SITE');
    await post({ token, site: '../admin' }).expect(400, 'NO SUCH SITE');
    assert.ok(!(await sitePage(R, 'site0')).includes('data-probe='), 'a refused request made a probe');
    // not on the verify port
    await R.post('/admin/setup-check').form({ token, site: 'site0' }).expect(405);
    await R.get('/admin/setup-check').expect(404);

    for (let i = 0; i < 20; i++) await post({ token, site: `site${i}` }).expect(303);
    const full = await post({ token, site: 'site20' }).expect(409);
    assert.match(full.text, /20 checks are waiting already/);
    assert.ok(!(await sitePage(R, 'site20')).includes('data-probe='));
    // checking a site again does not need a free place
    await post({ token, site: 'site5' }).expect(303);
});

test('without admin pages there is no checker: the parameter is an ordinary wrong key', async (t) => {
    const { createApp } = await import('../lib/app.ts');
    const app = createApp('crit', policy());
    await new Promise<void>((resolve) => app.server.listen(0, '127.0.0.1', resolve));
    t.after(() => {
        app.server.close();
        app.server.closeAllConnections();
    });
    const address = app.server.address();
    assert.ok(address !== null && typeof address !== 'string');
    const { clientFor } = await import('./helpers.ts');
    const R = clientFor(address.port);
    for (let i = 0; i < 10; i++) await visit(R, '/verify', IPV4_US, `/?pinhole-probe=${'A'.repeat(43)}`).expect(403);
    await visit(R, '/verify', IPV4_US, `/?${MUM_KEY}`).expect(403);
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
});

test('checklist: real_ip settings that change the address are a warning that names both', () => {
    const rows = seen({ realIpAddress: '81.2.69.200' });
    assert.equal(rows('real-ip').state, 'warn');
    assert.match(rows('real-ip').title, /real_ip changes the visitor's address/);
    assert.match(rows('real-ip').detail, /^The connection came from 81\.2\.69\.160, .* into 81\.2\.69\.200, /);
    assert.match(rows('real-ip').detail, /Behind a CDN/);
    // without the second header, or when the two agree, there is no row
    assert.ok(!seen({}).ids.includes('real-ip'));
});

test('Check setup compares X-Forwarded-For with the $remote_addr the snippet also passes', async (t) => {
    const R = await startApp(t, { policy: policy() });
    const check = async (headers: Record<string, string | string[]>) => {
        const { uri } = await startCheck(R, 'default');
        const call = visit(R, '/verify', IPV4_US, uri);
        for (const [name, value] of Object.entries(headers)) call.set(name, value);
        await call.expect(403);
        return checksOf(await sitePage(R, 'default'));
    };
    // what NPM's stock real_ip settings make of a client's X-Real-IP
    assert.equal((await check({ 'x-pinhole-remote-addr': IPV4_ONE }))['real-ip'], 'warn');
    // the same address, in another spelling, is the same address
    assert.equal((await check({ 'x-pinhole-remote-addr': `::ffff:${IPV4_US}` }))['real-ip'], undefined);
    assert.equal((await check({ 'x-pinhole-remote-addr': IPV4_US }))['real-ip'], undefined);
    // an old snippet, a value that is no address, or two lines: nothing to compare
    assert.equal((await check({}))['real-ip'], undefined);
    assert.equal((await check({ 'x-pinhole-remote-addr': 'nonsense' }))['real-ip'], undefined);
    assert.equal((await check({ 'x-pinhole-remote-addr': [IPV4_ONE, IPV4_ONE] }))['real-ip'], undefined);
    // and it decides nothing: the visitor named in it is not admitted
    await R.get('/verify')
        .set('x-forwarded-for', IPV4_US)
        .set('x-pinhole-remote-addr', IPV4_ONE)
        .set('x-original-uri', `/?${MUM_KEY}`)
        .expect(200);
    await visit(R, '/verify', IPV4_ONE, '/').expect(403);
});
