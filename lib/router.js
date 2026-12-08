import http from 'node:http';

// A small middleware runner on node:http.
//
//   use(route, ...handlers)  route is null (every path) or a RegExp tested
//                            against the URL pathname. A handler with two
//                            parameters (req, res) is a normal handler; one
//                            with three (err, req, res) is an error handler.
//   listen(port, host)       starts the server; `server` is the http.Server.
//
// Handlers run in order and may be async. The chain stops as soon as the
// response has ended. A throw moves control to the error handlers. If the
// response is still open when the chain finishes, it is ended.
//
// The router fails closed: a request whose URL or Host header cannot be parsed
// gets 400, an error inside the error handlers gets 500, and after an error a
// response never ends with a 2xx status.
//
// Server timeouts are left at Node's defaults (Node 24): requestTimeout 300 s,
// headersTimeout 60 s, keepAliveTimeout 5 s, socket timeout off. They bound
// slowloris-style clients without cutting off slow but legitimate ones.
export default function Router({onBadRequest} = {}) {
    const normalHandlers = [];
    const errorHandlers = [];
    const server = http.createServer();

    this.server = server;
    this.listen = (port, host) => server.listen(port, host);

    this.use = (route, ...handlers) => {
        for (const handler of handlers) {
            if (handler.length === 2) normalHandlers.push({handler, route});
            else if (handler.length === 3) errorHandlers.push({handler, route});
            else throw new Error('Handlers must have 2 or 3 parameters.');
        }
    };

    const matches = (route, pathname) =>
        route === null || (route instanceof RegExp && route.test(pathname));

    // runs the chain; returns when it is finished or the response has ended
    const runChain = async (handlers, pathname, req, res, error) => {
        for (const {handler, route} of handlers) {
            if (!matches(route, pathname)) continue;
            if (error === undefined) await handler(req, res);
            else await handler(error, req, res);
            if (res.writableEnded) return;
        }
    };

    const failClosed = (res) => {
        try {
            if (!res.headersSent) res.statusCode = 500;
            if (!res.writableEnded) res.end();
        }
        catch {
            res.destroy();
        }
    };

    const handle = async (req, res) => {
        let pathname;
        try {
            pathname = new URL(req.url, `http://${req.headers.host}`).pathname;
        }
        catch {
            try {
                if (onBadRequest) onBadRequest(req);
            }
            catch (e) {
                console.error(e);
            }
            res.statusCode = 400;
            res.end('BAD REQUEST');
            return;
        }

        try {
            await runChain(normalHandlers, pathname, req, res);
        }
        catch (e) {
            console.error(e);
            try {
                if (!res.headersSent) res.statusCode = 500;
                await runChain(errorHandlers, pathname, req, res, e);
                // if no error handler ended the response, the default end
                // below must not turn the error into a success
                if (!res.writableEnded && !res.headersSent && res.statusCode < 400) {
                    res.statusCode = 500;
                }
            }
            catch (e2) {
                console.error(e2);
                failClosed(res);
            }
        }
        if (!res.writableEnded) res.end();
    };

    server.on('request', (req, res) => {
        handle(req, res).catch((e) => {
            console.error(e);
            failClosed(res);
        });
    });
}
