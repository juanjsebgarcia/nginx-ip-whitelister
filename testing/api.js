import appMaker from '../lib/app.js';
import readSettings from '../lib/settings.js';
import { parseConfig, filePolicyProvider, headerPolicyProvider } from '../lib/policy.js';
import { parseInterval } from '../lib/time.js';
import { Netmask } from 'netmask';
import supertest from 'supertest';
import http from 'node:http';
import { createTOTP } from 'totp-auth';

const LOG_LEVELS = ['debug', 'info', 'notice', 'warn', 'error', 'crit'];
const ADMIN_PASSWORD = 'correct horse battery';
const ADMIN_AUTH = 'Basic ' + Buffer.from(`admin:${ADMIN_PASSWORD}`).toString('base64');
const netmaskFactory = notation => new Netmask(notation);
// most tests describe the policy with plain x-nipw-* headers, as a proxy would
const LEGACY_HEADERS = headerPolicyProvider('x-nipw-', parseInterval);

// R talks to the verify app, R.admin to the admin app of the same instance
const request = (logLevel, policyProvider) => {
    const app = appMaker(logLevel || 'crit', LOG_LEVELS, policyProvider || LEGACY_HEADERS, ADMIN_PASSWORD);
    const R = supertest(app.__server);
    R.admin = supertest(app.admin.__server);
    return R;
};

async function testcase(description, tests, logLevel, policyProvider) {
    const R = request(logLevel, policyProvider);
    for (let i = 0; i < tests.length; i++) {
        const isLast = !(i < tests.length - 1);
        try {
            await tests[i](R);
            if (isLast) {
                console.log(`${description} [\x1b[1m\x1b[32mPASS\x1b[0m#${i + 1}/${tests.length}]`);
            }
        } catch (err) {
            console.log(`${description} [\x1b[1m\x1b[31mFAIL\x1b[0m@${i + 1}/${tests.length}]: ${err.message}`)
            process.exitCode = 1; // make `npm test` (and CI) fail
            break;
        }
    }
}

const KEY_LIST_ONE = ['GoodKey1', 'GoodKey2', 'GoodKey3'];
const KEY_LIST_TWO = ['DifferentKeyA', 'DifferentKeyB'];
const BAD_KEY = 'BadKey';
const IPV4_ONE = '1.2.3.4';
const IPV4_TWO = '5.6.7.8';
const IPV4_US = '8.8.8.8';
const TOTP_SECRET = 'JBSWY3DPEHPK3PXP';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const adminToken = async R => {
    const page = await R.admin.get('/admin/whitelist').set('authorization', ADMIN_AUTH).expect(200);
    return page.text.match(/token=([\w-]+)/)[1];
};
const login = (R, ip) => R
    .get('/verify')
    .set('x-nipw-key', KEY_LIST_ONE)
    .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
    .set('x-forwarded-for', ip);

await testcase("explicit approve gets 200",
[
    R => R
        .get('/approve')
        .expect(200, "APPROVED")
]);

await testcase("explicit reject gets 403",
[
    R => R
        .get('/reject')
        .expect(403, "REJECTED")
]);

await testcase("root path gets 404",
[
    R => R
        .get('/')
        .expect(404, "NOT FOUND")
]);

await testcase("random path gets 404",
[
    R => R
        .get('/' + (Math.random() + 1).toString(36).substring(7))
        .expect(404, "NOT FOUND")
]);

await testcase("POST method gets 405",
[
    R => R
        .post('/')
        .expect(405, "METHOD NOT ALLOWED")
]);

await testcase("request without any policy headers gets denied",
[
    R => R
        .get('/verify')
        .set('x-forwarded-for', IPV4_ONE)
        .expect(403)
]);

await testcase("legacy netmask-allow header denies good requests",
[
    R => R
        .get('/verify')
        .set('x-nipw-netmask-allow', '')
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-nipw-key', KEY_LIST_ONE)
        .expect(403)
]);

await testcase("legacy netmask-deny header denies good requests",
[
    R => R
        .get('/verify')
        .set('x-nipw-netmask-deny', '')
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-nipw-key', KEY_LIST_ONE)
        .expect(403)
]);

await testcase("request with good key gets allowed",
[
    R => R
        .get('/verify')
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-nipw-key', KEY_LIST_ONE)
        .expect(200)
]);

await testcase("request with bad key gets denied",
[
    R => R
        .get('/verify')
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-original-uri', `/?${BAD_KEY}`)
        .set('x-nipw-key', KEY_LIST_ONE)
        .expect(403)
]);

await testcase('same IP after good key gets allowed (whitelisted)',
[
    R => R.get('/verify')
            .set('x-forwarded-for', IPV4_ONE)
            .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
            .set('x-nipw-key', KEY_LIST_ONE)
            .expect(200),
    R => R.get('/verify')
            .set('x-forwarded-for', IPV4_ONE)
            .set('x-original-uri', '/')
            .set('x-nipw-key', KEY_LIST_ONE)
            .expect(200),
]);

await testcase("IP exclusion lets you in with a bad key",
[
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${BAD_KEY}`)
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-nipw-ip-exclude', IPV4_ONE)
        .expect(200)
]);

await testcase("IP exclusion lets you in without a key",
[
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', '/')
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-nipw-ip-exclude', IPV4_ONE)
        .expect(200)
]);

await testcase("IP exclusion lets you in with a good key",
[
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-nipw-ip-exclude', IPV4_ONE)
        .expect(200)
]);

await testcase("IP exclusion does not whitelist the IP",
[
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${BAD_KEY}`)
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-nipw-ip-exclude', IPV4_ONE)
        .expect(200),
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(403),
]);

await testcase("key isolation is on by default",
[
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200),
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_TWO)
        .expect(403),
    
]);

await testcase("key isolation disabled allows key reuse",
[
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-nipw-key-isolation', 'disabled')
        .expect(200),
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_TWO)
        .set('x-nipw-key-isolation', 'disabled')
        .expect(200),
]);

await testcase("IP whitelisted in one list doesn't allow access to another list",
[
    R => R
        .get('/verify?OneList')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200),
    R => R
        .get('/verify?OneList')
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-original-uri', '/')
        .set('x-nipw-key', KEY_LIST_ONE)
        .expect(200),
    R => R
        .get('/verify?AnotherList')
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-original-uri', '/')
        .set('x-nipw-key', KEY_LIST_ONE)
        .expect(403),
]);

await testcase("once whitelisted, IP passes config with different keys even with bad key",
[
    R => R
        .get('/verify?SameList')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200),
    R => R
        .get('/verify?SameList')
        .set('x-nipw-key', KEY_LIST_TWO)
        .set('x-original-uri', `/?${BAD_KEY}`)
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-original-uri', '/')
        .expect(200),
]);

await testcase("logout denies and removes previously allowed IP",
[
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200),
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200),
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', '/?LOGOUT')
        .set('x-forwarded-for', IPV4_ONE)
        .expect(403),
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(403),
]);

await testcase("admin IP delete removes previously allowed IP",
[
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200),
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200),
    async R => {
        const token = await adminToken(R);
        await R.admin.post(`/admin/delete?ip=${IPV4_ONE}&whitelist=&token=${token}`).set('authorization', ADMIN_AUTH).expect(303);
    },
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(403),
]);

await testcase("admin list cleanup removes previously allowed IP",
[
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200),
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200),
    async R => {
        const token = await adminToken(R);
        await R.admin.post(`/admin/delete?ip=all&whitelist=&token=${token}`).set('authorization', ADMIN_AUTH).expect(303);
    },
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(403),
]);

// ---- hardening tests ----

await testcase("missing X-Forwarded-For gets denied even with a good key",
[
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}`)
        .expect(403),
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .expect(403),
]);

await testcase("X-Forwarded-For that is not an IP gets denied",
[
    R => login(R, '<img src=x onerror=alert(1)>').expect(403),
    R => login(R, '1.2.3.4, 5.6.7.8').expect(403),
    R => login(R, 'not-an-ip').expect(403),
]);

await testcase("IPv4-mapped IPv6 is treated as the same IPv4 address",
[
    R => login(R, `::ffff:${IPV4_ONE}`).expect(200),
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200),
]);

await testcase("geo allow-list cannot be dodged with IPv6 transition addresses",
[
    R => R.get('/verify').set('x-nipw-geoip-allow', 'DE').set('x-forwarded-for', IPV4_US).expect(403),
    R => R.get('/verify').set('x-nipw-geoip-allow', 'DE').set('x-forwarded-for', `::ffff:${IPV4_US}`).expect(403),
    R => R.get('/verify').set('x-nipw-geoip-allow', 'DE').set('x-forwarded-for', '2002:808:808::1').expect(403),
    R => R.get('/verify').set('x-nipw-geoip-allow', 'DE').set('x-forwarded-for', '64:ff9b::808:808').expect(403),
    R => R.get('/verify').set('x-nipw-geoip-allow', 'DE').set('x-forwarded-for', '2001:0:808:808::1').expect(403),
    R => R.get('/verify').set('x-nipw-geoip-allow', 'US').set('x-forwarded-for', IPV4_US).expect(200),
    R => R.get('/verify').set('x-nipw-geoip-allow', 'DE').set('x-forwarded-for', '192.168.1.10').expect(200),
]);

await testcase("expired entry does not keep its key locked (key isolation)",
[
    R => login(R, IPV4_ONE).set('x-nipw-sliding-timeout', '1s').expect(200),
    R => login(R, IPV4_TWO).set('x-nipw-sliding-timeout', '1s').expect(403),
    async R => {
        await sleep(1100);
        await login(R, IPV4_TWO).set('x-nipw-sliding-timeout', '1s').expect(200);
    },
]);

await testcase("TOTP is required to log in but not on later requests",
[
    R => login(R, IPV4_ONE).set('x-nipw-totp', TOTP_SECRET).expect(403),
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-nipw-totp', TOTP_SECRET)
        .set('x-original-uri', `/?${KEY_LIST_ONE[0]}:${createTOTP(TOTP_SECRET)}`)
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200),
    R => R
        .get('/verify')
        .set('x-nipw-key', KEY_LIST_ONE)
        .set('x-nipw-totp', TOTP_SECRET)
        .set('x-original-uri', '/some/page')
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200),
]);

await testcase("repeated wrong TOTP codes lock the IP out, others unaffected",
[
    async R => {
        const real = createTOTP(TOTP_SECRET);
        const wrong = real === '000000' ? '000001' : '000000';
        const attempt = (ip, code) => R
            .get('/verify')
            .set('x-nipw-key', KEY_LIST_ONE)
            .set('x-nipw-key-isolation', 'disabled')
            .set('x-nipw-totp', TOTP_SECRET)
            .set('x-original-uri', `/?${KEY_LIST_ONE[0]}:${code}`)
            .set('x-forwarded-for', ip);
        for (let i = 0; i < 10; i++) await attempt(IPV4_ONE, wrong).expect(403);
        await attempt(IPV4_ONE, createTOTP(TOTP_SECRET)).expect(403);
        await attempt(IPV4_TWO, createTOTP(TOTP_SECRET)).expect(200);
    },
]);

await testcase("admin page escapes its output and sets a strict CSP",
[
    R => login(R, IPV4_ONE).expect(200),
    async R => {
        const page = await R.admin.get('/admin/whitelist').set('authorization', ADMIN_AUTH).expect(200);
        if (!/default-src 'none'/.test(page.headers['content-security-policy'] || '')) throw new Error('no CSP');
        if (page.text.includes(KEY_LIST_ONE[0])) throw new Error('full key shown');
        if (page.text.includes('Goo..ey1')) throw new Error('short key partly shown');
    },
]);

await testcase("admin delete refuses GET and requests without the token",
[
    R => login(R, IPV4_ONE).expect(200),
    R => R.admin.get(`/admin/delete?ip=all&whitelist=`).set('authorization', ADMIN_AUTH).expect(405),
    R => R.admin.post(`/admin/delete?ip=all&whitelist=`).set('authorization', ADMIN_AUTH).expect(403),
    R => R.admin.post(`/admin/delete?ip=all&whitelist=&token=wrong`).set('authorization', ADMIN_AUTH).expect(403),
    R => R.get('/verify').set('x-nipw-key', KEY_LIST_ONE).set('x-forwarded-for', IPV4_ONE).expect(200),
    R => R.post('/verify').set('x-nipw-key', KEY_LIST_ONE).set('x-forwarded-for', IPV4_ONE).expect(405),
]);

await testcase("access keys are scrubbed from the logs",
[
    async () => {
        const lines = [];
        const original = console.log;
        console.log = line => lines.push(String(line));
        try {
            await login(request('debug'), IPV4_ONE).expect(200);
        } finally {
            console.log = original;
        }
        if (lines.length === 0) throw new Error('nothing was logged');
        if (lines.some(line => line.includes(KEY_LIST_ONE[0]))) throw new Error('key found in log output');
    },
]);

await testcase("unparsable request gets 400 instead of hanging",
[
    async () => {
        const server = appMaker('crit', LOG_LEVELS, LEGACY_HEADERS).__server;
        await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
        try {
            const status = await new Promise((resolve, reject) => {
                const req = http.request({host: '127.0.0.1', port: server.address().port, path: '//'}, res => {
                    res.resume();
                    resolve(res.statusCode);
                });
                req.setTimeout(2000, () => { req.destroy(); reject(new Error('request hung')); });
                req.on('error', reject);
                req.end();
            });
            if (status !== 400) throw new Error(`expected 400, got ${status}`);
        } finally {
            server.close();
        }
    },
]);

// ---- geo headers ----

await testcase("country codes in headers are case-insensitive",
[
    R => R.get('/verify').set('x-forwarded-for', IPV4_US).set('x-nipw-geoip-allow', 'us').expect(200),
    R => R.get('/verify').set('x-forwarded-for', IPV4_US).set('x-nipw-geoip-allow', 'de').expect(403),
    R => R.get('/verify').set('x-forwarded-for', IPV4_US).set('x-nipw-geoip-deny', 'us').expect(403),
]);

// ---- admin pages: own port, password ----

await testcase("admin pages are not served on the verify port",
[
    R => R.get('/admin/whitelist').expect(404),
    R => R.get('/admin/whitelist').set('authorization', ADMIN_AUTH).expect(404),
    R => R.post('/admin/delete?ip=all&whitelist=').expect(405),
]);

await testcase("admin pages need the password",
[
    R => R.admin.get('/admin/whitelist').expect(401),
    R => R.admin.get('/admin/whitelist').set('authorization', 'Basic ' + Buffer.from('admin:wrong').toString('base64')).expect(401),
    R => R.admin.get('/admin/whitelist').set('authorization', 'Basic ' + Buffer.from(`root:${ADMIN_PASSWORD}`).toString('base64')).expect(401),
    R => R.admin.get('/admin/whitelist').set('authorization', ADMIN_AUTH).expect(200),
    R => R.admin.get('/').set('authorization', ADMIN_AUTH).expect(303),
    R => R.admin.get('/verify').set('authorization', ADMIN_AUTH).expect(404),
]);

await testcase("repeated wrong admin passwords get locked out",
[
    async R => {
        const wrong = 'Basic ' + Buffer.from('admin:wrong').toString('base64');
        for (let i = 0; i < 10; i++) await R.admin.get('/admin/whitelist').set('authorization', wrong).expect(401);
        await R.admin.get('/admin/whitelist').set('authorization', ADMIN_AUTH).expect(429);
    },
]);

await testcase("without an admin password there is no admin app",
[
    async () => {
        if (appMaker('crit', LOG_LEVELS, LEGACY_HEADERS).admin) throw new Error('admin app exists');
    },
]);

// ---- policy from a config file ----

const CONFIG = JSON.stringify({
    sites: {
        default: {keys: [KEY_LIST_ONE[0]], slidingTimeout: '30m'},
        jellyfin: {keys: KEY_LIST_TWO, keyIsolation: false, geoAllow: ['us'], ipExclude: ['192.168.0.0/16']},
    },
});
const FILE_POLICY = filePolicyProvider(parseConfig(CONFIG, parseInterval, netmaskFactory).sites);
const visit = (R, path, ip, uri) => R.get(path).set('x-forwarded-for', ip).set('x-original-uri', uri);

await testcase("config file: each site uses its own keys",
[
    R => visit(R, '/verify', IPV4_ONE, `/?${KEY_LIST_TWO[0]}`).expect(403),
    R => visit(R, '/verify', IPV4_ONE, `/?${KEY_LIST_ONE[0]}`).expect(200),
    R => visit(R, '/verify', IPV4_ONE, '/').expect(200),
    R => visit(R, '/verify?jellyfin', IPV4_US, `/?${KEY_LIST_ONE[0]}`).expect(403),
    R => visit(R, '/verify?jellyfin', IPV4_US, `/?${KEY_LIST_TWO[0]}`).expect(200),
], undefined, FILE_POLICY);

await testcase("config file: geo and exclusion rules apply",
[
    R => visit(R, '/verify?jellyfin', '192.168.1.5', '/').expect(200),
    R => visit(R, '/verify?jellyfin', '5.1.80.1', `/?${KEY_LIST_TWO[0]}`).expect(403),
], undefined, FILE_POLICY);

await testcase("config file: unknown or malformed site names are denied",
[
    R => visit(R, '/verify?unknown', IPV4_ONE, `/?${KEY_LIST_ONE[0]}`).expect(403),
    R => visit(R, '/verify?bad-name', IPV4_ONE, `/?${KEY_LIST_ONE[0]}`).expect(403),
    R => visit(R, '/verify?a=b', IPV4_ONE, `/?${KEY_LIST_ONE[0]}`).expect(403),
], undefined, FILE_POLICY);

await testcase("config file: headers sent by a visitor change nothing",
[
    R => visit(R, '/verify', IPV4_ONE, '/').set('x-nipw-ip-exclude', '0.0.0.0/0').expect(403),
    R => visit(R, '/verify', IPV4_ONE, '/?mine').set('x-nipw-key', 'mine').expect(403),
    R => visit(R, '/verify', IPV4_ONE, `/?${KEY_LIST_ONE[0]}`).expect(200),
    R => visit(R, '/verify', IPV4_TWO, `/?${KEY_LIST_ONE[0]}`).set('x-nipw-key-isolation', 'disabled').expect(403),
], undefined, FILE_POLICY);

await testcase("config file: mistakes are refused at load",
[
    async () => {
        const bad = {
            'not json': '{',
            'no sites': '{}',
            'empty sites': '{"sites":{}}',
            'unknown top-level': '{"sites":{"default":{"keys":["k"]}},"extra":1}',
            'unknown setting': '{"sites":{"default":{"keys":["k"],"key":"x"}}}',
            'bad site name': '{"sites":{"my-site":{"keys":["k"]}}}',
            'no rules': '{"sites":{"default":{}}}',
            'empty keys only': '{"sites":{"default":{"keys":[]}}}',
            'blank key': '{"sites":{"default":{"keys":[""]}}}',
            'key with colon': '{"sites":{"default":{"keys":["a:b"]}}}',
            'key is logout': '{"sites":{"default":{"keys":["LOGOUT"]}}}',
            'keys not a list': '{"sites":{"default":{"keys":"k"}}}',
            'bad interval': '{"sites":{"default":{"keys":["k"],"fixedTimeout":"soon"}}}',
            'numeric interval': '{"sites":{"default":{"keys":["k"],"fixedTimeout":60}}}',
            'bad country': '{"sites":{"default":{"keys":["k"],"geoAllow":["Germany"]}}}',
            'bad range': '{"sites":{"default":{"keys":["k"],"ipExclude":["everyone"]}}}',
            'bad totp': '{"sites":{"default":{"keys":["k"],"totp":["not base32!"]}}}',
            'bad isolation': '{"sites":{"default":{"keys":["k"],"keyIsolation":"disabled"}}}',
        };
        for (const [what, text] of Object.entries(bad)) {
            let accepted = true;
            try { parseConfig(text, parseInterval, netmaskFactory); } catch { accepted = false; }
            if (accepted) throw new Error(`accepted a config with: ${what}`);
        }
        const {warnings} = parseConfig('{"sites":{"default":{"keys":["short"]},"open":{"geoAllow":["GB"]}}}', parseInterval, netmaskFactory);
        if (warnings.length !== 2) throw new Error(`expected 2 warnings, got ${warnings.length}`);
    },
]);

// ---- policy from secret-prefixed headers ----

const SECRET = 'k3j9x7q2m5v8b1n4';
const SECRET_HEADERS = headerPolicyProvider(`x-nipw-${SECRET}-`, parseInterval);

await testcase("secret header prefix: only prefixed headers count",
[
    R => visit(R, '/verify', IPV4_ONE, `/?${KEY_LIST_ONE[0]}`).set(`x-nipw-${SECRET}-key`, KEY_LIST_ONE).expect(200),
    R => visit(R, '/verify', IPV4_TWO, '/').set(`x-nipw-${SECRET}-key`, KEY_LIST_ONE).set('x-nipw-ip-exclude', '0.0.0.0/0').expect(403),
    R => visit(R, '/verify', IPV4_TWO, '/?mine').set(`x-nipw-${SECRET}-key`, KEY_LIST_ONE).set('x-nipw-key', 'mine').expect(403),
    R => visit(R, '/verify', IPV4_TWO, `/?${KEY_LIST_ONE[0]}`).set('x-nipw-key', KEY_LIST_ONE).expect(403),
], undefined, SECRET_HEADERS);

// ---- settings from the environment ----

await testcase("settings: unsafe or incomplete environments are refused",
[
    async () => {
        const read = () => CONFIG;
        const settings = env => readSettings(env, read, parseInterval, netmaskFactory);
        const refused = {
            'no policy source': {},
            'two policy sources': {CONFIG_FILE: '/x', HEADER_SECRET: SECRET},
            'short header secret': {HEADER_SECRET: 'abc'},
            'uppercase header secret': {HEADER_SECRET: SECRET.toUpperCase()},
            'admin port without password': {CONFIG_FILE: '/x', ADMIN_PORT: '3001'},
            'admin password without port': {CONFIG_FILE: '/x', ADMIN_PASSWORD: ADMIN_PASSWORD},
            'short admin password': {CONFIG_FILE: '/x', ADMIN_PORT: '3001', ADMIN_PASSWORD: 'short'},
            'admin port same as port': {CONFIG_FILE: '/x', PORT: '3001', ADMIN_PORT: '3001', ADMIN_PASSWORD: ADMIN_PASSWORD},
        };
        for (const [what, env] of Object.entries(refused)) {
            let accepted = true;
            try { settings(env); } catch { accepted = false; }
            if (accepted) throw new Error(`accepted: ${what}`);
        }
        if (settings({CONFIG_FILE: '/x'}).admin !== null) throw new Error('admin on without being asked');
        if (settings({CONFIG_FILE: '/x', ADMIN_PORT: '3001', ADMIN_PASSWORD}).admin.port !== 3001) throw new Error('admin settings lost');
        if (settings({LEGACY_HEADERS: 'true'}).warnings.length !== 1) throw new Error('legacy mode must warn');
        let unreadable = false;
        try { readSettings({CONFIG_FILE: '/x'}, () => { throw new Error('ENOENT'); }, parseInterval, netmaskFactory); } catch { unreadable = true; }
        if (!unreadable) throw new Error('unreadable config file accepted');
    },
]);
