// Long-lived and kept-alive connections across a kick or a timeout. A proxy
// that runs the forward-auth subrequest once per connection, rather than once
// per request, would let a visitor keep a connection open and go on being
// served after the owner has kicked them or their access has timed out. So:
// on one kept-alive TLS connection, is a second request judged afresh after
// the visitor has been kicked between the two, and after the sliding timeout
// has passed with the connection held open?
//
// (True streaming connections — a WebSocket upgrade, Server-Sent Events, a
// chunked download in flight — are a single HTTP request that the auth
// subrequest cannot revisit once it has begun; see BATTLE_REPORT.md. The lab's
// dummy service speaks none of them, so that case is documented, not run here.)
import { kickAll } from '../lib/admin.ts';
import { pinholeAnswers } from '../lib/attack.ts';
import { request } from '../lib/attack.ts';
import { fromResponse, leaked, raw, statusLines, visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { keyOf, serviceOf, sleep } from '../lib/stack.ts';

export default scenario({
    id: 'long-lived',
    title: 'a kick or a timeout ends access even on a connection held open across it',
    run: async (t) => {
        const { proxy } = t;

        await t.step('on one kept-alive connection, a request after the visitor is kicked is refused', async () => {
            const service = serviceOf(proxy);
            expect(
                (await visit('phone', { proxy, path: `/?${keyOf(proxy, 'Me')}` })).status === 200,
                'the phone could not open the pinhole this step starts from',
            );
            // one TLS connection, kept alive: the first request now, the second
            // after a pause long enough for the kick below to land in between
            const held = raw(
                'tv',
                { proxy },
                [
                    { data: request(proxy, 'GET /echo HTTP/1.1', ['Connection: keep-alive']) },
                    { data: request(proxy, 'GET /echo HTTP/1.1', ['Connection: close']), afterMs: 4000 },
                ],
                9000,
            );
            await sleep(2000);
            await kickAll(service);
            const seen = await held;
            const lines = statusLines(seen.received);
            t.note(`responses on the kept-alive connection: ${lines.join(' | ') || 'none'}`);
            const first = fromResponse(seen.received, 0);
            const second = fromResponse(seen.received, 1);
            expect(/ 2\d\d/.test(statusLines(first)[0] ?? ''), `the first request was not served: ${lines[0] ?? ''}`);
            expect(leaked({ received: first }), 'the first request did not reach the service');
            expect(second !== '', 'the second request on the kept-alive connection got no answer after the kick');
            expect(
                !/ 2\d\d/.test(statusLines(second)[0] ?? ''),
                `the second request was served after the kick: ${statusLines(second)[0] ?? ''}`,
            );
            expect(!leaked({ received: second }), 'the service answered the second request after the kick');
        });

        await t.step('on one kept-alive connection, a request after the sliding timeout is refused', async () => {
            const kind = 'short';
            const service = serviceOf(proxy, kind);
            await kickAll(service);
            expect(
                (await visit('phone', { proxy, kind, path: `/?${keyOf(proxy, 'Me', kind)}` })).status === 200,
                'the key did not open the short-timeout service',
            );
            // the short service slides shut after 4 s; hold the connection idle
            // for 6 s between the two requests, sending nothing in between
            const held = raw(
                'tv',
                { proxy, kind },
                [
                    { data: request(proxy, 'GET /echo HTTP/1.1', ['Connection: keep-alive'], '', kind) },
                    { data: request(proxy, 'GET /echo HTTP/1.1', ['Connection: close'], '', kind), afterMs: 6000 },
                ],
                9000,
            );
            const seen = await held;
            const lines = statusLines(seen.received);
            t.note(`responses: ${lines.join(' | ') || 'none'}`);
            const first = fromResponse(seen.received, 0);
            const second = fromResponse(seen.received, 1);
            expect(/ 2\d\d/.test(statusLines(first)[0] ?? ''), `the first request was not served: ${lines[0] ?? ''}`);
            expect(second !== '', 'the second request got no answer after the idle period');
            expect(
                !/ 2\d\d/.test(statusLines(second)[0] ?? ''),
                `access survived the sliding timeout on a held-open connection: ${statusLines(second)[0] ?? ''}`,
            );
            expect(!leaked({ received: second }), 'the service answered after the sliding timeout');
        });

        await t.step('Nginx Pinhole is still up after the held-open connections', async () => {
            expect(await pinholeAnswers(), 'Nginx Pinhole stopped answering');
        });
    },
});
