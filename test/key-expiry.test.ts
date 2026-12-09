import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRange } from '../lib/cidr.ts';
import { filePolicyProvider, parseConfig, parseExpiry } from '../lib/policy.ts';
import { readSettings } from '../lib/settings.ts';
import { parseInterval } from '../lib/time.ts';
import { startApp, visit, ADMIN_AUTH, IPV4_ONE, IPV4_TWO } from './helpers.ts';

const TV_KEY = 'daves-tv-secret-9876543210';
const MUM_KEY = 'mums-secret-key-0123456789';
const PLAIN_KEY = 'a-plain-key-that-is-long-enough';
const HOUR = 60 * 60 * 1000;

const config = (keys: unknown[], extra: Record<string, unknown> = {}) =>
    JSON.stringify({ services: { default: { keys, fixedTimeout: '7d', slidingTimeout: '7d', ...extra } } });
const parse = (keys: unknown[]) => parseConfig(config(keys), parseInterval, parseRange);
const policyOf = (keys: unknown[]) => filePolicyProvider(parse(keys).sites);

test('expires: a date is the whole of that day, in local time', () => {
    assert.equal(parseExpiry('s', '2027-01-05'), new Date(2027, 0, 6).getTime());
    assert.equal(parseExpiry('s', '2027-12-31'), new Date(2028, 0, 1).getTime());
    assert.equal(parseExpiry('s', '2028-02-29'), new Date(2028, 2, 1).getTime(), 'a leap day');
});

test('expires: a date-time needs an explicit offset', () => {
    const at = Date.UTC(2027, 0, 5, 18, 0, 0);
    assert.equal(parseExpiry('s', '2027-01-05T18:00:00Z'), at);
    assert.equal(parseExpiry('s', '2027-01-05T18:00Z'), at);
    assert.equal(parseExpiry('s', '2027-01-05T20:00:00+02:00'), at);
    assert.equal(parseExpiry('s', '2027-01-05T13:30:00-04:30'), at);
    assert.equal(parseExpiry('s', '2027-01-05T18:00:00.250Z'), at + 250);
});

test('expires: anything else is refused', () => {
    const refused = [
        '',
        'tomorrow',
        '5 January 2027',
        '2027-1-5',
        '05/01/2027',
        '2027-02-30',
        '2027-13-01',
        '2027-00-10',
        '2027-01-05T18:00:00',
        '2027-01-05T18:00',
        '2027-01-05 18:00:00Z',
        '2027-01-05T25:00:00Z',
        '2027-01-05T18:00:00+0200',
        '2027-01-05T18:00:00+25:00',
        '2027-02-30T18:00:00Z',
        '2027-01-05T18:00:00z',
        ' 2027-01-05',
        20270105,
        null,
        true,
        {},
    ];
    for (const value of refused) {
        assert.throws(() => parseExpiry('s', value), /"expires" must be/, `${JSON.stringify(value)} was accepted`);
    }
});

test('expires: set in the config file, on labelled keys only', () => {
    const { sites } = parse([{ label: 'Mum', key: MUM_KEY, expires: '2027-01-05' }, PLAIN_KEY]);
    const keys = sites.get('default')?.accessKeys ?? [];
    assert.equal(keys[0]?.expiresAt, new Date(2027, 0, 6).getTime());
    assert.equal(keys[1]?.expiresAt, undefined, 'a plain string has no expiry');
    assert.throws(() => parse([{ label: 'Mum', key: MUM_KEY, expires: 'soon' }]), /"expires" must be/);
    assert.throws(() => parse([{ key: MUM_KEY, expires: '2027-01-05' }]), /label/);
    assert.throws(() => parse([{ label: 'Mum', key: MUM_KEY, expiry: '2027-01-05' }]), /unknown setting "expiry"/);
});

const captureLogs = async (action: () => unknown): Promise<string[]> => {
    const lines: string[] = [];
    const original = console.log;
    console.log = (line) => lines.push(String(line));
    try {
        await action();
    } finally {
        console.log = original;
    }
    return lines;
};

test('an expired key is refused, with its label logged and never the key', async (t) => {
    const clock = { now: Date.UTC(2027, 0, 5, 12) };
    const R = await startApp(t, {
        logLevel: 'warn',
        now: () => clock.now,
        policy: policyOf([{ label: 'Dave TV', key: TV_KEY, expires: '2027-01-05T18:00:00Z' }, PLAIN_KEY]),
    });
    await visit(R, '/verify', IPV4_ONE, `/?${TV_KEY}`).expect(200);
    clock.now = Date.UTC(2027, 0, 5, 18);
    const lines = await captureLogs(() => visit(R, '/verify', IPV4_TWO, `/?${TV_KEY}`).expect(403));
    const text = lines.join('\n');
    assert.ok(text.includes('"key_label":"Dave TV"'), 'the label is logged');
    assert.ok(text.includes('expired'), 'the log says the key expired');
    assert.ok(!text.includes(TV_KEY), 'the key was logged');
    await visit(R, '/verify', IPV4_TWO, `/?${PLAIN_KEY}`).expect(200);
});

test('a key that expires cuts off the IPs it let in, at that moment', async (t) => {
    const expiry = Date.UTC(2027, 0, 5, 18);
    const clock = { now: expiry - 3 * HOUR };
    const R = await startApp(t, {
        now: () => clock.now,
        policy: policyOf([{ label: 'Dave TV', key: TV_KEY, expires: '2027-01-05T18:00:00Z' }, PLAIN_KEY]),
    });
    await visit(R, '/verify', IPV4_ONE, `/?${TV_KEY}`).expect(200);
    await visit(R, '/verify', IPV4_TWO, `/?${PLAIN_KEY}`).expect(200);

    // every request refreshes the sliding timeout, so only the key can end this
    clock.now = expiry - HOUR;
    await visit(R, '/verify', IPV4_ONE, '/').expect(200);
    clock.now = expiry - 1;
    await visit(R, '/verify', IPV4_ONE, '/').expect(200);
    clock.now = expiry;
    await visit(R, '/verify', IPV4_ONE, '/').expect(403);
    await visit(R, '/verify', IPV4_ONE, '/').expect(403);
    await visit(R, '/verify', IPV4_TWO, '/').expect(200);
});

test('a date-only expiry lasts through the whole day', async (t) => {
    const clock = { now: new Date(2027, 0, 5, 9).getTime() };
    const R = await startApp(t, {
        now: () => clock.now,
        policy: policyOf([{ label: 'Mum', key: MUM_KEY, expires: '2027-01-05' }]),
    });
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    clock.now = new Date(2027, 0, 5, 23, 59, 59).getTime();
    await visit(R, '/verify', IPV4_ONE, '/').expect(200);
    await visit(R, '/verify', IPV4_TWO, `/?${MUM_KEY}`).expect(403);
    clock.now = new Date(2027, 0, 6).getTime();
    await visit(R, '/verify', IPV4_ONE, '/').expect(403);
});

test('the fixed timeout of an entry is capped at its key expiry, and the admin page says so', async (t) => {
    const clock = { now: Date.UTC(2027, 0, 5, 12) };
    const R = await startApp(t, {
        now: () => clock.now,
        policy: policyOf([{ label: '<i>Dave</i>', key: TV_KEY, expires: '2027-01-05T14:00:00Z' }, PLAIN_KEY]),
    });
    await visit(R, '/verify', IPV4_ONE, `/?${TV_KEY}`).expect(200);
    await visit(R, '/verify', IPV4_TWO, `/?${PLAIN_KEY}`).expect(200);
    // the policy's timeouts are recorded on an entry by its next request
    await visit(R, '/verify', IPV4_ONE, '/').expect(200);
    await visit(R, '/verify', IPV4_TWO, '/').expect(200);
    const page = (await R.admin.get('/admin/services/default').set('authorization', ADMIN_AUTH).expect(200)).text;
    assert.ok(page.includes('key ends in 2h'), 'the key expiry is shown');
    assert.equal(page.match(/>key ends in/g)?.length, 1, 'only the entry with an expiring key shows one');
    assert.ok(page.includes('&lt;i&gt;Dave&lt;/i&gt;') && !page.includes('<i>Dave</i>'), 'escaped');
    assert.ok(page.includes('data-live="v|default|1.2.3.4|fixed">2h<'), 'the fixed timeout shows the cap, not 7d');
    assert.ok(page.includes('data-live="v|default|5.6.7.8|fixed">7d<'), 'the plain key keeps the policy timeout');
});

test('start-up warns about expired keys and keys expiring within 7 days, by label', () => {
    const now = Date.UTC(2027, 0, 10, 12);
    const text = JSON.stringify({
        services: {
            soon: {
                keys: [
                    { label: 'Past', key: 'past-key-0000000000000001', expires: '2027-01-09' },
                    { label: 'Soon', key: 'soon-key-000000000000001', expires: '2027-01-14T12:00:00Z' },
                    { label: 'Later', key: 'later-key-00000000000001', expires: '2027-06-01' },
                    'plain-key-00000000000001',
                ],
            },
            allgone: {
                keys: [{ label: 'Old', key: 'old-key-0000000000000001', expires: '2026-01-01' }],
            },
        },
    });
    const settings = readSettings(
        { CONFIG_FILE: '/x' },
        () => text,
        parseInterval,
        parseRange,
        () => now,
    );
    const warnings = settings.warnings.join('\n');
    assert.ok(/"soon".*"Past" expired/.test(warnings), 'expired key');
    assert.ok(/"soon".*"Soon" expires in 4d/.test(warnings), 'key expiring soon');
    assert.ok(!warnings.includes('Later'), 'a key far in the future is not mentioned');
    assert.ok(/"allgone".*every key has expired/.test(warnings), 'all keys expired');
    assert.ok(!/"soon".*every key/.test(warnings), 'not every key of soon has expired');
    assert.ok(!warnings.includes('past-key') && !warnings.includes('old-key'), 'a key was put in a warning');
});

test('a site whose keys have all expired still starts and refuses logins', async (t) => {
    const R = await startApp(t, {
        policy: policyOf([{ label: 'Old', key: TV_KEY, expires: '2020-01-01' }]),
    });
    await visit(R, '/verify', IPV4_ONE, `/?${TV_KEY}`).expect(403);
    await visit(R, '/verify', IPV4_ONE, '/').expect(403);
});
