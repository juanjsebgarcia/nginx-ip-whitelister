// The people and machines of the lab, and what they do: open an address, load
// a page as a browser would, or write raw bytes at a proxy. Each call runs
// lab/containers/agent.ts in that device's container.
import {
    ADDRESS,
    PROXY_ADDRESS,
    UPSTREAM_URL,
    hostOf,
    inContainer,
    type Container,
    type Kind,
    type Proxy,
} from './stack.ts';

export type Device = Extract<Container, 'phone' | 'tv' | 'outsider' | 'lan-device' | 'attacker'>;

// every body the dummy service sends carries this word (lab/containers/upstream.ts)
export const MARKER = 'LAB-JELLYFIN';

export interface Seen {
    status: number; // 0: no HTTP answer at all
    headers: Record<string, string | string[] | undefined>;
    body: string;
    bytes: number;
    error?: string;
}

export interface Browsed {
    status: number;
    body: string;
    requests: number;
    ok: number;
    statuses: Record<string, number>;
    bytes: number;
    error?: string;
}

export interface RawSeen {
    received: string;
    connected: boolean;
    closedByPeer: boolean;
    ms: number;
    error?: string;
}

export interface RawMany {
    connections: number;
    connected: number;
    closedByPeer: number;
    answered: number;
    firstStatusLines: string[];
    longestMs: number;
}

export interface Where {
    proxy: Proxy;
    kind?: Kind;
    // one of the device's own addresses to come from (the attacker has many)
    from?: string;
    // over IPv6 (only the outsider and the attacker have an IPv6 address)
    ipv6?: boolean;
}

export interface Visit extends Where {
    path?: string;
    method?: string;
    headers?: Record<string, string | string[]>;
    body?: string;
    bodyBytes?: number;
    timeoutMs?: number;
}

const agent = async <T>(device: Device, command: Record<string, unknown>): Promise<T> => {
    const done = await inContainer(device, ['node', '/lab/agent.ts', JSON.stringify(command)]);
    if (done.code !== 0 || done.stdout === '') {
        throw new Error(`the agent in ${device} failed: ${done.stderr || `exit code ${done.code}`}`);
    }
    return JSON.parse(done.stdout) as T;
};

// A device at home reaches the proxy on the home network; everyone else on its public address.
const target = (device: Device, where: Where) => {
    const address = PROXY_ADDRESS[where.proxy];
    // the outsider's public face is its real-world address, not its place on the lab's wire
    const from = where.from ?? (device === 'outsider' && where.ipv6 !== true ? ADDRESS.outsider : undefined);
    return {
        connect:
            device === 'lan-device'
                ? address.lan
                : (where.ipv6 ?? from?.includes(':'))
                  ? address.internet6
                  : address.internet,
        name: hostOf(where.proxy, where.kind),
        ...(from === undefined ? {} : { from }),
    };
};

// One request for a path of a protected service.
export const visit = (device: Device, where: Visit): Promise<Seen> =>
    agent<Seen>(device, {
        do: 'get',
        ...target(device, where),
        path: where.path ?? '/',
        ...(where.method === undefined ? {} : { method: where.method }),
        ...(where.headers === undefined ? {} : { headers: where.headers }),
        ...(where.body === undefined ? {} : { body: where.body }),
        ...(where.bodyBytes === undefined ? {} : { bodyBytes: where.bodyBytes }),
        ...(where.timeoutMs === undefined ? {} : { timeoutMs: where.timeoutMs }),
    });

// The page and everything on it, as a browser loads it.
export const browse = (device: Device, where: Where & { path?: string }): Promise<Browsed> =>
    agent<Browsed>(device, { do: 'browse', ...target(device, where), path: where.path ?? '/' });

export interface Burst {
    statuses: number[];
    ok: number;
    leaked: boolean;
}

// Many identical requests at once, all from one process in the device's
// container (so the container stays inside its memory cap however high `count`).
export const burst = (device: Device, where: Where & { path?: string; count: number }): Promise<Burst> =>
    agent<Burst>(device, { do: 'burst', ...target(device, where), path: where.path ?? '/', count: where.count });

export interface Piece {
    data: string;
    afterMs?: number;
    repeat?: number;
}

// Chosen bytes on one TLS connection to a proxy; every byte of the answer comes back.
export const raw = (device: Device, where: Where, pieces: Piece[], listenMs = 3000): Promise<RawSeen> =>
    agent<RawSeen>(device, { do: 'raw', ...target(device, where), pieces, listenMs });

// The same on many connections at once.
export const rawMany = (
    device: Device,
    where: Where,
    connections: number,
    pieces: Piece[],
    listenMs = 3000,
): Promise<RawMany> => agent<RawMany>(device, { do: 'raw', ...target(device, where), pieces, listenMs, connections });

export type StreamKind = 'ws' | 'sse' | 'blob';

export interface StreamSeen {
    kind: StreamKind;
    status: string;
    sentAt?: number;
    openedAt?: number;
    arrivals: number[];
    sizes: number[];
    closedAt?: number;
    error?: string;
}

export interface Streams {
    startedAt: number;
    endedAt: number;
    streams: StreamSeen[];
}

// A WebSocket (/socket), an event stream (/events) and a slow download
// (/blob?every=1000), each on its own connection, held open for `listenMs`.
// Times are the device's clock, which is the Docker VM's.
export const streams = (device: Device, where: Where, kinds: StreamKind[], listenMs: number): Promise<Streams> =>
    agent<Streams>(device, { do: 'stream', ...target(device, where), kinds, listenMs });

// Chosen bytes straight at an address and port, without TLS: for Nginx
// Pinhole's own port, from wherever that is reachable.
export const rawPlain = (
    device: Device,
    connect: string,
    port: number,
    pieces: Piece[],
    listenMs = 3000,
): Promise<RawSeen> => agent<RawSeen>(device, { do: 'raw', tls: false, connect, port, pieces, listenMs });

// ---- what the answers mean ----

// The service's own content came back.
export const reachedService = (seen: { status: number; body: string }): boolean =>
    seen.status === 200 && seen.body.includes(MARKER);
// Any sign of the service in an answer, whatever the status.
export const leaked = (seen: { body: string } | { received: string }): boolean =>
    ('body' in seen ? seen.body : seen.received).includes(MARKER);

// The HTTP status lines in what a raw connection received: one per response.
// Not anchored to the start of a line: a response whose body does not end in
// a newline is followed directly by the next status line ("...}HTTP/1.1 403"),
// and a missed answer here could hide a smuggled one.
const STATUS_LINE = /HTTP\/1\.[01] \d{3}[^\r\n]*/g;
export const statusLines = (received: string): string[] => [...received.matchAll(STATUS_LINE)].map((match) => match[0]);

// What a raw connection received from the nth response on (0 is the first),
// or '' when there were not that many.
export const fromResponse = (received: string, n: number): string => {
    const at = [...received.matchAll(STATUS_LINE)][n]?.index;
    return at === undefined ? '' : received.slice(at);
};

// ---- the dummy service's memory of what reached it ----

export interface Reached {
    at: number;
    method: string;
    url: string;
    httpVersion: string;
    headers: Record<string, string | string[] | undefined>;
    rawHeaders: string[];
    bodyBytes: number;
    body: string;
}

export const upstreamRequests = async (): Promise<Reached[]> =>
    (await (await fetch(`${UPSTREAM_URL}/__lab/requests`)).json()) as Reached[];

export const forgetUpstreamRequests = async (): Promise<void> => {
    await fetch(`${UPSTREAM_URL}/__lab/requests`, { method: 'DELETE' });
};

// ---- HTTP/2 (lab/containers/h2.ts) ----

export interface H2Planned {
    // ms after the connection is up
    at: number;
    path: string;
    authority?: string;
    method?: string;
    headers?: Record<string, string>;
    // an event stream: keep reading it this long
    holdMs?: number;
    // repeat every `every` ms until `until`
    every?: number;
    until?: number;
    tag?: string;
}

export interface H2Stream {
    tag: string;
    path: string;
    authority: string;
    sentAt: number;
    status: number;
    answeredAt?: number;
    marker: boolean;
    bytes: number;
    arrivals: number[];
    endedAt?: number;
    upstreamHost?: string;
    error?: string;
    rstCode?: number;
}

export interface H2Session {
    connectedAt: number;
    alpn?: string | false | null;
    goaway?: { code: number; at: number; lastStreamId: number };
    closedAt?: number;
    error?: string;
    streams: H2Stream[];
}

export interface H2Where extends Where {
    // h2c with prior knowledge on port 80, instead of TLS on 443
    plain?: boolean;
}

const h2 = async <T>(device: Device, command: Record<string, unknown>): Promise<T> => {
    const done = await inContainer(device, ['node', '/lab/h2.ts', JSON.stringify(command)]);
    if (done.code !== 0 || done.stdout === '') {
        throw new Error(`the HTTP/2 client in ${device} failed: ${done.stderr || `exit code ${done.code}`}`);
    }
    return JSON.parse(done.stdout) as T;
};

// One HTTP/2 connection (node:http2) and a timed plan of streams on it.
export const h2Session = (device: Device, where: H2Where, plan: H2Planned[], listenMs = 3000): Promise<H2Session> =>
    h2<H2Session>(device, {
        do: 'session',
        ...target(device, where),
        ...(where.plain === true ? { tls: false } : {}),
        plan,
        listenMs,
    });

export type H2Field = [string, string];

export interface H2FrameRequest {
    fields: H2Field[];
    // this many 1 kB cookie fields after the pseudo-headers
    cookieKb?: number;
    afterMs?: number;
    tag?: string;
}

export interface H2FrameStream {
    id: number;
    tag: string;
    // 0: no answer; -1: an answer the lab could not read
    status: number;
    marker: boolean;
    bytes: number;
    rstCode?: number;
    ended: boolean;
    upstreamHost?: string;
    body: string;
}

export interface H2Frames {
    connected: boolean;
    alpn?: string | false | null;
    // after `Upgrade: h2c`: the status line of the answer, and whether it was 101
    upgradeAnswer?: string;
    upgraded: boolean;
    // what came back instead of HTTP/2
    notHttp2?: string;
    goaway?: { code: number; lastStreamId: number; debug: string };
    closedByPeer: boolean;
    streams: H2FrameStream[];
    error?: string;
}

// HTTP/2 frame by frame, header fields exactly as given; with `upgrade`, first
// an HTTP/1.1 `Upgrade: h2c` request for that path.
export const h2Frames = (
    device: Device,
    where: H2Where & { upgrade?: { path: string; extraHeaders?: string[] } },
    requests: H2FrameRequest[],
    listenMs = 3000,
): Promise<H2Frames> =>
    h2<H2Frames>(device, {
        do: 'frames',
        ...target(device, where),
        ...(where.plain === true ? { tls: false } : {}),
        ...(where.upgrade === undefined ? {} : { upgrade: where.upgrade }),
        requests,
        listenMs,
    });
