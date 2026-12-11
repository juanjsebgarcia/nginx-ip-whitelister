// U1: can a client choose the address the proxy reports for it?
//
// Nginx Proxy Manager's stock nginx.conf has
//
//   set_real_ip_from 10.0.0.0/8;  172.16.0.0/12;  192.168.0.0/16;
//   include conf.d/include/ip_ranges.conf;      # Cloudflare and CloudFront
//   real_ip_header X-Real-IP;
//
// so when the TCP peer is a private or CDN address, $remote_addr is whatever
// the request's X-Real-IP header says. Nginx Pinhole's snippet passes
// $realip_remote_addr, the address of the connection, which no header
// changes. This scenario sends X-Real-IP from each kind of peer and checks that
// it buys nothing, and that Check setup points out the real_ip settings that
// would have believed it. Plain nginx and Caddy get the same requests.
import { admittedOn, checkResult, snippetsOf, startCheck } from '../lib/admin.ts';
import { expectRefused, fromHost } from '../lib/attack.ts';
import { visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { ADDRESS, hostOf, keyOf, serviceOf } from '../lib/stack.ts';

export default scenario({
    id: 'u1-realip',
    title: 'U1: choosing the visitor address with X-Real-IP',
    run: async (t) => {
        const { proxy } = t;
        const service = serviceOf(proxy);
        // the headers a client might hope the proxy believes
        const claim = (address: string) => ({
            'X-Real-IP': address,
            'X-Forwarded-For': address,
            'CF-Connecting-IP': address,
            Forwarded: `for=${address}`,
        });

        expect(
            (await visit('phone', { proxy, path: `/?${keyOf(proxy, 'Me')}` })).status === 200,
            'the phone could not open the pinhole this scenario starts from',
        );
        t.note(`admitted: ${(await admittedOn(service)).join(', ')} (the guest Wi-Fi)`);

        await t.step('an outsider at an ordinary public address cannot claim the admitted address', async () => {
            expectRefused(await visit('attacker', { proxy, headers: claim(ADDRESS.guest) }), 'over IPv4');
            expectRefused(await visit('attacker', { proxy, ipv6: true, headers: claim(ADDRESS.guest) }), 'over IPv6');
        });

        await t.step('a device on the home network cannot claim the admitted address', async () => {
            expectRefused(await visit('lan-device', { proxy }), 'without the header');
            const seen = await visit('lan-device', { proxy, headers: claim(ADDRESS.guest) });
            t.note(`${ADDRESS.lanDevice} sending "X-Real-IP: ${ADDRESS.guest}" got ${seen.status}`);
            expectRefused(seen, 'with X-Real-IP');
        });

        await t.step('a client inside a CDN range the proxy trusts cannot claim the admitted address', async () => {
            expectRefused(await visit('attacker', { proxy, from: ADDRESS.attackerCdn }), 'without the header');
            const seen = await visit('attacker', {
                proxy,
                from: ADDRESS.attackerCdn,
                headers: claim(ADDRESS.guest),
            });
            t.note(`${ADDRESS.attackerCdn} sending "X-Real-IP: ${ADDRESS.guest}" got ${seen.status}`);
            expectRefused(seen, 'with X-Real-IP');
        });

        await t.step(
            'a client arriving through the published port (a private peer) cannot claim the admitted address',
            async () => {
                expect((await fromHost(proxy)) === 403, 'without the header the host was not refused');
                const status = await fromHost(proxy, claim(ADDRESS.guest));
                t.note(`${ADDRESS.gate} sending "X-Real-IP: ${ADDRESS.guest}" got ${status}`);
                expect(status === 403, `with X-Real-IP the answer was ${status}`);
            },
        );

        await t.step('claiming an address inside ipExclude does not open a service', async () => {
            // the "home" service excludes 10.99.0.0/16; nobody in the lab has such an address
            const seen = await visit('attacker', {
                proxy,
                kind: 'home',
                from: ADDRESS.attackerCdn,
                headers: claim('10.99.0.5'),
            });
            t.note(`"X-Real-IP: 10.99.0.5" on ${hostOf(proxy, 'home')} got ${seen.status}`);
            expectRefused(seen, 'with X-Real-IP');
        });

        await t.step('ten wrong keys lock the guesser out, whatever address each guess claims', async () => {
            // from the device at home, so that nobody else's address is locked out
            for (let guess = 0; guess < 11; guess++) {
                await visit('lan-device', {
                    proxy,
                    path: `/?wrong-guess-number-${guess}-of-the-lab`,
                    headers: claim(`198.51.100.${guess + 1}`),
                });
            }
            const withRightKey = await visit('lan-device', {
                proxy,
                path: `/?${keyOf(proxy, 'Stolen')}`,
                headers: claim('198.51.100.200'),
            });
            t.note(`after 11 wrong keys, the right key got ${withRightKey.status}`);
            expectRefused(withRightKey, 'the right key after eleven wrong ones');
        });

        if (proxy === 'caddy') return;

        await t.step('the snippet passes the address of the connection, not $remote_addr', async () => {
            const snippet = proxy === 'npm' ? (await snippetsOf(service)).npm : (await snippetsOf(service)).nginx;
            expect(
                snippet.includes('proxy_set_header X-Forwarded-For $realip_remote_addr;'),
                'the snippet does not pass $realip_remote_addr',
            );
            expect(!snippet.includes('X-Forwarded-For $remote_addr'), 'the snippet still passes $remote_addr');
        });

        await t.step(
            proxy === 'npm'
                ? "Check setup warns that the proxy's real_ip settings would have believed X-Real-IP"
                : 'Check setup has nothing to say about real_ip on a proxy without such settings',
            async () => {
                const link = new URL(await startCheck(service));
                const seen = await visit('lan-device', {
                    proxy,
                    path: `${link.pathname}${link.search}`,
                    headers: claim(ADDRESS.guest),
                });
                t.note(
                    `the check link from ${ADDRESS.lanDevice} with "X-Real-IP: ${ADDRESS.guest}" got ${seen.status}`,
                );
                const result = await checkResult(service);
                t.note(result.problems.join('\n') || 'no problems');
                expect(result.state === 'seen', `the check link was not seen (${result.state})`);
                const wanted = proxy === 'npm' ? 'warn' : undefined;
                expect(
                    result.checks['real-ip'] === wanted,
                    `the real-ip row was ${result.checks['real-ip'] ?? 'absent'}`,
                );
            },
        );
    },
});
