import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../lib/app.ts';
import { AdminGuard, GLOBAL_DELAY_MS, GLOBAL_SLOW_AFTER } from '../middleware/admin_auth.ts';
import {
    startApp,
    login,
    adminToken,
    LEGACY_HEADERS,
    ADMIN_AUTH,
    ADMIN_PASSWORD,
    KEY_LIST_ONE,
    IPV4_ONE,
} from './helpers.ts';

test('admin IP delete removes previously allowed IP', async (t) => {
    const R = await startApp(t);
    await R.get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200);
    await R.get('/verify').set('x-nipw-key', KEY_LIST_ONE).set('x-forwarded-for', IPV4_ONE).expect(200);
    const token = await adminToken(R);
    await R.admin
        .post(`/admin/delete?ip=${IPV4_ONE}&whitelist=&token=${token}`)
        .set('authorization', ADMIN_AUTH)
        .expect(303);
    await R.get('/verify').set('x-nipw-key', KEY_LIST_ONE).set('x-forwarded-for', IPV4_ONE).expect(403);
});

test('admin list cleanup removes previously allowed IP', async (t) => {
    const R = await startApp(t);
    await R.get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200);
    await R.get('/verify').set('x-nipw-key', KEY_LIST_ONE).set('x-forwarded-for', IPV4_ONE).expect(200);
    const token = await adminToken(R);
    await R.admin.post(`/admin/delete?ip=all&whitelist=&token=${token}`).set('authorization', ADMIN_AUTH).expect(303);
    await R.get('/verify').set('x-nipw-key', KEY_LIST_ONE).set('x-forwarded-for', IPV4_ONE).expect(403);
});

test('admin page escapes its output and sets a strict CSP', async (t) => {
    const R = await startApp(t);
    await login(R, IPV4_ONE).expect(200);
    const page = await R.admin.get('/admin/').set('authorization', ADMIN_AUTH).expect(200);
    assert.match(String(page.headers['content-security-policy'] ?? ''), /default-src 'none'/, 'no CSP');
    assert.ok(!page.text.includes(KEY_LIST_ONE[0]), 'full key shown');
    assert.ok(!page.text.includes('Goo..ey1'), 'short key partly shown');
});

test('admin delete refuses GET and requests without the token', async (t) => {
    const R = await startApp(t);
    await login(R, IPV4_ONE).expect(200);
    await R.admin.get('/admin/delete?ip=all&whitelist=').set('authorization', ADMIN_AUTH).expect(405);
    await R.admin.post('/admin/delete?ip=all&whitelist=').set('authorization', ADMIN_AUTH).expect(403);
    await R.admin.post('/admin/delete?ip=all&whitelist=&token=wrong').set('authorization', ADMIN_AUTH).expect(403);
    await R.get('/verify').set('x-nipw-key', KEY_LIST_ONE).set('x-forwarded-for', IPV4_ONE).expect(200);
    await R.post('/verify').set('x-nipw-key', KEY_LIST_ONE).set('x-forwarded-for', IPV4_ONE).expect(405);
});

test('admin pages are not served on the verify port', async (t) => {
    const R = await startApp(t);
    await R.get('/admin/').expect(404);
    await R.get('/admin/').set('authorization', ADMIN_AUTH).expect(404);
    await R.post('/admin/delete?ip=all&whitelist=').expect(405);
});

test('admin pages need the password', async (t) => {
    const R = await startApp(t);
    await R.admin.get('/admin/').expect(401);
    await R.admin
        .get('/admin/')
        .set('authorization', 'Basic ' + Buffer.from('admin:wrong').toString('base64'))
        .expect(401);
    await R.admin
        .get('/admin/')
        .set('authorization', 'Basic ' + Buffer.from(`root:${ADMIN_PASSWORD}`).toString('base64'))
        .expect(401);
    await R.admin.get('/admin/').set('authorization', ADMIN_AUTH).expect(200);
    await R.admin.get('/').set('authorization', ADMIN_AUTH).expect(303);
    await R.admin.get('/verify').set('authorization', ADMIN_AUTH).expect(404);
});

test('repeated wrong admin passwords are slowed down, and the right one still works', async (t) => {
    const R = await startApp(t);
    const wrong = 'Basic ' + Buffer.from('admin:wrong').toString('base64');
    const timed = async (auth: string, status: number): Promise<number> => {
        const started = Date.now();
        await R.admin.get('/admin/').set('authorization', auth).expect(status);
        return Date.now() - started;
    };
    // the first ten are answered at once
    for (let i = 0; i < 10; i++) assert.ok((await timed(wrong, 401)) < 500);
    // the right password is never refused or held back by them
    assert.ok((await timed(ADMIN_AUTH, 200)) < 500);
    // the eleventh wrong one waits a second, and the right one still works at once
    assert.ok((await timed(wrong, 401)) >= 950);
    assert.ok((await timed(ADMIN_AUTH, 200)) < 500);
});

test('the admin guard: delays double from 1 s to 30 s per address, with a floor once many addresses fail', () => {
    const clock = { now: Date.UTC(2030, 0, 1) };
    const guard = new AdminGuard(() => clock.now);
    const delays = Array.from({ length: 18 }, () => guard.fail('192.0.2.1').delayMs);
    assert.deepEqual(delays, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000]);
    // one alert per address, at the tenth
    const alerts = Array.from({ length: 12 }, () => guard.fail('192.0.2.2').alert);
    assert.deepEqual(alerts.map((a, i) => (a ? i + 1 : 0)).filter(Boolean), [10]);
    // IPv6 is counted by /64
    for (let i = 0; i < 10; i++) guard.fail(`2001:db8:1:2::${i + 1}`);
    assert.equal(guard.fail('2001:db8:1:2::ffff').delayMs, 1000);
    // the window ends: a fresh count
    clock.now += 11 * 60 * 1000;
    assert.equal(guard.fail('192.0.2.1').delayMs, 0);
    // more than GLOBAL_SLOW_AFTER from everyone: every wrong one waits
    for (let i = 0; i < GLOBAL_SLOW_AFTER; i++) guard.fail(`198.51.100.${i % 250}`);
    assert.equal(guard.fail('203.0.113.9').delayMs, GLOBAL_DELAY_MS);
});

test('without an admin password there is no admin app', () => {
    assert.ok(!createApp('crit', LEGACY_HEADERS).admin, 'admin app exists');
});
