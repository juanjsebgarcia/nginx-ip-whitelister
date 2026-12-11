import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAlerter } from '../lib/alerts.ts';
import { parseRange } from '../lib/cidr.ts';
import { filePolicyProvider, parseConfig } from '../lib/policy.ts';
import {
    GuessGuard,
    KEY_BACKOFF_AFTER,
    KEY_SPACING_MS,
    SERVICE_BACKOFF_AFTER,
    SERVICE_SPACING_MS,
} from '../lib/guesses.ts';
import { createTOTP } from '../lib/totp.ts';
import { parseInterval } from '../lib/time.ts';
import { BAD_KEY, IPV4_ONE, IPV4_TWO, KEY_LIST_ONE, TOTP_SECRET, startApp } from './helpers.ts';
import type { Client } from './helpers.ts';

const MINUTE = 60 * 1000;
const GOOD = KEY_LIST_ONE[0];
const WRONG_CODE = createTOTP(TOTP_SECRET) === '000000' ? '000001' : '000000';

// plain x-nipw-* headers describe the policy; `uri` is what the visitor typed
const ask = (R: Client, ip: string, uri: string, totp = false) => {
    const call = R.get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-nipw-key-isolation', 'disabled')
        .set('x-original-uri', uri)
        .set('x-forwarded-for', ip);
    return totp ? call.set('x-nipw-totp', TOTP_SECRET) : call;
};

const rig = async (t: Parameters<typeof startApp>[0]) => {
    const clock = { now: Date.UTC(2030, 0, 1, 12) };
    const R = await startApp(t, { now: () => clock.now });
    return { R, clock };
};

test('ten wrong keys, then the right key is refused too', async (t) => {
    const { R } = await rig(t);
    for (let i = 0; i < 10; i++) await ask(R, IPV4_ONE, `/?${BAD_KEY}`).expect(403);
    await ask(R, IPV4_ONE, `/?${GOOD}`).expect(403);
    // nine would not have been enough
    for (let i = 0; i < 9; i++) await ask(R, IPV4_TWO, `/?${BAD_KEY}`).expect(403);
    await ask(R, IPV4_TWO, `/?${GOOD}`).expect(200);
});

test('wrong keys and wrong TOTP codes share one counter', async (t) => {
    const { R } = await rig(t);
    for (let i = 0; i < 4; i++) await ask(R, IPV4_ONE, `/?${BAD_KEY}`).expect(403);
    for (let i = 0; i < 3; i++) await ask(R, IPV4_ONE, `/?${GOOD}:${WRONG_CODE}`, true).expect(403);
    for (let i = 0; i < 3; i++) await ask(R, IPV4_ONE, `/?${BAD_KEY}:${WRONG_CODE}`, true).expect(403);
    // 10 in all: the right key and the right code are now refused
    await ask(R, IPV4_ONE, `/?${GOOD}:${createTOTP(TOTP_SECRET)}`, true).expect(403);
    await ask(R, IPV4_ONE, `/?${GOOD}`).expect(403);
});

test('an address that is already whitelisted keeps working while others on it are locked out', async (t) => {
    const { R } = await rig(t);
    await ask(R, IPV4_ONE, `/?${GOOD}`).expect(200);
    for (let i = 0; i < 12; i++) await ask(R, IPV4_ONE, `/?${BAD_KEY}`).expect(200);
    // the TV's ordinary traffic and even a link with a wrong key in it
    await ask(R, IPV4_ONE, '/some/page').expect(200);
    await ask(R, IPV4_ONE, `/?${BAD_KEY}`).expect(200);
    await ask(R, IPV4_ONE, '/?LOGOUT').expect(403);
});

test('a visit that presents nothing is neither counted nor blocked', async (t) => {
    const { R } = await rig(t);
    for (let i = 0; i < 30; i++) await ask(R, IPV4_ONE, '/').expect(403);
    await ask(R, IPV4_ONE, `/?${GOOD}`).expect(200);
});

test('a household whose TV is in is not cut off when someone else on the address guesses', async (t) => {
    const { R } = await rig(t);
    await ask(R, IPV4_ONE, `/?${GOOD}`).expect(200);
    // the guesses are answered by the whitelist check, so they cannot even be counted
    for (let i = 0; i < 10; i++) await ask(R, IPV4_ONE, `/?${BAD_KEY}`).expect(200);
    await ask(R, IPV4_ONE, '/').expect(200);
});

test('the lockout ends with its window', async (t) => {
    const { R, clock } = await rig(t);
    for (let i = 0; i < 10; i++) await ask(R, IPV4_ONE, `/?${BAD_KEY}`).expect(403);
    clock.now += 9 * MINUTE;
    await ask(R, IPV4_ONE, `/?${GOOD}`).expect(403);
    clock.now += 2 * MINUTE;
    await ask(R, IPV4_ONE, `/?${GOOD}`).expect(200);
});

test('IPv6 addresses are counted by /64', async (t) => {
    const { R } = await rig(t);
    for (let i = 0; i < 10; i++) await ask(R, `2001:db8:5:6:${i}::1`, `/?${BAD_KEY}`).expect(403);
    await ask(R, '2001:db8:5:6:ffff::9', `/?${GOOD}`).expect(403);
    await ask(R, '2001:db8:5:7::1', `/?${GOOD}`).expect(200);
});

test('the failures alert fires once, at the moment of the lockout', async (t) => {
    const clock = { now: Date.UTC(2030, 0, 1, 12) };
    const hooks: Record<string, unknown>[] = [];
    const alerts = createAlerter(
        { webhookUrl: 'https://hooks.example.com/nginx-pinhole' },
        {
            now: () => clock.now,
            sender: (request) => {
                hooks.push(JSON.parse(request.body) as Record<string, unknown>);
                return Promise.resolve();
            },
        },
    );
    const R = await startApp(t, { now: () => clock.now, alerts });
    const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
    for (let i = 0; i < 9; i++) await ask(R, IPV4_ONE, `/?${BAD_KEY}`).expect(403);
    await settle();
    assert.equal(hooks.length, 0);
    await ask(R, IPV4_ONE, `/?${BAD_KEY}`).expect(403);
    await settle();
    assert.deepEqual(
        hooks.map((h) => h['event']),
        ['failures'],
    );
    // refused attempts during the lockout add nothing
    for (let i = 0; i < 5; i++) await ask(R, IPV4_ONE, `/?${GOOD}`).expect(403);
    await settle();
    assert.equal(hooks.length, 1);
});

test('the lockout is logged once per window, at warn, without the key', async (t) => {
    const lines: string[] = [];
    const original = console.log;
    console.log = (line) => lines.push(String(line));
    try {
        const clock = { now: Date.UTC(2030, 0, 1, 12) };
        const R = await startApp(t, { now: () => clock.now, logLevel: 'warn' });
        for (let i = 0; i < 15; i++) await ask(R, IPV4_ONE, `/?${BAD_KEY}`).expect(403);
        const locked = lines.filter((l) => l.includes('locked out'));
        assert.equal(locked.length, 1);
        assert.equal((JSON.parse(locked[0] ?? '{}') as { level: string }).level, 'warn');
        assert.ok(!lines.join('\n').includes(BAD_KEY));
    } finally {
        console.log = original;
    }
});

test('with a config file, /verify and /verify?default share the counter', async (t) => {
    const policy = filePolicyProvider(
        parseConfig(JSON.stringify({ services: { default: { keys: [GOOD] } } }), parseInterval, parseRange).sites,
    );
    const R = await startApp(t, { policy });
    const go = (path: string, uri: string) => R.get(path).set('x-forwarded-for', IPV4_ONE).set('x-original-uri', uri);
    for (let i = 0; i < 5; i++) await go('/verify', `/?${BAD_KEY}`).expect(403);
    for (let i = 0; i < 5; i++) await go('/verify?default', `/?${BAD_KEY}`).expect(403);
    await go('/verify', `/?${GOOD}`).expect(403);
    await go('/verify?default', `/?${GOOD}`).expect(403);
});

// ---- beyond one address (lib/guesses.ts) ----

test('IPv6: several /64s of one /56 failing lock out the whole /56, and several /56s of one /48 the /48', async (t) => {
    const { R } = await rig(t);
    // three /64s of 2001:db8:5:600::/56, ten failures each: the /56 is out
    for (const sub of ['600', '601', '602']) {
        for (let i = 0; i < 10; i++) await ask(R, `2001:db8:5:${sub}::${i + 1}`, `/?${BAD_KEY}`).expect(403);
    }
    await ask(R, '2001:db8:5:6ff::1', `/?${GOOD}`).expect(403);
    // another /56 of the same /48 is still fine
    await ask(R, '2001:db8:5:700::1', `/?${GOOD}`).expect(200);
    // three more /56s of the /48 lock out the /48 (60 failures from six /64s)
    for (const sub of ['800', '900', 'a00']) {
        for (let i = 0; i < 10; i++) await ask(R, `2001:db8:5:${sub}::${i + 1}`, `/?${BAD_KEY}`).expect(403);
    }
    await ask(R, '2001:db8:5:b00::1', `/?${GOOD}`).expect(403);
    // the already admitted one is not affected, nor is another /48
    await ask(R, '2001:db8:5:700::1', '/').expect(200);
    await ask(R, '2001:db8:6::1', `/?${GOOD}`).expect(200);
});

test('one /64 alone cannot lock out its /56: a household mistyping stays its own problem', async (t) => {
    const { R } = await rig(t);
    for (let i = 0; i < 30; i++) await ask(R, `2001:db8:7:100::${i + 1}`, `/?${BAD_KEY}`).expect(403);
    await ask(R, '2001:db8:7:101::1', `/?${GOOD}`).expect(200);
});

test('many addresses guessing on one service make it look at one login attempt every few seconds', async (t) => {
    const { R, clock } = await rig(t);
    // 100 failures from 100 addresses: none of them is locked out on its own
    for (let i = 0; i < SERVICE_BACKOFF_AFTER; i++) await ask(R, `198.51.100.${i + 1}`, `/?${BAD_KEY}`).expect(403);
    // the next attempt, even with the right key, has to wait its turn
    await ask(R, IPV4_TWO, `/?${GOOD}`).expect(403);
    clock.now += SERVICE_SPACING_MS;
    await ask(R, IPV4_TWO, `/?${GOOD}`).expect(200);
    // one turn per spacing, whoever takes it
    await ask(R, '203.0.113.1', `/?${GOOD}`).expect(403);
    // admitted devices and plain visits are never held up
    await ask(R, IPV4_TWO, '/').expect(200);
    // the back-off ends with the window
    clock.now += 11 * MINUTE;
    await ask(R, '203.0.113.1', `/?${GOOD}`).expect(200);
    await ask(R, '203.0.113.2', `/?${GOOD}`).expect(200);
});

test('wrong TOTP codes with a right key from many addresses put that key into a back-off of its own', async (t) => {
    const { R, clock } = await rig(t);
    for (let i = 0; i < KEY_BACKOFF_AFTER; i++) {
        await ask(R, `198.51.100.${i + 1}`, `/?${GOOD}:${WRONG_CODE}`, true).expect(403);
    }
    await ask(R, IPV4_ONE, `/?${GOOD}:${createTOTP(TOTP_SECRET)}`, true).expect(403);
    // another key of the service is not held up
    await ask(R, IPV4_ONE, `/?${KEY_LIST_ONE[1]}:${createTOTP(TOTP_SECRET)}`, true).expect(200);
    clock.now += KEY_SPACING_MS;
    await ask(R, IPV4_TWO, `/?${GOOD}:${createTOTP(TOTP_SECRET)}`, true).expect(200);
});

test('a full table of addresses refuses new ones rather than forgetting a lockout', () => {
    const clock = { now: Date.UTC(2030, 0, 1, 12) };
    const guard = new GuessGuard(() => clock.now);
    const attempt = (ip: string) => ({ ip, site: 'default' });
    for (let i = 0; i < 10; i++) guard.fail(attempt(IPV4_ONE));
    assert.equal(guard.check(attempt(IPV4_ONE)), 'address');
    // twenty thousand other addresses fail once each, from far more than one service
    let refused = 0;
    for (let i = 0; i < 20_000; i++) {
        const ip = `10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`;
        if (guard.check({ ip, site: `s${i % 900}` }) !== null) refused++;
        guard.fail({ ip, site: `s${i % 900}` });
    }
    assert.ok(refused > 0, 'the table never filled up');
    // the locked-out address is still locked out, and a new one is refused too
    assert.equal(guard.check(attempt(IPV4_ONE)), 'address');
    assert.equal(guard.check(attempt(IPV4_TWO)), 'full');
    // once the window is over there is room again
    clock.now += 11 * MINUTE;
    assert.equal(guard.check(attempt(IPV4_TWO)), null);
    assert.equal(guard.check(attempt(IPV4_ONE)), null);
});
