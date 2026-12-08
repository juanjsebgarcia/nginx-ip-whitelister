import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRange } from '../lib/cidr.ts';
import { parseConfig, filePolicyProvider } from '../lib/policy.ts';
import { parseInterval } from '../lib/time.ts';
import { startApp, visit, KEY_LIST_ONE, KEY_LIST_TWO, IPV4_ONE, IPV4_TWO, IPV4_US } from './helpers.ts';

const CONFIG = JSON.stringify({
    sites: {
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
        'label without key': '{"sites":{"default":{"keys":[{"label":"Mum"}]}}}',
        'key without label': '{"sites":{"default":{"keys":[{"key":"k"}]}}}',
        'empty label': '{"sites":{"default":{"keys":[{"label":"","key":"k"}]}}}',
        'blank label': '{"sites":{"default":{"keys":[{"label":"  ","key":"k"}]}}}',
        'long label': JSON.stringify({ sites: { default: { keys: [{ label: 'x'.repeat(65), key: 'k' }] } } }),
        'control character in label': '{"sites":{"default":{"keys":[{"label":"Mu\\u0007m","key":"k"}]}}}',
        'newline in label': '{"sites":{"default":{"keys":[{"label":"Mu\\nm","key":"k"}]}}}',
        'invisible character in label': '{"sites":{"default":{"keys":[{"label":"Mu\\u200bm","key":"k"}]}}}',
        'non-string label': '{"sites":{"default":{"keys":[{"label":5,"key":"k"}]}}}',
        'duplicate label': '{"sites":{"default":{"keys":[{"label":"Mum","key":"a"},{"label":"Mum","key":"b"}]}}}',
        'duplicate label, other case':
            '{"sites":{"default":{"keys":[{"label":"Mum","key":"a"},{"label":"MUM","key":"b"}]}}}',
        'unknown property in a key': '{"sites":{"default":{"keys":[{"label":"Mum","key":"k","admin":true}]}}}',
        'labelled key with colon': '{"sites":{"default":{"keys":[{"label":"Mum","key":"a:b"}]}}}',
        'labelled key is logout': '{"sites":{"default":{"keys":[{"label":"Mum","key":"logout"}]}}}',
        'blank labelled key': '{"sites":{"default":{"keys":[{"label":"Mum","key":""}]}}}',
        'label equal to a key': '{"sites":{"default":{"keys":[{"label":"secret","key":"secret"}]}}}',
        'key of a bad type': '{"sites":{"default":{"keys":[5]}}}',
        'bad isolation': '{"sites":{"default":{"keys":["k"],"keyIsolation":"disabled"}}}',
    };
    for (const [what, text] of Object.entries(bad)) {
        assert.throws(() => parseConfig(text, parseInterval, parseRange), Error, `accepted a config with: ${what}`);
    }
    const { warnings } = parseConfig(
        '{"sites":{"default":{"keys":["short"]},"open":{"geoAllow":["GB"]}}}',
        parseInterval,
        parseRange,
    );
    assert.equal(warnings.length, 2, `expected 2 warnings, got ${warnings.length}`);
});

test('config file: labelled and plain keys can be mixed, and the same label may be reused across sites', () => {
    const { sites } = parseConfig(
        JSON.stringify({
            sites: {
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
