// What happens when Nginx Pinhole's name cannot be resolved at the moment the
// proxy starts. nginx (and Nginx Proxy Manager's openresty) resolve an upstream
// name once, when the configuration is loaded; Caddy resolves per request. So a
// proxy restarted while Nginx Pinhole is down behaves differently, and the
// home-user question is the same either way: does it fail closed (refuse
// everyone) or fail open (let everyone in)?
//
// This restarts one proxy with Nginx Pinhole stopped, then restores both. It
// runs per proxy because the behaviour is the proxy's.
import { expectRefused, pinholeAnswers, reloadProxy, restartProxy, startPinhole, stopPinhole } from '../lib/attack.ts';
import { visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { keyOf, spareAddress, waitFor } from '../lib/stack.ts';

export default scenario({
    id: 'startup-resolve',
    title: 'the proxy starts while Nginx Pinhole is unreachable',
    run: async (t) => {
        const { proxy } = t;
        const from = spareAddress();
        expect(
            (await visit('phone', { proxy, path: `/?${keyOf(proxy, 'Me')}` })).status === 200,
            'the key did not work',
        );

        let restored = false;
        try {
            await stopPinhole();
            expect(!(await pinholeAnswers()), 'Nginx Pinhole was still answering after it was stopped');

            // Fail-closed is the security property and must hold on every proxy. Whether
            // the proxy itself comes up is an availability matter recorded in the notes,
            // not asserted: nginx and Nginx Proxy Manager resolve the upstream name at
            // start and refuse to start at all when it does not resolve (a connection
            // refused, status 0, so the proxy's other sites and NPM's own UI are down
            // too), while Caddy starts and answers an error. Either way, nobody gets in.
            await t.step('restarted with Nginx Pinhole down, the proxy lets nobody in', async () => {
                await restartProxy(proxy);
                // give the proxy a moment to come up (or fail to)
                await new Promise((resolve) => setTimeout(resolve, 3000));
                const tv = await visit('tv', { proxy, timeoutMs: 20_000 });
                const stranger = await visit('attacker', { proxy, from, timeoutMs: 20_000 });
                const how =
                    tv.status === 0
                        ? 'the proxy itself did not start (connection refused)'
                        : 'the proxy started and answers an error';
                t.note(
                    `admitted TV: ${tv.status || tv.error}; stranger: ${stranger.status || stranger.error} — ${how}`,
                );
                expectRefused(tv, 'the admitted TV');
                expectRefused(stranger, 'the stranger');
            });
        } finally {
            await startPinhole();
            // the proxy resolved the name (or failed to) at start, so make it read the config again now that the name is back
            try {
                await restartProxy(proxy);
            } catch {
                await reloadProxy(proxy).catch(() => undefined);
            }
            restored = await waitFor(async () => (await visit('tv', { proxy })).status === 200, 40);
        }

        await t.step('with Nginx Pinhole back and the proxy restarted, the admitted TV is served again', () => {
            expect(restored, 'the admitted TV was not served again after recovery');
            return Promise.resolve();
        });
    },
});
