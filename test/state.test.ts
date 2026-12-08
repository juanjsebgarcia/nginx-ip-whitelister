import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { parseRange } from '../lib/cidr.ts';
import { KeyHasher, hashKey } from '../lib/keys.ts';
import { filePolicyProvider, parseConfig } from '../lib/policy.ts';
import { readSettings } from '../lib/settings.ts';
import { parseInterval } from '../lib/time.ts';
import { adminToken, send, startApp, visit, ADMIN_AUTH, IPV4_ONE, IPV4_TWO } from './helpers.ts';

const MUM_KEY = 'mums-secret-key-0123456789';
const TV_KEY = 'daves-tv-secret-9876543210';
const OTHER_KEY = 'other-site-secret-1122334455';
const SALT = Buffer.alloc(16, 7).toString('base64');
const MINUTE = 60 * 1000;

const sites = (config: Record<string, unknown>) =>
    filePolicyProvider(parseConfig(JSON.stringify({ sites: config }), parseInterval, parseRange).sites);
const CONFIG = {
    default: { keys: [{ label: 'Mum', key: MUM_KEY }, TV_KEY], fixedTimeout: '2h', slidingTimeout: '30m' },
    other: { keys: [OTHER_KEY] },
};

const tempDir = (t: TestContext): string => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'niw-state-'));
    t.after(() => {
        fs.rmSync(dir, { recursive: true, force: true });
    });
    return dir;
};

const captureLogs = async (action: () => unknown): Promise<string> => {
    const lines: string[] = [];
    const original = console.log;
    console.log = (line) => lines.push(String(line));
    try {
        await action();
    } finally {
        console.log = original;
    }
    return lines.join('\n');
};

interface Saved {
    version: number;
    salt: string;
    whitelists: Record<string, Record<string, Record<string, unknown>>>;
}
const readSaved = (file: string): Saved => JSON.parse(fs.readFileSync(file, 'utf8')) as Saved;

test('a restart keeps whitelisted IPs, their label and key isolation', async (t) => {
    const file = path.join(tempDir(t), 'state.json');
    const clock = { now: Date.UTC(2027, 0, 5, 12) };
    const first = await startApp(t, { policy: sites(CONFIG), now: () => clock.now, stateFile: file });
    await visit(first, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    await visit(first, '/verify?other', IPV4_TWO, `/?${OTHER_KEY}`).expect(200);
    first.app.persistence?.flush();

    // the restart: a new app on the same file, a few minutes later
    clock.now += 2 * MINUTE;
    const second = await startApp(t, { policy: sites(CONFIG), now: () => clock.now, stateFile: file });
    await visit(second, '/verify', IPV4_ONE, '/').expect(200);
    await visit(second, '/verify?other', IPV4_TWO, '/').expect(200);
    await visit(second, '/verify', IPV4_TWO, '/').expect(403);
    await visit(second, '/verify', IPV4_TWO, `/?${MUM_KEY}`).expect(403);
    const page = (await second.admin.get('/admin/sites/default').set('authorization', ADMIN_AUTH).expect(200)).text;
    assert.ok(page.includes('Mum'), 'the label came back from the policy');
});

test('the file holds a hash of each key, never a key, and is private to its owner', async (t) => {
    const file = path.join(tempDir(t), 'state.json');
    const R = await startApp(t, { policy: sites(CONFIG), stateFile: file });
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    await visit(R, '/verify?other', IPV4_TWO, `/?${OTHER_KEY}`).expect(200);
    R.app.persistence?.start();
    R.app.persistence?.flush();

    const text = fs.readFileSync(file, 'utf8');
    for (const key of [MUM_KEY, TV_KEY, OTHER_KEY]) assert.ok(!text.includes(key), 'a key is in the state file');
    assert.ok(!text.includes('Mum'), 'the label is not stored either');
    // no plain SHA-256 of any key, and not the key as such
    for (const key of [MUM_KEY, TV_KEY, OTHER_KEY]) assert.ok(!text.includes(hashKey(key)), 'a plain hash is stored');
    const saved = readSaved(file);
    assert.equal(saved.version, 3);
    const salt = Buffer.from(saved.salt, 'base64');
    assert.equal(salt.length, 16, 'a 16 byte salt is stored');
    // what is stored is scrypt(key, salt)
    const hasher = new KeyHasher();
    hasher.setSalt(salt);
    assert.ok(text.includes(hasher.hash(MUM_KEY)) && text.includes(hasher.hash(OTHER_KEY)), 'the hashes are stored');
    assert.equal(hasher.hash(MUM_KEY).length, 64);
    if (process.platform !== 'win32') {
        assert.equal(fs.statSync(file).mode & 0o777, 0o600);
        // a file that already exists with looser permissions is tightened
        fs.chmodSync(file, 0o644);
        await visit(R, '/verify', '9.9.9.9', `/?${TV_KEY}`).expect(200);
        R.app.persistence?.flush();
        assert.equal(fs.statSync(file).mode & 0o777, 0o600);
    }
    assert.deepEqual(
        fs.readdirSync(path.dirname(file)),
        ['state.json'],
        'no temporary file is left next to the state file',
    );
});

test('entries that expired while NIW was stopped are ignored, with a warning', async (t) => {
    const file = path.join(tempDir(t), 'state.json');
    const clock = { now: Date.UTC(2027, 0, 5, 12) };
    const first = await startApp(t, { policy: sites(CONFIG), now: () => clock.now, stateFile: file });
    await visit(first, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    first.app.persistence?.flush();

    clock.now += 31 * MINUTE; // past the 30 minute sliding timeout
    const logs = await captureLogs(async () => {
        const second = await startApp(t, {
            logLevel: 'warn',
            policy: sites(CONFIG),
            now: () => clock.now,
            stateFile: file,
        });
        await visit(second, '/verify', IPV4_ONE, '/').expect(403);
    });
    assert.ok(logs.includes('expired while NIW was stopped'), 'a warning says so');
});

test('entries of removed sites, removed keys and expired keys are dropped, with a notice', async (t) => {
    const file = path.join(tempDir(t), 'state.json');
    const clock = { now: Date.UTC(2027, 0, 5, 12) };
    const before = sites({
        default: {
            keys: [
                { label: 'Mum', key: MUM_KEY },
                { label: 'Temp', key: TV_KEY, expires: '2027-01-05T18:00:00Z' },
                'a-third-key-0123456789abc',
            ],
        },
        other: { keys: [OTHER_KEY] },
    });
    const first = await startApp(t, { policy: before, now: () => clock.now, stateFile: file });
    await visit(first, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    await visit(first, '/verify', IPV4_TWO, `/?${TV_KEY}`).expect(200);
    await visit(first, '/verify', '9.9.9.9', '/?a-third-key-0123456789abc').expect(200);
    await visit(first, '/verify?other', '8.8.4.4', `/?${OTHER_KEY}`).expect(200);
    first.app.persistence?.flush();

    // "other" is gone, the third key is gone, and "Temp" has expired by now
    clock.now = Date.UTC(2027, 0, 5, 19);
    const after = sites({
        default: {
            keys: [
                { label: 'Mum', key: MUM_KEY },
                { label: 'Temp', key: TV_KEY, expires: '2027-01-05T18:00:00Z' },
            ],
            slidingTimeout: '1d',
            fixedTimeout: '7d',
        },
    });
    const logs = await captureLogs(async () => {
        const second = await startApp(t, { logLevel: 'notice', policy: after, now: () => clock.now, stateFile: file });
        await visit(second, '/verify', IPV4_ONE, '/').expect(200);
        await visit(second, '/verify', IPV4_TWO, '/').expect(403);
        await visit(second, '/verify', '9.9.9.9', '/').expect(403);
        await visit(second, '/verify?other', '8.8.4.4', '/').expect(403);
        second.app.persistence?.flush();
    });
    assert.match(logs, /Temp\\"? \(1\)/, 'the expired key is named by label');
    assert.ok(logs.includes('no longer in the config file'), 'removed keys and sites are mentioned');
    assert.ok(logs.includes('other'), 'the removed site is named');
    for (const key of [MUM_KEY, TV_KEY, OTHER_KEY, 'a-third-key-0123456789abc']) {
        assert.ok(!logs.includes(key), 'a key was logged');
    }
    const saved = readSaved(file);
    assert.deepEqual(Object.keys(saved.whitelists), ['default']);
    assert.deepEqual(Object.keys(saved.whitelists['default'] ?? {}), [IPV4_ONE]);
});

test('a file that cannot be understood stops the start, and is left alone', async (t) => {
    const dir = tempDir(t);
    const goodEntry = {
        createdAt: 1,
        lastModifiedAt: 1,
        keyHash: hashKey(MUM_KEY), // any 64 hex digits will do here
        countryCode: '',
    };
    const bad: Record<string, string> = {
        'not json': '{"version":2,',
        'empty file': '',
        'an array': '[]',
        'no version': JSON.stringify({ whitelists: {} }),
        'unknown version': JSON.stringify({ version: 4, salt: SALT, whitelists: {} }),
        'the old version 1': JSON.stringify({ version: 1, whitelists: {} }),
        'no salt': JSON.stringify({ version: 2, whitelists: {} }),
        'short salt': JSON.stringify({ version: 2, salt: 'AAAA', whitelists: {} }),
        'no whitelists': JSON.stringify({ version: 2, salt: SALT }),
        'bad site name': JSON.stringify({ version: 2, salt: SALT, whitelists: { 'a-b': {} } }),
        'bad ip': JSON.stringify({ version: 2, salt: SALT, whitelists: { default: { nonsense: goodEntry } } }),
        'a key instead of a hash': JSON.stringify({
            version: 2,
            salt: SALT,
            whitelists: { default: { [IPV4_ONE]: { ...goodEntry, keyHash: MUM_KEY } } },
        }),
        'bad time': JSON.stringify({
            version: 2,
            salt: SALT,
            whitelists: { default: { [IPV4_ONE]: { ...goodEntry, createdAt: 'yesterday' } } },
        }),
    };
    for (const [name, content] of Object.entries(bad)) {
        const file = path.join(dir, `${name.replaceAll(' ', '-')}.json`);
        fs.writeFileSync(file, content);
        let thrown: unknown;
        try {
            await startApp(t, { policy: sites(CONFIG), stateFile: file });
        } catch (e) {
            thrown = e;
        }
        assert.ok(thrown instanceof Error, `${name}: the app started`);
        assert.match(thrown.message, /move the file aside/, `${name}: the message tells the operator what to do`);
        assert.equal(fs.readFileSync(file, 'utf8'), content, `${name}: the file was changed`);
    }
});

test('every state file gets its own random salt, and keeps it', async (t) => {
    const dir = tempDir(t);
    const salts = new Set<string>();
    for (const name of ['a.json', 'b.json', 'c.json']) {
        const file = path.join(dir, name);
        const R = await startApp(t, { policy: sites(CONFIG), stateFile: file });
        R.app.persistence?.start();
        salts.add(readSaved(file).salt);
    }
    assert.equal(salts.size, 3, 'two files share a salt');

    // a restart reads the salt back and does not make a new one
    const file = path.join(dir, 'a.json');
    const before = readSaved(file).salt;
    const R = await startApp(t, { policy: sites(CONFIG), stateFile: file });
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    R.app.persistence?.flush();
    assert.equal(readSaved(file).salt, before);
});

test('a missing file is a first run; the first write creates it', async (t) => {
    const file = path.join(tempDir(t), 'state.json');
    const R = await startApp(t, { policy: sites(CONFIG), stateFile: file });
    assert.ok(!fs.existsSync(file));
    R.app.persistence?.start();
    assert.ok(fs.existsSync(file), 'start() writes the file at once');
    assert.deepEqual(readSaved(file).whitelists, {});
});

test('a state file in a directory that cannot be written stops the start', async (t) => {
    const file = path.join(tempDir(t), 'missing-directory', 'state.json');
    const R = await startApp(t, { policy: sites(CONFIG), stateFile: file });
    assert.throws(() => R.app.persistence?.start(), /ENOENT/);
});

test('logout, admin deletes and expiry purges are saved', async (t) => {
    const file = path.join(tempDir(t), 'state.json');
    const clock = { now: Date.UTC(2027, 0, 5, 12) };
    const R = await startApp(t, {
        policy: sites({ default: { keys: [MUM_KEY, TV_KEY, OTHER_KEY], slidingTimeout: '5m', fixedTimeout: '2h' } }),
        now: () => clock.now,
        stateFile: file,
    });
    const ips = () => Object.keys(readSaved(file).whitelists['default'] ?? {});
    const persistence = R.app.persistence;
    assert.ok(persistence);

    for (const [ip, key] of [
        ['1.1.1.1', MUM_KEY],
        ['2.2.2.2', TV_KEY],
        ['3.3.3.3', OTHER_KEY],
    ] as const) {
        await visit(R, '/verify', ip, `/?${key}`).expect(200);
    }
    persistence.flush();
    assert.deepEqual(ips().sort(), ['1.1.1.1', '2.2.2.2', '3.3.3.3']);

    await visit(R, '/verify', '1.1.1.1', '/?LOGOUT').expect(403);
    persistence.flush();
    assert.deepEqual(ips().sort(), ['2.2.2.2', '3.3.3.3'], 'logout');

    const token = await adminToken(R);
    await R.admin
        .post(`/admin/delete?whitelist=default&ip=2.2.2.2&token=${token}`)
        .set('authorization', ADMIN_AUTH)
        .expect(303);
    persistence.flush();
    assert.deepEqual(ips(), ['3.3.3.3'], 'admin delete');

    // the entry times out; the next login with any key purges it
    clock.now += 10 * MINUTE;
    await visit(R, '/verify', '4.4.4.4', `/?${MUM_KEY}`).expect(200);
    persistence.flush();
    assert.deepEqual(ips(), ['4.4.4.4'], 'expiry purge');

    await R.admin
        .post(`/admin/delete?whitelist=default&ip=all&token=${token}`)
        .set('authorization', ADMIN_AUTH)
        .expect(303);
    persistence.flush();
    assert.deepEqual(readSaved(file).whitelists, {}, 'reset of a whole whitelist');
});

test('the timer writes changes, but request after request only moves lastModifiedAt lazily', async (t) => {
    const file = path.join(tempDir(t), 'state.json');
    const clock = { now: Date.UTC(2027, 0, 5, 12) };
    const R = await startApp(t, { policy: sites(CONFIG), now: () => clock.now, stateFile: file });
    const persistence = R.app.persistence;
    assert.ok(persistence);
    persistence.start();
    const writes: string[] = [];
    const written = () => {
        const text = fs.readFileSync(file, 'utf8');
        if (writes.at(-1) !== text) writes.push(text);
        return writes.length;
    };
    assert.equal(written(), 1);

    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    persistence.tick();
    assert.equal(written(), 2, 'a login is written at the next tick');
    await visit(R, '/verify', IPV4_ONE, '/').expect(200); // records the policy's timeouts
    persistence.tick();
    assert.equal(written(), 3);

    clock.now += 5 * 1000;
    await visit(R, '/verify', IPV4_ONE, '/').expect(200);
    persistence.tick();
    assert.equal(written(), 3, 'a refresh of the sliding timeout alone is not written at once');

    clock.now += 31 * 1000;
    await visit(R, '/verify', IPV4_ONE, '/').expect(200);
    persistence.tick();
    assert.equal(written(), 4, 'but it is written once enough time has passed');
    persistence.tick();
    assert.equal(written(), 4, 'and nothing is written when nothing changed');
});

test('settings: STATE_FILE is read, and is off when empty', () => {
    const read = (env: Record<string, string>) =>
        readSettings({ CONFIG_FILE: '/x', ...env }, () => JSON.stringify({ sites: CONFIG }), parseInterval, parseRange);
    assert.equal(read({}).stateFile, null);
    assert.equal(read({ STATE_FILE: '  ' }).stateFile, null);
    assert.equal(read({ STATE_FILE: ' /state/niw-state.json ' }).stateFile, '/state/niw-state.json');
});

// ---- the real process ----

const freePort = async (): Promise<number> => {
    for (let port = 39400; port < 39500; port++) {
        const free = await new Promise<boolean>((resolve) => {
            const server = net.createServer();
            server.once('error', () => {
                resolve(false);
            });
            server.listen(port, '127.0.0.1', () => {
                server.close(() => {
                    resolve(true);
                });
            });
        });
        if (free) return port;
    }
    throw new Error('no free port in 39400-39499');
};

const startProcess = (env: Record<string, string>) => {
    const child = spawn('node', ['index.ts'], {
        cwd: path.join(import.meta.dirname, '..'),
        env: { PATH: process.env['PATH'] ?? '', HOST: '127.0.0.1', LOG_LEVEL: 'crit', ...env },
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    const exited = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => {
        child.on('close', (code, signal) => {
            resolve({ code, signal });
        });
    });
    return { child, exited, output: () => output };
};

const waitUntilUp = async (port: number): Promise<void> => {
    for (let attempt = 0; attempt < 100; attempt++) {
        try {
            if ((await send({ port, path: '/healthz', timeout: 1000 })).status === 200) return;
        } catch {
            // not listening yet
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error('the process did not start answering');
};

test('SIGTERM saves the whitelists and the process exits at once', async (t) => {
    const dir = tempDir(t);
    const configFile = path.join(dir, 'niw.json');
    const stateFile = path.join(dir, 'state.json');
    fs.writeFileSync(configFile, JSON.stringify({ sites: CONFIG }));
    const port = await freePort();
    const env = { CONFIG_FILE: configFile, STATE_FILE: stateFile, PORT: String(port) };

    const first = startProcess(env);
    t.after(() => first.child.kill('SIGKILL'));
    await waitUntilUp(port);
    const login = await send({
        port,
        path: '/verify',
        headers: { 'x-forwarded-for': IPV4_ONE, 'x-original-uri': `/?${MUM_KEY}` },
    });
    assert.equal(login.status, 200);
    // far less than the one-second timer: only the shutdown flush can have written it
    first.child.kill('SIGTERM');
    const started = Date.now();
    const result = await first.exited;
    assert.ok(Date.now() - started < 5000, 'the process took too long to exit');
    assert.equal(result.code, 0, first.output());
    const saved = readSaved(stateFile);
    assert.deepEqual(Object.keys(saved.whitelists['default'] ?? {}), [IPV4_ONE]);
    assert.ok(!fs.readFileSync(stateFile, 'utf8').includes(MUM_KEY));

    // and the next process lets the same visitor in without a key
    const second = startProcess(env);
    t.after(() => second.child.kill('SIGKILL'));
    await waitUntilUp(port);
    const reply = await send({
        port,
        path: '/verify',
        headers: { 'x-forwarded-for': IPV4_ONE, 'x-original-uri': '/' },
    });
    assert.equal(reply.status, 200);
    second.child.kill('SIGINT');
    assert.equal((await second.exited).code, 0);
});

test('a corrupt state file makes the process exit 1 with one crit line', async (t) => {
    const dir = tempDir(t);
    const configFile = path.join(dir, 'niw.json');
    const stateFile = path.join(dir, 'state.json');
    fs.writeFileSync(configFile, JSON.stringify({ sites: CONFIG }));
    fs.writeFileSync(stateFile, 'garbage');
    const proc = startProcess({ CONFIG_FILE: configFile, STATE_FILE: stateFile, PORT: String(await freePort()) });
    t.after(() => proc.child.kill('SIGKILL'));
    const result = await proc.exited;
    assert.equal(result.code, 1);
    const crit = proc
        .output()
        .split('\n')
        .filter((line) => line.includes('"level":"crit"'));
    assert.equal(crit.length, 1);
    assert.ok(crit[0]?.includes('move the file aside'));
    assert.equal(fs.readFileSync(stateFile, 'utf8'), 'garbage');
});
