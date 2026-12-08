// A stand-in alert receiver for the end-to-end stack: POST /hook stores the
// body, GET /received returns everything stored so far as one JSON array.
// Runs inside node:24-alpine, so it uses nothing but the standard library.
import http from 'node:http';

const received: unknown[] = [];

http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/received') {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(received));
        return;
    }
    if (req.method === 'POST' && req.url === '/hook') {
        let body = '';
        req.setEncoding('utf8');
        req.on('data', (chunk: string) => {
            body += chunk;
        });
        req.on('end', () => {
            try {
                received.push(JSON.parse(body));
            } catch {
                received.push({ unparsable: body });
            }
            res.end('ok');
        });
        return;
    }
    res.statusCode = 404;
    res.end();
}).listen(8080, '0.0.0.0');
