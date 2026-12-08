import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import type { IncomingMessage, ServerResponse } from 'node:http';
import net from 'node:net';
import { Router } from '../lib/router.ts';
import { send, closeServer, portOf, startApp } from './helpers.ts';

interface RouterOptions {
    onBadRequest?: (req: IncomingMessage) => void;
}

const start = async (t: TestContext, build: (router: Router) => void, options?: RouterOptions) => {
    const router = new Router(options);
    build(router);
    await new Promise<void>((resolve) => router.server.listen(0, '127.0.0.1', resolve));
    t.after(() => closeServer(router.server));
    const port = portOf(router.server);
    return { router, get: (path = '/') => send({ port, path, timeout: 2000 }) };
};

// keeps the expected error output of the router out of the test log
const quiet = (t: TestContext) => t.mock.method(console, 'error', () => {});

const rawExchange = (port: number, request: string) =>
    new Promise<string>((resolve, reject) => {
        const socket = net.connect(port, '127.0.0.1');
        const chunks: Buffer[] = [];
        socket.setTimeout(2000, () => {
            socket.destroy();
            reject(new Error('hung'));
        });
        socket.on('data', (chunk: Buffer) => chunks.push(chunk));
        socket.on('close', () => {
            resolve(Buffer.concat(chunks).toString('utf8'));
        });
        socket.on('error', reject);
        socket.write(request);
    });

test('handlers run in registration order', async (t) => {
    const order: string[] = [];
    const { get } = await start(t, (r) => {
        r.use(null, (_req, _res) => {
            order.push('a');
        });
        r.use(
            null,
            (_req, _res) => {
                order.push('b');
            },
            (_req, res) => {
                order.push('c');
                res.end('done');
            },
        );
    });
    const res = await get();
    assert.equal(res.text, 'done');
    assert.deepEqual(order, ['a', 'b', 'c']);
});

test('routes: null matches everything, a RegExp matches the pathname only', async (t) => {
    const { get } = await start(t, (r) => {
        r.use(/^\/a\/?$/, (_req, res) => {
            res.end('A');
        });
        r.use(null, (_req, res) => {
            res.end('other');
        });
    });
    assert.equal((await get('/a')).text, 'A');
    assert.equal((await get('/a?x=1')).text, 'A');
    assert.equal((await get('/a/')).text, 'A');
    assert.equal((await get('/b?/a')).text, 'other');
});

test('the chain stops once the response has ended', async (t) => {
    let reached = false;
    const { get } = await start(t, (r) => {
        r.use(null, (_req, res) => {
            res.statusCode = 201;
            res.end('first');
        });
        r.use(null, (_req, _res) => {
            reached = true;
        });
    });
    const res = await get();
    assert.equal(res.status, 201);
    assert.equal(reached, false);
});

test('async handlers are awaited in order', async (t) => {
    const order: string[] = [];
    const { get } = await start(t, (r) => {
        r.use(null, async (_req, _res) => {
            await new Promise((resolve) => setTimeout(resolve, 30));
            order.push('slow');
        });
        r.use(null, (_req, res) => {
            order.push('fast');
            res.end('ok');
        });
    });
    await get();
    assert.deepEqual(order, ['slow', 'fast']);
});

test('a response nobody ended is ended at the finish', async (t) => {
    const { get } = await start(t, (r) => {
        r.use(null, (_req, _res) => {});
    });
    assert.equal((await get()).status, 200);
});

test('a throw (sync or async) moves control to the error handlers', async (t) => {
    quiet(t);
    const seen: string[] = [];
    const { get } = await start(t, (r) => {
        r.use(/^\/sync$/, (_req, _res) => {
            throw new Error('sync boom');
        });
        r.use(/^\/async$/, async (_req, _res) => {
            await Promise.resolve();
            throw new Error('async boom');
        });
        r.use(null, (_req, res) => {
            res.end('not reached for errors');
        });
        r.use(null, (err: unknown, _req: IncomingMessage, res: ServerResponse) => {
            seen.push(err instanceof Error ? err.message : '');
            res.statusCode = 502;
            res.end('handled');
        });
    });
    for (const path of ['/sync', '/async']) {
        const res = await get(path);
        assert.equal(res.status, 502);
        assert.equal(res.text, 'handled');
    }
    assert.deepEqual(seen, ['sync boom', 'async boom']);
});

test('a throw with no error handler gives 500, never 200', async (t) => {
    quiet(t);
    const { get } = await start(t, (r) => {
        r.use(null, (_req, _res) => {
            throw new Error('boom');
        });
    });
    assert.equal((await get()).status, 500);
});

test('an error handler that does not end the response still cannot produce 200', async (t) => {
    quiet(t);
    const { get } = await start(t, (r) => {
        r.use(null, (_req, _res) => {
            throw new Error('boom');
        });
        r.use(null, (_err: unknown, _req: IncomingMessage, _res: ServerResponse) => {});
    });
    assert.equal((await get()).status, 500);
});

test('a throw inside an error handler gives 500 and does not hang', async (t) => {
    quiet(t);
    const { get } = await start(t, (r) => {
        r.use(null, (_req, _res) => {
            throw new Error('first');
        });
        r.use(null, (_err: unknown, _req: IncomingMessage, res: ServerResponse) => {
            res.statusCode = 200;
            throw new Error('second');
        });
    });
    assert.equal((await get()).status, 500);
});

test('an unparsable URL gets 400 BAD REQUEST and the hook is told', async (t) => {
    const bad: (string | undefined)[] = [];
    let reached = false;
    const { router, get } = await start(
        t,
        (r) => {
            r.use(null, (_req, _res) => {
                reached = true;
            });
        },
        {
            onBadRequest: (req) => {
                bad.push(req.url);
            },
        },
    );
    const res = await get('//');
    assert.equal(res.status, 400);
    assert.equal(res.text, 'BAD REQUEST');
    assert.deepEqual(bad, ['//']);
    assert.equal(reached, false);
    assert.ok(router.server.listening);
});

test('a throwing onBadRequest hook still gives 400', async (t) => {
    quiet(t);
    const { get } = await start(
        t,
        (r) => {
            r.use(null, (_req, _res) => {});
        },
        {
            onBadRequest: (_req) => {
                throw new Error('hook');
            },
        },
    );
    assert.equal((await get('//')).status, 400);
});

test('handlers must take two or three parameters', () => {
    const router = new Router();
    assert.throws(() => {
        router.use(null, (_a) => {});
    }, /2 or 3/);
    assert.throws(() => {
        // @ts-expect-error four parameters fit neither handler type
        router.use(null, (_a, _b, _c, _d) => {});
    }, /2 or 3/);
});

test('a bad Host header gets 400 over a raw socket instead of hanging', async (t) => {
    const R = await startApp(t);
    const reply = await rawExchange(
        portOf(R.app.server),
        'GET /approve HTTP/1.1\r\nHost: [\r\nConnection: close\r\n\r\n',
    );
    assert.match(reply, /^HTTP\/1\.1 400 /);
    assert.ok(reply.endsWith('BAD REQUEST'));
    // the admin port behaves the same way
    const adminReply = await rawExchange(
        portOf(R.adminServer),
        'GET / HTTP/1.1\r\nHost: [\r\nConnection: close\r\n\r\n',
    );
    assert.match(adminReply, /^HTTP\/1\.1 400 /);
});
