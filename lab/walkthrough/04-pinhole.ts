// README steps 5 and 6: the phone on the guest Wi-Fi opens the link with the
// key, the TV on that Wi-Fi then needs no key, everyone else stays out, and
// ?LOGOUT closes it again.
import { admittedOn } from '../lib/admin.ts';
import { browse, leaked, reachedService, visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { ADDRESS, hostOf, keyOf, serviceOf } from '../lib/stack.ts';

export default scenario({
    id: '04-pinhole',
    title: 'open a pinhole from the guest Wi-Fi, use it from the TV, close it',
    run: async (t) => {
        const { proxy } = t;
        const service = serviceOf(proxy);

        await t.step('before anyone has a key, the TV is refused', async () => {
            const seen = await visit('tv', { proxy });
            expect(seen.status === 403, `expected 403, got ${seen.status} ${seen.error ?? ''}`);
            expect(!leaked(seen), 'the service showed through the refusal');
        });

        await t.step(`the phone opens https://${hostOf(proxy)}/?<key> and sees the service`, async () => {
            const seen = await browse('phone', { proxy, path: `/?${keyOf(proxy, 'Me')}` });
            t.note(`${seen.ok} of ${seen.requests} requests answered 200, ${seen.bytes} bytes`);
            expect(reachedService(seen), `the page did not load: ${seen.status} ${seen.error ?? ''}`);
            expect(
                seen.ok === seen.requests && seen.requests >= 12,
                `some requests failed: ${JSON.stringify(seen.statuses)}`,
            );
        });

        await t.step('the admin panel lists the guest network’s public address, not the phone’s own', async () => {
            const admitted = await admittedOn(service);
            t.note(`admitted on ${service}: ${admitted.join(', ')}`);
            expect(admitted.length === 1 && admitted[0] === ADDRESS.guest, `expected only ${ADDRESS.guest}`);
        });

        await t.step('the TV on the same Wi-Fi loads the whole service with no key', async () => {
            const seen = await browse('tv', { proxy });
            t.note(`${seen.ok} of ${seen.requests} requests answered 200`);
            expect(reachedService(seen), `the page did not load: ${seen.status} ${seen.error ?? ''}`);
            expect(seen.ok === seen.requests, `some requests failed: ${JSON.stringify(seen.statuses)}`);
        });

        await t.step('an outsider gets 403 and nothing of the service', async () => {
            for (const path of ['/', '/web/main.css', '/System/Info/Public', '/Items/1/Images/Primary']) {
                const seen = await visit('outsider', { proxy, path });
                expect(seen.status === 403, `${path}: expected 403, got ${seen.status} ${seen.error ?? ''}`);
                expect(!leaked(seen), `${path}: the service showed through`);
            }
            const overIpv6 = await visit('outsider', { proxy, ipv6: true });
            expect(overIpv6.status === 403, `over IPv6: expected 403, got ${overIpv6.status} ${overIpv6.error ?? ''}`);
        });

        await t.step('a device on the home network is refused like anyone else: nothing excludes it', async () => {
            const seen = await visit('lan-device', { proxy });
            expect(seen.status === 403, `expected 403, got ${seen.status} ${seen.error ?? ''}`);
        });

        await t.step(
            'with the home network in ipExclude, the device at home needs no key; an outsider still does',
            async () => {
                const atHome = await browse('lan-device', { proxy, kind: 'home' });
                expect(
                    reachedService(atHome) && atHome.ok === atHome.requests,
                    `at home: ${JSON.stringify(atHome.statuses)}`,
                );
                const outside = await visit('outsider', { proxy, kind: 'home' });
                expect(outside.status === 403, `the outsider got ${outside.status} on the service with ipExclude`);
            },
        );

        await t.step('?LOGOUT from the phone closes the pinhole for the TV too', async () => {
            const bye = await visit('phone', { proxy, path: '/?LOGOUT' });
            expect(bye.status === 403, `?LOGOUT answered ${bye.status}`);
            const tv = await visit('tv', { proxy });
            expect(tv.status === 403, `after the logout the TV got ${tv.status}`);
            expect((await admittedOn(service)).length === 0, 'the admin panel still lists an address');
        });
    },
});
