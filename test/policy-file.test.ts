import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRange } from '../lib/cidr.ts';
import { parseConfig, filePolicyProvider } from '../lib/policy.ts';
import { parseInterval } from '../lib/time.ts';
import { startApp, visit, KEY_LIST_ONE, KEY_LIST_TWO, IPV4_ONE, IPV4_TWO, IPV4_US } from './helpers.ts';

const CONFIG = JSON.stringify({
    services: {
        default: { keys: [KEY_LIST_ONE[0]], slidingTimeout: '30m' },
        jellyfin: { keys: KEY_LIST_TWO, keyIsolation: false, geoAllow: ['us'], ipExclude: ['192.168.0.0/16'] },
    },
});
const filePolicy = () => filePolicyProvider(parseConfig(CONFIG, parseInterval, parseRange).sites);

test('config file: each site uses its own keys', async (t) => {
    const R = await startApp(t, { policy: filePolicy() });
    await visit(R, '/verify', IPV4_ONE, `/?${KEY_LIST_TWO[0]}`).expect(403);
    await visit(R, '/verify', IPV4_ONE, `/?${KEY_LIST_ONE[0]}`).expect(200);
    await visit(R, '/verify', IPV4_ONE, '/').expect(200);
    await visit(R, '/verify?jellyfin', IPV4_US, `/?${KEY_LIST_ONE[0]}`).expect(403);
    await visit(R, '/verify?jellyfin', IPV4_US, `/?${KEY_LIST_TWO[0]}`).expect(200);
});

test('config file: geo and exclusion rules apply', async (t) => {
    const R = await startApp(t, { policy: filePolicy() });
    await visit(R, '/verify?jellyfin', '192.168.1.5', '/').expect(200);
    await visit(R, '/verify?jellyfin', '5.1.80.1', `/?${KEY_LIST_TWO[0]}`).expect(403);
});

test('config file: unknown or malformed site names are denied', async (t) => {
    const R = await startApp(t, { policy: filePolicy() });
    await visit(R, '/verify?unknown', IPV4_ONE, `/?${KEY_LIST_ONE[0]}`).expect(403);
    await visit(R, '/verify?bad-name', IPV4_ONE, `/?${KEY_LIST_ONE[0]}`).expect(403);
    await visit(R, '/verify?a=b', IPV4_ONE, `/?${KEY_LIST_ONE[0]}`).expect(403);
});

test('config file: headers sent by a visitor change nothing', async (t) => {
    const R = await startApp(t, { policy: filePolicy() });
    await visit(R, '/verify', IPV4_ONE, '/').set('x-nipw-ip-exclude', '0.0.0.0/0').expect(403);
    await visit(R, '/verify', IPV4_ONE, '/?mine').set('x-nipw-key', 'mine').expect(403);
    await visit(R, '/verify', IPV4_ONE, `/?${KEY_LIST_ONE[0]}`).expect(200);
    await visit(R, '/verify', IPV4_TWO, `/?${KEY_LIST_ONE[0]}`).set('x-nipw-key-isolation', 'disabled').expect(403);
});

test('config file: mistakes are refused at load', () => {
    const bad = {
        'not json': '{',
        'no services': '{}',
        'empty services': '{"services":{}}',
        'unknown top-level': '{"services":{"default":{"keys":["k"]}},"extra":1}',
        'unknown setting': '{"services":{"default":{"keys":["k"],"key":"x"}}}',
        'bad service name': '{"services":{"my-site":{"keys":["k"]}}}',
        'no rules': '{"services":{"default":{}}}',
        'empty keys only': '{"services":{"default":{"keys":[]}}}',
        'blank key': '{"services":{"default":{"keys":[""]}}}',
        'key with colon': '{"services":{"default":{"keys":["a:b"]}}}',
        'key is logout': '{"services":{"default":{"keys":["LOGOUT"]}}}',
        'keys not a list': '{"services":{"default":{"keys":"k"}}}',
        'bad interval': '{"services":{"default":{"keys":["k"],"fixedTimeout":"soon"}}}',
        'numeric interval': '{"services":{"default":{"keys":["k"],"fixedTimeout":60}}}',
        'bad country': '{"services":{"default":{"keys":["k"],"geoAllow":["Germany"]}}}',
        'bad range': '{"services":{"default":{"keys":["k"],"ipExclude":["everyone"]}}}',
        'bad totp': '{"services":{"default":{"keys":["k"],"totp":["not base32!"]}}}',
        'label without key': '{"services":{"default":{"keys":[{"label":"Mum"}]}}}',
        'key without label': '{"services":{"default":{"keys":[{"key":"k"}]}}}',
        'empty label': '{"services":{"default":{"keys":[{"label":"","key":"k"}]}}}',
        'blank label': '{"services":{"default":{"keys":[{"label":"  ","key":"k"}]}}}',
        'long label': JSON.stringify({ services: { default: { keys: [{ label: 'x'.repeat(65), key: 'k' }] } } }),
        'control character in label': '{"services":{"default":{"keys":[{"label":"Mu\\u0007m","key":"k"}]}}}',
        'newline in label': '{"services":{"default":{"keys":[{"label":"Mu\\nm","key":"k"}]}}}',
        'invisible character in label': '{"services":{"default":{"keys":[{"label":"Mu\\u200bm","key":"k"}]}}}',
        'non-string label': '{"services":{"default":{"keys":[{"label":5,"key":"k"}]}}}',
        'duplicate label': '{"services":{"default":{"keys":[{"label":"Mum","key":"a"},{"label":"Mum","key":"b"}]}}}',
        'duplicate label, other case':
            '{"services":{"default":{"keys":[{"label":"Mum","key":"a"},{"label":"MUM","key":"b"}]}}}',
        'unknown property in a key': '{"services":{"default":{"keys":[{"label":"Mum","key":"k","admin":true}]}}}',
        'labelled key with colon': '{"services":{"default":{"keys":[{"label":"Mum","key":"a:b"}]}}}',
        'labelled key is logout': '{"services":{"default":{"keys":[{"label":"Mum","key":"logout"}]}}}',
        'blank labelled key': '{"services":{"default":{"keys":[{"label":"Mum","key":""}]}}}',
        'label equal to a key': '{"services":{"default":{"keys":[{"label":"secret","key":"secret"}]}}}',
        'key of a bad type': '{"services":{"default":{"keys":[5]}}}',
        'bad isolation': '{"services":{"default":{"keys":["k"],"keyIsolation":"disabled"}}}',
    };
    for (const [what, text] of Object.entries(bad)) {
        assert.throws(() => parseConfig(text, parseInterval, parseRange), Error, `accepted a config with: ${what}`);
    }
    const { warnings } = parseConfig(
        '{"services":{"default":{"keys":["short"]},"open":{"geoAllow":["GB"]}}}',
        parseInterval,
        parseRange,
    );
    assert.equal(warnings.length, 2, `expected 2 warnings, got ${warnings.length}`);
});

test('config file: labelled and plain keys can be mixed, and the same label may be reused across sites', () => {
    const { sites } = parseConfig(
        JSON.stringify({
            services: {
                default: {
                    keys: [{ label: ' Mum ', key: 'key-one' }, 'key-two', { label: "Dave's TV", key: 'key-three' }],
                },
                other: { keys: [{ label: 'mum', key: 'key-four' }] },
            },
        }),
        parseInterval,
        parseRange,
    );
    assert.deepEqual(sites.get('default')?.accessKeys, [
        { key: 'key-one', label: 'Mum' },
        { key: 'key-two' },
        { key: 'key-three', label: "Dave's TV" },
    ]);
    assert.deepEqual(sites.get('other')?.accessKeys, [{ key: 'key-four', label: 'mum' }]);
});

// "services" is the name the documentation uses; "sites" is the older name of
// the same object and existing files keep working with it.
const SERVICES_BODY = {
    default: { keys: [{ label: 'Mum', key: KEY_LIST_ONE[0] }], slidingTimeout: '30m' },
    jellyfin: { keys: KEY_LIST_TWO, keyIsolation: false, geoAllow: ['us'], ipExclude: ['192.168.0.0/16'] },
    open: { geoAllow: ['GB'] },
};
const parse = (config: unknown) => parseConfig(JSON.stringify(config), parseInterval, parseRange);

test('config file: "services" alone is accepted', async (t) => {
    const { sites } = parse({ services: SERVICES_BODY });
    assert.deepEqual([...sites.keys()], ['default', 'jellyfin', 'open']);
    const R = await startApp(t, { policy: filePolicyProvider(sites) });
    await visit(R, '/verify', IPV4_ONE, `/?${KEY_LIST_ONE[0]}`).expect(200);
    await visit(R, '/verify?jellyfin', IPV4_US, `/?${KEY_LIST_ONE[0]}`).expect(403);
    await visit(R, '/verify?jellyfin', IPV4_US, `/?${KEY_LIST_TWO[0]}`).expect(200);
});

test('config file: "sites" alone, the older name, is still accepted', async (t) => {
    const { sites } = parse({ sites: SERVICES_BODY });
    assert.deepEqual([...sites.keys()], ['default', 'jellyfin', 'open']);
    const R = await startApp(t, { policy: filePolicyProvider(sites) });
    await visit(R, '/verify', IPV4_ONE, `/?${KEY_LIST_ONE[0]}`).expect(200);
    await visit(R, '/verify?jellyfin', IPV4_US, `/?${KEY_LIST_ONE[0]}`).expect(403);
    await visit(R, '/verify?jellyfin', IPV4_US, `/?${KEY_LIST_TWO[0]}`).expect(200);
});

test('config file: "services" and "sites" give the same policies and the same warnings', () => {
    const asServices = parse({ services: SERVICES_BODY });
    const asSites = parse({ sites: SERVICES_BODY });
    assert.deepEqual([...asSites.sites], [...asServices.sites]);
    assert.deepEqual(asSites.warnings, asServices.warnings);
    assert.ok(asServices.warnings.length > 0, 'the comparison should cover a warning');
    for (const warning of asSites.warnings) assert.match(warning, /^Service "/);
});

test('config file: "services" and "sites" together are refused, whatever they hold', () => {
    const refused = /both "services" and "sites"/;
    assert.throws(() => parse({ services: SERVICES_BODY, sites: SERVICES_BODY }), refused);
    assert.throws(() => parse({ services: SERVICES_BODY, sites: {} }), refused);
    assert.throws(() => parse({ services: {}, sites: SERVICES_BODY }), refused);
    assert.throws(() => parse({ sites: SERVICES_BODY, services: null }), refused);
});

test('config file: the mistakes of a file say "service", under either name', () => {
    for (const name of ['services', 'sites']) {
        assert.throws(() => parse({ [name]: { 'my-site': { keys: ['k'] } } }), /^Error: service name "my-site"/);
        assert.throws(() => parse({ [name]: { default: {} } }), /^Error: service "default" has no rules/);
        assert.throws(() => parse({ [name]: {} }), /defines no services/);
        assert.throws(() => parse({ [name]: [] }), /"services" object inside/);
    }
    assert.throws(() => parse({}), /"services" object inside/);
    assert.throws(() => parse({ service: SERVICES_BODY }), /unknown top-level setting "service"/);
});
