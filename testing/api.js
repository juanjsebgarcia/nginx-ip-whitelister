import appMaker from '../lib/app.js';
import supertest from 'supertest';
import http from 'node:http';
import { createTOTP } from 'totp-auth';

const request = (logLevel) => supertest(
    appMaker(
        logLevel || 'crit',
        ['debug', 'info', 'notice', 'warn', 'error', 'crit']
    ).__server
);

async function testcase(description, tests, logLevel) {
    const R = request(logLevel);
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
    const page = await R.get('/admin/whitelist').expect(200);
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

await testcase("request without any config gets allowed",
[
    R => R
        .get('/verify')
        .set('x-forwarded-for', IPV4_ONE)
        .expect(200)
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
        await R.post(`/admin/delete?ip=${IPV4_ONE}&whitelist=&token=${token}`).expect(303);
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
        await R.post(`/admin/delete?ip=all&whitelist=&token=${token}`).expect(303);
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
        const page = await R.get('/admin/whitelist').expect(200);
        if (!/default-src 'none'/.test(page.headers['content-security-policy'] || '')) throw new Error('no CSP');
        if (page.text.includes(KEY_LIST_ONE[0])) throw new Error('full key shown');
        if (page.text.includes('Goo..ey1')) throw new Error('short key partly shown');
    },
]);

await testcase("admin delete refuses GET and requests without the token",
[
    R => login(R, IPV4_ONE).expect(200),
    R => R.get(`/admin/delete?ip=all&whitelist=`).expect(405),
    R => R.post(`/admin/delete?ip=all&whitelist=`).expect(403),
    R => R.post(`/admin/delete?ip=all&whitelist=&token=wrong`).expect(403),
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
        const server = appMaker('crit', ['debug', 'info', 'notice', 'warn', 'error', 'crit']).__server;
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
