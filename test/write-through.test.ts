import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parseRange } from '../lib/cidr.ts';
import { explainDatabaseError } from '../lib/db.ts';
import { InviteStore, MAX_ENDED_INVITES } from '../lib/invites.ts';
import { filePolicyProvider, parseConfig } from '../lib/policy.ts';
import { MAX_ACTIVITY_ROWS } from '../lib/store.ts';
import { parseInterval } from '../lib/time.ts';
import { ADMIN_AUTH, adminToken, queryDatabase, startApp, tempDir, visit } from './helpers.ts';

// What takes access away is in the state database before the request that
// made it is answered, and what happens when it cannot be; how long writes
// wait for another process's lock; the start-up and shutdown checks; the
// clearer words for a damaged or locked database; and the caps that hold at
// every write.

const MUM_KEY = 'mums-secret-key-0123456789';
const TV = '81.2.69.10';
const GUEST = '81.2.69.20';
const STRANGER = '81.2.69.30';
const MINUTE = 60 * 1000;

const policy = () =>
    filePolicyProvider(
        parseConfig(
            JSON.stringify({ services: { default: { keys: [{ label: 'Mum', key: MUM_KEY }], keyIsolation: false } } }),
            parseInterval,
            parseRange,
        ).sites,
    );

const rig = async (t: TestContext, logLevel = 'crit') => {
    const file = path.join(tempDir(t), 'state.db');
    const clock = { now: Date.UTC(2030, 0, 1, 12) };
    const R = await startApp(t, { policy: policy(), now: () => clock.now, stateFile: file, logLevel });
    // the first write, as the start does it
    R.app.persistence.flush();
    const token = await adminToken(R);
    const post = (where: string, fields: Record<string, string>) =>
        R.admin
            .post(where)
            .set('authorization', ADMIN_AUTH)
            .form({ token, ...fields });
    const createInvite = async (): Promise<{ id: string; token: string }> => {
        const known = queryDatabase(file, 'SELECT id FROM invites').map((row) => row['id']);
        const reply = await post('/admin/invites/create', {
            site: 'default',
            label: 'Guest',
            redeem: '48h',
            access: '24h',
            idle: 'default',
        }).expect(200);
        const link = /<code id="invite-link">([^<]*)<\/code>/.exec(reply.text)?.[1] ?? '';
        // an invite is written by the timer
        R.app.persistence.tick();
        const id = String(
            queryDatabase(file, 'SELECT id FROM invites')
                .map((row) => row['id'])
                .find((each) => !known.includes(each)),
        );
        return { id, token: /\?([\w-]{43})$/.exec(link)?.[1] ?? '' };
    };
    return {
        R,
        file,
        clock,
        post,
        createInvite,
        entries: () => queryDatabase(file, 'SELECT ip FROM whitelist_entries ORDER BY ip').map((row) => row['ip']),
        invite: (id: string) => queryDatabase(file, 'SELECT * FROM invites WHERE id = ?', id)[0],
    };
};

// Another process's write transaction on the database, as an sqlite3 shell
// left at `BEGIN IMMEDIATE;` would hold.
const holdLock = (t: TestContext, file: string): (() => void) => {
    const db = new DatabaseSync(file);
    db.exec('BEGIN IMMEDIATE');
    let held = true;
    const release = () => {
        if (!held) return;
        held = false;
        db.exec('ROLLBACK');
        db.close();
    };
    t.after(release);
    return release;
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

// ---- K1 ----

test('a kick, Kick all, a logout, a revoke, a new link and a redemption are saved before the answer', async (t) => {
    const { R, file, post, createInvite, entries, invite } = await rig(t);
    for (const ip of [TV, GUEST, STRANGER]) await visit(R, '/verify', ip, `/?${MUM_KEY}`).expect(200);
    R.app.persistence.tick();
    assert.deepEqual(entries(), [TV, GUEST, STRANGER]);

    // no tick and no flush from here on: each answer comes after the write
    await post('/admin/delete', { whitelist: 'default', ip: TV, next: '/admin/' }).expect(303);
    assert.deepEqual(entries(), [GUEST, STRANGER], 'kick');
    await visit(R, '/verify', GUEST, '/?LOGOUT').expect(403);
    assert.deepEqual(entries(), [STRANGER], 'logout');
    await post('/admin/delete', { site: 'default', ip: 'all', next: '/admin/' }).expect(303);
    assert.deepEqual(entries(), [], 'Kick all');

    const first = await createInvite();
    R.app.persistence.tick();
    await visit(R, '/verify', GUEST, `/?${first.token}`).expect(200);
    assert.equal(invite(first.id)?.['bound_ip'], GUEST, 'redemption');
    assert.deepEqual(entries(), [GUEST]);
    await post('/admin/invites/revoke', { id: first.id }).expect(303);
    assert.notEqual(invite(first.id)?.['revoked_at'], null, 'revoke');
    assert.deepEqual(entries(), []);

    const second = await createInvite();
    R.app.persistence.tick();
    const before = invite(second.id)?.['token_hash'];
    await post('/admin/invites/relink', { invite: second.id }).expect(200);
    assert.notEqual(invite(second.id)?.['token_hash'], before, 'new link');
    assert.ok(fs.existsSync(`${file}-wal`));
});

test('a kick or a revoke that cannot be saved takes effect, and the admin is told a restart would undo it', async (t) => {
    const { R, file, post, createInvite, entries } = await rig(t, 'info');
    await visit(R, '/verify', TV, `/?${MUM_KEY}`).expect(200);
    const live = await createInvite();
    R.app.persistence.tick();
    const release = holdLock(t, file);

    const replies: { status: number; text: string }[] = [];
    const log = await captureLogs(async () => {
        replies.push(await post('/admin/delete', { whitelist: 'default', ip: TV, next: '/admin/services/default' }));
    });
    const [reply] = replies;
    assert.equal(reply?.status, 500);
    assert.match(reply.text, /<title>Not saved - /);
    assert.match(reply.text, /a restart of Nginx Pinhole would undo it/);
    assert.match(reply.text, /href="\/admin\/services\/default"/);
    // in effect at once all the same
    await visit(R, '/verify', TV, '/').expect(403);
    assert.deepEqual(entries(), [TV], 'not on disk yet');

    const revoked = await post('/admin/invites/revoke', { id: live.id });
    assert.equal(revoked.status, 500);
    assert.match(revoked.text, /Not saved/);
    await visit(R, '/verify', STRANGER, `/?${live.token}`).expect(403);
    assert.match(log, /The kick could not be saved/);

    // the timer writes both once the lock is gone, and says writes work again
    release();
    const recovered = await captureLogs(() => {
        R.app.persistence.tick();
    });
    assert.deepEqual(entries(), []);
    assert.notEqual(queryDatabase(file, 'SELECT revoked_at FROM invites')[0]?.['revoked_at'], null);
    assert.match(recovered, /can be written again/);
});

test('a redemption that cannot be saved is refused, and the link stays usable once it can be', async (t) => {
    const { R, file, createInvite, invite } = await rig(t);
    const link = await createInvite();
    R.app.persistence.tick();
    const release = holdLock(t, file);
    await visit(R, '/verify', GUEST, `/?${link.token}`).expect(503);
    await visit(R, '/verify', GUEST, '/').expect(403);
    // nothing of it in memory either: another network is not refused as a reuse
    await visit(R, '/verify', STRANGER, `/?${link.token}`).expect(503);
    release();
    await visit(R, '/verify', GUEST, `/?${link.token}`).expect(200);
    assert.equal(invite(link.id)?.['bound_ip'], GUEST);
    await visit(R, '/verify', STRANGER, `/?${link.token}`).expect(403);
});

test('a new link that cannot be saved is shown, with a warning that a restart would bring the old one back', async (t) => {
    const { R, file, post, createInvite } = await rig(t);
    const link = await createInvite();
    R.app.persistence.tick();
    holdLock(t, file);
    const reply = await post('/admin/invites/relink', { invite: link.id });
    assert.equal(reply.status, 500);
    assert.match(reply.text, /the old link would work again/);
    assert.match(reply.text, /<code id="invite-link">/);
});

// ---- W1 ----

test("another process's write lock holds the timer up for a moment only, and a write at once for a quarter second", async (t) => {
    const { R, file } = await rig(t, 'info');
    await visit(R, '/verify', TV, `/?${MUM_KEY}`).expect(200);
    const release = holdLock(t, file);
    const persistence = R.app.persistence;

    const log = await captureLogs(() => {
        const started = performance.now();
        persistence.tick();
        assert.ok(performance.now() - started < 200, `a tick waited ${performance.now() - started} ms`);
        assert.equal(persistence.status().failing, true);
        // the next tick tries again, as briefly
        const again = performance.now();
        persistence.tick();
        assert.ok(performance.now() - again < 200);

        const now = performance.now();
        assert.equal(persistence.saveNow(), false);
        const waited = performance.now() - now;
        assert.ok(waited >= 200 && waited < 1000, `a write at once waited ${waited} ms`);
    });
    assert.match(log, /database is locked/);
    // requests are answered meanwhile
    await visit(R, '/verify', TV, '/').expect(200);
    release();
    persistence.tick();
    assert.equal(persistence.status().failing, false);
    assert.deepEqual(
        queryDatabase(file, 'SELECT ip FROM whitelist_entries').map((row) => row['ip']),
        [TV],
    );
});

// ---- D3 ----

test('the start writes with room to spare and leaves nothing of the check behind', async (t) => {
    const { R, file } = await rig(t);
    R.app.persistence.start();
    assert.deepEqual(queryDatabase(file, "SELECT name FROM meta WHERE name = 'write_check'"), []);
    assert.equal(R.app.persistence.status().failing, false);
});

test('a start on a database that another process holds a write lock on is refused, and says so', async (t) => {
    const { R, file } = await rig(t);
    holdLock(t, file);
    assert.throws(
        () => {
            R.app.persistence.start();
        },
        (e: unknown) =>
            e instanceof Error &&
            e.message.includes(`STATE_FILE "${file}" is locked by another process`) &&
            e.message.includes('sqlite3 -readonly') &&
            !e.message.includes('move the file aside'),
    );
});

test('shutdown says whether what was waiting was saved', async (t) => {
    const saved = await rig(t);
    await visit(saved.R, '/verify', TV, `/?${MUM_KEY}`).expect(200);
    assert.equal(saved.R.app.persistence.shutdown(), true);

    const failed = await rig(t, 'info');
    await visit(failed.R, '/verify', TV, `/?${MUM_KEY}`).expect(200);
    holdLock(t, failed.file);
    const log = await captureLogs(() => {
        assert.equal(failed.R.app.persistence.shutdown(), false);
    });
    assert.match(log, /Could not write the state database/);
});

// ---- D2 ----

test('damage says what it is: a database with garbage over its header is not called a JSON file', async (t) => {
    const { R, file } = await rig(t);
    await visit(R, '/verify', TV, `/?${MUM_KEY}`).expect(200);
    R.app.persistence.shutdown();
    const bytes = fs.readFileSync(file);
    bytes.fill(0x5a, 0, 100);
    fs.writeFileSync(file, bytes);
    await assert.rejects(
        startApp(t, { policy: policy(), stateFile: file }),
        (e: unknown) =>
            e instanceof Error &&
            e.message.includes(`STATE_FILE "${file}"`) &&
            e.message.includes('neither a SQLite database nor a JSON state file') &&
            !e.message.includes('not valid JSON') &&
            e.message.includes('move the file aside'),
    );
});

test('damage says what it is: what SQLite reports is given with the file and what to do', () => {
    const file = '/state/state.db';
    const malformed = explainDatabaseError(file, new Error('database disk image is malformed'));
    assert.match(
        malformed.message,
        /^STATE_FILE "\/state\/state\.db" is not usable: it is damaged \(SQLite: "database disk image is malformed"\)/,
    );
    assert.match(malformed.message, /move the file aside/);
    const locked = explainDatabaseError(file, new Error('database is locked'));
    assert.match(locked.message, /^STATE_FILE "\/state\/state\.db" is locked by another process/);
    assert.doesNotMatch(locked.message, /move the file aside/);
    const full = explainDatabaseError(file, new Error('database or disk is full'));
    assert.match(full.message, /^Cannot write STATE_FILE "\/state\/state\.db": the disk that holds it is full/);
    const readonly = explainDatabaseError(file, new Error('attempt to write a readonly database'));
    assert.match(readonly.message, /^Cannot write STATE_FILE "\/state\/state\.db"/);
    // already explained: passed on as it is
    assert.equal(explainDatabaseError(file, locked), locked);
});

// ---- P1 ----

test('the activity feed is trimmed to its cap when a write takes it past it, not only by the hourly prune', async (t) => {
    const { R, file, clock } = await rig(t);
    // a feed at its cap, as a busy day leaves it
    const db = new DatabaseSync(file);
    db.exec('BEGIN');
    const insert = db.prepare(
        "INSERT INTO activity (at, kind, severity, count) VALUES (?, 'failed_attempt', 'warning', 1)",
    );
    for (let i = 0; i < MAX_ACTIVITY_ROWS; i++) insert.run(clock.now - MINUTE);
    db.exec('COMMIT');
    db.close();
    const rows = () => Number(queryDatabase(file, 'SELECT COUNT(*) AS n FROM activity')[0]?.['n']);

    for (let i = 0; i < 5; i++) await visit(R, '/verify', `81.2.70.${i + 1}`, `/?${MUM_KEY}`).expect(200);
    R.app.persistence.tick();
    assert.ok(rows() <= MAX_ACTIVITY_ROWS, `${rows()} rows`);
    assert.ok(rows() >= MAX_ACTIVITY_ROWS - 1000, `${rows()} rows: trimmed too far`);
    // the newest are kept
    assert.equal(Number(queryDatabase(file, "SELECT COUNT(*) AS n FROM activity WHERE kind = 'login'")[0]?.['n']), 5);
    // and it stays at or under the cap with every write after
    for (let round = 0; round < 3; round++) {
        for (let i = 0; i < 400; i++) await visit(R, '/verify', `81.2.71.${(i % 250) + 1}`, '/?LOGOUT').expect(403);
        for (let i = 0; i < 400; i++) await visit(R, '/verify', `81.2.72.${(i % 250) + 1}`, `/?${MUM_KEY}`).expect(200);
        R.app.persistence.tick();
        assert.ok(rows() <= MAX_ACTIVITY_ROWS, `${rows()} rows`);
    }
});

// ---- P2 ----

test('at most MAX_ENDED_INVITES ended invites are kept, the oldest dropped first; live ones are never dropped', () => {
    const clock = { now: Date.UTC(2030, 0, 1) };
    const store = new InviteStore(() => clock.now);
    const make = () =>
        store.create({ site: 'default', label: 'x', redeemMs: 60 * MINUTE, accessMs: 60 * MINUTE, idle: 'default' });
    const live = make().invite;
    const ended = Array.from({ length: MAX_ENDED_INVITES + 20 }, () => {
        clock.now += 1000;
        const { invite } = make();
        invite.revokedAt = clock.now;
        return invite;
    });
    store.purge();
    assert.equal(store.all().length, MAX_ENDED_INVITES + 1);
    assert.ok(store.get(live.id));
    for (const gone of ended.slice(0, 20)) assert.equal(store.get(gone.id), undefined);
    for (const kept of ended.slice(20)) assert.ok(store.get(kept.id));
});
