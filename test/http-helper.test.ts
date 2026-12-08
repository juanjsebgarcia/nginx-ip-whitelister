import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { clientFor, closeServer, portOf } from './helpers.ts';

test('the request helper sends a repeated header as separate header lines', async (t) => {
    let seen: { distinct: string[] | undefined; raw: string[] } | undefined;
    const server = http.createServer((req, res) => {
        seen = { distinct: req.headersDistinct['x-nipw-key'], raw: req.rawHeaders };
        res.end('ok');
    });
    t.after(() => closeServer(server));
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

    const R = clientFor(portOf(server));
    await R.get('/').set('x-nipw-key', ['a', 'b', 'c']).expect(200, 'ok');

    assert.ok(seen, 'the server saw the request');
    assert.deepEqual(seen.distinct, ['a', 'b', 'c'], 'three values arrive as three entries');
    const lines = seen.raw.filter((item, i) => i % 2 === 0 && item.toLowerCase() === 'x-nipw-key');
    assert.equal(lines.length, 3, 'three separate header lines on the wire');
});
