import { test } from 'node:test';
import assert from 'node:assert/strict';
import appMaker from '../lib/app.js';
import {
    startApp, login, adminToken, LEGACY_HEADERS, LOG_LEVELS,
    ADMIN_AUTH, ADMIN_PASSWORD, KEY_LIST_ONE, IPV4_ONE,
} from './helpers.js';

test('admin IP delete removes previously allowed IP', async t => {
    const R = await startApp(t);
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200);
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200);
    const token = await adminToken(R);
    await R.admin.post(`/admin/delete?ip=${IPV4_ONE}&whitelist=&token=${token}`).set('authorization', ADMIN_AUTH).expect(303);
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(403);
});

test('admin list cleanup removes previously allowed IP', async t => {
    const R = await startApp(t);
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200);
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200);
    const token = await adminToken(R);
    await R.admin.post(`/admin/delete?ip=all&whitelist=&token=${token}`).set('authorization', ADMIN_AUTH).expect(303);
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(403);
});

test('admin page escapes its output and sets a strict CSP', async t => {
    const R = await startApp(t);
    await login(R, IPV4_ONE).expect(200);
    const page = await R.admin.get('/admin/whitelist').set('authorization', ADMIN_AUTH).expect(200);
    assert.match(page.headers['content-security-policy'] || '', /default-src 'none'/, 'no CSP');
    assert.ok(!page.text.includes(KEY_LIST_ONE[0]), 'full key shown');
    assert.ok(!page.text.includes('Goo..ey1'), 'short key partly shown');
});

test('admin delete refuses GET and requests without the token', async t => {
    const R = await startApp(t);
    await login(R, IPV4_ONE).expect(200);
    await R.admin.get('/admin/delete?ip=all&whitelist=').set('authorization', ADMIN_AUTH).expect(405);
    await R.admin.post('/admin/delete?ip=all&whitelist=').set('authorization', ADMIN_AUTH).expect(403);
    await R.admin.post('/admin/delete?ip=all&whitelist=&token=wrong').set('authorization', ADMIN_AUTH).expect(403);
    await R.get('/verify').set('x-nipw-key', KEY_LIST_ONE).set('x-forwarded-for', IPV4_ONE).expect(200);
    await R.post('/verify').set('x-nipw-key', KEY_LIST_ONE).set('x-forwarded-for', IPV4_ONE).expect(405);
});

test('admin pages are not served on the verify port', async t => {
    const R = await startApp(t);
    await R.get('/admin/whitelist').expect(404);
    await R.get('/admin/whitelist').set('authorization', ADMIN_AUTH).expect(404);
    await R.post('/admin/delete?ip=all&whitelist=').expect(405);
});

test('admin pages need the password', async t => {
    const R = await startApp(t);
    await R.admin.get('/admin/whitelist').expect(401);
    await R.admin.get('/admin/whitelist').set('authorization', 'Basic ' + Buffer.from('admin:wrong').toString('base64')).expect(401);
    await R.admin.get('/admin/whitelist').set('authorization', 'Basic ' + Buffer.from(`root:${ADMIN_PASSWORD}`).toString('base64')).expect(401);
    await R.admin.get('/admin/whitelist').set('authorization', ADMIN_AUTH).expect(200);
    await R.admin.get('/').set('authorization', ADMIN_AUTH).expect(303);
    await R.admin.get('/verify').set('authorization', ADMIN_AUTH).expect(404);
});

test('repeated wrong admin passwords get locked out', async t => {
    const R = await startApp(t);
    const wrong = 'Basic ' + Buffer.from('admin:wrong').toString('base64');
    for (let i = 0; i < 10; i++) await R.admin.get('/admin/whitelist').set('authorization', wrong).expect(401);
    await R.admin.get('/admin/whitelist').set('authorization', ADMIN_AUTH).expect(429);
});

test('without an admin password there is no admin app', () => {
    assert.ok(!appMaker('crit', LOG_LEVELS, LEGACY_HEADERS).admin, 'admin app exists');
});
