// What a device of the lab can do, run inside its container by the lab:
//
//   node /lab/agent.ts '<one JSON command>'
//
// and it prints one JSON result. Five commands:
//
//   get     one HTTPS request, as a well-behaved client makes it
//   mix     many visitors at once, each a short chain of requests from its own
//           address, at a steady rate: the soak test's load
//   browse  load a page and everything it refers to, as a browser does
//   raw     write chosen bytes to a socket, with chosen pauses, and report every
//           byte that comes back: the request smuggling and slowloris tool
//   stream  hold a WebSocket, an event stream and a slow download open, and
//           report when each piece of data arrived
//
// The proxies are addressed by IP (`connect`) with the public name as TLS
// server name and Host header, so no container needs DNS for the lab's made-up
// names. The lab's own certificate authority is trusted, and nothing else is:
// a certificate problem fails the request. Runs in node:24-alpine, so it uses
// nothing but the standard library.
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';

const CA_FILE = '/certs/ca.crt';

// Hard caps, so that no scenario can push the Docker VM over (it has crashed
// under attack load before). One command opens at most MAX_CONNECTIONS
// connections or requests, and starts them no faster than MAX_PER_SECOND. Two
// commands run at once at most (smuggling's two bursts), so the lab never
// exceeds 300 connections or 200 requests a second.
const MAX_CONNECTIONS = 300;
const MAX_PER_SECOND = 100;

const capped = (count: number): number => {
    if (!Number.isInteger(count) || count < 1 || count > MAX_CONNECTIONS) {
        throw new Error(`refusing ${count} connections: the lab's cap is ${MAX_CONNECTIONS}`);
    }
    return count;
};

// Runs `one` `count` times at once, starting them no faster than MAX_PER_SECOND.
const paced = async <T>(count: number, one: () => Promise<T>): Promise<T[]> => {
    const all: Promise<T>[] = [];
    for (let n = 0; n < capped(count); n++) {
        if (n > 0) await new Promise((resolve) => setTimeout(resolve, 1000 / MAX_PER_SECOND));
        all.push(one());
    }
    return Promise.all(all);
};
const ca = fs.existsSync(CA_FILE) ? fs.readFileSync(CA_FILE) : undefined;

interface Target {
    // the address to connect to, and the name to ask for
    connect: string;
    name: string;
    port?: number;
    // one of this container's own addresses to connect from
    from?: string;
}

interface GetCommand extends Target {
    do: 'get';
    path: string;
    method?: string;
    headers?: Record<string, string | string[]>;
    body?: string;
    // a body of this many zero bytes, instead of `body`
    bodyBytes?: number;
    timeoutMs?: number;
}

interface BrowseCommand extends Target {
    do: 'browse';
    path: string;
    headers?: Record<string, string>;
}

interface BurstCommand extends Target {
    do: 'burst';
    path: string;
    // this many identical requests at once, from this one process (so one
    // container runs one node, whatever the count: it stays inside its memory cap)
    count: number;
    headers?: Record<string, string>;
}

interface RawCommand {
    do: 'raw';
    connect: string;
    port?: number;
    // false: plain TCP (to reach Nginx Pinhole's own port directly)
    tls?: boolean;
    name?: string;
    from?: string;
    // written in order; each waits `afterMs` first. `repeat` writes the same
    // piece that many times (a slow drip).
    pieces: { data: string; afterMs?: number; repeat?: number }[];
    // how long to keep listening after the last piece, unless the peer closes first
    listenMs?: number;
    // this many connections at once, all doing the same
    connections?: number;
}

type StreamKind = 'ws' | 'sse' | 'blob';

interface StreamCommand extends Target {
    do: 'stream';
    kinds: StreamKind[];
    // how long to hold them all open, from the start
    listenMs: number;
}

// The soak test's load, compact enough to fit in one command-line argument:
// `chains` are run side by side, at most `concurrency` requests in flight and
// at most `perSecond` started each second; the requests of one chain run one
// after the other, and each chain starts at its turn in the round. A request is [target, from, path, expected status], the
// first three as indexes into the lists. Every request is a fresh connection,
// so the number of open connections never exceeds `concurrency`.
interface MixCommand {
    do: 'mix';
    targets: { connect: string; name: string }[];
    froms: string[];
    paths: string[];
    chains: [number, number, number, number][][];
    perSecond: number;
    concurrency: number;
}

type Command = GetCommand | BrowseCommand | BurstCommand | RawCommand | StreamCommand | MixCommand;

interface Response {
    status: number; // 0: no HTTP answer
    headers: Record<string, string | string[] | undefined>;
    body: string;
    bytes: number;
    error?: string;
}

const sleep = (ms: number): Promise<void> =>
    new Promise((resolve) => {
        setTimeout(resolve, ms);
    });

const request = (
    target: Target,
    path: string,
    options: {
        method?: string;
        headers?: Record<string, string | string[]>;
        body?: string | Buffer;
        timeoutMs?: number;
        agent?: https.Agent;
    } = {},
): Promise<Response> =>
    new Promise((resolve) => {
        const failed = (error: string): void => {
            resolve({ status: 0, headers: {}, body: '', bytes: 0, error });
        };
        const req = https.request(
            {
                host: target.connect,
                port: target.port ?? 443,
                servername: target.name,
                path,
                method: options.method ?? 'GET',
                headers: { Host: target.name, 'User-Agent': 'pinhole-lab-agent', ...options.headers },
                ca,
                agent: options.agent ?? false,
                timeout: options.timeoutMs ?? 20_000,
                ...(target.from === undefined ? {} : { localAddress: target.from }),
            },
            (res) => {
                const chunks: Buffer[] = [];
                res.on('data', (chunk: Buffer) => chunks.push(chunk));
                res.on('end', () => {
                    const all = Buffer.concat(chunks);
                    resolve({
                        status: res.statusCode ?? 0,
                        headers: res.headers,
                        // bodies are HTML or JSON, apart from the downloads, which nobody reads
                        body: all.subarray(0, 20_000).toString('utf8'),
                        bytes: all.length,
                    });
                });
                res.on('error', (error) => {
                    failed(error.message);
                });
            },
        );
        req.on('timeout', () => {
            req.destroy(new Error('timed out'));
        });
        req.on('error', (error) => {
            failed(error.message);
        });
        req.end(options.body);
    });

const get = (command: GetCommand): Promise<Response> =>
    request(command, command.path, {
        ...(command.method === undefined ? {} : { method: command.method }),
        ...(command.headers === undefined ? {} : { headers: command.headers }),
        ...(command.bodyBytes !== undefined
            ? { body: Buffer.alloc(command.bodyBytes) }
            : command.body === undefined
              ? {}
              : { body: command.body }),
        ...(command.timeoutMs === undefined ? {} : { timeoutMs: command.timeoutMs }),
    });

// The page, then every stylesheet, script, image and API call it names, six at
// a time over kept-alive connections: what one visit costs the proxy and Nginx
// Pinhole in requests.
const browse = async (command: BrowseCommand) => {
    const agent = new https.Agent({ keepAlive: true, maxSockets: 6 });
    const headers = command.headers ?? {};
    const page = await request(command, command.path, { agent, headers });
    const statuses: Record<string, number> = { [command.path.split('?')[0] ?? '/']: page.status };
    let bytes = page.bytes;
    if (page.status === 200) {
        const refs = [...page.body.matchAll(/(?:src|href)="(\/[^"]*)"/g)].map((match) => match[1] ?? '');
        const api = /<script type="application\/json" id="api">([^<]*)<\/script>/.exec(page.body)?.[1];
        const wanted = [...refs, ...(api === undefined ? [] : (JSON.parse(api) as string[]))];
        await Promise.all(
            wanted.map(async (path) => {
                const seen = await request(command, path, { agent, headers });
                statuses[path] = seen.status;
                bytes += seen.bytes;
            }),
        );
    }
    agent.destroy();
    const all = Object.values(statuses);
    return {
        status: page.status,
        body: page.body,
        requests: all.length,
        ok: all.filter((status) => status === 200).length,
        statuses,
        bytes,
        ...(page.error === undefined ? {} : { error: page.error }),
    };
};

// Many identical requests at once, from one process, over kept-alive
// connections so the proxy reuses its upstream connections to Nginx Pinhole:
// the setting in which a proxy might mix one visitor's answer up with another's.
const burst = async (command: BurstCommand) => {
    const agent = new https.Agent({ keepAlive: true, maxSockets: capped(command.count) });
    const headers = command.headers ?? {};
    const answers = await paced(command.count, () => request(command, command.path, { agent, headers }));
    agent.destroy();
    return {
        statuses: answers.map((answer) => answer.status),
        ok: answers.filter((answer) => answer.status === 200).length,
        leaked: answers.some((answer) => answer.body.includes('LAB-JELLYFIN')),
    };
};

interface RawResult {
    // everything received, bytes as latin1 characters
    received: string;
    connected: boolean;
    // the peer closed or reset the connection before we stopped listening
    closedByPeer: boolean;
    ms: number;
    error?: string;
}

const rawOnce = (command: RawCommand): Promise<RawResult> =>
    new Promise((resolve) => {
        const started = Date.now();
        const result: RawResult = { received: '', connected: false, closedByPeer: false, ms: 0 };
        let finished = false;
        const options = {
            host: command.connect,
            port: command.port ?? (command.tls === false ? 80 : 443),
            ...(command.from === undefined ? {} : { localAddress: command.from }),
        };
        const socket: net.Socket =
            command.tls === false
                ? net.connect(options)
                : tls.connect({
                      ...options,
                      ...(command.name === undefined ? {} : { servername: command.name }),
                      ca,
                      // the point is HTTP/1 on the wire, byte for byte
                      ALPNProtocols: ['http/1.1'],
                  });
        const finish = (): void => {
            if (finished) return;
            finished = true;
            result.ms = Date.now() - started;
            socket.destroy();
            resolve(result);
        };
        socket.on('data', (chunk: Buffer) => {
            result.received += chunk.toString('latin1');
        });
        socket.on('error', (error) => {
            result.error = error.message;
            result.closedByPeer = true;
            finish();
        });
        socket.on('close', () => {
            if (!finished) result.closedByPeer = true;
            finish();
        });
        socket.on(command.tls === false ? 'connect' : 'secureConnect', () => {
            result.connected = true;
            void (async () => {
                for (const piece of command.pieces) {
                    for (let n = 0; n < (piece.repeat ?? 1); n++) {
                        if (piece.afterMs) await sleep(piece.afterMs);
                        if (finished) return;
                        socket.write(piece.data, 'latin1');
                    }
                }
                await sleep(command.listenMs ?? 3000);
                finish();
            })();
        });
    });

const raw = async (command: RawCommand) => {
    const results = await paced(command.connections ?? 1, () => rawOnce(command));
    if (command.connections === undefined) return results[0];
    // many connections: what matters is how they ended, not every byte
    return {
        connections: results.length,
        connected: results.filter((result) => result.connected).length,
        closedByPeer: results.filter((result) => result.closedByPeer).length,
        answered: results.filter((result) => result.received !== '').length,
        firstStatusLines: [...new Set(results.map((result) => result.received.split('\r\n')[0] ?? ''))],
        longestMs: Math.max(...results.map((result) => result.ms)),
    };
};

// ---- streams ----

interface StreamResult {
    kind: StreamKind;
    // the status line of the answer, '' when none came
    status: string;
    // when the request was sent, and when the answer's head arrived (ms since the epoch)
    sentAt?: number;
    openedAt?: number;
    // when each piece of data arrived: a WebSocket echo, an event, a chunk of the download
    arrivals: number[];
    // for the download, the bytes of each piece (a buffering proxy passes several chunks at once)
    sizes: number[];
    // when the peer closed the connection, if it did before the end
    closedAt?: number;
    error?: string;
}

const STREAM_PATHS: Readonly<Record<StreamKind, string>> = {
    ws: '/socket',
    sse: '/events',
    blob: '/blob?every=1000&chunks=600',
};

// One stream on its own TLS connection, held until `until`. HTTP/1.1, as a
// browser speaks it for a WebSocket. A WebSocket client sends a message every
// second and counts the echoes; the others only listen.
const streamOnce = (command: StreamCommand, kind: StreamKind, until: number): Promise<StreamResult> =>
    new Promise((resolve) => {
        const result: StreamResult = { kind, status: '', arrivals: [], sizes: [] };
        let head = '';
        let body = Buffer.alloc(0);
        let finished = false;
        let ticker: NodeJS.Timeout | undefined;
        const socket = tls.connect({
            host: command.connect,
            port: command.port ?? 443,
            servername: command.name,
            ca,
            ALPNProtocols: ['http/1.1'],
            ...(command.from === undefined ? {} : { localAddress: command.from }),
        });
        const finish = (): void => {
            if (finished) return;
            finished = true;
            clearInterval(ticker);
            clearTimeout(stop);
            socket.destroy();
            resolve(result);
        };
        const stop = setTimeout(finish, Math.max(until - Date.now(), 0));
        socket.on('secureConnect', () => {
            const lines = [
                `GET ${STREAM_PATHS[kind]} HTTP/1.1`,
                `Host: ${command.name}`,
                'User-Agent: pinhole-lab-agent',
            ];
            if (kind === 'ws') {
                lines.push(
                    'Upgrade: websocket',
                    'Connection: Upgrade',
                    `Sec-WebSocket-Key: ${randomBytes(16).toString('base64')}`,
                    'Sec-WebSocket-Version: 13',
                );
            } else lines.push(kind === 'sse' ? 'Accept: text/event-stream' : 'Accept: */*');
            socket.write(`${lines.join('\r\n')}\r\n\r\n`);
            result.sentAt = Date.now();
        });
        // a masked text frame, as a client must send it
        const sendMessage = (n: number): void => {
            const payload = Buffer.from(`ping ${n}`);
            const mask = randomBytes(4);
            const masked = Buffer.from(payload.map((byte, i) => byte ^ (mask[i % 4] ?? 0)));
            socket.write(Buffer.concat([Buffer.from([0x81, 0x80 | payload.length]), mask, masked]));
        };
        let events = 0;
        let flowing = false;
        const onBody = (data: Buffer): void => {
            const at = Date.now();
            if (kind === 'blob') {
                result.arrivals.push(at);
                result.sizes.push(data.length);
                return;
            }
            body = Buffer.concat([body, data]);
            if (kind === 'sse') {
                // one arrival per complete event
                const complete = body.toString('latin1').split('\n\n').length - 1;
                for (; events < complete; events++) result.arrivals.push(at);
                return;
            }
            // WebSocket frames from the server: unmasked, short
            while (body.length >= 2) {
                let length = (body[1] ?? 0) & 0x7f;
                let start = 2;
                if (length === 126) {
                    if (body.length < 4) return;
                    length = body.readUInt16BE(2);
                    start = 4;
                }
                if (body.length < start + length) return;
                const opcode = (body[0] ?? 0) & 0x0f;
                if (opcode === 0x1) result.arrivals.push(at);
                body = body.subarray(start + length);
            }
        };
        socket.on('data', (data: Buffer) => {
            if (result.openedAt !== undefined) {
                if (flowing) onBody(data);
                return;
            }
            head += data.toString('latin1');
            const end = head.indexOf('\r\n\r\n');
            if (end < 0) return;
            result.status = head.slice(0, head.indexOf('\r\n'));
            result.openedAt = Date.now();
            const rest = Buffer.from(head.slice(end + 4), 'latin1');
            if (kind === 'ws' && result.status.includes(' 101 ')) {
                let n = 0;
                sendMessage(n++);
                ticker = setInterval(() => {
                    sendMessage(n++);
                }, 1000);
            }
            // a refusal is the whole answer; nothing after it is a stream
            flowing = / (101|200) /.test(result.status);
            if (flowing && rest.length > 0) onBody(rest);
        });
        socket.on('error', (error: Error) => {
            result.error = error.message;
            if (!finished) result.closedAt = Date.now();
            finish();
        });
        socket.on('close', () => {
            if (!finished) result.closedAt = Date.now();
            finish();
        });
    });

const stream = async (command: StreamCommand) => {
    const startedAt = Date.now();
    const until = startedAt + Math.min(command.listenMs, 180_000);
    const streams = await Promise.all(command.kinds.map((kind) => streamOnce(command, kind, until)));
    return { startedAt, endedAt: Date.now(), streams };
};

// ---- the soak test's load ----

// a soak round of at most a minute at the most this command may start
const MAX_MIX_REQUESTS = MAX_PER_SECOND * 60;

const mix = async (command: MixCommand) => {
    const total = command.chains.reduce((sum, chain) => sum + chain.length, 0);
    if (command.perSecond < 1 || command.perSecond > MAX_PER_SECOND) {
        throw new Error(`refusing ${command.perSecond} requests a second: the cap is ${MAX_PER_SECOND}`);
    }
    capped(command.concurrency);
    if (total > MAX_MIX_REQUESTS) throw new Error(`refusing ${total} requests in one command`);
    const started = Date.now();
    const gap = 1000 / command.perSecond;
    let nextAt = started;
    let inFlight = 0;
    const waiting: (() => void)[] = [];
    // a request starts no sooner than `gap` after the one before it, and only
    // when fewer than `concurrency` are in flight
    const slot = async (): Promise<void> => {
        const at = Math.max(nextAt, Date.now());
        nextAt = at + gap;
        if (at > Date.now()) await sleep(at - Date.now());
        if (inFlight >= command.concurrency) await new Promise<void>((resolve) => waiting.push(resolve));
        inFlight++;
    };
    const release = (): void => {
        inFlight--;
        waiting.shift()?.();
    };
    const byStatus: Record<string, number> = {};
    const unexpected: Record<string, number> = {};
    const examples: string[] = [];
    let leakedToRefused = 0;
    let slowest = 0;
    const times: number[] = [];
    // each chain starts when the requests before it would have been sent at
    // the steady rate, so the chains are spread over the whole round
    const runChain = async (chain: [number, number, number, number][], offsetMs: number): Promise<void> => {
        await sleep(offsetMs);
        for (const [t, f, p, expected] of chain) {
            const target = command.targets[t];
            const from = command.froms[f];
            const path = command.paths[p];
            if (target === undefined || from === undefined || path === undefined) throw new Error('bad mix plan');
            await slot();
            const at = Date.now();
            const seen = await request({ ...target, from }, path, { timeoutMs: 15_000 });
            release();
            const ms = Date.now() - at;
            times.push(ms);
            slowest = Math.max(slowest, ms);
            const status = String(seen.status || 'error');
            byStatus[status] = (byStatus[status] ?? 0) + 1;
            if (seen.status !== expected) {
                const key = `${expected}->${status}`;
                unexpected[key] = (unexpected[key] ?? 0) + 1;
                if (examples.length < 5) {
                    examples.push(`${from} ${target.name}${path.slice(0, 12)}: ${status} ${seen.error ?? ''}`.trim());
                }
            }
            if (expected !== 200 && seen.body.includes('LAB-JELLYFIN')) leakedToRefused++;
        }
    };
    let before = 0;
    await Promise.all(
        command.chains.map((chain) => {
            const offset = before * gap;
            before += chain.length;
            return runChain(chain, offset);
        }),
    );
    times.sort((a, b) => a - b);
    return {
        requests: times.length,
        seconds: (Date.now() - started) / 1000,
        byStatus,
        unexpected,
        examples,
        leakedToRefused,
        p50Ms: times[Math.floor(times.length / 2)] ?? 0,
        p99Ms: times[Math.floor(times.length * 0.99)] ?? 0,
        slowestMs: slowest,
    };
};

const command = JSON.parse(process.argv[2] ?? '{}') as Command;
const result =
    command.do === 'get'
        ? await get(command)
        : command.do === 'browse'
          ? await browse(command)
          : command.do === 'burst'
            ? await burst(command)
            : command.do === 'stream'
              ? await stream(command)
              : command.do === 'mix'
                ? await mix(command)
                : await raw(command);
process.stdout.write(JSON.stringify(result));
