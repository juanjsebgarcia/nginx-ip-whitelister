import http from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';

// A route is null (every path) or a RegExp tested against the URL pathname.
export type Route = RegExp | null;
export type Handler<Res extends ServerResponse> = (req: IncomingMessage, res: Res) => void | Promise<void>;
export type ErrorHandler<Res extends ServerResponse> = (
    error: unknown,
    req: IncomingMessage,
    res: Res,
) => void | Promise<void>;

interface Options {
    // called when a URL or Host header cannot be parsed, before the 400 is sent
    onBadRequest?: (req: IncomingMessage) => void;
}

// A small middleware runner on node:http.
//
//   use(route, ...handlers)  Handlers take (req, res), or (error, req, res)
//                            for error handlers (told apart by their number
//                            of parameters).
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
//
// `Res` is the response type the handlers expect. The router only hands out
// the plain ServerResponse, so the first handlers of a chain must be the ones
// that make it true (see lib/app.ts, which attaches `res.locals`).
export class Router<Res extends ServerResponse = ServerResponse> {
    readonly server = http.createServer();
    readonly #normalHandlers: { handler: Handler<Res>; route: Route }[] = [];
    readonly #errorHandlers: { handler: ErrorHandler<Res>; route: Route }[] = [];
    readonly #onBadRequest: Options['onBadRequest'];

    constructor({ onBadRequest }: Options = {}) {
        this.#onBadRequest = onBadRequest;
        this.server.on('request', (req: IncomingMessage, res: ServerResponse) => {
            this.#handle(req, res as Res).catch((e: unknown) => {
                console.error(e);
                failClosed(res);
            });
        });
    }

    listen(port: number, host: string): void {
        this.server.listen(port, host);
    }

    use(route: Route, ...handlers: Handler<Res>[]): void;
    use(route: Route, ...handlers: ErrorHandler<Res>[]): void;
    use(route: Route, ...handlers: (Handler<Res> | ErrorHandler<Res>)[]): void {
        for (const handler of handlers) {
            if (handler.length === 2) this.#normalHandlers.push({ handler: handler as Handler<Res>, route });
            else if (handler.length === 3) this.#errorHandlers.push({ handler: handler as ErrorHandler<Res>, route });
            else throw new Error('Handlers must have 2 or 3 parameters.');
        }
    }

    async #handle(req: IncomingMessage, res: Res): Promise<void> {
        let pathname: string;
        try {
            pathname = new URL(req.url ?? '', `http://${req.headers.host ?? 'localhost'}`).pathname;
        } catch {
            try {
                this.#onBadRequest?.(req);
            } catch (e) {
                console.error(e);
            }
            res.statusCode = 400;
            res.end('BAD REQUEST');
            return;
        }

        try {
            await this.#runNormal(pathname, req, res);
        } catch (e) {
            console.error(e);
            try {
                if (!res.headersSent) res.statusCode = 500;
                await this.#runErrorHandlers(pathname, req, res, e);
                // if no error handler ended the response, the default end
                // below must not turn the error into a success
                if (!res.writableEnded && !res.headersSent && res.statusCode < 400) {
                    res.statusCode = 500;
                }
            } catch (e2) {
                console.error(e2);
                failClosed(res);
            }
        }
        if (!res.writableEnded) res.end();
    }

    // each runner returns when its chain is finished or the response has ended
    async #runNormal(pathname: string, req: IncomingMessage, res: Res): Promise<void> {
        for (const { handler, route } of this.#normalHandlers) {
            if (!matches(route, pathname)) continue;
            await handler(req, res);
            if (res.writableEnded) return;
        }
    }

    async #runErrorHandlers(pathname: string, req: IncomingMessage, res: Res, error: unknown): Promise<void> {
        for (const { handler, route } of this.#errorHandlers) {
            if (!matches(route, pathname)) continue;
            await handler(error, req, res);
            if (res.writableEnded) return;
        }
    }
}

const matches = (route: Route, pathname: string): boolean => route === null || route.test(pathname);

const failClosed = (res: ServerResponse): void => {
    try {
        if (!res.headersSent) res.statusCode = 500;
        if (!res.writableEnded) res.end();
    } catch {
        res.destroy();
    }
};
