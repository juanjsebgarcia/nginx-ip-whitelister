// Does a stream that is already open keep flowing after access ends?
//
// The proxy asks Nginx Pinhole once per HTTP request, before it is passed on.
// A WebSocket, an event stream and a long download are each one request that
// lasts as long as the connection: nothing asks again while it runs. So the
// TV on the holiday let's Wi-Fi opens all three while admitted, and then
// access ends three ways: (a) the owner kicks the visitor, (b) the fixed
// timeout runs out while the visitor is busy, (c) the sliding timeout runs out
// because nothing new is asked for. Each time the lab measures how long data
// goes on arriving (watching for at most 60 s), and checks that anything new,
// a request or another stream, is refused.
//
// That the streams keep flowing is finding S1: a limitation of forward
// authentication itself, documented, not a fault of this run. Those steps are
// expected failures; if a proxy ever cuts a stream when access ends, they
// pass, which the run reports as XPASS.
import { kickAll } from '../lib/admin.ts';
import { expectRawRefused, pinholeAnswers, request } from '../lib/attack.ts';
import {
    streams,
    raw,
    statusLines,
    visit,
    type Device,
    type StreamKind,
    type StreamSeen,
    type Streams,
} from '../lib/devices.ts';
import { expect, scenario, type Tools } from '../lib/scenario.ts';
import { inContainer, keyOf, serviceOf, sleep, type Kind, type Proxy } from '../lib/stack.ts';

const KINDS: readonly StreamKind[] = ['ws', 'sse', 'blob'];
const NAMES: Readonly<Record<StreamKind, string>> = {
    ws: 'a WebSocket',
    sse: 'an event stream',
    blob: 'a slow download',
};
// how long the lab watches a stream after access has ended
const WATCH_MS = 60_000;
// data that arrives this long after the end may have been on its way already
const GRACE_MS = 2_000;
// the short service's timeouts (lab/config/pinhole.lab.json)
const SHORT_SLIDING_MS = 4_000;

// The device's clock (the Docker VM's) less this machine's, so that a moment
// taken here can be set against the arrival times the device reports.
const clockOffset = async (device: Device): Promise<{ offset: number; within: number }> => {
    const before = Date.now();
    const done = await inContainer(device, ['node', '-e', 'process.stdout.write(String(Date.now()))']);
    const after = Date.now();
    return { offset: Number(done.stdout) - (before + after) / 2, within: Math.ceil((after - before) / 2) };
};

interface Session {
    seen: Streams;
    // when access ended, on the device's clock
    endedAt: number;
}

const seconds = (ms: number): string => `${(ms / 1000).toFixed(1)} s`;

// The slow download's chunk: 1 kB every second, plus its chunked framing.
const BLOB_CHUNK_BYTES = 1000 + 16;

// What happened to one stream around the end of access. Most pieces arrive
// as they are sent. The download may not: a proxy that buffers (Nginx Proxy
// Manager by default) passes it on in bursts, so a burst after the end can
// hold data sent before it. For the download, then, what counts is the bytes
// received beyond all that the service could have sent by the end.
const judge = (t: Tools, stream: StreamSeen, session: Session): { flowedFor: number; lateArrivals: number } => {
    const { endedAt, seen } = session;
    const before = stream.arrivals.filter((at) => at < endedAt).length;
    const late = stream.arrivals.filter((at) => at >= endedAt + GRACE_MS);
    const last = stream.arrivals.at(-1);
    const flowedFor = last === undefined ? 0 : Math.max(last - endedAt, 0);
    const watched = Math.min(seen.endedAt, stream.closedAt ?? seen.endedAt) - endedAt;
    let lateArrivals = late.length;
    let bytes = '';
    if (stream.kind === 'blob') {
        const total = stream.sizes.reduce((sum, size) => sum + size, 0);
        // the head comes too: allow a generous 1 kB for it
        const couldHaveSent =
            (Math.floor((endedAt + GRACE_MS - (stream.sentAt ?? endedAt)) / 1000) + 1) * BLOB_CHUNK_BYTES + 1000;
        const beyond = Math.max(total - couldHaveSent, 0);
        lateArrivals = beyond > 0 ? late.length : 0;
        bytes = `; ${(total / 1000).toFixed(1)} kB in all, ${(beyond / 1000).toFixed(1)} kB more than the service could have sent before the end`;
    }
    t.note(
        `${stream.status || 'no answer'}; ${before} piece(s) before the end, ${late.length} more after it${bytes}; ` +
            `last one ${seconds(flowedFor)} after the end; ` +
            (stream.closedAt === undefined || stream.closedAt >= seen.endedAt - 100
                ? `still open when the lab stopped watching (${seconds(watched)} after the end)`
                : `closed by the other side ${seconds(stream.closedAt - endedAt)} after the end`),
    );
    return { flowedFor, lateArrivals };
};

// Anything new from the same network is refused: a request, a new event
// stream, a new WebSocket.
const newIsRefused = async (t: Tools, proxy: Proxy, kind: Kind, what: string): Promise<void> => {
    const page = await visit('tv', { proxy, kind, path: '/echo', timeoutMs: 8000 });
    const events = await visit('tv', { proxy, kind, path: '/events', timeoutMs: 8000 });
    const socket = await raw(
        'tv',
        { proxy, kind },
        [
            {
                data: request(
                    proxy,
                    'GET /socket HTTP/1.1',
                    [
                        'Upgrade: websocket',
                        'Connection: Upgrade',
                        'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==',
                        'Sec-WebSocket-Version: 13',
                    ],
                    '',
                    kind,
                ),
            },
        ],
        3000,
    );
    t.note(
        `${what}: a request ${page.status}, an event stream ${events.status}${events.error ? ` (${events.error})` : ''}, ` +
            `a WebSocket ${statusLines(socket.received)[0] ?? 'no answer'}`,
    );
    // a real answer, not a stream that hung until the timeout
    expect(page.status >= 400 && page.status < 500, `${what}: a new request answered ${page.status}`);
    expect(events.status >= 400 && events.status < 500, `${what}: a new event stream answered ${events.status}`);
    expect(!socket.received.includes(' 101 '), `${what}: a new WebSocket was upgraded`);
    expectRawRefused(socket, `${what}: a new WebSocket`);
};

const opened = (t: Tools, session: Session | undefined): Session => {
    if (session === undefined) throw new Error('the streams were never opened (see the first step)');
    for (const stream of session.seen.streams) {
        // a buffering proxy may hold the download's first burst until after the end
        const flowing = stream.kind === 'blob' ? 1 : stream.arrivals.filter((at) => at < session.endedAt).length;
        expect(
            / (101|200) /.test(stream.status) && flowing > 0,
            `${NAMES[stream.kind]} did not flow while admitted: ${stream.status === '' ? (stream.error ?? 'no answer') : stream.status}`,
        );
    }
    t.note(
        session.seen.streams
            .map((stream) => `${stream.kind}: ${stream.status}, ${stream.arrivals.length} pieces in all`)
            .join('; '),
    );
    return session;
};

// The three steps per stream type that say whether it stopped.
const stopsSteps = async (t: Tools, cause: string, session: () => Session | undefined): Promise<void> => {
    for (const kind of KINDS) {
        await t.step(
            `${cause}: ${NAMES[kind]} opened while admitted stops within ${GRACE_MS / 1000} s`,
            async () => {
                const done = session();
                if (done === undefined) throw new Error('the streams were never opened');
                const stream = done.seen.streams.find((one) => one.kind === kind);
                if (stream === undefined) throw new Error(`no ${kind} stream in the result`);
                const { flowedFor, lateArrivals } = judge(t, stream, done);
                expect(
                    lateArrivals === 0,
                    `${NAMES[kind]} kept flowing ${seconds(flowedFor)} after access ended (${lateArrivals} pieces)`,
                );
                await Promise.resolve();
            },
            { finding: 'S1' },
        );
    }
};

export default scenario({
    id: 'streams-after-kick',
    title: 'a WebSocket, an event stream and a slow download opened while admitted, after access ends',
    run: async (t) => {
        const { proxy } = t;
        const clock = await clockOffset('tv');
        // the device's clock for a moment on this machine's
        const onDevice = (hostMs: number): number => hostMs + clock.offset;

        // ---- (a) a kick ----
        let kicked: Session | undefined;
        await t.step('kick: the TV opens all three streams while admitted, and they flow', async () => {
            const kind: Kind = 'media';
            expect(
                (await visit('phone', { proxy, kind, path: `/?${keyOf(proxy, 'Me', kind)}` })).status === 200,
                'the phone could not open the pinhole',
            );
            const held = streams('tv', { proxy, kind }, [...KINDS], 5_000 + WATCH_MS);
            await sleep(5_000);
            const at = Date.now();
            await kickAll(serviceOf(proxy, kind));
            // during the watch: is the network really out?
            await sleep(2_000);
            await newIsRefused(t, proxy, kind, 'during the watch, after the kick');
            kicked = { seen: await held, endedAt: onDevice(at) };
            t.note(`clocks agree within ${clock.within} ms (device ahead by ${Math.round(clock.offset)} ms)`);
            opened(t, kicked);
        });
        await stopsSteps(t, 'kick', () => kicked);
        await t.step('kick: afterwards, a new request, event stream and WebSocket are refused', async () => {
            await newIsRefused(t, proxy, 'media', 'after the kick');
        });

        // ---- (b) the fixed timeout runs out while the visitor is busy ----
        let expired: Session | undefined;
        await t.step('fixed timeout: the TV opens all three streams while admitted, and they flow', async () => {
            const kind: Kind = 'short';
            await kickAll(serviceOf(proxy, kind));
            const login = Date.now();
            expect(
                (await visit('phone', { proxy, kind, path: `/?${keyOf(proxy, 'Me', kind)}` })).status === 200,
                'the phone could not open the short-timeout pinhole',
            );
            const held = streams('tv', { proxy, kind }, [...KINDS], 15_000 + WATCH_MS);
            // keep the sliding timeout fresh with a request every 2 s, so that
            // it is the fixed one (12 s) that ends access; the first refusal
            // marks the end
            let lastServed = login;
            let refusedAt: number | undefined;
            while (refusedAt === undefined && Date.now() - login < 30_000) {
                await sleep(2_000);
                const asked = Date.now();
                const seen = await visit('tv', { proxy, kind, path: '/echo' });
                if (seen.status === 200) lastServed = asked;
                else refusedAt = asked;
            }
            if (refusedAt === undefined) throw new Error('the fixed timeout never ended access');
            t.note(
                `access ended between ${seconds(lastServed - login)} and ${seconds(refusedAt - login)} after the login`,
            );
            expired = { seen: await held, endedAt: onDevice(refusedAt) };
            opened(t, expired);
        });
        await stopsSteps(t, 'fixed timeout', () => expired);
        await t.step('fixed timeout: afterwards, a new request, event stream and WebSocket are refused', async () => {
            await newIsRefused(t, proxy, 'short', 'after the fixed timeout');
        });

        // ---- (c) the sliding timeout runs out: nothing new is asked for ----
        let idle: Session | undefined;
        await t.step('sliding timeout: the TV opens all three streams while admitted, and they flow', async () => {
            const kind: Kind = 'short';
            await kickAll(serviceOf(proxy, kind));
            expect(
                (await visit('phone', { proxy, kind, path: `/?${keyOf(proxy, 'Me', kind)}` })).status === 200,
                'the phone could not open the short-timeout pinhole',
            );
            const held = streams('tv', { proxy, kind }, [...KINDS], 5_000 + WATCH_MS);
            // nothing is asked for while the streams run; after the sliding
            // timeout has passed, a check that access is over (asking earlier
            // would itself keep it alive)
            await sleep(10_000);
            await newIsRefused(t, proxy, kind, 'during the watch, after the sliding timeout');
            const seen = await held;
            // the last question Nginx Pinhole was asked is the last stream's request
            const lastAsked = Math.max(...seen.streams.map((stream) => stream.sentAt ?? 0));
            idle = { seen, endedAt: lastAsked + SHORT_SLIDING_MS };
            opened(t, idle);
        });
        await stopsSteps(t, 'sliding timeout', () => idle);
        await t.step('sliding timeout: afterwards, a new request, event stream and WebSocket are refused', async () => {
            await newIsRefused(t, proxy, 'short', 'after the sliding timeout');
        });

        await t.step('Nginx Pinhole is still up after the streams', async () => {
            expect(await pinholeAnswers(), 'Nginx Pinhole stopped answering');
        });
    },
});
