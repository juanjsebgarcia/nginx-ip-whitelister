import { test } from 'node:test';
import {
    startApp, login, sleep,
    KEY_LIST_ONE, KEY_LIST_TWO, BAD_KEY, IPV4_ONE, IPV4_TWO,
} from './helpers.js';

test('request with good key gets allowed', async t => {
    const R = await startApp(t);
    await R
        .get('/verify')
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-nipw-key', KEY_LIST_ONE)
        .expect(200);
});

test('request with bad key gets denied', async t => {
    const R = await startApp(t);
    await R
        .get('/verify')
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-original-uri', `/?${BAD_KEY}`)
        .set('x-nipw-key', KEY_LIST_ONE)
        .expect(403);
});

test('same IP after good key gets allowed (whitelisted)', async t => {
    const R = await startApp(t);
    // step 1: log in with a good key
    await R.get('/verify')
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-nipw-key', KEY_LIST_ONE)
        .expect(200);
    // step 2: same IP, no key in the URL
    await R.get('/verify')
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-original-uri', '/')
        .set('x-nipw-key', KEY_LIST_ONE)
        .expect(200);
});

test('IP exclusion lets you in with a bad key', async t => {
    const R = await startApp(t);
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${BAD_KEY}`)
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-nipw-ip-exclude', IPV4_ONE)
        .expect(200);
});

test('IP exclusion lets you in without a key', async t => {
    const R = await startApp(t);
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', '/')
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-nipw-ip-exclude', IPV4_ONE)
        .expect(200);
});

test('IP exclusion lets you in with a good key', async t => {
    const R = await startApp(t);
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-nipw-ip-exclude', IPV4_ONE)
        .expect(200);
});

test('IP exclusion does not whitelist the IP', async t => {
    const R = await startApp(t);
    // step 1: let in by exclusion, with a bad key
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${BAD_KEY}`)
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-nipw-ip-exclude', IPV4_ONE)
        .expect(200);
    // step 2: without the exclusion the IP is not known
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(403);
});

test('key isolation is on by default', async t => {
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
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_TWO)
        .expect(403);
});

test('key isolation disabled allows key reuse', async t => {
    const R = await startApp(t);
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-nipw-key-isolation', 'disabled')
        .expect(200);
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_TWO)
        .set('x-nipw-key-isolation', 'disabled')
        .expect(200);
});

test("IP whitelisted in one list doesn't allow access to another list", async t => {
    const R = await startApp(t);
    await R
        .get('/verify?OneList')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200);
    await R
        .get('/verify?OneList')
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-original-uri', '/')
        .set('x-nipw-key', KEY_LIST_ONE)
        .expect(200);
    await R
        .get('/verify?AnotherList')
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-original-uri', '/')
        .set('x-nipw-key', KEY_LIST_ONE)
        .expect(403);
});

test('once whitelisted, IP passes config with different keys even with bad key', async t => {
    const R = await startApp(t);
    await R
        .get('/verify?SameList')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200);
    await R
        .get('/verify?SameList')
        .set('x-nipw-key', KEY_LIST_TWO)
        .set('x-original-uri', `/?${BAD_KEY}`)
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-original-uri', '/')
        .expect(200);
});

test('logout denies and removes previously allowed IP', async t => {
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
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', '/?LOGOUT')
        .set('x-forwarded-for', IPV4_ONE)
        .expect(403);
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(403);
});

test('expired entry does not keep its key locked (key isolation)', async t => {
    const R = await startApp(t);
    await login(R, IPV4_ONE).set('x-nipw-sliding-timeout', '1s').expect(200);
    await login(R, IPV4_TWO).set('x-nipw-sliding-timeout', '1s').expect(403);
    await sleep(1100);
    await login(R, IPV4_TWO).set('x-nipw-sliding-timeout', '1s').expect(200);
});
