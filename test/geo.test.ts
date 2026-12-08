import { test } from 'node:test';
import { startApp, IPV4_US } from './helpers.ts';

test('geo allow-list cannot be dodged with IPv6 transition addresses', async (t) => {
    const R = await startApp(t);
    await R.get('/verify').set('x-nipw-geoip-allow', 'DE').set('x-forwarded-for', IPV4_US).expect(403);
    await R.get('/verify').set('x-nipw-geoip-allow', 'DE').set('x-forwarded-for', `::ffff:${IPV4_US}`).expect(403);
    await R.get('/verify').set('x-nipw-geoip-allow', 'DE').set('x-forwarded-for', '2002:808:808::1').expect(403);
    await R.get('/verify').set('x-nipw-geoip-allow', 'DE').set('x-forwarded-for', '64:ff9b::808:808').expect(403);
    await R.get('/verify').set('x-nipw-geoip-allow', 'DE').set('x-forwarded-for', '2001:0:808:808::1').expect(403);
    await R.get('/verify').set('x-nipw-geoip-allow', 'US').set('x-forwarded-for', IPV4_US).expect(200);
    await R.get('/verify').set('x-nipw-geoip-allow', 'DE').set('x-forwarded-for', '192.168.1.10').expect(200);
});

test('country codes in headers are case-insensitive', async (t) => {
    const R = await startApp(t);
    await R.get('/verify').set('x-forwarded-for', IPV4_US).set('x-nipw-geoip-allow', 'us').expect(200);
    await R.get('/verify').set('x-forwarded-for', IPV4_US).set('x-nipw-geoip-allow', 'de').expect(403);
    await R.get('/verify').set('x-forwarded-for', IPV4_US).set('x-nipw-geoip-deny', 'us').expect(403);
});
