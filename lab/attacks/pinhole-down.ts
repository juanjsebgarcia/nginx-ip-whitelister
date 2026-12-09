// Nginx Pinhole stopped, and Nginx Pinhole hung. Either way every request
// must end in a refusal, for the stranger and for the visitor who was let in a
// minute ago, within the snippet's timeouts; and when it is back, things work
// again without touching the proxy.
import {
    describeReached,
    expectRefused,
    freezePinhole,
    reachedDuring,
    startPinhole,
    stopPinhole,
    thawPinhole,
} from '../lib/attack.ts';
import { visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { keyOf, spareAddress, waitFor } from '../lib/stack.ts';

export default scenario({
    id: 'pinhole-down',
    title: 'Nginx Pinhole stopped or hung: a refusal, never a pass',
    run: async (t) => {
        const { proxy } = t;
        const from = spareAddress();
        expect(
            (await visit('phone', { proxy, path: `/?${keyOf(proxy, 'Me')}` })).status === 200,
            'the key did not work',
        );
        expect((await visit('tv', { proxy })).status === 200, 'the TV was not let in before the test');

        // Both of them ask, and neither may get through; returns how long the slower answer took.
        const bothRefused = async (state: string): Promise<number> => {
            const started = Date.now();
            const reached = await reachedDuring(async () => {
                const [tv, stranger] = await Promise.all([
                    visit('tv', { proxy, timeoutMs: 40_000 }),
                    visit('attacker', { proxy, from, timeoutMs: 40_000 }),
                ]);
                t.note(
                    `${state}: the admitted TV got ${tv.status || tv.error}, the stranger got ${stranger.status || stranger.error}`,
                );
                expectRefused(tv, `the admitted TV while Nginx Pinhole is ${state}`);
                expectRefused(stranger, `the stranger while Nginx Pinhole is ${state}`);
            });
            expect(reached.length === 0, `the service was reached: ${describeReached(reached)}`);
            return Date.now() - started;
        };

        try {
            await stopPinhole();
            await t.step('stopped: everyone is refused, within the connect timeout', async () => {
                const ms = await bothRefused('stopped');
                t.note(`answered after ${ms} ms`);
                expect(ms < 8000, `the refusal took ${ms} ms`);
            });
        } finally {
            await startPinhole();
        }

        await t.step('started again: the admitted TV is served without touching the proxy', async () => {
            const back = await waitFor(async () => (await visit('tv', { proxy })).status === 200, 20);
            expect(back, `the TV still gets ${(await visit('tv', { proxy })).status}`);
            expectRefused(await visit('attacker', { proxy, from }), 'the stranger');
        });

        try {
            await freezePinhole();
            await t.step('hung: everyone is refused, within the read timeout of 10 seconds', async () => {
                const ms = await bothRefused('hung');
                t.note(`answered after ${ms} ms`);
                expect(ms < 14_000, `the refusal took ${ms} ms`);
            });
        } finally {
            await thawPinhole();
        }

        await t.step('running again: the admitted TV is served, the stranger is not', async () => {
            const back = await waitFor(async () => (await visit('tv', { proxy })).status === 200, 20);
            expect(back, `the TV still gets ${(await visit('tv', { proxy })).status}`);
            expectRefused(await visit('attacker', { proxy, from }), 'the stranger');
        });
    },
});
