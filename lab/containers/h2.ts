// HTTP/2 from a device of the lab, run inside its container by the lab:
//
//   node /lab/h2.ts '<one JSON command>'
//
// and it prints one JSON result. Two commands:
//
//   session  one HTTP/2 connection (over TLS, or h2c with prior knowledge)
//            made with Node's own node:http2 client, and a timed plan of
//            streams on it: single requests, requests repeated every so often,
//            and event streams held open. Reports when each stream was sent,
//            its status, whether the service's content came back, and when
//            each piece of a held stream arrived.
//   frames   HTTP/2 written frame by frame, for what a well-behaved client
//            cannot send: header names in capitals, a pseudo-header twice,
//            :authority and host that disagree, very long header lists, and
//            HTTP/2 after an `Upgrade: h2c` on an HTTP/1.1 connection.
//
// The same caps as agent.ts: at most 300 streams open at once and at most
// 100 started a second, per command. Runs in node:24-alpine, so it uses
// nothing but the standard library.
import fs from 'node:fs';
import http2 from 'node:http2';
import net from 'node:net';
import tls from 'node:tls';

const CA_FILE = '/certs/ca.crt';
const ca = fs.existsSync(CA_FILE) ? fs.readFileSync(CA_FILE) : undefined;
// every body the dummy service sends carries this word
const MARKER = 'LAB-JELLYFIN';

const MAX_OPEN = 300;
const MAX_PER_SECOND = 100;
const MAX_STREAMS = 3000;
const MAX_LISTEN_MS = 180_000;

const sleep = (ms: number): Promise<void> =>
    new Promise((resolve) => {
        setTimeout(resolve, ms);
    });

interface Target {
    connect: string;
    // the TLS server name, and the :authority unless a stream names another
    name: string;
    port?: number;
    from?: string;
    // false: h2c with prior knowledge on a plain TCP connection
    tls?: boolean;
}

const connectTo = (target: Target, alpn: string[]): net.Socket => {
    const options = {
        host: target.connect,
        port: target.port ?? (target.tls === false ? 80 : 443),
        ...(target.from === undefined ? {} : { localAddress: target.from }),
    };
    return target.tls === false
        ? net.connect(options)
        : tls.connect({ ...options, servername: target.name, ca, ALPNProtocols: alpn });
};

// ---- session: node:http2 and a plan ----

interface PlannedStream {
    // ms after the connection is up
    at: number;
    path: string;
    authority?: string;
    method?: string;
    headers?: Record<string, string>;
    // keep reading for this long (an event stream); otherwise read to the end
    holdMs?: number;
    // repeat every `every` ms until `until` (ms after the connection is up)
    every?: number;
    until?: number;
    // a label to find it by in the result
    tag?: string;
}

interface SessionCommand extends Target {
    do: 'session';
    plan: PlannedStream[];
    // how long to keep the connection after the last stream was sent
    listenMs?: number;
}

interface StreamSeen {
    tag: string;
    path: string;
    authority: string;
    sentAt: number;
    status: number; // 0: none
    answeredAt?: number;
    marker: boolean;
    bytes: number;
    // for a held stream: when each piece arrived
    arrivals: number[];
    endedAt?: number;
    // the upstream's /echo, when that is what was asked: the Host it saw
    upstreamHost?: string;
    error?: string;
    rstCode?: number;
}

const expand = (plan: PlannedStream[]): PlannedStream[] => {
    const all: PlannedStream[] = [];
    for (const one of plan) {
        if (one.every === undefined) {
            all.push(one);
            continue;
        }
        const { every, ...single } = one;
        for (let at = one.at; at <= (one.until ?? one.at); at += Math.max(every, 10)) {
            all.push({ ...single, at });
        }
    }
    all.sort((a, b) => a.at - b.at);
    if (all.length > MAX_STREAMS) throw new Error(`refusing ${all.length} streams: the cap is ${MAX_STREAMS}`);
    // no more than MAX_PER_SECOND start in any one second
    for (let i = MAX_PER_SECOND; i < all.length; i++) {
        if ((all[i]?.at ?? 0) - (all[i - MAX_PER_SECOND]?.at ?? 0) < 1000) {
            throw new Error(`refusing a plan of more than ${MAX_PER_SECOND} streams a second`);
        }
    }
    return all;
};

const upstreamHostOf = (body: string): string | undefined => {
    try {
        const echoed = JSON.parse(body) as { rawHeaders?: string[] };
        const raw = echoed.rawHeaders ?? [];
        // over HTTP/1.1 the Host header; over HTTP/2 (an h2c tunnel) :authority
        for (let i = 0; i + 1 < raw.length; i += 2) {
            const name = raw[i]?.toLowerCase();
            if (name === 'host' || name === ':authority') return raw[i + 1];
        }
    } catch {
        // not an echo
    }
    return undefined;
};

const session = async (command: SessionCommand) => {
    const plan = expand(command.plan);
    const result = {
        connectedAt: 0,
        alpn: '' as string | false | undefined,
        goaway: undefined as { code: number; at: number; lastStreamId: number } | undefined,
        closedAt: undefined as number | undefined,
        error: undefined as string | undefined,
        streams: [] as StreamSeen[],
    };
    const scheme = command.tls === false ? 'http' : 'https';
    const client = http2.connect(`${scheme}://${command.name}`, {
        createConnection: () => connectTo(command, ['h2']),
        settings: { enablePush: false },
    });
    client.on('error', (error: Error) => {
        result.error ??= error.message;
    });
    client.on('goaway', (code: number, lastStreamId: number) => {
        result.goaway ??= { code, at: Date.now(), lastStreamId };
    });
    client.on('close', () => {
        result.closedAt ??= Date.now();
    });
    const up = await new Promise<boolean>((resolve) => {
        client.once('connect', () => {
            resolve(true);
        });
        client.once('error', () => {
            resolve(false);
        });
        setTimeout(() => {
            resolve(false);
        }, 10_000);
    });
    if (!up) {
        client.destroy();
        return result;
    }
    result.connectedAt = Date.now();
    result.alpn = client.alpnProtocol;

    let open = 0;
    const done: Promise<void>[] = [];
    const one = (planned: PlannedStream): Promise<void> =>
        new Promise((resolve) => {
            const authority = planned.authority ?? command.name;
            const seen: StreamSeen = {
                tag: planned.tag ?? '',
                path: planned.path,
                authority,
                sentAt: Date.now(),
                status: 0,
                marker: false,
                bytes: 0,
                arrivals: [],
            };
            result.streams.push(seen);
            if (client.closed || client.destroyed) {
                seen.error = 'the connection was closed before this stream';
                resolve();
                return;
            }
            open += 1;
            let body = '';
            let holdTimer: NodeJS.Timeout | undefined;
            const finish = (): void => {
                if (seen.endedAt !== undefined) return;
                seen.endedAt = Date.now();
                clearTimeout(holdTimer);
                open -= 1;
                seen.marker = body.includes(MARKER);
                if (planned.path.startsWith('/echo')) {
                    const host = upstreamHostOf(body);
                    if (host !== undefined) seen.upstreamHost = host;
                }
                resolve();
            };
            let req: http2.ClientHttp2Stream;
            try {
                req = client.request({
                    ':method': planned.method ?? 'GET',
                    ':path': planned.path,
                    ':authority': authority,
                    'user-agent': 'pinhole-lab-h2',
                    ...planned.headers,
                });
            } catch (error) {
                seen.error = error instanceof Error ? error.message : String(error);
                open -= 1;
                resolve();
                return;
            }
            req.on('response', (headers) => {
                seen.status = Number(headers[':status']) || 0;
                seen.answeredAt = Date.now();
                if (planned.holdMs !== undefined) {
                    holdTimer = setTimeout(() => {
                        req.close(http2.constants.NGHTTP2_CANCEL);
                        finish();
                    }, planned.holdMs);
                }
            });
            req.on('data', (chunk: Buffer) => {
                seen.bytes += chunk.length;
                if (body.length < 20_000) body += chunk.toString('latin1');
                if (planned.holdMs !== undefined) seen.arrivals.push(Date.now());
            });
            req.on('end', finish);
            req.on('close', () => {
                if (req.rstCode !== 0) seen.rstCode = req.rstCode;
                finish();
            });
            req.on('error', (error: Error) => {
                seen.error ??= error.message;
                finish();
            });
            req.setTimeout(planned.holdMs === undefined ? 20_000 : planned.holdMs + 20_000, () => {
                seen.error ??= 'timed out';
                req.close(http2.constants.NGHTTP2_CANCEL);
            });
            req.end();
        });

    const started = result.connectedAt;
    for (const planned of plan) {
        const wait = started + planned.at - Date.now();
        if (wait > 0) await sleep(wait);
        while (open >= MAX_OPEN) await sleep(20);
        done.push(one(planned));
    }
    const lastSent = Date.now();
    const listen = Math.min(command.listenMs ?? 3000, MAX_LISTEN_MS);
    await Promise.race([Promise.all(done), sleep(Math.max(lastSent + listen - Date.now(), 0) + 25_000)]);
    client.close();
    client.destroy();
    return result;
};

// ---- frames: HTTP/2 by hand ----

// A header field, as [name, value], sent exactly as given (no lower-casing,
// no checks), each as a literal not added to the table.
type Field = [string, string];

interface FramesRequest {
    fields: Field[];
    // this many 1 kB cookie fields before `fields` (made here: a long list
    // does not fit in the command line)
    cookieKb?: number;
    afterMs?: number;
    tag?: string;
}

const withCookies = (request: FramesRequest): Field[] => {
    const kb = Math.min(request.cookieKb ?? 0, 1000);
    const cookies = Array.from({ length: kb }, (_, n): Field => ['cookie', `c${n}=${'x'.repeat(1000)}`]);
    // pseudo-headers stay first
    const pseudo = request.fields.filter(([name]) => name.startsWith(':'));
    const rest = request.fields.filter(([name]) => !name.startsWith(':'));
    return [...pseudo, ...cookies, ...rest];
};

interface FramesCommand extends Target {
    do: 'frames';
    requests: FramesRequest[];
    // first an HTTP/1.1 request with `Upgrade: h2c` for this path, and HTTP/2
    // only after a 101 (h2c by upgrade); over TLS this is the h2c smuggling
    // attempt, so ALPN offers only http/1.1
    upgrade?: { path: string; extraHeaders?: string[] };
    listenMs?: number;
}

const FRAME = {
    DATA: 0,
    HEADERS: 1,
    RST_STREAM: 3,
    SETTINGS: 4,
    PING: 6,
    GOAWAY: 7,
    WINDOW_UPDATE: 8,
    CONTINUATION: 9,
};
const FLAG = { END_STREAM: 0x1, ACK: 0x1, END_HEADERS: 0x4, PADDED: 0x8, PRIORITY: 0x20 };
const PREFACE = 'PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n';
// the frame size every server must accept
const MAX_FRAME = 16_384;

const frame = (type: number, flags: number, stream: number, payload: Buffer): Buffer => {
    const head = Buffer.alloc(9);
    head.writeUIntBE(payload.length, 0, 3);
    head[3] = type;
    head[4] = flags;
    head.writeUInt32BE(stream & 0x7fffffff, 5);
    return Buffer.concat([head, payload]);
};

// An HPACK integer with an n-bit prefix whose other bits are `high`.
const hpackInt = (value: number, bits: number, high: number): Buffer => {
    const max = (1 << bits) - 1;
    if (value < max) return Buffer.from([high | value]);
    const out = [high | max];
    let rest = value - max;
    while (rest >= 128) {
        out.push((rest % 128) + 128);
        rest = Math.floor(rest / 128);
    }
    out.push(rest);
    return Buffer.from(out);
};

const hpackString = (text: string): Buffer => {
    const bytes = Buffer.from(text, 'latin1');
    return Buffer.concat([hpackInt(bytes.length, 7, 0), bytes]);
};

// Literal header field without indexing, new name (RFC 7541 6.2.2).
const encodeFields = (fields: Field[]): Buffer =>
    Buffer.concat(fields.flatMap(([name, value]) => [Buffer.from([0]), hpackString(name), hpackString(value)]));

// HEADERS plus as many CONTINUATIONs as a long list needs.
const headersFrames = (stream: number, block: Buffer): Buffer => {
    const parts: Buffer[] = [];
    for (let at = 0; at < block.length || at === 0; at += MAX_FRAME) {
        parts.push(block.subarray(at, at + MAX_FRAME));
        if (block.length === 0) break;
    }
    return Buffer.concat(
        parts.map((part, i) =>
            frame(
                i === 0 ? FRAME.HEADERS : FRAME.CONTINUATION,
                (i === 0 ? FLAG.END_STREAM : 0) | (i === parts.length - 1 ? FLAG.END_HEADERS : 0),
                stream,
                part,
            ),
        ),
    );
};

// The response's :status, from its header block. The lab tells the server
// to keep no HPACK table (SETTINGS_HEADER_TABLE_SIZE 0), so :status, always
// the first field, is either an entry of the static table or a literal whose
// name is one; its three digits may be Huffman-coded, and the codes for
// digits are short enough to decode here (RFC 7541 Appendix B).
const statusOf = (block: Buffer): number => {
    let at = 0;
    // dynamic table size updates come first
    while (at < block.length && ((block[at] ?? 0) & 0xe0) === 0x20) {
        if (((block[at] ?? 0) & 0x1f) === 0x1f) {
            at += 1;
            while (((block[at] ?? 0) & 0x80) !== 0) at += 1;
        }
        at += 1;
    }
    const first = block[at] ?? 0;
    const STATIC: Record<number, number> = { 8: 200, 9: 204, 10: 206, 11: 304, 12: 400, 13: 404, 14: 500 };
    if ((first & 0x80) !== 0) return STATIC[first & 0x7f] ?? -1;
    const nameIndex = (first & 0xc0) === 0x40 ? first & 0x3f : first & 0x0f;
    if (nameIndex < 8 || nameIndex > 14) return -1;
    at += 1;
    const huffman = ((block[at] ?? 0) & 0x80) !== 0;
    const length = (block[at] ?? 0) & 0x7f;
    const value = block.subarray(at + 1, at + 1 + length);
    if (!huffman) return Number(value.toString('latin1'));
    let bits = '';
    for (const byte of value) bits += byte.toString(2).padStart(8, '0');
    let digits = '';
    let i = 0;
    while (digits.length < 3 && i + 5 <= bits.length) {
        const five = parseInt(bits.slice(i, i + 5), 2);
        if (five <= 2) {
            digits += String(five);
            i += 5;
            continue;
        }
        const six = parseInt(bits.slice(i, i + 6), 2);
        if (six < 0x19 || six > 0x1f) return -1;
        digits += String(six - 0x19 + 3);
        i += 6;
    }
    return Number(digits) || -1;
};

interface FramesStream {
    id: number;
    tag: string;
    status: number; // 0: no answer; -1: an answer the lab could not read
    marker: boolean;
    bytes: number;
    rstCode?: number;
    ended: boolean;
    // the upstream's /echo: the Host it saw
    upstreamHost?: string;
    body: string;
}

const frames = (command: FramesCommand) =>
    new Promise((resolve) => {
        const result = {
            connected: false,
            alpn: undefined as string | false | null | undefined,
            upgradeAnswer: undefined as string | undefined,
            upgraded: false,
            // what came instead of HTTP/2 (an HTTP/1 answer, say), first bytes
            notHttp2: undefined as string | undefined,
            goaway: undefined as { code: number; lastStreamId: number; debug: string } | undefined,
            closedByPeer: false,
            streams: [] as FramesStream[],
            error: undefined as string | undefined,
        };
        const socket = connectTo(command, command.upgrade !== undefined ? ['http/1.1'] : ['h2']);
        let pending = Buffer.alloc(0);
        let inH2 = false;
        let sawFrame = false;
        let finished = false;
        const blocks = new Map<number, Buffer[]>();
        const byId = new Map<number, FramesStream>();
        const finish = (): void => {
            if (finished) return;
            finished = true;
            clearTimeout(stop);
            for (const stream of result.streams) stream.body = stream.body.slice(0, 200);
            socket.destroy();
            resolve(result);
        };
        const stop = setTimeout(finish, 60_000);
        const begin = (): void => {
            // no HPACK table (see statusOf), no push, a large window
            const settings = Buffer.alloc(18);
            settings.writeUInt16BE(0x1, 0);
            settings.writeUInt32BE(0, 2);
            settings.writeUInt16BE(0x2, 6);
            settings.writeUInt32BE(0, 8);
            settings.writeUInt16BE(0x4, 12);
            settings.writeUInt32BE(1 << 24, 14);
            const window = Buffer.alloc(4);
            window.writeUInt32BE((1 << 30) - 65_535, 0);
            socket.write(
                Buffer.concat([
                    Buffer.from(PREFACE, 'latin1'),
                    frame(FRAME.SETTINGS, 0, 0, settings),
                    frame(FRAME.WINDOW_UPDATE, 0, 0, window),
                ]),
            );
            inH2 = true;
            void (async () => {
                // after an upgrade, stream 1 is the upgrade request itself
                let id = command.upgrade !== undefined ? 3 : 1;
                for (const [n, request] of command.requests.entries()) {
                    if (n >= MAX_PER_SECOND) break;
                    if (request.afterMs) await sleep(request.afterMs);
                    if (finished) return;
                    const stream: FramesStream = {
                        id,
                        tag: request.tag ?? String(n),
                        status: 0,
                        marker: false,
                        bytes: 0,
                        ended: false,
                        body: '',
                    };
                    result.streams.push(stream);
                    byId.set(id, stream);
                    socket.write(headersFrames(id, encodeFields(withCookies(request))));
                    id += 2;
                }
                await sleep(Math.min(command.listenMs ?? 3000, 30_000));
                finish();
            })();
        };
        const onFrame = (type: number, flags: number, id: number, payload: Buffer): void => {
            const stream = byId.get(id);
            if (type === FRAME.SETTINGS && (flags & FLAG.ACK) === 0) {
                socket.write(frame(FRAME.SETTINGS, FLAG.ACK, 0, Buffer.alloc(0)));
            } else if (type === FRAME.PING && (flags & FLAG.ACK) === 0) {
                socket.write(frame(FRAME.PING, FLAG.ACK, 0, payload));
            } else if (type === FRAME.GOAWAY) {
                result.goaway = {
                    lastStreamId: payload.readUInt32BE(0) & 0x7fffffff,
                    code: payload.readUInt32BE(4),
                    debug: payload.subarray(8, 208).toString('latin1'),
                };
            } else if (type === FRAME.RST_STREAM && stream) {
                stream.rstCode = payload.readUInt32BE(0);
                stream.ended = true;
            } else if ((type === FRAME.HEADERS || type === FRAME.CONTINUATION) && stream) {
                let block = payload;
                if (type === FRAME.HEADERS) {
                    let start = 0;
                    let end = payload.length;
                    if ((flags & FLAG.PADDED) !== 0) {
                        end -= payload[0] ?? 0;
                        start = 1;
                    }
                    if ((flags & FLAG.PRIORITY) !== 0) start += 5;
                    block = payload.subarray(start, end);
                }
                const parts = [...(blocks.get(id) ?? []), block];
                blocks.set(id, parts);
                if ((flags & FLAG.END_HEADERS) !== 0) {
                    // the first header block is the response's; trailers are not read
                    if (stream.status === 0) stream.status = statusOf(Buffer.concat(parts));
                    blocks.delete(id);
                }
                if ((flags & FLAG.END_STREAM) !== 0) stream.ended = true;
            } else if (type === FRAME.DATA && stream) {
                let data = payload;
                if ((flags & FLAG.PADDED) !== 0) data = payload.subarray(1, payload.length - (payload[0] ?? 0));
                stream.bytes += data.length;
                if (stream.body.length < 20_000) stream.body += data.toString('latin1');
                if (stream.body.includes(MARKER)) stream.marker = true;
                const host = upstreamHostOf(stream.body);
                if (host !== undefined) stream.upstreamHost = host;
                if ((flags & FLAG.END_STREAM) !== 0) stream.ended = true;
            }
        };
        socket.on('data', (chunk: Buffer) => {
            pending = Buffer.concat([pending, chunk]);
            if (!inH2 && command.upgrade !== undefined) {
                const end = pending.indexOf('\r\n\r\n');
                if (end < 0) return;
                const head = pending.subarray(0, end).toString('latin1');
                result.upgradeAnswer = head.split('\r\n')[0];
                if (!head.startsWith('HTTP/1.1 101 ')) {
                    // the answer is all there is
                    result.notHttp2 = pending.subarray(0, 2000).toString('latin1');
                    if (pending.includes(MARKER)) result.notHttp2 += ` [${MARKER}]`;
                    setTimeout(finish, 1500);
                    return;
                }
                result.upgraded = true;
                pending = pending.subarray(end + 4);
                begin();
            }
            if (!inH2) return;
            // a server's first bytes must be a SETTINGS frame; an HTTP/1-only
            // port answers the preface as an HTTP/1 request instead
            if (!sawFrame && pending.length >= 5 && pending.subarray(0, 5).toString('latin1') === 'HTTP/') {
                result.notHttp2 = pending.subarray(0, 2000).toString('latin1');
                if (pending.includes(MARKER)) result.notHttp2 += ` [${MARKER}]`;
                inH2 = false;
                setTimeout(finish, 500);
                return;
            }
            while (pending.length >= 9) {
                const length = pending.readUIntBE(0, 3);
                if (pending.length < 9 + length) return;
                sawFrame = true;
                onFrame(
                    pending[3] ?? 0,
                    pending[4] ?? 0,
                    pending.readUInt32BE(5) & 0x7fffffff,
                    pending.subarray(9, 9 + length),
                );
                pending = pending.subarray(9 + length);
            }
        });
        socket.on('error', (error: Error) => {
            result.error = error.message;
            result.closedByPeer = true;
            finish();
        });
        socket.on('close', () => {
            if (!finished) result.closedByPeer = true;
            if (!inH2 && pending.length > 0 && result.notHttp2 === undefined) {
                result.notHttp2 = pending.subarray(0, 300).toString('latin1');
            }
            finish();
        });
        socket.on(command.tls === false ? 'connect' : 'secureConnect', () => {
            result.connected = true;
            if (socket instanceof tls.TLSSocket) result.alpn = socket.alpnProtocol;
            if (command.upgrade === undefined) {
                begin();
                return;
            }
            // SETTINGS_HEADER_TABLE_SIZE 0, base64url, as HTTP2-Settings carries it
            const settings = Buffer.from([0, 1, 0, 0, 0, 0]).toString('base64url');
            socket.write(
                [
                    `GET ${command.upgrade.path} HTTP/1.1`,
                    `Host: ${command.name}`,
                    'User-Agent: pinhole-lab-h2',
                    'Connection: Upgrade, HTTP2-Settings',
                    'Upgrade: h2c',
                    `HTTP2-Settings: ${settings}`,
                    ...(command.upgrade.extraHeaders ?? []),
                    '',
                    '',
                ].join('\r\n'),
            );
        });
    });

const command = JSON.parse(process.argv[2] ?? '{}') as SessionCommand | FramesCommand;
const result = command.do === 'session' ? await session(command) : await frames(command);
// timers of streams cut short must not keep the process waiting
process.stdout.write(JSON.stringify(result), () => process.exit(0));
