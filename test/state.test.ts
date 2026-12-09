import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { parseRange } from '../lib/cidr.ts';
import { MIGRATIONS, SCHEMA_VERSION, openDatabase } from '../lib/db.ts';
import { KeyHasher, hashKey } from '../lib/keys.ts';
import { filePolicyProvider, parseConfig } from '../lib/policy.ts';
import { readSettings } from '../lib/settings.ts';
import { parseInterval } from '../lib/time.ts';
import {
    adminToken,
    dumpDatabase,
    legacyState,
    queryDatabase,
    send,
    startApp,
    tempDir,
    visit,
    ADMIN_AUTH,
    IPV4_ONE,
    IPV4_TWO,
    LEGACY_SALT,
} from './helpers.ts';

// Who is let in survives a restart: the whitelists in the state database.
// What else the database holds is in store.test.ts.

const MUM_KEY = 'mums-secret-key-0123456789';
const TV_KEY = 'daves-tv-secret-9876543210';
const OTHER_KEY = 'other-site-secret-1122334455';
const SALT = LEGACY_SALT.toString('base64');
const MINUTE = 60 * 1000;

const sites = (config: Record<string, unknown>) =>
    filePolicyProvider(parseConfig(JSON.stringify({ sites: config }), parseInterval, parseRange).sites);
const CONFIG = {
    default: { keys: [{ label: 'Mum', key: MUM_KEY }, TV_KEY], fixedTimeout: '2h', slidingTimeout: '30m' },
    other: { keys: [OTHER_KEY] },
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

// site -> the addresses in its whitelist, as the database has them
const savedEntries = (file: string): Record<string, string[]> => {
    const result: Record<string, string[]> = {};
    for (const row of queryDatabase(file, 'SELECT site, ip FROM whitelist_entries ORDER BY site, ip')) {
        (result[String(row['site'])] ??= []).push(String(row['ip']));
    }
    return result;
};

const savedSalt = (file: string): Buffer => {
    const value = queryDatabase(file, "SELECT value FROM meta WHERE name = 'salt'")[0]?.['value'];
    assert.ok(value instanceof Uint8Array, 'the database has no salt');
    return Buffer.from(value);
};

test('a restart keeps whitelisted IPs, their label and key isolation', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const clock = { now: Date.UTC(2027, 0, 5, 12) };
    const first = await startApp(t, { policy: sites(CONFIG), now: () => clock.now, stateFile: file });
    await visit(first, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    await visit(first, '/verify?other', IPV4_TWO, `/?${OTHER_KEY}`).expect(200);
    first.app.persistence.flush();

    // the restart: a new app on the same file, a few minutes later
    clock.now += 2 * MINUTE;
    const second = await startApp(t, { policy: sites(CONFIG), now: () => clock.now, stateFile: file });
    await visit(second, '/verify', IPV4_ONE, '/').expect(200);
    await visit(second, '/verify?other', IPV4_TWO, '/').expect(200);
    await visit(second, '/verify', IPV4_TWO, '/').expect(403);
    await visit(second, '/verify', IPV4_TWO, `/?${MUM_KEY}`).expect(403);
    const page = (await second.admin.get('/admin/services/default').set('authorization', ADMIN_AUTH).expect(200)).text;
    assert.ok(page.includes('Mum'), 'the label came back from the policy');
});

test('the database holds a hash of each key, never a key, and is private to its owner', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const R = await startApp(t, { policy: sites(CONFIG), stateFile: file });
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    await visit(R, '/verify?other', IPV4_TWO, `/?${OTHER_KEY}`).expect(200);
    R.app.persistence.start();
    R.app.persistence.flush();

    const text = dumpDatabase(file);
    for (const key of [MUM_KEY, TV_KEY, OTHER_KEY]) assert.ok(!text.includes(key), 'a key is in the database');
    // no plain SHA-256 of any key, and not the key as such
    for (const key of [MUM_KEY, TV_KEY, OTHER_KEY]) assert.ok(!text.includes(hashKey(key)), 'a plain hash is stored');
    const salt = savedSalt(file);
    assert.equal(salt.length, 16, 'a 16 byte salt is stored');
    // what is stored is scrypt(key, salt)
    const hasher = new KeyHasher();
    hasher.setSalt(salt);
    assert.deepEqual(
        queryDatabase(file, 'SELECT key_hash FROM whitelist_entries ORDER BY site').map((row) => row['key_hash']),
        [hasher.hash(MUM_KEY), hasher.hash(OTHER_KEY)],
        'the hashes are stored',
    );
    assert.equal(hasher.hash(MUM_KEY).length, 64);
    const files = fs.readdirSync(path.dirname(file)).sort();
    assert.deepEqual(files, ['state.db', 'state.db-shm', 'state.db-wal'], 'only the database and its two WAL files');
    if (process.platform !== 'win32') {
        for (const name of files) {
            assert.equal(fs.statSync(path.join(path.dirname(file), name)).mode & 0o777, 0o600, name);
        }
        // files that were loosened are tightened at the next write
        for (const name of files) fs.chmodSync(path.join(path.dirname(file), name), 0o644);
        await visit(R, '/verify', '9.9.9.9', `/?${TV_KEY}`).expect(200);
        R.app.persistence.flush();
        for (const name of files) {
            assert.equal(fs.statSync(path.join(path.dirname(file), name)).mode & 0o777, 0o600, name);
        }
    }
});

test(
    'a database is private from the moment it is made, whatever the umask',
    { skip: process.platform === 'win32' },
    async (t) => {
        const file = path.join(tempDir(t), 'state.db');
        const before = process.umask(0o000);
        t.after(() => process.umask(before));
        const R = await startApp(t, { policy: sites(CONFIG), stateFile: file });
        await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
        R.app.persistence.start();
        for (const name of fs.readdirSync(path.dirname(file))) {
            assert.equal(fs.statSync(path.join(path.dirname(file), name)).mode & 0o777, 0o600, name);
        }
    },
);

test('entries that expired while Nginx Pinhole was stopped are ignored, with a warning', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const clock = { now: Date.UTC(2027, 0, 5, 12) };
    const first = await startApp(t, { policy: sites(CONFIG), now: () => clock.now, stateFile: file });
    await visit(first, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    first.app.persistence.flush();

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
    assert.ok(logs.includes('expired while Nginx Pinhole was stopped'), 'a warning says so');
});

test('entries of removed sites, removed keys and expired keys are dropped, with a notice', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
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
    first.app.persistence.flush();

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
        second.app.persistence.flush();
    });
    assert.match(logs, /Temp\\"? \(1\)/, 'the expired key is named by label');
    assert.ok(logs.includes('no longer in the config file'), 'removed keys and sites are mentioned');
    assert.ok(logs.includes('other'), 'the removed site is named');
    for (const key of [MUM_KEY, TV_KEY, OTHER_KEY, 'a-third-key-0123456789abc']) {
        assert.ok(!logs.includes(key), 'a key was logged');
    }
    assert.deepEqual(savedEntries(file), { default: [IPV4_ONE] });
});

test('a file that cannot be understood stops the start, and is left alone', async (t) => {
    const dir = tempDir(t);
    const bad: Record<string, string | Buffer> = {
        'not json': '{"version":2,',
        'some text': 'garbage',
        'an array': '[]',
        'no version': JSON.stringify({ whitelists: {} }),
        'unknown version': JSON.stringify({ version: 4, salt: SALT, whitelists: {} }),
        'the old version 1': JSON.stringify({ version: 1, whitelists: {} }),
        'no salt': JSON.stringify({ version: 2, whitelists: {} }),
        'short salt': JSON.stringify({ version: 2, salt: 'AAAA', whitelists: {} }),
        'no whitelists': JSON.stringify({ version: 2, salt: SALT }),
        'bad site name': JSON.stringify({ version: 2, salt: SALT, whitelists: { 'a-b': {} } }),
        'bad ip': legacyState({ default: { nonsense: { key: MUM_KEY, at: 1 } } }),
        'a key instead of a hash': legacyState({ default: { [IPV4_ONE]: { key: MUM_KEY, at: 1, keyHash: MUM_KEY } } }),
        'bad time': legacyState({ default: { [IPV4_ONE]: { key: MUM_KEY, at: 1, createdAt: 'yesterday' } } }),
        // the 16 bytes every SQLite database starts with, and then nothing that makes sense
        'a damaged database': Buffer.concat([Buffer.from('SQLite format 3\0', 'latin1'), Buffer.alloc(5000, 0x5a)]),
    };
    for (const [name, content] of Object.entries(bad)) {
        // under a name of each kind: neither is trusted to say what the file is
        for (const extension of ['json', 'db']) {
            const file = path.join(dir, `${name.replaceAll(' ', '-')}.${extension}`);
            fs.writeFileSync(file, content);
            const names = fs.readdirSync(dir).sort();
            let thrown: unknown;
            try {
                await startApp(t, { policy: sites(CONFIG), stateFile: file });
            } catch (e) {
                thrown = e;
            }
            assert.ok(thrown instanceof Error, `${name}: the app started`);
            assert.match(thrown.message, /move the file aside/, `${name}: the message tells the operator what to do`);
            assert.ok(Buffer.from(content).equals(fs.readFileSync(file)), `${name}: the file was changed`);
            assert.deepEqual(fs.readdirSync(dir).sort(), names, `${name}: something was made next to the file`);
        }
    }
});

test('an empty file is an empty database', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    fs.writeFileSync(file, '');
    const first = await startApp(t, { policy: sites(CONFIG), stateFile: file });
    await visit(first, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    first.app.persistence.flush();
    const second = await startApp(t, { policy: sites(CONFIG), stateFile: file });
    await visit(second, '/verify', IPV4_ONE, '/').expect(200);
});

test('every state database gets its own random salt, and keeps it', async (t) => {
    const dir = tempDir(t);
    const salts = new Set<string>();
    for (const name of ['a.db', 'b.db', 'c.db']) {
        const file = path.join(dir, name);
        await startApp(t, { policy: sites(CONFIG), stateFile: file });
        salts.add(savedSalt(file).toString('hex'));
    }
    assert.equal(salts.size, 3, 'two databases share a salt');

    // a restart reads the salt back and does not make a new one
    const file = path.join(dir, 'a.db');
    const before = savedSalt(file);
    const R = await startApp(t, { policy: sites(CONFIG), stateFile: file });
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    R.app.persistence.flush();
    assert.ok(savedSalt(file).equals(before));
});

test('a missing file is a first run: the database is made at once', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const logs = await captureLogs(async () => {
        const R = await startApp(t, { logLevel: 'notice', policy: sites(CONFIG), stateFile: file });
        assert.ok(fs.existsSync(file), 'the database is there before the first request');
        R.app.persistence.start();
    });
    assert.match(logs, /is new; starting with empty whitelists/);
    assert.deepEqual(savedEntries(file), {});
    assert.equal(
        queryDatabase(file, 'SELECT MAX(version) AS version FROM schema_version')[0]?.['version'],
        SCHEMA_VERSION,
    );
});

test('a state database in a directory that cannot be written stops the start', async (t) => {
    const file = path.join(tempDir(t), 'missing-directory', 'state.db');
    await assert.rejects(
        startApp(t, { policy: sites(CONFIG), stateFile: file }),
        /Cannot write STATE_FILE .*missing-directory.*ENOENT/,
    );
});

test('logout, admin deletes and expiry purges are saved', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const clock = { now: Date.UTC(2027, 0, 5, 12) };
    const R = await startApp(t, {
        policy: sites({ default: { keys: [MUM_KEY, TV_KEY, OTHER_KEY], slidingTimeout: '5m', fixedTimeout: '2h' } }),
        now: () => clock.now,
        stateFile: file,
    });
    const ips = () => savedEntries(file)['default'] ?? [];
    const persistence = R.app.persistence;

    for (const [ip, key] of [
        ['1.1.1.1', MUM_KEY],
        ['2.2.2.2', TV_KEY],
        ['3.3.3.3', OTHER_KEY],
    ] as const) {
        await visit(R, '/verify', ip, `/?${key}`).expect(200);
    }
    persistence.flush();
    assert.deepEqual(ips(), ['1.1.1.1', '2.2.2.2', '3.3.3.3']);

    await visit(R, '/verify', '1.1.1.1', '/?LOGOUT').expect(403);
    persistence.flush();
    assert.deepEqual(ips(), ['2.2.2.2', '3.3.3.3'], 'logout');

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
    assert.deepEqual(savedEntries(file), {}, 'reset of a whole whitelist');
});

test('the timer writes a login at once, and what moves with every request only once a minute', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const clock = { now: Date.UTC(2027, 0, 5, 12) };
    const R = await startApp(t, { policy: sites(CONFIG), now: () => clock.now, stateFile: file });
    const persistence = R.app.persistence;
    const row = () =>
        queryDatabase(file, 'SELECT last_seen_at, fixed_timeout_ms FROM whitelist_entries WHERE ip = ?', IPV4_ONE)[0];
    const traffic = () => queryDatabase(file, 'SELECT SUM(requests) AS requests FROM traffic_5min')[0]?.['requests'];
    const started = clock.now;

    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    assert.equal(row(), undefined, 'nothing is written while a request is answered');
    persistence.tick();
    assert.equal(row()?.['last_seen_at'], started, 'a login is written at the next tick');
    assert.equal(row()?.['fixed_timeout_ms'], null);
    await visit(R, '/verify', IPV4_ONE, '/').expect(200); // records the policy's timeouts
    persistence.tick();
    assert.equal(row()?.['fixed_timeout_ms'], 2 * 60 * MINUTE, 'and so is any other change to who is let in');

    clock.now += 5 * 1000;
    await visit(R, '/verify', IPV4_ONE, '/').expect(200);
    persistence.tick();
    assert.equal(row()?.['last_seen_at'], started, 'a refresh of the sliding timeout alone is not written at once');
    assert.equal(traffic(), null, 'and neither are the request counters');

    clock.now += 56 * 1000;
    await visit(R, '/verify', IPV4_ONE, '/').expect(200);
    persistence.tick();
    assert.equal(row()?.['last_seen_at'], clock.now, 'but they are written once a minute has passed');
    assert.equal(traffic(), 4);
    const written = persistence.status().lastWriteAt;
    clock.now += 61 * 1000;
    persistence.tick();
    assert.equal(persistence.status().lastWriteAt, written, 'and nothing is written when nothing changed');
    assert.equal(persistence.status().lastFlushAt, clock.now);
});

test('settings: STATE_FILE is read, and is off when empty', () => {
    const read = (env: Record<string, string>) =>
        readSettings({ CONFIG_FILE: '/x', ...env }, () => JSON.stringify({ sites: CONFIG }), parseInterval, parseRange);
    assert.equal(read({}).stateFile, null);
    assert.equal(read({ STATE_FILE: '  ' }).stateFile, null);
    assert.equal(read({ STATE_FILE: ' /state/state.db ' }).stateFile, '/state/state.db');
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

test('SIGTERM writes the whitelists and the counters, and the process exits at once', async (t) => {
    const dir = tempDir(t);
    const configFile = path.join(dir, 'pinhole.json');
    const stateFile = path.join(dir, 'state.db');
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
    // far less than the one-second timer, let alone the minute between two
    // flushes of the counters: only the shutdown can have written them
    first.child.kill('SIGTERM');
    const started = Date.now();
    const result = await first.exited;
    assert.ok(Date.now() - started < 5000, 'the process took too long to exit');
    assert.equal(result.code, 0, first.output());
    assert.ok(!first.output().includes('Warning'), first.output());
    // the write-ahead log was folded into the database, which was closed
    // (looked at first: reading the database below makes a new log)
    assert.deepEqual(fs.readdirSync(dir).sort(), ['pinhole.json', 'state.db']);
    assert.deepEqual(savedEntries(stateFile), { default: [IPV4_ONE] });
    assert.deepEqual(
        queryDatabase(stateFile, 'SELECT site, key_label, ip, requests FROM traffic_day').map((row) => ({ ...row })),
        [{ site: 'default', key_label: 'Mum', ip: IPV4_ONE, requests: 1 }],
        'the request that was counted in memory was flushed',
    );
    assert.ok(!dumpDatabase(stateFile).includes(MUM_KEY));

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
    assert.equal(
        queryDatabase(stateFile, 'SELECT SUM(requests) AS requests FROM traffic_day')[0]?.['requests'],
        2,
        'SIGINT flushes as well',
    );
});

test('without STATE_FILE the process still stops at once on SIGTERM, and writes no file', async (t) => {
    const dir = tempDir(t);
    const configFile = path.join(dir, 'pinhole.json');
    fs.writeFileSync(configFile, JSON.stringify({ sites: CONFIG }));
    const port = await freePort();
    const proc = startProcess({ CONFIG_FILE: configFile, PORT: String(port) });
    t.after(() => proc.child.kill('SIGKILL'));
    await waitUntilUp(port);
    proc.child.kill('SIGTERM');
    assert.equal((await proc.exited).code, 0, proc.output());
    assert.deepEqual(fs.readdirSync(dir), ['pinhole.json']);
});

test('a corrupt state file makes the process exit 1 with one crit line', async (t) => {
    const dir = tempDir(t);
    const configFile = path.join(dir, 'pinhole.json');
    const stateFile = path.join(dir, 'state.db');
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

test('a database written by a newer version of Nginx Pinhole makes the process exit 1 with one crit line, and is left alone', async (t) => {
    const dir = tempDir(t);
    const configFile = path.join(dir, 'pinhole.json');
    const stateFile = path.join(dir, 'state.db');
    fs.writeFileSync(configFile, JSON.stringify({ sites: CONFIG }));
    // what a later version would leave: one more migration than this one knows
    openDatabase(stateFile, Date.now, [
        ...MIGRATIONS,
        (db) => {
            db.exec('CREATE TABLE later (x)');
        },
    ]).close();
    const before = fs.readFileSync(stateFile);

    await assert.rejects(
        startApp(t, { policy: sites(CONFIG), stateFile }),
        new RegExp(
            `written by a newer version of Nginx Pinhole \\(schema version ${SCHEMA_VERSION + 1}; this one knows up to ${SCHEMA_VERSION}\\)\\. Update Nginx Pinhole, or move the file aside`,
        ),
    );
    const proc = startProcess({ CONFIG_FILE: configFile, STATE_FILE: stateFile, PORT: String(await freePort()) });
    t.after(() => proc.child.kill('SIGKILL'));
    assert.equal((await proc.exited).code, 1);
    const crit = proc
        .output()
        .split('\n')
        .filter((line) => line.includes('"level":"crit"'));
    assert.equal(crit.length, 1);
    assert.ok(crit[0]?.includes('newer version of Nginx Pinhole'));
    assert.ok(fs.readFileSync(stateFile).equals(before), 'the database was changed');
});

test('a config file with both "services" and "sites" makes the process exit 1 with one crit line', async (t) => {
    const dir = tempDir(t);
    const configFile = path.join(dir, 'pinhole.json');
    fs.writeFileSync(configFile, JSON.stringify({ services: CONFIG, sites: CONFIG }));
    const proc = startProcess({ CONFIG_FILE: configFile, PORT: String(await freePort()) });
    t.after(() => proc.child.kill('SIGKILL'));
    assert.equal((await proc.exited).code, 1);
    const crit = proc
        .output()
        .split('\n')
        .filter((line) => line.includes('"level":"crit"'));
    assert.equal(crit.length, 1);
    assert.ok(crit[0]?.includes('both \\"services\\" and \\"sites\\"'), crit[0]);
});

test('a config file under "services" starts the process, as one under "sites" does', async (t) => {
    for (const name of ['services', 'sites']) {
        const dir = tempDir(t);
        const configFile = path.join(dir, 'pinhole.json');
        fs.writeFileSync(configFile, JSON.stringify({ [name]: CONFIG }));
        const port = await freePort();
        const proc = startProcess({ CONFIG_FILE: configFile, PORT: String(port) });
        t.after(() => proc.child.kill('SIGKILL'));
        await waitUntilUp(port);
        proc.child.kill('SIGTERM');
        assert.equal((await proc.exited).code, 0, proc.output());
    }
});
