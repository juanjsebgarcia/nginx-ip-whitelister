// What a device of the lab can do, run inside its container by the lab:
//
//   node /lab/agent.ts '<one JSON command>'
//
// and it prints one JSON result. Three commands:
//
//   get     one HTTPS request, as a well-behaved client makes it
//   browse  load a page and everything it refers to, as a browser does
//   raw     write chosen bytes to a socket, with chosen pauses, and report every
//           byte that comes back: the request smuggling and slowloris tool
//
// The proxies are addressed by IP (`connect`) with the public name as TLS
// server name and Host header, so no container needs DNS for the lab's made-up
// names. The lab's own certificate authority is trusted, and nothing else is:
// a certificate problem fails the request. Runs in node:24-alpine, so it uses
// nothing but the standard library.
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

type Command = GetCommand | BrowseCommand | BurstCommand | RawCommand;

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

const command = JSON.parse(process.argv[2] ?? '{}') as Command;
const result =
    command.do === 'get'
        ? await get(command)
        : command.do === 'browse'
          ? await browse(command)
          : command.do === 'burst'
            ? await burst(command)
            : await raw(command);
process.stdout.write(JSON.stringify(result));
