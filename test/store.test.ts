import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { parseRange } from '../lib/cidr.ts';
import { MIGRATIONS, SCHEMA_VERSION, openDatabase, schemaVersionOf } from '../lib/db.ts';
import { hashToken } from '../lib/invites.ts';
import { hashKey, keyHint } from '../lib/keys.ts';
import { filePolicyProvider, parseConfig } from '../lib/policy.ts';
import { KEEP_5MIN_MS, KEEP_ACTIVITY_MS, KEEP_HOUR_MS } from '../lib/store.ts';
import { parseInterval } from '../lib/time.ts';
import { TrafficCounter } from '../lib/traffic.ts';
import {
    ADMIN_AUTH,
    ADMIN_PASSWORD,
    IPV4_ONE,
    IPV4_TWO,
    LEGACY_HEADERS,
    adminToken,
    dumpDatabase,
    legacyHash,
    legacyState,
    login as headerLogin,
    queryDatabase,
    startApp,
    tempDir,
    visit,
} from './helpers.ts';

// The state database: the import of the JSON state file of earlier versions,
// its schema and migrations, the traffic history, the activity feed and the
// "Reset traffic data" button. Who is let in across a restart is in state.test.ts.

const MUM_KEY = 'mums-secret-key-0123456789';
const TV_KEY = 'daves-tv-secret-9876543210';
const FILM_KEY = 'film-night-secret-1122334455';
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
// noon, so that an hour or two either way stays within one day in any time zone
const START = new Date(2030, 5, 15, 12, 0, 0).getTime();

const CONFIG = {
    default: {
        keys: [{ label: 'Mum', key: MUM_KEY }, TV_KEY],
        fixedTimeout: '7d',
        slidingTimeout: '1d',
        publicUrl: 'https://media.example.com',
    },
    films: { keys: [{ label: 'Film night', key: FILM_KEY }], fixedTimeout: '7d', slidingTimeout: '1d' },
};
const sites = (config: Record<string, unknown> = CONFIG) =>
    filePolicyProvider(parseConfig(JSON.stringify({ sites: config }), parseInterval, parseRange).sites);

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

type Started = Awaited<ReturnType<typeof startApp>>;
const page = async (R: Started, where: string): Promise<string> =>
    (await R.admin.get(where).set('authorization', ADMIN_AUTH).expect(200)).text;
// the text of one of the numbers that the live refresh keeps up to date
const liveValue = (html: string, id: string): string | undefined =>
    new RegExp(`data-live="${id.replaceAll('|', '\\|').replaceAll('.', '\\.')}">([^<]*)<`).exec(html)?.[1];
const rows = (file: string, sql: string, ...values: (string | number)[]) =>
    queryDatabase(file, sql, ...values).map((row) => ({ ...row }));
const countOf = (file: string, table: string): number =>
    Number(queryDatabase(file, `SELECT COUNT(*) AS n FROM ${table}`)[0]?.['n']);

// An app with traffic accounting on a clock the test moves.
const trafficRig = async (
    t: TestContext,
    { file, clock = { now: START }, upload = true }: { file?: string; clock?: { now: number }; upload?: boolean } = {},
) => {
    const policy = sites();
    const traffic = new TrafficCounter({
        now: () => clock.now,
        upload,
        ...(policy.canonicalName ? { canonicalSite: policy.canonicalName } : {}),
    });
    const R = await startApp(t, {
        policy,
        now: () => clock.now,
        traffic,
        ...(file === undefined ? {} : { stateFile: file }),
    });
    return { R, clock, traffic };
};

// ---- the JSON state file of earlier versions ----

const TOKEN = 'A'.repeat(43);
const INVITE = {
    id: '0123456789abcdef',
    tokenHash: hashToken(TOKEN),
    site: 'default',
    label: 'Holiday let',
    createdAt: START - HOUR,
    redeemBy: START + DAY,
    accessMs: DAY,
    idle: 'none',
};
const USED_INVITE = {
    ...INVITE,
    id: 'fedcba9876543210',
    tokenHash: hashToken('B'.repeat(43)),
    label: 'Guest TV',
    idle: 3 * HOUR,
    redeemedAt: START - 30 * MINUTE,
    boundIp: '9.9.9.9',
    accessEndsAt: START + DAY,
};

test('a version 3 JSON state file is imported once into a database next to it, and kept under another name', async (t) => {
    const dir = tempDir(t);
    const file = path.join(dir, 'pinhole-state.json');
    const json = legacyState(
        {
            default: {
                [IPV4_ONE]: { key: MUM_KEY, at: START - MINUTE, fixedTimeout: 7 * DAY, slidingTimeout: DAY },
                '9.9.9.9': {
                    key: MUM_KEY,
                    at: START - 30 * MINUTE,
                    fixedTimeout: DAY,
                    inviteId: USED_INVITE.id,
                },
                // made by an invite that is not there any more
                '9.9.9.10': { key: MUM_KEY, at: START - MINUTE, inviteId: 'aaaaaaaaaaaaaaaa' },
            },
            films: { [IPV4_TWO]: { key: FILM_KEY, at: START - MINUTE } },
        },
        { version: 3, invites: [INVITE, USED_INVITE] },
    );
    fs.writeFileSync(file, json);
    const clock = { now: START };

    let first: Started | undefined;
    const logs = await captureLogs(async () => {
        first = await startApp(t, { logLevel: 'notice', policy: sites(), now: () => clock.now, stateFile: file });
    });
    assert.ok(first);
    const database = path.join(dir, 'pinhole-state.db');
    const day = new Date(START);
    const kept = `pinhole-state.json.imported-${day.getFullYear()}-06-15`;
    assert.deepEqual(
        fs
            .readdirSync(dir)
            .filter((name) => !/-(wal|shm)$/.test(name))
            .sort(),
        ['pinhole-state.db', kept],
    );
    assert.equal(fs.readFileSync(path.join(dir, kept), 'utf8'), json, 'the JSON file is kept as it was');
    assert.equal(first.app.persistence.file, database);
    // the log says what happened and what to do
    assert.match(logs, /Imported the JSON state file .*pinhole-state\.json into the database .*pinhole-state\.db/);
    assert.match(logs, /3 whitelist entries, 2 invites/);
    assert.ok(logs.includes(`Set STATE_FILE=${database}`));
    assert.ok(logs.includes(kept));
    assert.ok(logs.includes('"level":"notice"'));

    // everyone who was let in still is, by the same salted hashes
    await visit(first, '/verify', IPV4_ONE, '/').expect(200);
    await visit(first, '/verify?films', IPV4_TWO, '/').expect(200);
    await visit(first, '/verify', '9.9.9.9', '/').expect(200);
    await visit(first, '/verify', '9.9.9.10', '/').expect(403);
    await visit(first, '/verify', '8.8.8.8', '/').expect(403);
    assert.equal(
        rows(database, 'SELECT key_hash FROM whitelist_entries WHERE ip = ?', IPV4_ONE)[0]?.['key_hash'],
        legacyHash(MUM_KEY),
    );
    // and the invites: a pending one can still be opened, a used one is still bound
    await visit(first, '/verify', '5.5.5.5', `/?${'B'.repeat(43)}`).expect(403);
    await visit(first, '/verify', '5.5.5.5', `/?${TOKEN}`).expect(200);
    assert.match(await page(first, '/admin/invites'), /Guest TV/);
    first.app.persistence.flush();

    // STATE_FILE still names the JSON file at the next start: the database is found and used
    let second: Started | undefined;
    const again = await captureLogs(async () => {
        second = await startApp(t, { logLevel: 'notice', policy: sites(), now: () => clock.now, stateFile: file });
    });
    assert.ok(second);
    assert.match(again, /does not exist, but the database .*pinhole-state\.db that was made from it does: using that/);
    assert.ok(again.includes(`Set STATE_FILE=${database}`));
    assert.ok(!again.includes('Imported'), 'it was imported a second time');
    await visit(second, '/verify', IPV4_ONE, '/').expect(200);
    await visit(second, '/verify', '5.5.5.5', '/').expect(200);
    assert.ok(!fs.existsSync(file), 'a database was made under the JSON name');

    // and with STATE_FILE updated it is simply opened
    const third = await startApp(t, { policy: sites(), now: () => clock.now, stateFile: database });
    await visit(third, '/verify', IPV4_ONE, '/').expect(200);
});

test('a version 2 JSON state file, and one without ".json" in its name, are imported too', async (t) => {
    const dir = tempDir(t);
    const file = path.join(dir, 'whitelists');
    // version 2 has no invites section at all
    fs.writeFileSync(file, legacyState({ '': { [IPV4_ONE]: { key: MUM_KEY, at: START } } }, { version: 2 }));
    const R = await startApp(t, { policy: sites(), now: () => START, stateFile: file });
    assert.equal(R.app.persistence.file, `${file}.db`);
    assert.ok(fs.readdirSync(dir).some((name) => name.startsWith('whitelists.imported-')));
    // what version 2 kept under "" is the default site
    await visit(R, '/verify', IPV4_ONE, '/').expect(200);
    await visit(R, '/verify?default', IPV4_ONE, '/').expect(200);
    R.app.persistence.flush();
    assert.deepEqual(rows(`${file}.db`, 'SELECT site, ip FROM whitelist_entries'), [{ site: 'default', ip: IPV4_ONE }]);
    assert.equal(countOf(`${file}.db`, 'invites'), 0);
    // invites work from then on
    const token = await adminToken(R);
    const made = await R.admin
        .post('/admin/invites/create')
        .set('authorization', ADMIN_AUTH)
        .form({ token, site: 'default', label: 'New', redeem: '48h', access: '24h', idle: 'default' })
        .expect(200);
    assert.match(made.text, /media\.example\.com\/\?[\w-]{43}/);
});

test('a JSON state file is not imported over a database that is already there', async (t) => {
    const dir = tempDir(t);
    const file = path.join(dir, 'state.json');
    const database = path.join(dir, 'state.db');
    const first = await startApp(t, { policy: sites(), stateFile: database });
    await visit(first, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    first.app.persistence.flush();
    const json = legacyState({ default: { [IPV4_TWO]: { key: MUM_KEY, at: Date.now() } } });
    fs.writeFileSync(file, json);

    await assert.rejects(
        startApp(t, { policy: sites(), stateFile: file }),
        /already exists\. Set STATE_FILE=.*state\.db to use that database, or move the file aside/,
    );
    assert.equal(fs.readFileSync(file, 'utf8'), json);
    assert.deepEqual(rows(database, 'SELECT ip FROM whitelist_entries'), [{ ip: IPV4_ONE }]);
});

test('a second import on the same day does not overwrite the first kept file', async (t) => {
    const dir = tempDir(t);
    const file = path.join(dir, 'state.json');
    for (const ip of [IPV4_ONE, IPV4_TWO]) {
        fs.writeFileSync(file, legacyState({ default: { [ip]: { key: MUM_KEY, at: START } } }));
        const R = await startApp(t, { policy: sites(), now: () => START, stateFile: file });
        R.app.persistence.stop();
        fs.rmSync(path.join(dir, 'state.db'));
    }
    const kept = fs.readdirSync(dir).filter((name) => name.includes('.imported-'));
    assert.equal(kept.length, 2);
    assert.ok(kept.some((name) => name.endsWith('.2')));
});

// ---- schema and migrations ----

test('schema: a new database is at the newest version and has the documented tables', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const R = await startApp(t, { policy: sites(), stateFile: file });
    R.app.persistence.start();
    assert.equal(SCHEMA_VERSION, MIGRATIONS.length);
    assert.deepEqual(
        rows(file, 'SELECT version FROM schema_version ORDER BY version'),
        MIGRATIONS.map((_, index) => ({ version: index + 1 })),
    );
    assert.deepEqual(
        rows(file, "SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name").map((row) => row['name']),
        [
            'activity',
            'admin_preferences',
            'invites',
            'meta',
            'schema_version',
            'traffic_5min',
            'traffic_day',
            'traffic_hour',
            'whitelist_entries',
        ],
    );
    const pragma = (name: string) => Object.values(queryDatabase(file, `PRAGMA ${name}`)[0] ?? {})[0];
    assert.equal(pragma('journal_mode'), 'wal');
    assert.ok((await page(R, '/admin/status')).includes(`<dt>Schema version</dt><dd>${SCHEMA_VERSION}</dd>`));
});

test('schema: an older database is brought forward one version at a time and keeps its data', (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const clock = { now: 1000 };
    // the first version of the schema, as the first release with a database made it
    const first = MIGRATIONS.slice(0, 1);
    const one = openDatabase(file, () => clock.now, first);
    assert.equal(schemaVersionOf(one), 1);
    one.prepare("INSERT INTO meta (name, value) VALUES ('kept', 'yes')").run();
    one.close();

    const later = [
        ...first,
        (db: DatabaseSync) => {
            db.exec('ALTER TABLE invites ADD COLUMN note TEXT');
        },
        (db: DatabaseSync) => {
            db.exec('CREATE TABLE more (x INTEGER)');
        },
    ];
    clock.now = 2000;
    const three = openDatabase(file, () => clock.now, later);
    assert.equal(schemaVersionOf(three), 3);
    assert.deepEqual(
        three
            .prepare('SELECT version, applied_at FROM schema_version ORDER BY version')
            .all()
            .map((row) => ({ ...row })),
        [
            { version: 1, applied_at: 1000 },
            { version: 2, applied_at: 2000 },
            { version: 3, applied_at: 2000 },
        ],
    );
    assert.equal(three.prepare("SELECT value FROM meta WHERE name = 'kept'").get()?.['value'], 'yes');
    three
        .prepare(
            "INSERT INTO invites (id, token_hash, site, label, created_at, redeem_by, access_ms, note) VALUES ('a', 'b', 'c', 'd', 1, 2, 3, 'e')",
        )
        .run();
    three.close();

    // opening it again changes nothing
    const again = openDatabase(file, () => 3000, later);
    assert.equal(again.prepare('SELECT COUNT(*) AS n FROM schema_version').get()?.['n'], 3);
    again.close();

    // a migration that fails leaves the database at the version before it
    const broken = [
        ...later,
        (db: DatabaseSync) => {
            db.exec('CREATE TABLE half (x INTEGER)');
            throw new Error('migration went wrong');
        },
    ];
    assert.throws(() => openDatabase(file, () => 4000, broken), /migration went wrong.*move the file aside/s);
    const after = openDatabase(file, () => 5000, later);
    assert.equal(schemaVersionOf(after), 3);
    assert.equal(after.prepare("SELECT COUNT(*) AS n FROM sqlite_schema WHERE name = 'half'").get()?.['n'], 0);
    after.close();
});

// ---- nothing secret is in the database ----

test('no key, token, password or one-time secret is anywhere in the database', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const TOTP_SECRET = 'JBSWY3DPEHPK3PXP';
    const policy = sites({ ...CONFIG, codes: { keys: ['codes-site-secret-key-000111'], totp: [TOTP_SECRET] } });
    const traffic = new TrafficCounter({ now: Date.now, upload: true, canonicalSite: (site) => site || 'default' });
    const R = await startApp(t, { policy, stateFile: file, traffic });
    R.app.persistence.start();

    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    await visit(R, '/verify', IPV4_TWO, `/?${TV_KEY}`).expect(200);
    await visit(R, '/verify?films', IPV4_ONE, `/?${FILM_KEY}`).expect(200);
    // wrong guesses: what was typed must not be kept either
    await visit(R, '/verify', '8.8.8.8', '/?a-wrong-guess-that-is-long-enough').expect(403);
    await visit(R, '/verify?codes', '8.8.8.8', '/?codes-site-secret-key-000111:000000').expect(403);
    const csrf = await adminToken(R);
    const made = await R.admin
        .post('/admin/invites/create')
        .set('authorization', ADMIN_AUTH)
        .form({ token: csrf, site: 'default', label: 'Guest', redeem: '48h', access: '24h', idle: 'default' })
        .expect(200);
    const invite = /media\.example\.com\/\?([\w-]{43})/.exec(made.text)?.[1] ?? '';
    assert.equal(invite.length, 43);
    await visit(R, '/verify', '9.9.9.9', `/?${invite}`).expect(200);
    await R.admin
        .get('/admin/')
        .set('authorization', 'Basic ' + Buffer.from('admin:not the password').toString('base64'));
    for (const ip of [IPV4_ONE, IPV4_TWO, '9.9.9.9', '7.7.7.7']) {
        traffic.record({ site: 'default', ip, bytes: 1000, up: 10 });
    }
    traffic.record({ site: 'films', ip: IPV4_ONE, bytes: 1000, up: 10 });
    R.app.persistence.flush();

    const dump = dumpDatabase(file);
    // it does hold what it should
    for (const expected of [
        IPV4_ONE,
        'Mum',
        'Guest (invite)',
        hashToken(invite),
        'failed_attempt',
        'invite_redeemed',
    ]) {
        assert.ok(dump.includes(expected), `${expected} is missing: the dump is not what it seems`);
    }
    const secrets = {
        'a key': [MUM_KEY, TV_KEY, FILM_KEY, 'codes-site-secret-key-000111'],
        'the plain hash of a key': [MUM_KEY, TV_KEY, FILM_KEY].map(hashKey),
        'a wrong guess': ['a-wrong-guess-that-is-long-enough'],
        'an invite token': [invite],
        'the one-time code secret': [TOTP_SECRET],
        'the admin password': [ADMIN_PASSWORD, 'not the password'],
        'the token of the admin forms': [csrf],
    };
    for (const [what, values] of Object.entries(secrets)) {
        for (const value of values) {
            assert.ok(!dump.includes(value), `${what} is in the database`);
            assert.ok(!dump.includes(Buffer.from(value).toString('base64')), `${what} is in the database, encoded`);
        }
    }
    // A key without a label is named in the traffic tables as the pages name
    // it: its first and last three characters, and nothing in between.
    assert.deepEqual(
        rows(file, 'SELECT DISTINCT key_label FROM traffic_day ORDER BY key_label').map((row) => row['key_label']),
        ['', 'Film night', 'Guest (invite)', 'Mum', keyHint(TV_KEY)],
    );
    assert.equal(keyHint(TV_KEY), 'dav..210');
});

// ---- traffic history ----

test('traffic is counted in memory and flushed once a minute into three resolutions', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const { R, clock, traffic } = await trafficRig(t, { file });
    R.app.persistence.start();
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    await visit(R, '/verify?films', IPV4_TWO, `/?${FILM_KEY}`).expect(200);

    traffic.record({ site: 'default', ip: IPV4_ONE, bytes: 1000, up: 10 });
    traffic.record({ site: '', ip: IPV4_ONE, bytes: 500, up: 5 });
    traffic.record({ site: 'films', ip: IPV4_TWO, bytes: 70, up: 7 });
    traffic.record({ site: 'films', ip: '8.8.8.8', bytes: 3, up: 1 }); // no entry: unattributed
    // a site that does not exist is not let into the database, however often it is named
    for (let n = 0; n < 50; n++) traffic.record({ site: `made${n}up`, ip: '8.8.8.8', bytes: 1 });
    R.app.persistence.tick();
    assert.equal(countOf(file, 'traffic_5min'), 0, 'a counter was written before the minute was over');

    // the next 5-minute bucket, in the same hour
    clock.now += 5 * MINUTE;
    traffic.record({ site: 'default', ip: IPV4_ONE, bytes: 2000, up: 20 });
    R.app.persistence.tick();
    const table = (name: string) =>
        rows(
            file,
            `SELECT bucket, site, key_label, ip, requests, bytes_down, bytes_up FROM ${name} ORDER BY bucket, site, key_label`,
        );
    assert.deepEqual(table('traffic_5min'), [
        { bucket: START, site: 'default', key_label: 'Mum', ip: IPV4_ONE, requests: 2, bytes_down: 1500, bytes_up: 15 },
        { bucket: START, site: 'films', key_label: '', ip: '', requests: 1, bytes_down: 3, bytes_up: 1 },
        {
            bucket: START,
            site: 'films',
            key_label: 'Film night',
            ip: IPV4_TWO,
            requests: 1,
            bytes_down: 70,
            bytes_up: 7,
        },
        {
            bucket: START + 5 * MINUTE,
            site: 'default',
            key_label: 'Mum',
            ip: IPV4_ONE,
            requests: 1,
            bytes_down: 2000,
            bytes_up: 20,
        },
    ]);
    const midnight = new Date(2030, 5, 15).getTime();
    for (const [name, bucket] of [
        ['traffic_hour', START],
        ['traffic_day', midnight],
    ] as const) {
        assert.deepEqual(
            table(name),
            [
                {
                    bucket,
                    site: 'default',
                    key_label: 'Mum',
                    ip: IPV4_ONE,
                    requests: 3,
                    bytes_down: 3500,
                    bytes_up: 35,
                },
                { bucket, site: 'films', key_label: '', ip: '', requests: 1, bytes_down: 3, bytes_up: 1 },
                {
                    bucket,
                    site: 'films',
                    key_label: 'Film night',
                    ip: IPV4_TWO,
                    requests: 1,
                    bytes_down: 70,
                    bytes_up: 7,
                },
            ],
            name,
        );
    }

    // a later flush adds to the rows that are there
    clock.now += 2 * MINUTE;
    traffic.record({ site: 'default', ip: IPV4_ONE, bytes: 1, up: 1 });
    R.app.persistence.flush();
    assert.equal(rows(file, 'SELECT bytes_down FROM traffic_day WHERE key_label = ?', 'Mum')[0]?.['bytes_down'], 3501);
    assert.equal(countOf(file, 'traffic_5min'), 4);
    // and what each visitor has used since it was let in
    assert.deepEqual(
        rows(file, 'SELECT requests, bytes_down, bytes_up FROM whitelist_entries WHERE ip = ?', IPV4_ONE),
        [{ requests: 4, bytes_down: 3501, bytes_up: 36 }],
    );
});

test('without traffic accounting the requests that were let through are counted', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const clock = { now: START };
    const R = await startApp(t, { policy: sites(), now: () => clock.now, stateFile: file });
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    await visit(R, '/verify', IPV4_ONE, '/').expect(200);
    await visit(R, '/verify', IPV4_TWO, '/').expect(403);
    R.app.persistence.flush();
    assert.deepEqual(rows(file, 'SELECT site, key_label, ip, requests, bytes_down, bytes_up FROM traffic_5min'), [
        { site: 'default', key_label: 'Mum', ip: IPV4_ONE, requests: 2, bytes_down: 0, bytes_up: 0 },
    ]);
});

test("the charts, the totals, data today and each visitor's numbers survive a restart", async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const clock = { now: START };
    const first = await trafficRig(t, { file, clock });
    await visit(first.R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    first.traffic.record({ site: 'default', ip: IPV4_ONE, bytes: 2_000_000, up: 30_000 });
    first.traffic.record({ site: 'default', ip: '8.8.8.8', bytes: 500, up: 5 });
    clock.now += 20 * MINUTE;
    first.traffic.record({ site: 'default', ip: IPV4_ONE, bytes: 1_000_000, up: 20_000 });
    const before = await page(first.R, '/admin/services/default');
    const keysBefore = await page(first.R, '/admin/keys');
    first.R.app.persistence.flush();

    // the restart: a new app on the same database
    const second = await trafficRig(t, { file, clock });
    const after = await page(second.R, '/admin/services/default');
    // the numbers a chart is drawn from, and when its first point starts
    const chart = (html: string, field: string) =>
        new RegExp(`data-chart="c\\|default\\|${field}"\\s+data-values="[^"]*"\\s+data-start="\\d+"`).exec(html)?.[0];
    for (const field of ['requests', 'bytes', 'up']) {
        assert.ok(chart(before, field), `no ${field} chart`);
        assert.equal(chart(after, field), chart(before, field), `the ${field} chart changed over the restart`);
    }
    assert.match(after, /Charts are kept in the state file and survive a restart/);
    for (const id of [
        `v|default|${IPV4_ONE}|requests`,
        `v|default|${IPV4_ONE}|data`,
        `v|default|${IPV4_ONE}|data-up`,
    ]) {
        assert.ok(liveValue(before, id), id);
        assert.equal(liveValue(after, id), liveValue(before, id), id);
    }
    assert.equal(liveValue(after, `v|default|${IPV4_ONE}|data`), '3.0 MB');
    assert.match(after, /\(unattributed\)/);
    const keysAfter = await page(second.R, '/admin/keys');
    for (const id of ['k|default|0|requests', 'k|default|0|data', 'k|default|0|data-up']) {
        assert.equal(liveValue(keysAfter, id), liveValue(keysBefore, id), id);
    }
    assert.equal(liveValue(keysAfter, 'k|default|0|data'), '3.0 MB');
    assert.match(keysAfter, /Totals count since the traffic history began/);
    const overview = await page(second.R, '/admin/');
    assert.equal(liveValue(overview, 's|default|data-today'), '3.0 MB');
    assert.equal(liveValue(overview, 's|default|up-today'), '50.0 kB');

    // counting goes on from there, and is not written twice
    second.traffic.record({ site: 'default', ip: IPV4_ONE, bytes: 1_000_000, up: 0 });
    second.R.app.persistence.flush();
    assert.equal(liveValue(await page(second.R, '/admin/keys'), 'k|default|0|data'), '4.0 MB');
    assert.equal(
        rows(file, 'SELECT SUM(bytes_down) AS down FROM traffic_day WHERE key_label = ?', 'Mum')[0]?.['down'],
        4_000_000,
    );

    // two days later the charts are empty again, and the totals are not
    clock.now += 2 * DAY;
    const third = await trafficRig(t, { file, clock });
    assert.equal(liveValue(await page(third.R, '/admin/'), 's|default|data-today'), '0 B');
    assert.equal(liveValue(await page(third.R, '/admin/keys'), 'k|default|0|data'), '4.0 MB');
});

test('retention: 5-minute rows are kept 7 days, hourly rows 90 days, daily rows for good', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const clock = { now: START };
    // access ends within the day, so that each day's login is a new one
    const policy = sites({ default: { keys: [TV_KEY], fixedTimeout: '2h', slidingTimeout: '1h' } });
    const R = await startApp(t, { policy, now: () => clock.now, stateFile: file });
    R.app.persistence.start();
    const persistence = R.app.persistence;
    const counts = () => ['traffic_5min', 'traffic_hour', 'traffic_day', 'activity'].map((name) => countOf(file, name));

    // one request a day for 100 days, and something in the activity feed each day
    for (let day = 0; day < 100; day++) {
        persistence.count('default', 'Mum', IPV4_ONE, 1, 100, 1);
        await visit(R, '/verify', IPV4_TWO, `/?${TV_KEY}`).expect(200);
        // the timer: a tick a minute later flushes, and one in sixty prunes
        clock.now += MINUTE;
        persistence.tick();
        clock.now += DAY - MINUTE;
        persistence.tick();
    }
    const [fine, hourly, daily, events] = counts();
    // each day's login was counted as a request of its own, in its own rows
    assert.equal(fine, 2 * (KEEP_5MIN_MS / DAY), 'only the last 7 days of 5-minute rows');
    assert.equal(hourly, 2 * (KEEP_HOUR_MS / DAY), 'only the last 90 days of hourly rows');
    assert.equal(daily, 200, 'every day is kept');
    assert.equal(events, KEEP_ACTIVITY_MS / DAY, 'only the last 90 days of events');
    const oldest = (table: string, column = 'bucket') =>
        Number(queryDatabase(file, `SELECT MIN(${column}) AS oldest FROM ${table}`)[0]?.['oldest']);
    assert.ok(oldest('traffic_5min') >= clock.now - KEEP_5MIN_MS);
    assert.ok(oldest('traffic_hour') >= clock.now - KEEP_HOUR_MS);
    assert.ok(oldest('activity', 'at') >= clock.now - KEEP_ACTIVITY_MS);
    assert.equal(oldest('traffic_day'), new Date(2030, 5, 15).getTime());
    // the Status page says how far back the history goes
    assert.match(await page(R, '/admin/status'), /<dt>Oldest traffic data<\/dt><dd>2030-06-15<\/dd>/);
    assert.match(await page(R, '/admin/status'), /traffic_day 200/);
});

// ---- the activity feed ----

test("the activity feed survives a restart, with its repeats counted and the keys' last use", async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const clock = { now: START };
    const first = await startApp(t, { policy: sites(), now: () => clock.now, stateFile: file });
    first.app.persistence.start();
    await visit(first, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    first.app.persistence.tick();
    for (let n = 0; n < 3; n++) {
        await visit(first, '/verify', '8.8.8.8', '/?a-wrong-guess-that-is-long-enough').expect(403);
        clock.now += 1000;
        // written while the repeats are still being counted on it
        first.app.persistence.tick();
    }
    await visit(first, '/verify', IPV4_ONE, '/?LOGOUT').expect(403);
    first.app.persistence.tick();
    assert.deepEqual(rows(file, 'SELECT kind, site, ip, label, count FROM activity ORDER BY id'), [
        { kind: 'login', site: 'default', ip: IPV4_ONE, label: 'Mum', count: 1 },
        { kind: 'failed_attempt', site: 'default', ip: '8.8.8.8', label: null, count: 3 },
        { kind: 'logout', site: 'default', ip: IPV4_ONE, label: 'Mum', count: 1 },
    ]);
    const feed = (html: string) => [...html.matchAll(/<li class="sev-[^]*?<\/li>/g)].map((match) => match[0]);
    const before = feed(await page(first, '/admin/activity'));
    assert.equal(before.length, 3);

    clock.now += HOUR;
    const second = await startApp(t, { policy: sites(), now: () => clock.now, stateFile: file });
    const activity = await page(second, '/admin/activity');
    const after = feed(activity);
    assert.equal(after.length, 3);
    assert.match(after[0] ?? '', /logged out/);
    assert.match(after[1] ?? '', /\(3 times\)/);
    assert.match(after[2] ?? '', /<strong>Mum<\/strong> logged in on default from 1\.2\.3\.4/);
    assert.match(activity, /the state file keeps them for 90 days/);
    // "last used" on the Keys page comes from the feed
    assert.notEqual(liveValue(await page(second, '/admin/keys'), 'k|default|0|last'), 'not since start');
    assert.equal(liveValue(await page(second, '/admin/keys'), 'k|default|1|last'), 'not since start');

    // new events follow the old ones, and are not written twice
    await visit(second, '/verify', IPV4_TWO, `/?${TV_KEY}`).expect(200);
    second.app.persistence.flush();
    assert.equal(countOf(file, 'activity'), 4);
    assert.equal(feed(await page(second, '/admin/activity')).length, 4);
});

test('the kinds of device seen behind an address survive a restart', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const first = await startApp(t, { policy: sites(), stateFile: file });
    await visit(first, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    await visit(first, '/verify', IPV4_ONE, '/')
        .set('user-agent', 'Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0)')
        .expect(200);
    first.app.persistence.flush();
    assert.notEqual(rows(file, 'SELECT devices FROM whitelist_entries')[0]?.['devices'], 0);
    const second = await startApp(t, { policy: sites(), stateFile: file });
    assert.match(await page(second, '/admin/'), /television/);
});

// ---- without STATE_FILE ----

test('without STATE_FILE the same code runs on a database in memory, and nothing reaches the disk', async (t) => {
    const dir = tempDir(t);
    const cwd = process.cwd();
    const before = fs.readdirSync(cwd).sort();
    const R = await startApp(t, { policy: sites() });
    R.app.persistence.start();
    assert.equal(R.app.persistence.file, undefined);
    assert.equal(R.app.persistence.persistent, false);
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    await visit(R, '/verify', IPV4_ONE, '/').expect(200);
    R.app.persistence.flush();
    const status = R.app.persistence.status();
    assert.equal(status.schemaVersion, SCHEMA_VERSION);
    assert.equal(status.tables.find((table) => table.name === 'whitelist_entries')?.rows, 1);
    assert.equal(status.tables.find((table) => table.name === 'traffic_5min')?.rows, 1);
    assert.equal(status.tables.find((table) => table.name === 'activity')?.rows, 1);
    assert.ok((status.size ?? 0) > 0);

    const html = await page(R, '/admin/status');
    assert.match(html, /Off: whitelists and invites are kept in memory only/);
    assert.match(html, /<dt>Path<\/dt><dd><span class="muted">in memory<\/span><\/dd>/);
    assert.match(
        await page(R, '/admin/services/default'),
        /Charts are kept in memory and start again when Nginx Pinhole restarts/,
    );
    assert.match(await page(R, '/admin/activity'), /kept in memory only/);

    // a new app is a restart: nothing is left
    const second = await startApp(t, { policy: sites() });
    await visit(second, '/verify', IPV4_ONE, '/').expect(403);
    assert.deepEqual(fs.readdirSync(cwd).sort(), before, 'a file appeared in the working directory');
    assert.deepEqual(fs.readdirSync(dir), []);
});

test('the header modes keep their whitelists in the database too', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const first = await startApp(t, { policy: LEGACY_HEADERS, stateFile: file });
    await headerLogin(first, IPV4_ONE).expect(200);
    first.app.persistence.flush();
    // the plain /verify whitelist has the empty name here
    assert.deepEqual(rows(file, 'SELECT site, ip FROM whitelist_entries'), [{ site: '', ip: IPV4_ONE }]);
    assert.ok(!dumpDatabase(file).includes('GoodKey1'));
    const second = await startApp(t, { policy: LEGACY_HEADERS, stateFile: file });
    await second.get('/verify').set('x-nipw-key', ['GoodKey1']).set('x-forwarded-for', IPV4_ONE).expect(200);
});

// ---- the Status page and "Reset traffic data" ----

test('status: the page shows the database, its size, its rows and when it was written', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const { R, clock, traffic } = await trafficRig(t, { file });
    R.app.persistence.start();
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    traffic.record({ site: 'default', ip: IPV4_ONE, bytes: 1000, up: 10 });
    clock.now += MINUTE;
    R.app.persistence.tick();
    clock.now += 30 * 1000;
    const html = await page(R, '/admin/status');
    const section = /<section class="card" aria-labelledby="state-title">[^]*?<\/section>/.exec(html)?.[0] ?? '';
    assert.match(section, /<h2 id="state-title">State file<\/h2>/);
    assert.ok(section.includes(`<dt>Path</dt><dd><code>${file}</code></dd>`));
    assert.ok(section.includes(`<dt>Schema version</dt><dd>${SCHEMA_VERSION}</dd>`));
    const flushed = new Date(START + MINUTE).toISOString().replace('.', '\\.');
    assert.match(section, new RegExp(`<dt>Last successful write</dt><dd><time datetime="${flushed}"`));
    assert.match(section, new RegExp(`<dt>Last traffic flush</dt><dd><time datetime="${flushed}"`));
    assert.match(section, /<dt>Size<\/dt><dd>[\d.]+ kB<\/dd>/);
    assert.match(
        section,
        /<dt>Rows per table<\/dt><dd><code>whitelist_entries 1, invites 0, traffic_5min 1, traffic_hour 1, traffic_day 1, activity 1, admin_preferences 0<\/code><\/dd>/,
    );
    assert.match(section, /<dt>Oldest traffic data<\/dt><dd>2030-06-15<\/dd>/);
    assert.match(section, /<form method="post" action="\/admin\/status\/reset-traffic">/);
    assert.ok(!section.includes('data-confirm'), 'the reset must not depend on a script dialog');
    assert.ok(!section.includes('Off:'));
});

for (const persistent of [true, false]) {
    test(`reset traffic data: asks once more, then deletes the traffic and nothing else (${persistent ? 'with' : 'without'} STATE_FILE)`, async (t) => {
        const file = persistent ? path.join(tempDir(t), 'state.db') : undefined;
        const { R, clock, traffic } = await trafficRig(t, file === undefined ? {} : { file });
        R.app.persistence.start();
        await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
        await visit(R, '/verify?films', IPV4_TWO, `/?${FILM_KEY}`).expect(200);
        const token = await adminToken(R);
        await R.admin
            .post('/admin/invites/create')
            .set('authorization', ADMIN_AUTH)
            .form({ token, site: 'default', label: 'Guest', redeem: '48h', access: '24h', idle: 'default' })
            .expect(200);
        traffic.record({ site: 'default', ip: IPV4_ONE, bytes: 5_000_000, up: 1000 });
        traffic.record({ site: 'films', ip: IPV4_TWO, bytes: 7_000_000, up: 2000 });
        traffic.record({ site: 'films', ip: '8.8.8.8', bytes: 9, up: 9 });
        clock.now += MINUTE;
        R.app.persistence.tick();
        // counted but not yet flushed when the button is pressed
        traffic.record({ site: 'default', ip: IPV4_ONE, bytes: 1_000_000, up: 0 });
        const trafficRows = () => R.app.persistence.status().tables.filter((table) => table.name.startsWith('traffic'));
        assert.deepEqual(
            trafficRows().map((table) => table.rows),
            [3, 3, 3],
        );
        assert.equal(liveValue(await page(R, '/admin/keys'), 'k|default|0|data'), '6.0 MB');

        const post = (where: string) => R.admin.post(where).set('authorization', ADMIN_AUTH);
        const untouched = () => {
            assert.deepEqual(
                trafficRows().map((table) => table.rows),
                [3, 3, 3],
                'traffic was deleted',
            );
        };
        // both steps are POST only, need the password and need the token
        for (const where of ['/admin/status/reset-traffic', '/admin/status/reset-traffic/confirm']) {
            await R.admin.get(where).set('authorization', ADMIN_AUTH).expect(405);
            await R.admin.post(where).form({ token }).expect(401);
            await post(where).form({}).expect(403, 'BAD TOKEN');
            await post(where)
                .form({ token: 'x'.repeat(token.length) })
                .expect(403, 'BAD TOKEN');
            await post(`${where}?token=${token}`).expect(403, 'BAD TOKEN');
            // the verify port has no such page, and takes no POST at all
            await R.post(where).form({ token }).expect(405);
            untouched();
        }

        // the first press only asks
        const ask = await post('/admin/status/reset-traffic').form({ token }).expect(200);
        assert.match(ask.text, /<h1><span class="h1-text">Reset traffic data\?<\/span><\/h1>/);
        assert.match(ask.text, /This deletes all traffic history and totals\. Who is let in and invites are kept\./);
        assert.match(ask.text, /<form method="post" action="\/admin\/status\/reset-traffic\/confirm">/);
        assert.match(ask.text, /<a class="button" href="\/admin\/status">Cancel<\/a>/);
        assert.ok(!/<(form|button)[^>]*data-confirm/.test(ask.text), 'the reset depends on a script dialog');
        untouched();

        const done = await post('/admin/status/reset-traffic/confirm').form({ token }).expect(303);
        assert.equal(done.headers.location, '/admin/status?reset=traffic#state-title');
        assert.deepEqual(
            trafficRows().map((table) => table.rows),
            [0, 0, 0],
        );
        const status = await page(R, '/admin/status?reset=traffic');
        assert.match(status, /The traffic history and totals were deleted\./);
        assert.match(status, /<dt>Oldest traffic data<\/dt><dd>none<\/dd>/);
        assert.ok(!(await page(R, '/admin/status')).includes('were deleted'));

        // the totals, the charts and each visitor's numbers start again
        const keys = await page(R, '/admin/keys');
        assert.equal(liveValue(keys, 'k|default|0|data'), '0 B');
        assert.equal(liveValue(keys, 'k|default|0|requests'), '0');
        const site = await page(R, '/admin/services/films');
        assert.equal(liveValue(site, `v|films|${IPV4_TWO}|data`), '-');
        assert.ok(!site.includes('(unattributed)'));
        assert.equal(liveValue(await page(R, '/admin/'), 's|films|data-today'), '0 B');
        // who is let in and the invites are kept
        await visit(R, '/verify', IPV4_ONE, '/').expect(200);
        await visit(R, '/verify?films', IPV4_TWO, '/').expect(200);
        assert.match(await page(R, '/admin/invites'), /Guest/);
        // and it is on record
        assert.match(
            await page(R, '/admin/activity'),
            /data-kind="traffic_reset"[^]*?The traffic history and totals were deleted from the admin pages/,
        );

        // what was waiting for the next flush went too, and counting goes on
        traffic.record({ site: 'default', ip: IPV4_ONE, bytes: 2000, up: 0 });
        R.app.persistence.flush();
        assert.equal(liveValue(await page(R, '/admin/keys'), 'k|default|0|data'), '2.0 kB');
        if (file === undefined) return;
        assert.deepEqual(rows(file, 'SELECT site, bytes_down FROM traffic_day'), [
            { site: 'default', bytes_down: 2000 },
        ]);
        assert.deepEqual(rows(file, 'SELECT site, ip FROM whitelist_entries ORDER BY site'), [
            { site: 'default', ip: IPV4_ONE },
            { site: 'films', ip: IPV4_TWO },
        ]);
        assert.equal(countOf(file, 'invites'), 1);
        assert.equal(rows(file, "SELECT COUNT(*) AS n FROM activity WHERE kind = 'traffic_reset'")[0]?.['n'], 1);
        // a restart does not bring anything back
        const again = await trafficRig(t, { file, clock });
        assert.equal(liveValue(await page(again.R, '/admin/keys'), 'k|default|0|data'), '2.0 kB');
        assert.equal(liveValue(await page(again.R, '/admin/services/films'), `v|films|${IPV4_TWO}|data`), '-');
    });
}
