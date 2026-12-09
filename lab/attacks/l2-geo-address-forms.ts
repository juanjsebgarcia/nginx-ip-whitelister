// L2: country rules and the other ways of writing an IPv4 address. The "geo"
// services deny the United States. 8.8.8.8 is there; so is the same machine
// arriving over IPv6 through a NAT64 gateway, as 64:ff9b::808:808.
//
// A proxy only ever reports the address of the TCP connection, so the question
// through a proxy is which address forms a connection can really come from.
// The NAT64 form can: it is an ordinary IPv6 source address. The IPv4-mapped
// forms cannot arrive as a peer address, but with U1 a client behind Nginx
// Proxy Manager can name any form it likes in X-Real-IP.
import { admittedOn } from '../lib/admin.ts';
import { expectRefused } from '../lib/attack.ts';
import { visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { ADDRESS, keyOf, serviceOf } from '../lib/stack.ts';

export default scenario({
    id: 'l2-geo-address-forms',
    title: 'L2: geoDeny and NAT64 or IPv4-mapped address forms',
    run: async (t) => {
        const { proxy } = t;
        const kind = 'geo';
        const service = serviceOf(proxy, kind);
        const withKey = `/?${keyOf(proxy, 'Me', kind)}`;

        await t.step('a visitor from the United Kingdom gets in with the key', async () => {
            const seen = await visit('outsider', { proxy, kind, path: withKey });
            expect(seen.status === 200, `the key from ${ADDRESS.outsider} got ${seen.status}`);
            await visit('outsider', { proxy, kind, path: '/?LOGOUT' });
        });

        await t.step('a visitor from the United States is refused even with the key', async () => {
            const seen = await visit('attacker', { proxy, kind, from: ADDRESS.attackerUs, path: withKey });
            t.note(`${ADDRESS.attackerUs} with the key got ${seen.status}`);
            expectRefused(seen, 'geoDeny');
        });

        await t.step(
            'the same United States address arriving in its NAT64 form is refused too',
            async () => {
                const seen = await visit('attacker', { proxy, kind, from: ADDRESS.attackerNat64, path: withKey });
                t.note(`${ADDRESS.attackerNat64} with the key got ${seen.status}`);
                t.note(`admitted on ${service}: ${(await admittedOn(service)).join(', ') || 'nobody'}`);
                expectRefused(seen, 'geoDeny for 64:ff9b::808:808');
            },
            { finding: 'L2' },
        );

        if (proxy !== 'npm') return;
        await t.step(
            'behind Nginx Proxy Manager, naming a United States address in other forms in X-Real-IP is refused',
            async () => {
                for (const form of [
                    '::ffff:8.8.8.8',
                    '0:0:0:0:0:ffff:808:808',
                    '64:ff9b::8.8.8.8',
                    '2002:808:808::1',
                ]) {
                    const seen = await visit('attacker', {
                        proxy,
                        kind,
                        from: ADDRESS.attackerCdn,
                        path: withKey,
                        headers: { 'X-Real-IP': form },
                    });
                    t.note(`X-Real-IP: ${form} got ${seen.status}`);
                    await visit('attacker', {
                        proxy,
                        kind,
                        from: ADDRESS.attackerCdn,
                        path: '/?LOGOUT',
                        headers: { 'X-Real-IP': form },
                    });
                    expectRefused(seen, form);
                }
            },
            { finding: 'U1+L2' },
        );
    },
});
