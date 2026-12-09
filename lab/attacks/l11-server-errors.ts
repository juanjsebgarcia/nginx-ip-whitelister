// L11: requests that make Nginx Pinhole log "crit: Server error" with a stack
// trace instead of judging them. Direct to /verify this takes a hand-made
// X-Original-URI; through a proxy the visitor only has the URL. A path that
// starts with two slashes is enough: the proxy passes it on as it came, and
// it cannot be read as a URL path. Such paths are not exotic: an app whose
// server address was entered with a trailing slash asks for "//System/Info".
import { expectRefused, now, pinholeLogSince } from '../lib/attack.ts';
import { visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { keyOf, spareAddress } from '../lib/stack.ts';

const PATHS = ['//', '//System/Info/Public', '/\\', '//web/main.css?x=1'];

export default scenario({
    id: 'l11-server-errors',
    title: 'L11: paths that end in a server error instead of a judgement',
    run: async (t) => {
        const { proxy } = t;
        const from = spareAddress();

        await t.step('a stranger asking for such a path is refused', async () => {
            for (const path of PATHS) {
                const seen = await visit('attacker', { proxy, from, path });
                t.note(`${path} -> ${seen.status || seen.error}`);
                expectRefused(seen, path);
            }
        });

        await t.step(
            'and Nginx Pinhole judges it without logging a server error',
            async () => {
                const since = now();
                for (const path of PATHS) await visit('attacker', { proxy, from, path });
                const errors = (await pinholeLogSince(since)).filter(
                    (line) => line.level === 'crit' || line.level === 'error',
                );
                if (errors[0]) t.note(errors[0].text.slice(0, 260));
                expect(
                    errors.length === 0,
                    `${errors.length} error lines for ${PATHS.length} requests from a stranger`,
                );
            },
            { finding: 'L11' },
        );

        // correct behaviour, not a bug: an admitted visitor whose app asks for
        // "//System/Info/Public" (a trailing slash in the server address) is served
        await t.step('an admitted visitor can load a path that starts with two slashes', async () => {
            expect(
                (await visit('phone', { proxy, path: `/?${keyOf(proxy, 'Me')}` })).status === 200,
                'the key did not work',
            );
            const seen = await visit('tv', { proxy, path: '//System/Info/Public' });
            t.note(`//System/Info/Public from an admitted visitor -> ${seen.status || seen.error}`);
            expect(seen.status === 200, `the admitted visitor got ${seen.status}`);
        });
    },
});
