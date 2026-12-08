import { test } from 'node:test';
import { startApp, login, KEY_LIST_ONE, IPV4_ONE } from './helpers.js';

test('missing X-Forwarded-For gets denied even with a good key', async t => {
    const R = await startApp(t);
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .expect(403);
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .expect(403);
});

test('X-Forwarded-For that is not an IP gets denied', async t => {
    const R = await startApp(t);
    await login(R, '<img src=x onerror=alert(1)>').expect(403);
    await login(R, '1.2.3.4, 5.6.7.8').expect(403);
    await login(R, 'not-an-ip').expect(403);
});

test('IPv4-mapped IPv6 is treated as the same IPv4 address', async t => {
    const R = await startApp(t);
    await login(R, `::ffff:${IPV4_ONE}`).expect(200);
    await R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200);
});
