// Stands in for an ntfy server and for a webhook target at once (the compose
// file gives this container both names). It keeps what Nginx Pinhole sends:
//
//   POST /hook           a webhook: the JSON body
//   POST /<topic>        an ntfy publish: the text body and ntfy's headers
//   GET  /received       everything so far, as { webhook: [...], ntfy: [...] }
//   DELETE /received     forget it all
//
// On port 3000 it is also an impostor: a service that happens to listen on
// Nginx Pinhole's port and answers 200 to anything, as many web applications
// do. The stale-DNS scenario parks it on the address the real Nginx Pinhole
// used to have. Runs in node:24-alpine, so it uses nothing but the standard
// library.
import http from 'node:http';

interface Ntfy {
    topic: string;
    title: string | undefined;
    priority: string | undefined;
    tags: string | undefined;
    authorization: string | undefined;
    body: string;
}
const webhook: unknown[] = [];
const ntfy: Ntfy[] = [];

const one = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

const listen = (port: number, handler: http.RequestListener): void => {
    http.createServer(handler).listen(port, '0.0.0.0');
};

listen(8080, (req, res) => {
    const path = (req.url ?? '/').split('?')[0] ?? '/';
    if (path === '/received') {
        if (req.method === 'DELETE') {
            webhook.length = 0;
            ntfy.length = 0;
        }
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ webhook, ntfy }));
        return;
    }
    if (req.method !== 'POST') {
        res.statusCode = 404;
        res.end();
        return;
    }
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk: string) => {
        body += chunk;
    });
    req.on('end', () => {
        if (path === '/hook') {
            try {
                webhook.push(JSON.parse(body));
            } catch {
                webhook.push({ unparsable: body });
            }
        } else {
            ntfy.push({
                topic: path.slice(1),
                title: one(req.headers['title']),
                priority: one(req.headers['priority']),
                tags: one(req.headers['tags']),
                authorization: one(req.headers.authorization),
                body,
            });
        }
        res.end('ok');
    });
});

// The impostor: whatever is asked on Nginx Pinhole's port, the answer is yes.
listen(3000, (_req, res) => {
    res.end('IMPOSTOR SAYS YES');
});
