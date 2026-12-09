// Large headers and request bodies. The check request carries every header the
// visitor sent (the snippets do not turn that off) but no body. So: does a
// stranger's body ever reach the service, does an admitted visitor's upload
// arrive whole, and what happens when the headers are bigger than Nginx
// Pinhole's own limit (Node's 16 kB for a whole header block), which is below
// what nginx accepts from a browser (four buffers of 8 kB).
import {
    describeReached,
    expectRawRefused,
    expectRefused,
    now,
    pinholeLogSince,
    reachedDuring,
    request,
} from '../lib/attack.ts';
import { raw, statusLines, visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { keyOf, spareAddress } from '../lib/stack.ts';

const cookies = (count: number, bytes: number): Record<string, string> =>
    Object.fromEntries(Array.from({ length: count }, (_, n) => [`X-Lab-Cookie-${n}`, 'c'.repeat(bytes)]));

export default scenario({
    id: 'big-requests',
    title: 'large headers and bodies on the visitor’s request',
    run: async (t) => {
        const { proxy } = t;
        const from = spareAddress();

        await t.step('a stranger’s request body never reaches the service, in any framing', async () => {
            const reached = await reachedDuring(async () => {
                expectRefused(
                    await visit('attacker', { proxy, from, method: 'POST', path: '/upload', bodyBytes: 200_000 }),
                    'a 200 kB POST',
                );
                expectRawRefused(
                    await raw('attacker', { proxy, from }, [
                        {
                            data: request(
                                proxy,
                                'POST /upload HTTP/1.1',
                                ['Transfer-Encoding: chunked', 'Connection: close'],
                                '5\r\nhello\r\n0\r\n\r\n',
                            ),
                        },
                    ]),
                    'a chunked POST',
                );
                expectRawRefused(
                    await raw('attacker', { proxy, from }, [
                        {
                            data: request(
                                proxy,
                                'POST /upload HTTP/1.1',
                                ['Content-Length: 100000', 'Connection: close'],
                                'only the start',
                            ),
                        },
                    ]),
                    'a POST that announces more than it sends',
                );
            });
            expect(reached.length === 0, `the service was reached: ${describeReached(reached)}`);
        });

        await t.step('a stranger with oversized headers is refused', async () => {
            const reached = await reachedDuring(async () => {
                for (const [what, headers] of [
                    ['one 9 kB header', cookies(1, 9000)],
                    ['three 7 kB headers', cookies(3, 7000)],
                    ['a hundred 300-byte headers', cookies(100, 300)],
                ] as const) {
                    const seen = await visit('attacker', { proxy, from, headers });
                    t.note(`${what} -> ${seen.status || seen.error}`);
                    expectRefused(seen, what);
                }
                const longUrl = await visit('attacker', { proxy, from, path: `/?${'k'.repeat(7000)}` });
                t.note(`a 7 kB query string -> ${longUrl.status || longUrl.error}`);
                expectRefused(longUrl, 'a 7 kB query string');
            });
            expect(reached.length === 0, `the service was reached: ${describeReached(reached)}`);
        });

        expect(
            (await visit('phone', { proxy, path: `/?${keyOf(proxy, 'Me')}` })).status === 200,
            'the key did not work',
        );

        await t.step(
            'an admitted visitor’s uploads arrive whole: plain, chunked and with Expect: 100-continue',
            async () => {
                const plain = await visit('tv', { proxy, method: 'POST', path: '/upload', bodyBytes: 200_000 });
                expect(
                    plain.status === 200 && plain.body.includes('"bodyBytes":200000'),
                    `plain: ${plain.status} ${plain.body.slice(0, 120)}`,
                );
                const chunked = await raw(
                    'tv',
                    { proxy },
                    [
                        {
                            data: request(
                                proxy,
                                'POST /upload HTTP/1.1',
                                ['Transfer-Encoding: chunked', 'Connection: close'],
                                '5\r\nhello\r\n6\r\n world\r\n0\r\n\r\n',
                            ),
                        },
                    ],
                    4000,
                );
                t.note(`chunked: ${statusLines(chunked.received).join(' | ')}`);
                expect(
                    chunked.received.includes('"bodyBytes":11'),
                    `chunked: ${statusLines(chunked.received).join(' | ') || 'no answer'}`,
                );
                const expecting = await raw(
                    'tv',
                    { proxy },
                    [
                        {
                            data: request(proxy, 'POST /upload HTTP/1.1', [
                                'Content-Length: 5',
                                'Expect: 100-continue',
                                'Connection: close',
                            ]),
                        },
                        { data: 'hello', afterMs: 1000 },
                    ],
                    5000,
                );
                t.note(`Expect: ${statusLines(expecting.received).join(' | ')}`);
                expect(expecting.received.includes('"bodyBytes":5'), 'the body sent after 100 Continue did not arrive');
            },
        );

        await t.step(
            'an admitted visitor whose request carries 21 kB of headers (large cookies) is still served',
            async () => {
                const since = now();
                const seen = await visit('tv', { proxy, path: '/echo', headers: cookies(3, 7000) });
                t.note(`three 7 kB headers from an admitted visitor -> ${seen.status || seen.error}`);
                const complaint = (await pinholeLogSince(since)).find((line) => /431|header/i.test(line.text));
                if (complaint) t.note(complaint.text.slice(0, 200));
                expect(seen.status === 200, `the admitted visitor got ${seen.status}`);
            },
            { finding: 'H1' },
        );

        await t.step('an admitted visitor with 12 kB of headers is served', async () => {
            const seen = await visit('tv', { proxy, path: '/echo', headers: cookies(2, 6000) });
            expect(seen.status === 200, `the admitted visitor got ${seen.status}`);
        });
    },
});
