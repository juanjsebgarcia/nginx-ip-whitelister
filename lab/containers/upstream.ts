// The protected service of the lab: something shaped like a media server. One
// HTML page that pulls in a stylesheet, a script, images and a few API calls,
// so that a "browser" (lab/containers/agent.ts) makes many requests per visit,
// as a real one does through the proxy.
//
// It also remembers every request that reached it. That is how the attack
// scenarios tell "the proxy refused" from "the service was reached": GET
// /__lab/requests returns the list, DELETE /__lab/requests empties it. Runs in
// node:24-alpine, so it uses nothing but the standard library.
import http from 'node:http';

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

http.createServer((req, res) => {
    if (req.url === '/__lab/requests') {
        if (req.method === 'DELETE') reached.length = 0;
        send(res, 200, 'application/json', JSON.stringify(reached));
        return;
    }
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
    req.on('data', (chunk: Buffer) => {
        seen.bodyBytes += chunk.length;
        // enough of a body to recognise a smuggled request in it
        if (seen.body.length < 2000) seen.body += chunk.toString('latin1').slice(0, 2000 - seen.body.length);
    });
    req.on('end', () => {
        answer(req, res, seen);
    });
    req.on('error', () => undefined);
}).listen(8096, '0.0.0.0');
