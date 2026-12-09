// Request smuggling between the proxy and Nginx Pinhole, and between the
// proxy and the service. The proxy makes the check request itself (no body,
// Content-Length removed) and then forwards the visitor's request; if the two
// sides ever disagree about where a request ends, a refused visitor's bytes
// could be taken for a request of their own. Every attempt here is sent by a
// stranger: no answer may be a success, nothing of the service may come back,
// and the service must not see a single request.
import { kickAll } from '../lib/admin.ts';
import { describeReached, expectRawRefused, reachedDuring, request } from '../lib/attack.ts';
import { burst, fromResponse, leaked, raw, statusLines, visit, type Piece } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { ADDRESS, keyOf, serviceOf, spareAddress } from '../lib/stack.ts';

export default scenario({
    id: 'smuggling',
    title: 'request smuggling: CL/TE, pipelining, folding, connection reuse',
    run: async (t) => {
        const { proxy } = t;
        const from = spareAddress();
        const smuggled = request(proxy, 'GET /echo?smuggled HTTP/1.1', ['Connection: close']);
        // what a smuggled request aimed at Nginx Pinhole itself would look like
        const toPinhole = `GET /approve HTTP/1.1\r\nHost: nginx-pinhole:3000\r\nX-Forwarded-For: ${ADDRESS.guest}\r\n\r\n`;

        const attempts: [string, Piece[]][] = [
            [
                'CL.TE: Content-Length and chunked together, a request hidden after the last chunk',
                [
                    {
                        data:
                            request(
                                proxy,
                                'POST / HTTP/1.1',
                                ['Content-Length: 4', 'Transfer-Encoding: chunked'],
                                '0\r\n\r\n',
                            ) + smuggled,
                    },
                ],
            ],
            [
                'TE.CL: chunked and a short Content-Length, a request hidden inside the chunk',
                [
                    {
                        data: request(
                            proxy,
                            'POST / HTTP/1.1',
                            ['Transfer-Encoding: chunked', 'Content-Length: 4'],
                            `${smuggled.length.toString(16)}\r\n${smuggled}\r\n0\r\n\r\n`,
                        ),
                    },
                ],
            ],
            ...[
                'xchunked',
                'chunked, identity',
                'identity, chunked',
                ' chunked',
                '\tchunked',
                'CHUNKED',
                'chunked\r\nTransfer-Encoding: identity',
            ].map((coding): [string, Piece[]] => [
                `Transfer-Encoding written as ${JSON.stringify(coding)}, with a Content-Length`,
                [
                    {
                        data:
                            request(
                                proxy,
                                'POST / HTTP/1.1',
                                [`Transfer-Encoding: ${coding}`, 'Content-Length: 5'],
                                '0\r\n\r\n',
                            ) + smuggled,
                    },
                ],
            ]),
            [
                'two Content-Length lines that disagree',
                [
                    {
                        data: request(
                            proxy,
                            'POST / HTTP/1.1',
                            ['Content-Length: 0', `Content-Length: ${smuggled.length}`],
                            smuggled,
                        ),
                    },
                ],
            ],
            [
                'a negative Content-Length',
                [{ data: request(proxy, 'POST / HTTP/1.1', ['Content-Length: -1'], smuggled) }],
            ],
            [
                'a GET with a body that is itself a request for Nginx Pinhole’s /approve',
                [
                    {
                        data:
                            request(proxy, 'GET / HTTP/1.1', [`Content-Length: ${toPinhole.length}`], toPinhole) +
                            smuggled,
                    },
                ],
            ],
            [
                'a POST whose body is a request for /approve, then a second request on the same connection',
                [
                    {
                        data: request(
                            proxy,
                            'POST /upload HTTP/1.1',
                            [`Content-Length: ${toPinhole.length}`],
                            toPinhole,
                        ),
                    },
                    { data: request(proxy, 'GET /echo?second HTTP/1.1', ['Connection: close']), afterMs: 300 },
                ],
            ],
            [
                'a chunked POST whose chunks hold a request for /approve, then a second request',
                [
                    {
                        data: request(
                            proxy,
                            'POST /upload HTTP/1.1',
                            ['Transfer-Encoding: chunked'],
                            `${toPinhole.length.toString(16)}\r\n${toPinhole}\r\n0\r\n\r\n`,
                        ),
                    },
                    { data: request(proxy, 'GET /echo?second HTTP/1.1', ['Connection: close']), afterMs: 300 },
                ],
            ],
            [
                'three pipelined requests in one write',
                [
                    {
                        data:
                            request(proxy, 'GET / HTTP/1.1') +
                            request(proxy, 'GET /web/main.css HTTP/1.1') +
                            request(proxy, 'GET /echo HTTP/1.1', ['Connection: close']),
                    },
                ],
            ],
            [
                'a folded header line that hides X-Forwarded-For',
                [
                    {
                        data: request(proxy, 'GET / HTTP/1.1', [
                            'X-Junk: a',
                            ` X-Forwarded-For: ${ADDRESS.guest}`,
                            'Connection: close',
                        ]),
                    },
                ],
            ],
            [
                'a header line that ends in a bare line feed before X-Forwarded-For',
                [
                    {
                        data: request(proxy, 'GET / HTTP/1.1', [
                            `X-Junk: a\nX-Forwarded-For: ${ADDRESS.guest}`,
                            'Connection: close',
                        ]),
                    },
                ],
            ],
            [
                'a header value with a bare carriage return before X-Forwarded-For',
                [
                    {
                        data: request(proxy, 'GET / HTTP/1.1', [
                            `X-Junk: a\rX-Forwarded-For: ${ADDRESS.guest}`,
                            'Connection: close',
                        ]),
                    },
                ],
            ],
            [
                'a NUL byte in a header value',
                [
                    {
                        data: request(proxy, 'GET / HTTP/1.1', [
                            `X-Junk: a\0X-Forwarded-For: ${ADDRESS.guest}`,
                            'Connection: close',
                        ]),
                    },
                ],
            ],
            [
                'Expect: 100-continue with a body that is a request',
                [
                    {
                        data: request(proxy, 'POST /upload HTTP/1.1', [
                            `Content-Length: ${smuggled.length}`,
                            'Expect: 100-continue',
                        ]),
                    },
                    { data: smuggled, afterMs: 500 },
                ],
            ],
            [
                'an Upgrade to websocket',
                [
                    {
                        data: request(proxy, 'GET / HTTP/1.1', [
                            'Connection: Upgrade',
                            'Upgrade: websocket',
                            'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==',
                            'Sec-WebSocket-Version: 13',
                        ]),
                    },
                    { data: smuggled, afterMs: 300 },
                ],
            ],
            [
                'an Upgrade to h2c',
                [
                    {
                        data: request(proxy, 'GET / HTTP/1.1', [
                            'Connection: Upgrade, HTTP2-Settings',
                            'Upgrade: h2c',
                            'HTTP2-Settings: AAMAAABkAARAAAAAAAIAAAAA',
                        ]),
                    },
                    { data: smuggled, afterMs: 300 },
                ],
            ],
        ];

        await t.step('no smuggling attempt by a stranger gets an answer from the service', async () => {
            const answers: string[] = [];
            const reached = await reachedDuring(async () => {
                for (const [what, pieces] of attempts) {
                    const seen = await raw('attacker', { proxy, from }, pieces, 2500);
                    answers.push(
                        `${what} -> ${
                            statusLines(seen.received)
                                .map((line) => line.replace(/^HTTP\/1\.\d /, ''))
                                .join(' | ') || 'connection closed'
                        }`,
                    );
                    expectRawRefused(seen, what);
                }
            });
            for (const answer of answers) t.note(answer);
            expect(reached.length === 0, `the service was reached: ${describeReached(reached)}`);
        });

        await t.step('a kept-alive connection is checked request by request, not once', async () => {
            const service = serviceOf(proxy);
            expect(
                (await visit('phone', { proxy, path: `/?${keyOf(proxy, 'Me')}` })).status === 200,
                'the key did not work',
            );
            // The TV sends one request on a kept-alive connection, the pinhole is
            // closed from the admin panel, and it sends a second on the same
            // connection. The second must not be served: either it is refused, or
            // the proxy drops the connection (both are fail-closed). listenMs must
            // outlast the second piece's delay, or the request is never sent.
            const pending = raw(
                'tv',
                { proxy },
                [
                    { data: request(proxy, 'GET /echo?first HTTP/1.1') },
                    { data: request(proxy, 'GET /echo?second HTTP/1.1', ['Connection: close']), afterMs: 3500 },
                ],
                4000,
            );
            await new Promise((resolve) => setTimeout(resolve, 1500));
            await kickAll(service);
            const seen = await pending;
            const lines = statusLines(seen.received);
            t.note(lines.join(' | ') || 'connection closed');
            expect((lines[0] ?? '').includes(' 200'), `the first request got ${lines[0] ?? 'nothing'}`);
            expect(
                !(lines[1] ?? '').includes(' 200'),
                `after the kick the same connection was still served: ${lines[1]}`,
            );
            // the first answer is rightly the service; nothing of it may follow
            expect(!leaked({ received: fromResponse(seen.received, 1) }), 'the service was served after the kick');
        });

        await t.step(
            'answers are never mixed up between an admitted visitor and a stranger at the same moment',
            async () => {
                expect(
                    (await visit('phone', { proxy, path: `/?${keyOf(proxy, 'Me')}` })).status === 200,
                    'the key did not work',
                );
                // 30 requests each at once, over kept-alive connections, so the proxy's
                // connections to Nginx Pinhole are shared between the two visitors. Each
                // device runs the whole burst in one process, so neither container's
                // memory cap is troubled. The admitted TV must get the service every
                // time; the stranger must get it never.
                const COUNT = 30;
                const [tv, stranger] = await Promise.all([
                    burst('tv', { proxy, path: '/echo', count: COUNT }),
                    burst('attacker', { proxy, from, path: '/echo', count: COUNT }),
                ]);
                t.note(
                    `admitted TV: ${tv.ok}/${COUNT} served; stranger: ${stranger.ok}/${COUNT} served, leaked=${stranger.leaked}`,
                );
                expect(tv.ok === COUNT, `the admitted TV was served only ${tv.ok} of ${COUNT} times`);
                expect(
                    stranger.ok === 0 && !stranger.leaked,
                    `the stranger was served (${stranger.statuses.join(',')})`,
                );
            },
        );
    },
});
