import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRange } from '../lib/cidr.ts';
import { filePolicyProvider, parseConfig } from '../lib/policy.ts';
import { StructLogger } from '../lib/structLogger.ts';
import { parseInterval } from '../lib/time.ts';
import { startApp, login, visit, KEY_LIST_ONE, IPV4_ONE } from './helpers.ts';

// Runs `action` and returns every line it printed with console.log.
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

test('access keys are scrubbed from the logs', async (t) => {
    const R = await startApp(t, { logLevel: 'debug' });
    const lines = await captureLogs(() => login(R, IPV4_ONE).expect(200));
    assert.notEqual(lines.length, 0, 'nothing was logged');
    assert.ok(!lines.some((line) => line.includes(KEY_LIST_ONE[0])), 'key found in log output');
});

const TWO_SITES = JSON.stringify({
    services: {
        alpha: { keys: ['alpha-key-0000000000000001'] },
        delta: { keys: ['delta-key-000000000000001'], totp: ['JBSWY3DPEHPK3PXP'] },
        beta: { keys: ['beta-key-00000000000000001', { label: 'Mum', key: 'beta-key-labelled-000000002' }] },
        gamma: { totp: ['KRSXG5CTMVRXEZLU'] },
    },
});
const twoSites = () => filePolicyProvider(parseConfig(TWO_SITES, parseInterval, parseRange).sites);

test('file mode: a key of another site, tried here, is not logged', async (t) => {
    const R = await startApp(t, { logLevel: 'debug', policy: twoSites() });
    const lines = await captureLogs(async () => {
        for (const key of ['beta-key-00000000000000001', 'beta-key-labelled-000000002']) {
            await visit(R, '/verify?alpha', IPV4_ONE, `/?${key}`).expect(403);
            // in the path too, and followed by a code
            await visit(R, '/verify?alpha', IPV4_ONE, `/${key}/x?${key}:123456`).expect(403);
        }
    });
    const text = lines.join('\n');
    assert.ok(text.includes('No keys matched'), 'the refusal was not logged');
    assert.ok(!text.includes('beta-key'), 'a key of another site is in the log output');
    assert.ok(text.includes('[REDACTED]'), 'the key was not redacted');
});

test('file mode: the provider knows every key and TOTP secret of every site, longest first', () => {
    const { secrets } = twoSites();
    assert.deepEqual(
        new Set(secrets),
        new Set([
            'alpha-key-0000000000000001',
            'delta-key-000000000000001',
            'beta-key-00000000000000001',
            'beta-key-labelled-000000002',
            'JBSWY3DPEHPK3PXP',
            'KRSXG5CTMVRXEZLU',
        ]),
    );
    const lengths = secrets.map((secret) => secret.length);
    assert.deepEqual(
        lengths,
        [...lengths].sort((a, b) => b - a),
    );
});

test('a secret that contains another secret is hidden completely', async () => {
    const lines = await captureLogs(() => {
        const logger = new StructLogger('debug', () => 'now', ['longer-secret-value', 'secret']);
        logger.addScrubString('extra');
        logger.addScrubString('extra-and-more');
        logger.queue('seen longer-secret-value and secret and extra-and-more');
        logger.info('x');
    });
    const text = lines.join('');
    assert.ok(!text.includes('value') && !text.includes('more'), 'the rest of a longer secret is visible');
});

test('the query string is never logged, only the path and a flag', async (t) => {
    const R = await startApp(t, { logLevel: 'debug' });
    const lines = await captureLogs(async () => {
        await visit(R, '/verify', IPV4_ONE, '/some/page?query-text-here%20x:123456').set('x-nipw-key', KEY_LIST_ONE);
        await visit(R, '/verify', IPV4_ONE, '/plain').set('x-nipw-key', KEY_LIST_ONE);
    });
    const metas = lines.map((line) => (JSON.parse(line) as { meta?: Record<string, unknown> }).meta ?? {});
    assert.equal(metas.find((meta) => meta['orig_path'] === '/some/page')?.['has_query'], true);
    assert.equal(metas.find((meta) => meta['orig_path'] === '/plain')?.['has_query'], false);
    assert.ok(!lines.join('\n').includes('query-text-here'), 'the query string was logged');
});

test('header mode: a key of another site, tried against these keys, is not logged', async (t) => {
    // the proxy sends this site's keys; the visitor tries a key that belongs to another site
    const R = await startApp(t, { logLevel: 'debug' });
    const otherSiteKey = 'key-of-some-other-site-0001';
    const lines = await captureLogs(async () => {
        await visit(R, '/verify', IPV4_ONE, `/?${otherSiteKey}`).set('x-nipw-key', KEY_LIST_ONE).expect(403);
        await visit(R, '/verify', IPV4_ONE, `/page?${otherSiteKey}:123456`).set('x-nipw-key', KEY_LIST_ONE).expect(403);
    });
    const text = lines.join('\n');
    assert.ok(text.includes('No keys matched'), 'the refusal was not logged');
    assert.ok(!text.includes(otherSiteKey), 'a key of another site is in the log output');
    assert.ok(!text.includes('123456'), 'a code is in the log output');
});
