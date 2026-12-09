// Slowloris: many connections that open, send a partial request and dribble a
// header every few seconds, to hold the proxy's and Nginx Pinhole's workers
// open. The question for a home user is whether an admitted visitor can still
// load the service while this is going on, and whether Nginx Pinhole's memory
// stays flat (it is capped at 256m in compose, so a leak shows as a restart).
//
// Capped at 200 connections and run container-to-container on the lab's own
// network, never through a port published to the host: the point is to show
// behaviour, not to saturate Docker.
import { admittedOn } from '../lib/admin.ts';
import { describeReached, pinholeAnswers, reachedDuring, restartsOf } from '../lib/attack.ts';
import { rawMany, visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { hostOf, keyOf, serviceOf, spareAddress } from '../lib/stack.ts';

const CONNECTIONS = 200;

export default scenario({
    id: 'slowloris',
    title: 'slowloris: an admitted visitor is still served, and nothing leaks',
    run: async (t) => {
        const { proxy } = t;
        const host = hostOf(proxy);
        const from = spareAddress();
        expect(
            (await visit('phone', { proxy, path: `/?${keyOf(proxy, 'Me')}` })).status === 200,
            'the key did not work',
        );

        // a header line every 2 s, for ~16 s, never finishing the request
        const dribble = [
            { data: `GET / HTTP/1.1\r\nHost: ${host}\r\n` },
            { data: 'X-Slow-1: a\r\n', afterMs: 2000, repeat: 8 },
        ];

        await t.step(
            `an admitted visitor is still served while ${CONNECTIONS} slow connections are held open`,
            async () => {
                const flood = rawMany('attacker', { proxy, from }, CONNECTIONS, dribble, 18_000);
                // give the flood a moment to take hold, then time a few honest visits
                await new Promise((resolve) => setTimeout(resolve, 3000));
                const reached = await reachedDuring(async () => {
                    for (let n = 0; n < 5; n++) {
                        const started = Date.now();
                        const seen = await visit('tv', { proxy, path: '/echo', timeoutMs: 15_000 });
                        t.note(`honest visit ${n + 1}: ${seen.status || seen.error} in ${Date.now() - started} ms`);
                        expect(
                            seen.status === 200,
                            `the admitted visitor got ${seen.status || seen.error} under slowloris`,
                        );
                        expect(Date.now() - started < 10_000, 'the admitted visitor waited too long');
                    }
                });
                expect(
                    reached.length === 5,
                    `the dummy service saw ${reached.length} honest visits, not 5: ${describeReached(reached)}`,
                );
                const summary = await flood;
                t.note(
                    `flood: ${summary.connected}/${CONNECTIONS} connected, ${summary.answered} got an answer (${summary.firstStatusLines.slice(0, 3).join(', ') || 'none'}), longest held ${summary.longestMs} ms`,
                );
            },
        );

        await t.step('Nginx Pinhole is still up and did not die under its memory cap, and let nobody in', async () => {
            // had the 256m cap killed it, it would have died (admin stops answering) or, with a
            // restart policy, come back with a higher restart count
            const restarts = await restartsOf('nginx-pinhole');
            const alive = await pinholeAnswers();
            t.note(`Nginx Pinhole alive: ${alive}; Docker restart count: ${restarts}`);
            expect(alive, 'Nginx Pinhole stopped answering during the flood (its memory cap was hit)');
            expect(restarts === 0, `Nginx Pinhole was restarted ${restarts} time(s) during the flood`);
            // the admitted set is unchanged: only the phone and the TV
            const who = await admittedOn(serviceOf(proxy));
            t.note(`admitted after the flood: ${who.join(', ') || 'nobody'}`);
            expect(!who.includes(from), 'a slowloris connection was admitted');
        });
    },
});
