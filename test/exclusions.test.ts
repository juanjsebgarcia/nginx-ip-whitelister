import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Client } from './helpers.ts';
import { startApp, visit, login, IPV4_ONE, IPV4_TWO, KEY_LIST_ONE } from './helpers.ts';

const IPV6 = '2001:db8:aaaa:bbbb::1';

const withExclude = (R: Client, ip: string, range: string) =>
    visit(R, '/verify', ip, '/').set('x-nipw-key', KEY_LIST_ONE).set('x-nipw-ip-exclude', range);

test('ipExclude lets matching IPv4 and IPv6 visitors in, never across families', async (t) => {
    const R = await startApp(t);
    await withExclude(R, IPV4_ONE, '1.2.3.0/24').expect(200);
    await withExclude(R, IPV4_TWO, '1.2.3.0/24').expect(403);
    await withExclude(R, IPV6, '2001:db8:aaaa::/48').expect(200);
    await withExclude(R, IPV6, '1.2.3.0/24').expect(403);
    await withExclude(R, IPV4_ONE, '::/0').expect(403);
    await withExclude(R, IPV4_ONE, '0.0.0.0/0').expect(200);
    await withExclude(R, IPV6, '::/0').expect(200);
});

test('an invalid ip-exclude header fails closed (never 200)', async (t) => {
    const R = await startApp(t);
    for (const bad of ['garbage', '1.2.3.4/99', '1.2.3.4/', '1.2.3.4 junk']) {
        const res = await withExclude(R, IPV4_ONE, bad);
        assert.notEqual(res.status, 200, `"${bad}" was approved`);
    }
    // not even with a valid key in the URL
    const res = await login(R, IPV4_ONE).set('x-nipw-ip-exclude', 'garbage');
    assert.notEqual(res.status, 200);
});
