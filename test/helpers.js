// Shared test helpers. Not matched by the `*.test.js` glob, so it is never run
// as a test file itself.
import http from 'node:http';
import assert from 'node:assert/strict';
import { Netmask } from 'netmask';
import appMaker from '../lib/app.js';
import { headerPolicyProvider } from '../lib/policy.js';
import { parseInterval } from '../lib/time.js';

export const LOG_LEVELS = ['debug', 'info', 'notice', 'warn', 'error', 'crit'];
export const ADMIN_PASSWORD = 'correct horse battery';
export const ADMIN_AUTH = 'Basic ' + Buffer.from(`admin:${ADMIN_PASSWORD}`).toString('base64');
export const KEY_LIST_ONE = ['GoodKey1', 'GoodKey2', 'GoodKey3'];
export const KEY_LIST_TWO = ['DifferentKeyA', 'DifferentKeyB'];
export const BAD_KEY = 'BadKey';
export const IPV4_ONE = '1.2.3.4';
export const IPV4_TWO = '5.6.7.8';
export const IPV4_US = '8.8.8.8';
export const TOTP_SECRET = 'JBSWY3DPEHPK3PXP';

export const netmaskFactory = notation => new Netmask(notation);
// most tests describe the policy with plain x-nipw-* headers, as a proxy would
export const LEGACY_HEADERS = headerPolicyProvider('x-nipw-', parseInterval);

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Low-level request; resolves to {status, headers, text}. `path` is sent as is.
// A header given an array is sent as that many separate header lines (node:http
// does this), which the app reads back with req.headersDistinct. fetch() would
// join them with commas, so it must not be used to talk to the app.
export const send = ({port, method = 'GET', path = '/', headers = {}, timeout = 5000}) =>
    new Promise((resolve, reject) => {
        const req = http.request({host: '127.0.0.1', port, method, path, headers, agent: false}, res => {
            const chunks = [];
            res.on('data', chunk => chunks.push(chunk));
            res.on('end', () => resolve({
                status: res.statusCode,
                headers: res.headers,
                text: Buffer.concat(chunks).toString('utf8'),
            }));
            res.on('error', reject);
        });
        req.setTimeout(timeout, () => {
            req.destroy();
            reject(new Error(`${method} ${path} hung for ${timeout} ms`));
        });
        req.on('error', reject);
        req.end();
    });

// One request, built up with .set() and checked with .expect(). Nothing is
// sent until it is awaited.
class Call {
    constructor(client, method, path) {
        this.client = client;
        this.method = method;
        this.path = path;
        this.headers = {};
        this.expectations = [];
    }

    // setting a header again replaces it; an array value is sent as repeated lines
    set(name, value) {
        this.headers[name.toLowerCase()] = value;
        return this;
    }

    expect(status, body) {
        this.expectations.push({status, body});
        return this;
    }

    async run() {
        const number = ++this.client.state.counter;
        const label = `request #${number} ${this.method} ${this.path}`;
        const res = await send({
            port: this.client.port,
            method: this.method,
            path: this.path,
            headers: this.headers,
        });
        for (const {status, body} of this.expectations) {
            assert.equal(res.status, status, `${label}: expected status ${status}, got ${res.status}`);
            if (body !== undefined) {
                assert.equal(res.text, body, `${label}: unexpected body`);
            }
        }
        return res;
    }

    then(resolve, reject) {
        return this.run().then(resolve, reject);
    }
}

// A client for one listening server. `state.counter` numbers the requests (shared
// by the verify and admin clients of one app) so that a failure message says
// which step of a sequence went wrong.
export const clientFor = (port, state = {counter: 0}) => {
    const client = {port, state};
    client.get = path => new Call(client, 'GET', path);
    client.post = path => new Call(client, 'POST', path);
    return client;
};

const listen = server => new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
});

export const closeServer = server => new Promise(resolve => {
    server.close(() => resolve());
    server.closeAllConnections();
});

// Starts the app on ephemeral ports and closes it when the test ends.
// Returns R, the client for the verify port; R.admin is the client for the
// admin port (null when `admin` is false), and R.app is the app itself.
export async function startApp(t, {logLevel = 'crit', policy = LEGACY_HEADERS, admin = true} = {}) {
    const app = appMaker(logLevel, LOG_LEVELS, policy, admin ? ADMIN_PASSWORD : undefined);
    const servers = [app.__server];
    if (app.admin) servers.push(app.admin.__server);
    t.after(() => Promise.all(servers.map(closeServer)));
    const state = {counter: 0};
    const R = clientFor(await listen(app.__server), state);
    R.admin = app.admin ? clientFor(await listen(app.admin.__server), state) : null;
    R.app = app;
    return R;
}

export const adminToken = async R => {
    const page = await R.admin.get('/admin/whitelist').set('authorization', ADMIN_AUTH).expect(200);
    const match = page.text.match(/token=([\w-]+)/);
    assert.ok(match, 'the admin page carries a delete token');
    return match[1];
};

export const login = (R, ip) => R
    .get('/verify')
    .set('x-nipw-key', KEY_LIST_ONE)
    .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
    .set('x-forwarded-for', ip);

export const visit = (R, path, ip, uri) => R.get(path).set('x-forwarded-for', ip).set('x-original-uri', uri);
