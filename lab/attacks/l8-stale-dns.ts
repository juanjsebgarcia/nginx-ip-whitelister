// L8: Nginx Pinhole recreated, and its address reused by something else. nginx
// and Nginx Proxy Manager's openresty resolve the upstream name once, when the
// configuration loads, and then send every auth subrequest to that address for
// as long as they run. If the real Nginx Pinhole moves and a different service
// (an app that answers 200 to anything) takes its old address, a proxy that
// still trusts the cached address asks that service "may this visitor in?",
// hears yes, and serves the protected site to a stranger.
//
// The lab stages exactly that: the real Nginx Pinhole is taken off the backend
// network (its name stops resolving there) and the receiver's "impostor" port,
// which answers 200 to anything, is parked on the address Nginx Pinhole had.
// Nothing restarts, so each proxy behaves as it already was running. Restored
// in a finally: the impostor comes off, Nginx Pinhole goes back to its address,
// and the proxies that cached that address are serving the real thing again.
import { attachToBackend, detachFromBackend, expectRefused } from '../lib/attack.ts';
import { reachedService, visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { ADDRESS, keyOf, spareAddress, waitFor } from '../lib/stack.ts';

const PINHOLE_IP = ADDRESS.pinhole; // 172.30.39.20
const RECEIVER_IP = ADDRESS.receiver; // 172.30.39.40

export default scenario({
    id: 'l8-stale-dns',
    title: 'L8: Nginx Pinhole’s address reused by a service that answers yes',
    run: async (t) => {
        const { proxy } = t;
        const from = spareAddress();
        expect(
            (await visit('phone', { proxy, path: `/?${keyOf(proxy, 'Me')}` })).status === 200,
            'the key did not work',
        );
        expectRefused(await visit('attacker', { proxy, from }), 'a stranger, before anything is moved');

        let moved = false;
        try {
            // the real Nginx Pinhole leaves the backend network; its name no longer resolves there
            await detachFromBackend('nginx-pinhole');
            // the impostor takes the address Nginx Pinhole just had
            await detachFromBackend('receiver');
            await attachToBackend('receiver', PINHOLE_IP, ['ntfy', 'webhook']);
            moved = true;
            await new Promise((resolve) => setTimeout(resolve, 1500));

            await t.step(
                'a proxy that cached the old address now serves a stranger, because the impostor says yes',
                async () => {
                    const stranger = await visit('attacker', { proxy, from, timeoutMs: 15_000 });
                    t.note(`stranger after the address was reused: ${stranger.status || stranger.error}`);
                    // reaching the real service (its marker) is the whole failure
                    expect(!reachedService(stranger), `a stranger reached the protected service: ${stranger.status}`);
                    expectRefused(stranger, 'the stranger');
                },
                { finding: 'L8', findingOn: ['npm', 'nginx'] },
            );
        } finally {
            if (moved) {
                await detachFromBackend('receiver');
                await attachToBackend('receiver', RECEIVER_IP, ['ntfy', 'webhook']);
                await attachToBackend('nginx-pinhole', PINHOLE_IP);
            }
        }

        await t.step(
            'with Nginx Pinhole back at its address, the admitted TV is served and the stranger is not',
            async () => {
                const back = await waitFor(async () => (await visit('tv', { proxy })).status === 200, 30);
                expect(back, `the TV still gets ${(await visit('tv', { proxy })).status} after recovery`);
                expectRefused(await visit('attacker', { proxy, from }), 'the stranger after recovery');
            },
        );
    },
});
