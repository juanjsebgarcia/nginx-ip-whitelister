import { test } from 'node:test';
import { createTOTP } from '../lib/totp.ts';
import { startApp, login, KEY_LIST_ONE, IPV4_ONE, IPV4_TWO, TOTP_SECRET } from './helpers.ts';

test('TOTP is required to log in but not on later requests', async (t) => {
    const R = await startApp(t);
    // step 1: a good key without a code
    await login(R, IPV4_ONE).set('x-nipw-totp', TOTP_SECRET).expect(403);
    // step 2: key and current code
    await R.get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-nipw-totp', TOTP_SECRET)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}:${createTOTP(TOTP_SECRET)}`)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200);
    // step 3: once whitelisted, no code is asked for
    await R.get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-nipw-totp', TOTP_SECRET)
        .set('x-original-uri', '/some/page')
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200);
});

test('repeated wrong TOTP codes lock the IP out, others unaffected', async (t) => {
    const R = await startApp(t);
    const real = createTOTP(TOTP_SECRET);
    const wrong = real === '000000' ? '000001' : '000000';
    const attempt = (ip: string, code: string) =>
        R.get('/verify')
            .set('x-nipw-key', KEY_LIST_ONE)
            .set('x-nipw-key-isolation', 'disabled')
            .set('x-nipw-totp', TOTP_SECRET)
            .set('x-original-uri', `/?${KEY_LIST_ONE[0]}:${code}`)
            .set('x-forwarded-for', ip);
    for (let i = 0; i < 10; i++) await attempt(IPV4_ONE, wrong).expect(403);
    await attempt(IPV4_ONE, createTOTP(TOTP_SECRET)).expect(403);
    await attempt(IPV4_TWO, createTOTP(TOTP_SECRET)).expect(200);
});
