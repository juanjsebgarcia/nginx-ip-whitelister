// Path and method tricks at the proxy: the internal /__auth location asked for
// directly, doubled and encoded slashes, dot segments, absolute-form request
// lines, every method. Nothing may reach the protected service, and nothing of
// it may come back.
import { describeReached, expectRawRefused, reachedDuring, request } from '../lib/attack.ts';
import { raw, statusLines } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { ADDRESS, hostOf, serviceOf, spareAddress } from '../lib/stack.ts';

export default scenario({
    id: 'paths-and-methods',
    title: 'path and method tricks at the proxy',
    run: async (t) => {
        const { proxy } = t;
        const host = hostOf(proxy);
        const from = spareAddress();
        // one request on its own connection; returns the status line for the notes
        const attempt = async (what: string, bytes: string): Promise<string> => {
            const seen = await raw('attacker', { proxy, from }, [{ data: bytes }], 1500);
            expectRawRefused(seen, what);
            return statusLines(seen.received)[0]?.replace('HTTP/1.1 ', '') ?? 'connection closed';
        };
        const each = async (items: string[], bytesOf: (item: string) => string): Promise<void> => {
            const answers: string[] = [];
            const reached = await reachedDuring(async () => {
                for (const item of items) answers.push(`${item} -> ${await attempt(item, bytesOf(item))}`);
            });
            for (const answer of answers) t.note(answer);
            expect(reached.length === 0, `the service was reached: ${describeReached(reached)}`);
        };

        await t.step('the auth location and Nginx Pinhole’s own paths cannot be asked for from outside', async () => {
            await each(
                [
                    '/__auth',
                    '/__auth/',
                    '/__auth?x',
                    '//__auth',
                    '/%5f%5fauth',
                    `/verify?${serviceOf(proxy)}`,
                    '/approve',
                    '/healthz',
                    '/admin/',
                ],
                (path) => request(proxy, `GET ${path} HTTP/1.1`, ['Connection: close']),
            );
        });

        await t.step('slashes, dots and encodings in the path do not get past the check', async () => {
            await each(
                [
                    '//',
                    '//web/main.css',
                    '/./',
                    '/web/../',
                    '/web/..%2f',
                    '/%2e/',
                    '/%2e%2e/',
                    '/..%2f',
                    '/..;/',
                    '/;/',
                    '/%2f',
                    '/%5c',
                    '/\\',
                    '/%00',
                    '/%20',
                    '/web/main.css%3f',
                    '/web/main.css%23',
                    `/?%0d%0aX-Forwarded-For:%20${ADDRESS.guest}`,
                    `/%0d%0aX-Forwarded-For:%20${ADDRESS.guest}`,
                ],
                (path) => request(proxy, `GET ${path} HTTP/1.1`, ['Connection: close']),
            );
        });

        await t.step('absolute-form, authority-form and asterisk request lines are refused', async () => {
            await each(
                [`http://${host}/`, `https://${host}/web/main.css`, 'http://jellyfin:8096/', host, '*'],
                (target) => request(proxy, `GET ${target} HTTP/1.1`, ['Connection: close']),
            );
        });

        await t.step('every method is checked like GET', async () => {
            await each(
                [
                    'POST',
                    'PUT',
                    'DELETE',
                    'PATCH',
                    'OPTIONS',
                    'HEAD',
                    'TRACE',
                    'CONNECT',
                    'PROPFIND',
                    'PURGE',
                    'get',
                    'FOO',
                ],
                (method) => request(proxy, `${method} / HTTP/1.1`, ['Content-Length: 0', 'Connection: close']),
            );
        });

        await t.step('old and odd protocol versions are refused', async () => {
            const answers: string[] = [];
            const reached = await reachedDuring(async () => {
                answers.push(
                    `HTTP/1.0 with Host -> ${await attempt('HTTP/1.0', `GET / HTTP/1.0\r\nHost: ${host}\r\n\r\n`)}`,
                );
                answers.push(`HTTP/1.0 without Host -> ${await attempt('HTTP/1.0 bare', 'GET / HTTP/1.0\r\n\r\n')}`);
                answers.push(`HTTP/0.9 -> ${await attempt('HTTP/0.9', 'GET /\r\n')}`);
                answers.push(`HTTP/1.1 without Host -> ${await attempt('no Host', 'GET / HTTP/1.1\r\n\r\n')}`);
                answers.push(
                    `two Host lines -> ${await attempt(
                        'two Hosts',
                        `GET / HTTP/1.1\r\nHost: ${host}\r\nHost: ${hostOf(proxy, 'home')}\r\nConnection: close\r\n\r\n`,
                    )}`,
                );
                answers.push(
                    `HTTP/2.0 on an HTTP/1 connection -> ${await attempt('HTTP/2.0', `GET / HTTP/2.0\r\nHost: ${host}\r\n\r\n`)}`,
                );
            });
            for (const answer of answers) t.note(answer);
            expect(reached.length === 0, `the service was reached: ${describeReached(reached)}`);
        });
    },
});
