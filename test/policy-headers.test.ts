import { test } from 'node:test';
import { headerPolicyProvider } from '../lib/policy.ts';
import { parseInterval } from '../lib/time.ts';
import { startApp, visit, KEY_LIST_ONE, IPV4_ONE, IPV4_TWO } from './helpers.ts';

test('request without any policy headers gets denied', async (t) => {
    const R = await startApp(t);
    await R.get('/verify').set('x-forwarded-for', IPV4_ONE).expect(403);
});

test('legacy netmask-allow header denies good requests', async (t) => {
    const R = await startApp(t);
    await R.get('/verify')
        .set('x-nipw-netmask-allow', '')
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-nipw-key', KEY_LIST_ONE)
        .expect(403);
});

test('legacy netmask-deny header denies good requests', async (t) => {
    const R = await startApp(t);
    await R.get('/verify')
        .set('x-nipw-netmask-deny', '')
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-nipw-key', KEY_LIST_ONE)
        .expect(403);
});

test('secret header prefix: only prefixed headers count', async (t) => {
    const SECRET = 'k3j9x7q2m5v8b1n4';
    const R = await startApp(t, { policy: headerPolicyProvider(`x-nipw-${SECRET}-`, parseInterval) });
    await visit(R, '/verify', IPV4_ONE, `/?${KEY_LIST_ONE[0]}`).set(`x-nipw-${SECRET}-key`, KEY_LIST_ONE).expect(200);
    await visit(R, '/verify', IPV4_TWO, '/')
        .set(`x-nipw-${SECRET}-key`, KEY_LIST_ONE)
        .set('x-nipw-ip-exclude', '0.0.0.0/0')
        .expect(403);
    await visit(R, '/verify', IPV4_TWO, '/?mine')
        .set(`x-nipw-${SECRET}-key`, KEY_LIST_ONE)
        .set('x-nipw-key', 'mine')
        .expect(403);
    await visit(R, '/verify', IPV4_TWO, `/?${KEY_LIST_ONE[0]}`).set('x-nipw-key', KEY_LIST_ONE).expect(403);
});
