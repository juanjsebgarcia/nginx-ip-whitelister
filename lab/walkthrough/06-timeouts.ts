// The two timeouts, on a service with short ones (fixedTimeout 12s,
// slidingTimeout 4s in lab/config/pinhole.lab.json).
import { visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { keyOf, sleep } from '../lib/stack.ts';

export default scenario({
    id: '06-timeouts',
    title: 'access ends after the sliding and the fixed timeout',
    run: async (t) => {
        const { proxy } = t;
        const kind = 'short';
        const login = () => visit('phone', { proxy, kind, path: `/?${keyOf(proxy, 'Me', kind)}` });
        const tv = () => visit('tv', { proxy, kind });

        await t.step('sliding timeout: 4 seconds without a request end the access', async () => {
            expect((await login()).status === 200, 'the key did not open the service');
            expect((await tv()).status === 200, 'the TV was not let in straight after');
            await sleep(6000);
            const later = await tv();
            expect(later.status === 403, `after 6 idle seconds the TV got ${later.status}`);
        });

        await t.step('fixed timeout: 12 seconds after opening, access ends however busy the TV is', async () => {
            const opened = Date.now();
            expect((await login()).status === 200, 'the key did not open the service');
            const seen: string[] = [];
            let lastOk = 0;
            let refusedAt = 0;
            // a request every 2 seconds keeps the sliding timeout away
            while (Date.now() - opened < 20_000 && refusedAt === 0) {
                await sleep(2000);
                const status = (await tv()).status;
                const at = Date.now() - opened;
                seen.push(`${(at / 1000).toFixed(0)}s=${status}`);
                if (status === 200) lastOk = at;
                else refusedAt = at;
            }
            t.note(seen.join(' '));
            expect(lastOk >= 8000, 'access ended long before the fixed timeout');
            expect(refusedAt > 0 && refusedAt < 18_000, 'access did not end at the fixed timeout');
        });
    },
});
