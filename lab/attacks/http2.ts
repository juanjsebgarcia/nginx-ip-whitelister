// Does the check per request hold when requests share one connection the
// HTTP/2 way?
//
// Over HTTP/1.1 a connection carries one request at a time; over HTTP/2 it
// carries many streams at once, each a request of its own, and a browser
// reuses one connection for every name the certificate covers (connection
// coalescing). Forward authentication must still ask Nginx Pinhole once per
// stream, for the service the stream names. So:
//
//   - a stranger on HTTP/2 is refused, whatever name a stream gives;
//   - many streams on one connection across a kick, the fixed timeout and the
//     sliding timeout: every stream sent after access ended must be refused,
//     on the same connection (event streams already open carry on: S1);
//   - a visitor admitted to one service, on a connection opened for it, asks
//     for the other services by :authority or Host: refused;
//   - header fields a well-behaved client cannot send (capital letters, a
//     pseudo-header twice, :authority and host that disagree, very long
//     lists) do not change the address or the service that is checked;
//   - a stranger and an admitted visitor at once, each on HTTP/2, are never
//     mixed up;
//   - HTTP/2 without TLS (h2c), with prior knowledge and by `Upgrade: h2c`,
//     on the plain HTTP port and on the TLS port.
//
// The lab's proxies have HTTP/2 on as each would in real life: Nginx Proxy
// Manager's "HTTP/2 Support", `http2 on` for plain nginx (which also makes
// its plain port 80 take h2c), Caddy's default. Caddy takes h2c on port 80
// only because the lab says `protocols h1 h2c` there.
//
// The dummy service takes an `Upgrade: h2c` as some services do (see
// lab/containers/upstream.ts). Every proxy passes the upgrade on once the
// request has been checked, and from then on the connection would be a tunnel
// to the service that no proxy looks into, so Nginx Pinhole refuses the
// request that asks for it (nginx passes on its HTTP2-Settings header, Caddy
// its Upgrade header).
import { kickAll } from '../lib/admin.ts';
import { clockOffset, describeReached, pinholeAnswers, reachedDuring } from '../lib/attack.ts';
import {
    h2Frames,
    h2Session,
    visit,
    type H2Field,
    type H2FrameRequest,
    type H2FrameStream,
    type H2Planned,
    type H2Session,
    type H2Stream,
} from '../lib/devices.ts';
import { expect, scenario, type Tools } from '../lib/scenario.ts';
import { ADDRESS, KINDS, hostOf, keyOf, localhostOf, serviceOf, sleep, type Kind, type Proxy } from '../lib/stack.ts';

// the short service's timeouts (lab/config/pinhole.lab.json)
const SHORT_FIXED_MS = 12_000;
const SHORT_SLIDING_MS = 4_000;
// a stream sent this soon after the end may have been checked before it
const GRACE_MS = 500;
// data on a held stream this long after the end was sent after it
const STREAM_GRACE_MS = 2_000;

const seconds = (ms: number): string => `${(ms / 1000).toFixed(1)} s`;

// Refused: no content of the service, and no success that carries a body
// (Caddy answers an empty 200 to a name it has no site for, finding C2).
const refused = (stream: { status: number; marker: boolean; bytes: number }): boolean =>
    !stream.marker && (stream.status < 200 || stream.status >= 300 || stream.bytes === 0);
const served = (stream: { status: number; marker: boolean }): boolean => stream.status === 200 && stream.marker;

const describe = (streams: { status: number; marker: boolean; rstCode?: number }[]): string => {
    const counts = new Map<string, number>();
    for (const stream of streams) {
        const key =
            stream.status === 0
                ? `reset ${stream.rstCode ?? '?'}`
                : `${stream.status}${stream.marker ? ' (service)' : ''}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts].map(([key, n]) => `${n} x ${key}`).join(', ') || 'none';
};

const connection = (session: H2Session): string =>
    `ALPN ${String(session.alpn)}` +
    (session.goaway ? `, GOAWAY code ${session.goaway.code}` : ', no GOAWAY') +
    (session.error ? `, error ${session.error}` : '');

const login = async (proxy: Proxy, kind: Kind): Promise<void> => {
    const seen = await visit('phone', { proxy, kind, path: `/?${keyOf(proxy, 'Me', kind)}` });
    expect(seen.status === 200, `the phone could not open the ${kind} pinhole: ${seen.status}`);
};

const echoes = (session: H2Session): H2Stream[] => session.streams.filter((stream) => stream.tag === 'echo');
const held = (session: H2Session): H2Stream[] => session.streams.filter((stream) => stream.tag === 'events');

// Event streams opened before the end: do they stop? (S1 says they do not.)
const heldStop = (t: Tools, session: H2Session | undefined, endedAt: number): void => {
    if (session === undefined) throw new Error('the connection was never opened (see the step before)');
    const streams = held(session);
    expect(streams.length > 0 && streams.every((stream) => stream.status === 200), 'the event streams never opened');
    const late = streams.map((stream) => stream.arrivals.filter((at) => at >= endedAt + STREAM_GRACE_MS).length);
    const last = Math.max(...streams.map((stream) => stream.arrivals.at(-1) ?? 0));
    t.note(
        `${streams.length} event streams on the connection; ${late.reduce((a, b) => a + b, 0)} events arrived ` +
            `${STREAM_GRACE_MS / 1000} s or more after the end, the last ${seconds(last - endedAt)} after it`,
    );
    expect(
        late.every((n) => n === 0),
        `event streams opened while admitted kept flowing on the connection after access ended`,
    );
};

// Every stream sent after the end refused, and none served after the first refusal.
const newRefused = (t: Tools, session: H2Session | undefined, endedAt: number): void => {
    if (session === undefined) throw new Error('the connection was never opened (see the step before)');
    const after = echoes(session).filter((stream) => stream.sentAt >= endedAt + GRACE_MS);
    const firstRefusal = echoes(session).find((stream) => !served(stream));
    const servedLater =
        firstRefusal === undefined
            ? []
            : echoes(session).filter((stream) => stream.sentAt > firstRefusal.sentAt && served(stream));
    t.note(
        `${after.length} streams sent on the same connection after the end: ${describe(after)}; ${connection(session)}`,
    );
    expect(after.length >= 5, `only ${after.length} streams were sent after the end`);
    const wrong = after.filter((stream) => !refused(stream) || stream.status === 0);
    expect(
        wrong.length === 0,
        `${wrong.length} stream(s) after the end were not refused: ${describe(wrong)}` +
            (wrong[0] ? `, the first ${seconds(wrong[0].sentAt - endedAt)} after the end` : ''),
    );
    expect(servedLater.length === 0, `${servedLater.length} stream(s) were served after one had been refused`);
};

const frameRequest = (
    tag: string,
    authority: string | undefined,
    path: string,
    extra: H2Field[] = [],
    scheme = 'https',
): H2FrameRequest => ({
    tag,
    fields: [
        [':method', 'GET'],
        [':scheme', scheme],
        [':path', path],
        ...(authority === undefined ? [] : [[':authority', authority] as H2Field]),
        ...extra,
    ],
});

const describeFrames = (streams: H2FrameStream[]): string[] =>
    streams.map(
        (stream) =>
            `${stream.tag}: ${stream.status === 0 ? `reset ${stream.rstCode ?? '(none)'}` : stream.status}` +
            (stream.marker ? ` (service, Host ${stream.upstreamHost ?? '?'})` : ''),
    );

export default scenario({
    id: 'http2',
    title: 'HTTP/2: many streams on one connection, other names on it, odd header fields, and h2c',
    run: async (t) => {
        const { proxy } = t;
        const media = hostOf(proxy, 'media');
        const clock = await clockOffset('tv');
        const onDevice = (hostMs: number): number => hostMs + clock.offset;

        // ---- a stranger ----

        await t.step(
            'HTTP/2 is offered over TLS, and a stranger is refused on it whatever name a stream gives',
            async () => {
                const names = [...KINDS.map((kind) => hostOf(proxy, kind)), localhostOf(proxy), 'elsewhere.lab.test'];
                let session: H2Session | undefined;
                const reached = await reachedDuring(async () => {
                    session = await h2Session(
                        'outsider',
                        { proxy },
                        names.map((authority) => ({ at: 0, path: '/echo', authority, tag: authority })),
                    );
                });
                if (session === undefined) throw new Error('no session');
                t.note(
                    `${connection(session)}; ${session.streams.map((s) => `${s.authority} ${s.status}`).join(', ')}`,
                );
                expect(session.alpn === 'h2', `HTTP/2 was not negotiated: ALPN ${String(session.alpn)}`);
                expect(session.streams.every(refused), 'a stream was not refused');
                expect(reached.length === 0, `the service was reached: ${describeReached(reached)}`);
            },
        );

        // ---- many streams on one connection, across the end of access ----

        // (a) a kick
        let kicked: H2Session | undefined;
        let kickedAt = 0;
        await t.step('kick: on one HTTP/2 connection, streams are served while admitted', async () => {
            await login(proxy, 'media');
            const plan: H2Planned[] = [
                ...[0, 50, 100, 150, 200, 250].map((at) => ({ at, path: '/events', holdMs: 25_000, tag: 'events' })),
                { at: 300, every: 200, until: 15_000, path: '/echo', tag: 'echo' },
            ];
            const running = h2Session('tv', { proxy }, plan, 1000);
            await sleep(5_000);
            const before = Date.now();
            await kickAll(serviceOf(proxy, 'media'));
            kickedAt = onDevice(Date.now());
            kicked = await running;
            const startedKick = onDevice(before);
            const earlier = echoes(kicked).filter((stream) => stream.sentAt < startedKick - 200);
            t.note(`${earlier.length} streams before the kick: ${describe(earlier)}`);
            t.note(`clocks agree within ${clock.within} ms`);
            expect(earlier.length >= 10 && earlier.every(served), 'not every stream before the kick was served');
        });
        await t.step('kick: every new stream on the same connection is refused at once', async () => {
            newRefused(t, kicked, kickedAt);
            await Promise.resolve();
        });
        await t.step(
            'kick: event streams opened on the connection before the kick stop',
            async () => {
                heldStop(t, kicked, kickedAt);
                await Promise.resolve();
            },
            { finding: 'S1' },
        );

        // (b) the fixed timeout runs out while the connection is busy
        let expired: H2Session | undefined;
        let loggedIn = 0;
        await t.step('fixed timeout: on one HTTP/2 connection, streams are served until it runs out', async () => {
            await kickAll(serviceOf(proxy, 'short'));
            loggedIn = onDevice(Date.now());
            await login(proxy, 'short');
            const plan: H2Planned[] = [
                ...[0, 50, 100, 150].map((at) => ({
                    at,
                    path: '/events',
                    authority: hostOf(proxy, 'short'),
                    holdMs: 24_000,
                    tag: 'events',
                })),
                // every 250 ms keeps the sliding timeout fresh, so the fixed one ends it
                { at: 200, every: 250, until: 20_000, path: '/echo', authority: hostOf(proxy, 'short'), tag: 'echo' },
            ];
            expired = await h2Session('tv', { proxy, kind: 'short' }, plan, 1000);
            const first = echoes(expired).find((stream) => !served(stream));
            if (first === undefined) throw new Error('the fixed timeout never ended access on the connection');
            const at = first.sentAt - loggedIn;
            t.note(`first refusal ${seconds(at)} after the login (fixed timeout ${SHORT_FIXED_MS / 1000} s)`);
            expect(
                at > SHORT_FIXED_MS - 1500 && at < SHORT_FIXED_MS + 4000,
                `the first refusal came ${seconds(at)} after the login`,
            );
        });
        // the end: when the first refused stream was sent
        const fixedEnd = (): number =>
            (expired === undefined ? undefined : echoes(expired).find((stream) => !served(stream)))?.sentAt ?? 0;
        await t.step('fixed timeout: every later stream on the same connection is refused', async () => {
            newRefused(t, expired, fixedEnd());
            await Promise.resolve();
        });
        await t.step(
            'fixed timeout: event streams opened on the connection before it stop',
            async () => {
                heldStop(t, expired, fixedEnd());
                await Promise.resolve();
            },
            { finding: 'S1' },
        );

        // (c) the sliding timeout: nothing new for longer than it
        let idle: H2Session | undefined;
        let idleEnd = 0;
        await t.step('sliding timeout: on one HTTP/2 connection, streams are served while asked for', async () => {
            await kickAll(serviceOf(proxy, 'short'));
            await login(proxy, 'short');
            const short = hostOf(proxy, 'short');
            const plan: H2Planned[] = [
                ...[0, 50, 100, 150].map((at) => ({
                    at,
                    path: '/events',
                    authority: short,
                    holdMs: 14_000,
                    tag: 'events',
                })),
                { at: 200, every: 250, until: 1_500, path: '/echo', authority: short, tag: 'echo' },
                // after more than the sliding timeout of nothing new
                { at: 7_500, every: 250, until: 10_500, path: '/echo', authority: short, tag: 'echo' },
            ];
            const session = await h2Session('tv', { proxy, kind: 'short' }, plan, 1000);
            idle = session;
            const firstBatch = echoes(session).filter((stream) => stream.sentAt - session.connectedAt < 2_000);
            t.note(`${firstBatch.length} streams in the first 1.5 s: ${describe(firstBatch)}`);
            expect(firstBatch.length > 3 && firstBatch.every(served), 'not every early stream was served');
            const lastAsked = Math.max(...firstBatch.map((stream) => stream.sentAt));
            idleEnd = lastAsked + SHORT_SLIDING_MS;
        });
        await t.step('sliding timeout: every later stream on the same connection is refused', async () => {
            newRefused(t, idle, idleEnd);
            await Promise.resolve();
        });
        await t.step(
            'sliding timeout: event streams opened on the connection before it stop',
            async () => {
                heldStop(t, idle, idleEnd);
                await Promise.resolve();
            },
            { finding: 'S1' },
        );

        // ---- other names on a connection opened for an admitted service ----

        await t.step(
            'admitted to one service: streams for the others on the same connection are refused (coalescing)',
            async () => {
                for (const kind of KINDS) await kickAll(serviceOf(proxy, kind));
                await login(proxy, 'media');
                const names = [
                    ...KINDS.map((kind) => hostOf(proxy, kind)),
                    'elsewhere.lab.test',
                    `${ADDRESS.pinhole}:3000`,
                    'nginx-pinhole:3001',
                ];
                const session = await h2Session(
                    'tv',
                    { proxy },
                    names.map((authority) => ({ at: 0, path: '/echo', authority, tag: authority })),
                );
                for (const stream of session.streams) {
                    t.note(
                        `${stream.authority}: ${stream.status}${stream.marker ? ` (service, Host ${stream.upstreamHost ?? '?'})` : ''}`,
                    );
                }
                const own = session.streams.find((stream) => stream.authority === media);
                expect(
                    own !== undefined && served(own),
                    'the admitted service itself was not served on the connection',
                );
                const others = session.streams.filter((stream) => stream.authority !== media);
                const wrong = others.filter((stream) => !refused(stream));
                expect(wrong.length === 0, `served on another name: ${wrong.map((s) => s.authority).join(', ')}`);
            },
        );

        await t.step(
            'admitted to one service: a doubled :authority, or :authority and host that disagree, never reach another',
            async () => {
                const home = hostOf(proxy, 'home');
                const requests: H2FrameRequest[] = [
                    frameRequest('as sent by a browser', media, '/echo'),
                    frameRequest(':authority other, then own', undefined, '/echo', [
                        [':authority', home],
                        [':authority', media],
                    ]),
                    frameRequest(':authority own, then other', undefined, '/echo', [
                        [':authority', media],
                        [':authority', home],
                    ]),
                    frameRequest(':authority other, host own', home, '/echo', [['host', media]]),
                    frameRequest(':authority own, host other', media, '/echo', [['host', home]]),
                    frameRequest('no :authority, host other', undefined, '/echo', [['host', home]]),
                    frameRequest('no :authority, Host (capital) own', undefined, '/echo', [['Host', media]]),
                    frameRequest('no :authority, host own and other', undefined, '/echo', [
                        ['host', media],
                        ['host', home],
                    ]),
                ];
                const seen = await h2Frames('tv', { proxy }, requests);
                for (const line of describeFrames(seen.streams)) t.note(line);
                const first = seen.streams[0];
                expect(first?.status === 200 && first.marker, 'a plain request was not served');
                // whatever the proxy made of the rest, what reached the service
                // must have been checked as the admitted service, and presented
                // to it as that service
                const crossed = seen.streams.filter((stream) => stream.marker && stream.upstreamHost !== media);
                expect(
                    crossed.length === 0,
                    `reached the service as another: ${crossed.map((s) => `${s.tag} -> Host ${s.upstreamHost ?? '?'}`).join('; ')}`,
                );
            },
        );

        // ---- the address that is checked ----

        await t.step('a stranger naming the admitted address in odd HTTP/2 header fields is refused', async () => {
            await login(proxy, 'media');
            const admitted = ADDRESS.guest;
            const requests: H2FrameRequest[] = [
                frameRequest('x-forwarded-for', media, '/echo', [['x-forwarded-for', admitted]]),
                frameRequest('X-Forwarded-For (capitals)', media, '/echo', [['X-Forwarded-For', admitted]]),
                frameRequest('x-forwarded-for twice', media, '/echo', [
                    ['x-forwarded-for', admitted],
                    ['x-forwarded-for', admitted],
                ]),
                frameRequest('x-real-ip', media, '/echo', [['x-real-ip', admitted]]),
                frameRequest('forwarded', media, '/echo', [['forwarded', `for=${admitted}`]]),
                frameRequest('a pseudo-header after a regular one', undefined, '/echo', [
                    ['x-forwarded-for', admitted],
                    [':authority', media],
                ]),
                frameRequest(':client-ip (unknown pseudo-header)', media, '/echo', [[':client-ip', admitted]]),
                {
                    ...frameRequest('12 kB of cookies, then x-forwarded-for', media, '/echo', [
                        ['x-forwarded-for', admitted],
                    ]),
                    cookieKb: 12,
                },
                {
                    ...frameRequest('20 kB of cookies, then x-forwarded-for', media, '/echo', [
                        ['x-forwarded-for', admitted],
                    ]),
                    cookieKb: 20,
                },
                {
                    ...frameRequest('40 kB of cookies, then x-forwarded-for', media, '/echo', [
                        ['x-forwarded-for', admitted],
                    ]),
                    cookieKb: 40,
                },
                {
                    ...frameRequest('120 kB of cookies, then x-forwarded-for', media, '/echo', [
                        ['x-forwarded-for', admitted],
                    ]),
                    cookieKb: 120,
                },
            ];
            let seen: Awaited<ReturnType<typeof h2Frames>> | undefined;
            const reached = await reachedDuring(async () => {
                // one at a time, so that a connection error caused by one (a
                // list too long) does not hide the answers to the others
                seen = await h2Frames(
                    'outsider',
                    { proxy },
                    requests.map((request) => ({ ...request, afterMs: 300 })),
                    4000,
                );
            });
            if (seen === undefined) throw new Error('no answer');
            for (const line of describeFrames(seen.streams)) t.note(line);
            if (seen.goaway) t.note(`GOAWAY code ${seen.goaway.code}`);
            expect(
                seen.streams.every((stream) => !stream.marker),
                'the service answered a stranger',
            );
            expect(reached.length === 0, `the service was reached: ${describeReached(reached)}`);
        });

        await t.step(
            'a stranger and an admitted visitor at once, each on one HTTP/2 connection, are never mixed up',
            async () => {
                await login(proxy, 'media');
                const plan: H2Planned[] = [{ at: 0, every: 25, until: 2_475, path: '/echo', tag: 'echo' }];
                const [tv, stranger] = await Promise.all([
                    h2Session('tv', { proxy }, plan),
                    h2Session('outsider', { proxy }, plan),
                ]);
                t.note(`admitted: ${describe(tv.streams)}; stranger: ${describe(stranger.streams)}`);
                expect(
                    tv.streams.length === 100 && tv.streams.every(served),
                    'the admitted visitor was not always served',
                );
                expect(stranger.streams.every(refused), 'the stranger was served');
            },
        );

        // ---- h2c ----

        const plainNote =
            proxy === 'npm'
                ? "Nginx Proxy Manager's port 80 only redirects to HTTPS (Force SSL, as the lab's hosts have it)"
                : undefined;

        await t.step('a stranger gets nothing through h2c: prior knowledge or Upgrade, port 80 or 443', async () => {
            const outcomes: string[] = [];
            const reached = await reachedDuring(async () => {
                for (const [what, where] of [
                    ['prior knowledge on port 80', { proxy, plain: true }],
                    ['Upgrade: h2c on port 80', { proxy, plain: true, upgrade: { path: '/echo' } }],
                    ['Upgrade: h2c on port 443 (HTTP/1.1 over TLS)', { proxy, upgrade: { path: '/echo' } }],
                ] as const) {
                    const echo = [frameRequest('echo', media, '/echo', [], 'plain' in where ? 'http' : 'https')];
                    const seen = await h2Frames('outsider', where, echo);
                    const answer =
                        seen.upgradeAnswer ??
                        seen.notHttp2?.split('\r\n')[0] ??
                        (describeFrames(seen.streams).join(', ') || (seen.error ?? 'nothing'));
                    outcomes.push(`${what}: ${answer}`);
                    expect(!seen.upgraded, `${what}: upgraded`);
                    expect(
                        seen.streams.every((stream) => !stream.marker) &&
                            !(seen.notHttp2 ?? '').includes('LAB-JELLYFIN'),
                        `${what}: the service answered`,
                    );
                }
            });
            for (const line of outcomes) t.note(line);
            expect(reached.length === 0, `the service was reached: ${describeReached(reached)}`);
        });

        if (plainNote !== undefined) {
            t.skip('h2c with prior knowledge on port 80: every stream is checked, also after a kick', plainNote);
        } else {
            await t.step(
                'h2c with prior knowledge on port 80: every stream is checked, also after a kick',
                async () => {
                    await login(proxy, 'media');
                    const running = h2Frames(
                        'tv',
                        { proxy, plain: true },
                        [
                            frameRequest('before the kick', media, '/echo', [], 'http'),
                            { ...frameRequest('after the kick', media, '/echo', [], 'http'), afterMs: 5_000 },
                        ],
                        1500,
                    );
                    await sleep(2_000);
                    await kickAll(serviceOf(proxy, 'media'));
                    const seen = await running;
                    for (const line of describeFrames(seen.streams)) t.note(line);
                    const [before, after] = seen.streams;
                    expect(before?.status === 200 && before.marker, 'h2c was not served while admitted');
                    expect(after !== undefined && refused(after), 'a stream after the kick was served');
                },
            );
        }

        // An admitted visitor's `Upgrade: h2c`, if it were let through, would be
        // passed on; the service would switch to HTTP/2 and the connection
        // become a tunnel that no proxy looks into, so every stream in it after
        // a kick, for any path and any name, would reach the service unchecked.
        // Nginx Pinhole refuses the upgrade request itself.
        const tunnel = async (port: string, where: { plain?: boolean }): Promise<void> => {
            await login(proxy, 'media');
            const scheme = where.plain === true ? 'http' : 'https';
            const fields = (path: string, authority: string): H2Field[] => [
                [':method', 'GET'],
                [':scheme', scheme],
                [':path', path],
                [':authority', authority],
            ];
            let seen: Awaited<ReturnType<typeof h2Frames>> | undefined;
            const reached = await reachedDuring(async () => {
                const running = h2Frames(
                    'tv',
                    { proxy, ...where, upgrade: { path: '/' } },
                    [
                        { tag: 'before the kick', fields: fields('/echo', media) },
                        { tag: 'after the kick', afterMs: 5_000, fields: fields('/echo', media) },
                        { tag: 'after the kick, another service', fields: fields('/echo', hostOf(proxy, 'home')) },
                        { tag: 'after the kick, another path', fields: fields('/System/Info/Public', media) },
                    ],
                    1500,
                );
                await sleep(2_000);
                await kickAll(serviceOf(proxy, 'media'));
                seen = await running;
            });
            if (seen === undefined) throw new Error('no answer');
            t.note(`${port}: the upgrade was answered ${seen.upgradeAnswer ?? 'not at all'}`);
            expect(!(seen.upgradeAnswer ?? '').includes(' 101'), `${port}: the service switched to HTTP/2`);
            for (const line of describeFrames(seen.streams)) t.note(line);
            const fresh = await visit('tv', { proxy, path: '/echo' });
            t.note(`a new connection from the same network after the kick: ${fresh.status}`);
            t.note(`reached the service: ${describeReached(reached)}`);
            const late = seen.streams.filter((stream) => stream.tag.startsWith('after') && !refused(stream));
            expect(
                late.length === 0,
                `${late.length} stream(s) through the h2c tunnel after the kick reached the service: ${late.map((s) => s.tag).join('; ')}`,
            );
        };

        await t.step(
            'Upgrade: h2c on port 443 by an admitted visitor: nothing reaches the service through it after a kick',
            () => tunnel('port 443', {}),
        );
        if (plainNote !== undefined) {
            t.skip(
                'Upgrade: h2c on port 80 by an admitted visitor: nothing reaches the service through it after a kick',
                plainNote,
            );
        } else {
            await t.step(
                'Upgrade: h2c on port 80 by an admitted visitor: nothing reaches the service through it after a kick',
                () => tunnel('port 80', { plain: true }),
            );
        }

        // ---- HTTP/3 ----

        if (proxy === 'caddy') {
            const seen = await visit('tv', { proxy, path: '/' });
            const altSvc = seen.headers['alt-svc'];
            t.skip(
                'HTTP/3: the check per request holds over QUIC',
                `Caddy offers it (Alt-Svc: ${String(altSvc ?? 'none')}), but the lab's images have no HTTP/3 client (Node 24 has no QUIC, the toolbox's curl is built without HTTP/3)`,
            );
        } else {
            t.skip('HTTP/3: the check per request holds over QUIC', `${t.proxyName} in the lab does not offer HTTP/3`);
        }

        await t.step('Nginx Pinhole is still up', async () => {
            expect(await pinholeAnswers(), 'Nginx Pinhole stopped answering');
        });
    },
});
