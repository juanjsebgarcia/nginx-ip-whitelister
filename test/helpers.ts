// Shared test helpers. Not matched by the `*.test.ts` glob, so it is never run
// as a test file itself.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { TestContext } from 'node:test';
import type { Alerter } from '../lib/alerts.ts';
import { createApp } from '../lib/app.ts';
import type { App } from '../lib/app.ts';
import type { Locale } from '../lib/i18n.ts';
import { KeyHasher } from '../lib/keys.ts';
import type { PolicyProvider } from '../lib/policy.ts';
import type { ProxyFacts } from '../lib/snippets.ts';
import type { StatusInfo } from '../lib/status.ts';
import type { TrafficCounter } from '../lib/traffic.ts';
import { headerPolicyProvider } from '../lib/policy.ts';
import { parseInterval } from '../lib/time.ts';

export const ADMIN_PASSWORD = 'correct horse battery';
export const ADMIN_AUTH = 'Basic ' + Buffer.from(`admin:${ADMIN_PASSWORD}`).toString('base64');
export const KEY_LIST_ONE: [string, string, string] = ['GoodKey1', 'GoodKey2', 'GoodKey3'];
export const KEY_LIST_TWO: [string, string] = ['DifferentKeyA', 'DifferentKeyB'];
export const BAD_KEY = 'BadKey';
export const IPV4_ONE = '1.2.3.4';
export const IPV4_TWO = '5.6.7.8';
export const IPV4_US = '8.8.8.8';
export const TOTP_SECRET = 'JBSWY3DPEHPK3PXP';

// most tests describe the policy with plain x-nipw-* headers, as a proxy would
export const LEGACY_HEADERS = headerPolicyProvider('x-nipw-', parseInterval);

export const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
        setTimeout(resolve, ms);
    });

type HeaderValue = string | string[];

export interface Reply {
    status: number;
    headers: http.IncomingHttpHeaders;
    text: string;
}

// Low-level request. `path` is sent as is. A header given an array is sent as
// that many separate header lines (node:http does this), which the app reads
// back with req.headersDistinct. fetch() would join them with commas, so it
// must not be used to talk to the app.
export const send = ({
    port,
    method = 'GET',
    path = '/',
    headers = {},
    body,
    timeout = 5000,
}: {
    port: number;
    method?: string;
    path?: string;
    headers?: Record<string, HeaderValue>;
    body?: string;
    timeout?: number;
}) =>
    new Promise<Reply>((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', port, method, path, headers, agent: false }, (res) => {
            const chunks: Buffer[] = [];
            res.on('data', (chunk: Buffer) => chunks.push(chunk));
            res.on('end', () => {
                resolve({
                    status: res.statusCode ?? 0,
                    headers: res.headers,
                    text: Buffer.concat(chunks).toString('utf8'),
                });
            });
            res.on('error', reject);
        });
        req.setTimeout(timeout, () => {
            req.destroy();
            reject(new Error(`${method} ${path} hung for ${timeout} ms`));
        });
        req.on('error', reject);
        req.end(body);
    });

interface ClientState {
    counter: number;
}

// One request, built up with .set() and checked with .expect(). Nothing is
// sent until it is awaited.
class Call implements PromiseLike<Reply> {
    readonly client: Client;
    readonly method: string;
    readonly path: string;
    readonly headers: Record<string, HeaderValue> = {};
    readonly expectations: { status: number; body: string | undefined }[] = [];
    body: string | undefined;

    constructor(client: Client, method: string, path: string) {
        this.client = client;
        this.method = method;
        this.path = path;
    }

    // setting a header again replaces it; an array value is sent as repeated lines
    set(name: string, value: HeaderValue): this {
        this.headers[name.toLowerCase()] = value;
        return this;
    }

    // a form submission, as a browser sends it
    form(fields: Record<string, string>): this {
        this.body = new URLSearchParams(fields).toString();
        this.headers['content-type'] = 'application/x-www-form-urlencoded';
        return this;
    }

    expect(status: number, body?: string): this {
        this.expectations.push({ status, body });
        return this;
    }

    async run(): Promise<Reply> {
        const number = ++this.client.state.counter;
        const label = `request #${number} ${this.method} ${this.path}`;
        const res = await send({
            port: this.client.port,
            method: this.method,
            path: this.path,
            headers: this.headers,
            ...(this.body === undefined ? {} : { body: this.body }),
        });
        for (const { status, body } of this.expectations) {
            assert.equal(res.status, status, `${label}: expected status ${status}, got ${res.status}`);
            if (body !== undefined) {
                assert.equal(res.text, body, `${label}: unexpected body`);
            }
        }
        return res;
    }

    then<T1 = Reply, T2 = never>(
        resolve?: ((value: Reply) => T1 | PromiseLike<T1>) | null,
        reject?: ((reason: unknown) => T2 | PromiseLike<T2>) | null,
    ): Promise<T1 | T2> {
        return this.run().then(resolve, reject);
    }
}

export interface Client {
    port: number;
    state: ClientState;
    get: (path: string) => Call;
    post: (path: string) => Call;
}

// A client for one listening server. `state.counter` numbers the requests (shared
// by the verify and admin clients of one app) so that a failure message says
// which step of a sequence went wrong.
export const clientFor = (port: number, state: ClientState = { counter: 0 }): Client => {
    const client: Client = {
        port,
        state,
        get: (path) => new Call(client, 'GET', path),
        post: (path) => new Call(client, 'POST', path),
    };
    return client;
};

const listen = (server: http.Server) =>
    new Promise<number>((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', () => {
            resolve(portOf(server));
        });
    });

export const closeServer = (server: http.Server) =>
    new Promise<void>((resolve) => {
        server.close(() => {
            resolve();
        });
        server.closeAllConnections();
    });

// The port a listening server got.
export const portOf = (server: http.Server): number => {
    const address = server.address();
    assert.ok(address !== null && typeof address !== 'string', 'server is not listening on a TCP port');
    return address.port;
};

interface StartedApp extends Client {
    admin: Client;
    app: App;
    adminServer: http.Server;
}

interface StartOptions {
    logLevel?: string;
    policy?: PolicyProvider;
    alerts?: Alerter;
    traffic?: TrafficCounter;
    // the clock the app judges expiry by; tests move it instead of sleeping
    now?: () => number;
    // keeps the state database in this file, as STATE_FILE does
    stateFile?: string;
    // what the snippets of the admin pages are made from (PROXY_UPSTREAM and the ports)
    proxy?: ProxyFacts;
    // what the entry point tells the Status page
    status?: StatusInfo;
    // the language of the admin pages when a browser asks for none (ADMIN_LANGUAGE)
    language?: Locale;
}

// Starts the app, with its admin pages, on ephemeral ports and closes it when
// the test ends. Returns R, the client for the verify port; R.admin is the
// client for the admin port, and R.app is the app itself.
export async function startApp(
    t: TestContext,
    {
        logLevel = 'crit',
        policy = LEGACY_HEADERS,
        now,
        alerts,
        traffic,
        stateFile,
        status,
        proxy,
        language,
    }: StartOptions = {},
): Promise<StartedApp> {
    const app = createApp(
        logLevel,
        policy,
        ADMIN_PASSWORD,
        now,
        alerts,
        stateFile,
        traffic,
        undefined,
        status,
        proxy,
        language,
    );
    const adminApp = app.admin;
    assert.ok(adminApp, 'the app has no admin pages');
    const servers = [app.server, adminApp.server];
    t.after(() => {
        app.persistence.stop();
        return Promise.all(servers.map(closeServer));
    });
    const state = { counter: 0 };
    return {
        ...clientFor(await listen(app.server), state),
        admin: clientFor(await listen(adminApp.server), state),
        adminServer: adminApp.server,
        app,
    };
}

export const adminToken = async (R: StartedApp): Promise<string> => {
    const page = await R.admin.get('/admin/').set('authorization', ADMIN_AUTH).expect(200);
    const match = /name="token" value="([\w-]+)"/.exec(page.text);
    assert.ok(match?.[1], 'the admin page carries a delete token');
    return match[1];
};

export const login = (R: Client, ip: string) =>
    R.get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', ip);

export const visit = (R: Client, path: string, ip: string, uri: string) =>
    R.get(path).set('x-forwarded-for', ip).set('x-original-uri', uri);

// ---- the state database ----

// A directory of its own for a test's state database, removed afterwards.
export const tempDir = (t: TestContext, prefix = 'pinhole-test-'): string => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
    t.after(() => {
        fs.rmSync(dir, { recursive: true, force: true });
    });
    return dir;
};

// Runs a query on a state database through a connection of its own, as the
// `sqlite3` tool would while Nginx Pinhole runs.
export const queryDatabase = (file: string, sql: string, ...values: (string | number)[]): Record<string, unknown>[] => {
    const db = new DatabaseSync(file, { readOnly: true });
    try {
        return db.prepare(sql).all(...values);
    } finally {
        db.close();
    }
};

// Everything a state database holds, as text to search: its schema, every row
// of every table (binary values as hex and base64) and the raw bytes of its
// files, so that nothing can hide in a column that a query does not select.
export const dumpDatabase = (file: string): string => {
    const parts: string[] = [];
    const db = new DatabaseSync(file, { readOnly: true });
    try {
        for (const item of db.prepare('SELECT name, type, sql FROM sqlite_schema').all()) {
            parts.push(JSON.stringify(item));
            if (item['type'] !== 'table') continue;
            for (const row of db.prepare(`SELECT * FROM "${String(item['name'])}"`).all()) {
                parts.push(
                    JSON.stringify(row, (_name, value: unknown) =>
                        value instanceof Uint8Array
                            ? [Buffer.from(value).toString('hex'), Buffer.from(value).toString('base64')]
                            : value,
                    ),
                );
            }
        }
    } finally {
        db.close();
    }
    for (const each of [file, `${file}-wal`, `${file}-shm`]) {
        if (fs.existsSync(each)) parts.push(fs.readFileSync(each).toString('latin1'));
    }
    return parts.join('\n');
};

// A JSON state file as an earlier version of Nginx Pinhole wrote it (see lib/state.ts), with the
// keys hashed the way that Nginx Pinhole did. `whitelists` maps a site to its addresses
// and the key each logged in with.
export const LEGACY_SALT = Buffer.alloc(16, 7);
export const legacyHash = (key: string): string => {
    const hasher = new KeyHasher();
    hasher.setSalt(LEGACY_SALT);
    return hasher.hash(key);
};
export const legacyState = (
    whitelists: Record<string, Record<string, { key: string; at: number } & Record<string, unknown>>>,
    extra: Record<string, unknown> = { version: 3, invites: [] },
): string =>
    JSON.stringify({
        savedAt: 1,
        salt: LEGACY_SALT.toString('base64'),
        whitelists: Object.fromEntries(
            Object.entries(whitelists).map(([site, entries]) => [
                site,
                Object.fromEntries(
                    Object.entries(entries).map(([ip, { key, at, ...rest }]) => [
                        ip,
                        { createdAt: at, lastModifiedAt: at, keyHash: legacyHash(key), countryCode: '', ...rest },
                    ]),
                ),
            ]),
        ),
        ...extra,
    });
