// The protected service of the lab: something shaped like a media server. One
// HTML page that pulls in a stylesheet, a script, images and a few API calls,
// so that a "browser" (lab/containers/agent.ts) makes many requests per visit,
// as a real one does through the proxy.
//
// It also remembers every request that reached it. That is how the attack
// scenarios tell "the proxy refused" from "the service was reached": GET
// /__lab/requests returns the list, DELETE /__lab/requests empties it. Runs in
// node:24-alpine, so it uses nothing but the standard library.
//
// Three endpoints hold one request open for as long as the client stays, as a
// media server's live parts do: /socket is a WebSocket that echoes every text
// message (Jellyfin's own /socket keeps its clients up to date this way),
// /events sends a Server-Sent Event every second, and /blob?every=1000 sends a
// download one chunk at a time.
import { createHash } from 'node:crypto';
import http from 'node:http';
import http2 from 'node:http2';
import type { Duplex } from 'node:stream';

// every body the service sends carries this word; a refusal must never contain it
const MARKER = 'LAB-JELLYFIN';
const POSTERS = [1, 2, 3, 4, 5, 6];

interface Reached {
    at: number;
    method: string;
    url: string;
    httpVersion: string;
    headers: Record<string, string | string[] | undefined>;
    rawHeaders: string[];
    bodyBytes: number;
    body: string;
}
const reached: Reached[] = [];

const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${MARKER} media</title>
<link rel="stylesheet" href="/web/main.css">
<script src="/web/app.js"></script></head>
<body><h1>${MARKER}</h1>
<img src="/web/logo.svg" alt="">
${POSTERS.map((n) => `<img src="/Items/${n}/Images/Primary" alt="">`).join('\n')}
<script type="application/json" id="api">["/System/Info/Public","/Users/Public","/Branding/Configuration"]</script>
</body></html>
`;

const send = (res: http.ServerResponse, status: number, type: string, body: string | Buffer): void => {
    res.statusCode = status;
    res.setHeader('Content-Type', type);
    res.setHeader('Content-Length', Buffer.byteLength(body));
    res.end(body);
};

const answer = (req: http.IncomingMessage, res: http.ServerResponse, seen: Reached): void => {
    // split by hand: the attack scenarios send paths a URL parser reads differently
    // ("//x" is a host to it), and like most servers this one takes them as paths
    const target = req.url ?? '/';
    const cut = target.indexOf('?');
    const path = (cut < 0 ? target : target.slice(0, cut)).replace(/^\/+/, '/');
    const query = new URLSearchParams(cut < 0 ? '' : target.slice(cut + 1));
    if (path === '/' || path === '/web/index.html') {
        send(res, 200, 'text/html; charset=utf-8', page);
    } else if (path === '/web/main.css') {
        send(res, 200, 'text/css', `/* ${MARKER} */ body { font-family: sans-serif }\n`);
    } else if (path === '/web/app.js') {
        send(res, 200, 'text/javascript', `// ${MARKER}\n`);
    } else if (path === '/web/logo.svg') {
        send(res, 200, 'image/svg+xml', `<svg xmlns="http://www.w3.org/2000/svg"><title>${MARKER}</title></svg>`);
    } else if (/^\/Items\/\d+\/Images\/Primary$/.test(path)) {
        // 20 kB each, so a visit moves a visible amount of data
        send(res, 200, 'application/octet-stream', Buffer.alloc(20_000, 0x4a));
    } else if (path === '/System/Info/Public' || path === '/Users/Public' || path === '/Branding/Configuration') {
        send(res, 200, 'application/json', JSON.stringify({ server: MARKER, path }));
    } else if (path === '/events') {
        events(res);
    } else if (path === '/blob' && query.has('every')) {
        slowBlob(res, query);
    } else if (path === '/blob') {
        // a download of a chosen size: /blob?bytes=102400
        const bytes = Math.min(Number(query.get('bytes')) || 102_400, 50_000_000);
        send(res, 200, 'application/octet-stream', Buffer.alloc(bytes, 0x4a));
    } else if (path === '/echo' || path === '/upload') {
        // what the service was really asked, as the proxy passed it on
        send(
            res,
            200,
            'application/json',
            JSON.stringify({
                marker: MARKER,
                method: seen.method,
                url: seen.url,
                httpVersion: seen.httpVersion,
                rawHeaders: seen.rawHeaders,
                bodyBytes: seen.bodyBytes,
            }),
        );
    } else {
        send(res, 404, 'text/plain', `${MARKER} has no ${path}\n`);
    }
};

// ---- streams: one request that goes on for as long as the client stays ----

// no stream outlives this, so a client that never goes away costs nothing for long
const STREAM_MAX_MS = 10 * 60_000;

// A Server-Sent Event every second, each one numbered and carrying the marker.
const events = (res: http.ServerResponse): void => {
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        // what an event source sends so that nginx passes each event on at once
        'X-Accel-Buffering': 'no',
    });
    let n = 0;
    const send = (): void => {
        n += 1;
        res.write(`id: ${n}\ndata: ${MARKER} event ${n}\n\n`);
    };
    send();
    const every = setInterval(send, 1000);
    const stop = setTimeout(() => res.end(), STREAM_MAX_MS);
    res.on('close', () => {
        clearInterval(every);
        clearTimeout(stop);
    });
};

// A download that arrives slowly: /blob?every=1000&chunks=600 sends a 1 kB
// chunk every `every` ms, with no length announced (chunked), as a transcode
// in progress does.
const slowBlob = (res: http.ServerResponse, query: URLSearchParams): void => {
    const every = Math.max(Number(query.get('every')) || 1000, 100);
    const chunks = Math.min(Number(query.get('chunks')) || 600, STREAM_MAX_MS / every);
    res.writeHead(200, { 'Content-Type': 'application/octet-stream' });
    const chunk = Buffer.alloc(1000, 0x4a);
    chunk.write(MARKER);
    let sent = 0;
    const send = (): void => {
        sent += 1;
        res.write(chunk);
        if (sent >= chunks) {
            clearInterval(timer);
            res.end();
        }
    };
    const timer = setInterval(send, every);
    send();
    res.on('close', () => {
        clearInterval(timer);
    });
};

// One WebSocket frame (RFC 6455) from the server: unmasked, final.
const wsFrame = (opcode: number, payload: Buffer): Buffer => {
    const head =
        payload.length < 126
            ? Buffer.from([0x80 | opcode, payload.length])
            : Buffer.from([0x80 | opcode, 126, payload.length >> 8, payload.length & 0xff]);
    return Buffer.concat([head, payload]);
};

// /socket: answers the upgrade, then sends back every text message it gets
// (with the marker in front), answers pings, and closes when asked.
const webSocket = (req: http.IncomingMessage, socket: Duplex, head: Buffer): void => {
    const key = req.headers['sec-websocket-key'];
    if (typeof key !== 'string' || (req.headers.upgrade ?? '').toLowerCase() !== 'websocket') {
        socket.end(`HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\nConnection: close\r\n\r\n`);
        return;
    }
    const accept = createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
    socket.write(
        `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    let pending = head;
    const stop = setTimeout(() => socket.destroy(), STREAM_MAX_MS);
    socket.on('close', () => {
        clearTimeout(stop);
    });
    socket.on('error', () => undefined);
    socket.on('data', (data: Buffer) => {
        pending = Buffer.concat([pending, data]);
        // the lab's messages are small: lengths past 16 bits are not needed
        while (pending.length >= 2) {
            const opcode = (pending[0] ?? 0) & 0x0f;
            const masked = ((pending[1] ?? 0) & 0x80) !== 0;
            let length = (pending[1] ?? 0) & 0x7f;
            let at = 2;
            if (length === 126) {
                if (pending.length < 4) return;
                length = pending.readUInt16BE(2);
                at = 4;
            } else if (length === 127) {
                socket.destroy();
                return;
            }
            const mask = masked ? pending.subarray(at, at + 4) : undefined;
            if (masked) at += 4;
            if (pending.length < at + length) return;
            const payload = Buffer.from(pending.subarray(at, at + length));
            if (mask) for (let i = 0; i < payload.length; i++) payload[i] = (payload[i] ?? 0) ^ (mask[i % 4] ?? 0);
            pending = pending.subarray(at + length);
            if (opcode === 0x1) socket.write(wsFrame(0x1, Buffer.from(`${MARKER} echo ${payload.toString('utf8')}`)));
            else if (opcode === 0x9) socket.write(wsFrame(0xa, payload));
            else if (opcode === 0x8) {
                socket.end(wsFrame(0x8, Buffer.alloc(0)));
                return;
            }
        }
    });
};

const record = (req: http.IncomingMessage): Reached => {
    const seen: Reached = {
        at: Date.now(),
        method: req.method ?? '',
        url: req.url ?? '',
        httpVersion: req.httpVersion,
        headers: req.headers,
        rawHeaders: req.rawHeaders,
        bodyBytes: 0,
        body: '',
    };
    reached.push(seen);
    if (reached.length > 5000) reached.shift();
    return seen;
};

const server = http.createServer((req, res) => {
    if (req.url === '/__lab/requests') {
        if (req.method === 'DELETE') reached.length = 0;
        send(res, 200, 'application/json', JSON.stringify(reached));
        return;
    }
    const seen = record(req);
    req.on('data', (chunk: Buffer) => {
        seen.bodyBytes += chunk.length;
        // enough of a body to recognise a smuggled request in it
        if (seen.body.length < 2000) seen.body += chunk.toString('latin1').slice(0, 2000 - seen.body.length);
    });
    req.on('end', () => {
        answer(req, res, seen);
    });
    req.on('error', () => undefined);
});
// HTTP/2 without TLS, reached only by an `Upgrade: h2c` (below). Its streams
// are remembered and answered like any other request.
const h2c = http2.createServer((req, res) => {
    const seen = record(req as unknown as http.IncomingMessage);
    req.on('data', (chunk: Buffer) => {
        seen.bodyBytes += chunk.length;
    });
    req.on('end', () => {
        answer(req as unknown as http.IncomingMessage, res as unknown as http.ServerResponse, seen);
    });
    req.on('error', () => undefined);
});
h2c.on('sessionError', () => undefined);

server.on('upgrade', (req: http.IncomingMessage, socket: Duplex, head: Buffer) => {
    record(req);
    const path = (req.url ?? '/').split('?')[0];
    if (path === '/socket') {
        webSocket(req, socket, head);
        return;
    }
    // Some services take an upgrade to HTTP/2 without TLS (h2c): Go's h2c
    // handler, Jetty, Tomcat, Netty. Jellyfin and Immich do not, but a proxy
    // that passes the upgrade on turns such a service's connection into a
    // tunnel, so the lab's service takes it, on any path, to see what the
    // proxies make of that. The upgrade request itself goes unanswered (a real
    // server answers it on stream 1); everything after it is HTTP/2.
    if ((req.headers.upgrade ?? '').toLowerCase() === 'h2c') {
        socket.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: h2c\r\n\r\n');
        if (head.length > 0) socket.unshift(head);
        const stop = setTimeout(() => socket.destroy(), STREAM_MAX_MS);
        socket.on('close', () => {
            clearTimeout(stop);
        });
        socket.on('error', () => undefined);
        h2c.emit('connection', socket);
        return;
    }
    socket.end(`HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n`);
});
server.listen(8096, '0.0.0.0');
