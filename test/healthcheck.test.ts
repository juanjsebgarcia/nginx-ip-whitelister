import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import http from 'node:http';
import { startApp, closeServer, portOf } from './helpers.ts';

const runHealthcheck = (env: Record<string, string>) =>
    new Promise<{ code: number | null; stdout: string; stderr: string }>((resolve) => {
        // PATH only: no stray PORT/HOST from the test environment
        execFile(
            process.execPath,
            ['healthcheck.ts'],
            { env: { PATH: process.env['PATH'] ?? '', ...env } },
            (error, stdout, stderr) => {
                const code = error === null ? 0 : typeof error.code === 'number' ? error.code : null;
                resolve({ code, stdout, stderr });
            },
        );
    });

test('/healthz answers 200 OK and sends no extra headers', async (t) => {
    const R = await startApp(t);
    const health = await R.get('/healthz').expect(200, 'OK');
    const approve = await R.get('/approve').expect(200);
    assert.deepEqual(Object.keys(health.headers).sort(), Object.keys(approve.headers).sort());
});

test('/healthz only answers GET', async (t) => {
    const R = await startApp(t);
    await R.post('/healthz').expect(405, 'METHOD NOT ALLOWED');
});

test('/healthz hits are logged at debug only', async (t) => {
    const logAt = async (logLevel: string) => {
        const R = await startApp(t, { logLevel });
        const lines: string[] = [];
        const original = console.log;
        console.log = (line) => lines.push(String(line));
        try {
            await R.get('/healthz').expect(200);
        } finally {
            console.log = original;
        }
        return lines;
    };
    assert.deepEqual(await logAt('info'), [], 'a health check was logged at info');
    assert.equal((await logAt('debug')).length, 1);
});

test('the health check CLI exits 0 and prints nothing against a running app', async (t) => {
    const R = await startApp(t);
    const result = await runHealthcheck({ PORT: String(R.port), HOST: '0.0.0.0' });
    assert.deepEqual(result, { code: 0, stdout: '', stderr: '' });
});

test('the health check CLI connects to a specific HOST', async (t) => {
    const R = await startApp(t);
    assert.equal((await runHealthcheck({ PORT: String(R.port), HOST: '127.0.0.1' })).code, 0);
});

test('the health check CLI exits 1 with one line when nothing listens', async () => {
    // take a free port, then free it again
    const probe = http.createServer();
    await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
    const port = portOf(probe);
    await closeServer(probe);
    const result = await runHealthcheck({ PORT: String(port) });
    assert.equal(result.code, 1);
    assert.equal(result.stdout, '');
    assert.equal(result.stderr.trim().split('\n').length, 1);
});

test('the health check CLI exits 1 when the answer is not 200 OK', async (t) => {
    const server = http.createServer((_req, res) => {
        res.statusCode = 200;
        res.end('something else');
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    t.after(() => closeServer(server));
    assert.equal((await runHealthcheck({ PORT: String(portOf(server)) })).code, 1);
});
