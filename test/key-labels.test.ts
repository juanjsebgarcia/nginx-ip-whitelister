import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRange } from '../lib/cidr.ts';
import { parseConfig, filePolicyProvider } from '../lib/policy.ts';
import { parseInterval } from '../lib/time.ts';
import { startApp, visit, ADMIN_AUTH, IPV4_ONE, IPV4_TWO } from './helpers.ts';

const MUM_KEY = 'mums-secret-key-0123456789';
const TV_KEY = 'daves-tv-secret-9876543210';
const PLAIN_KEY = 'a-plain-key-that-is-long-enough';
const SHORT_KEY = 'short-key';

const policy = (keys: unknown[]) =>
    filePolicyProvider(
        parseConfig(JSON.stringify({ services: { default: { keys } } }), parseInterval, parseRange).sites,
    );

const adminPage = async (R: Awaited<ReturnType<typeof startApp>>) =>
    (await R.admin.get('/admin/services/default').set('authorization', ADMIN_AUTH).expect(200)).text;

test('the admin page shows the label, escaped, and never the key', async (t) => {
    const R = await startApp(t, {
        policy: policy([{ label: '<b>Mum</b>', key: MUM_KEY }, PLAIN_KEY, SHORT_KEY]),
    });
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    await visit(R, '/verify', IPV4_TWO, `/?${PLAIN_KEY}`).expect(200);
    await visit(R, '/verify', '9.9.9.9', `/?${SHORT_KEY}`).expect(200);
    const page = await adminPage(R);
    assert.ok(page.includes('<th scope="col">Who</th>'), 'the column is called Who');
    assert.ok(page.includes('&lt;b&gt;Mum&lt;/b&gt;'), 'the label is escaped');
    assert.ok(!page.includes('<b>Mum</b>'), 'the label is not raw HTML');
    assert.ok(!page.includes(MUM_KEY) && !page.includes('mum..'), 'no part of a labelled key is shown');
    assert.ok(page.includes('a-p..ugh'), 'an unlabelled long key keeps its hint');
    assert.ok(page.includes('(hidden)'), 'an unlabelled short key stays hidden');
});

test('two IPs cannot share one labelled key, but two labelled keys work from two IPs', async (t) => {
    const R = await startApp(t, {
        policy: policy([
            { label: 'Mum', key: MUM_KEY },
            { label: "Dave's TV", key: TV_KEY },
        ]),
    });
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
    await visit(R, '/verify', IPV4_TWO, `/?${MUM_KEY}`).expect(403);
    await visit(R, '/verify', IPV4_TWO, `/?${TV_KEY}`).expect(200);
    const page = await adminPage(R);
    assert.ok(page.includes('Mum') && page.includes('Dave&#'), 'both labels are listed');
});

test('keys are matched by the key, never by the label', async (t) => {
    const R = await startApp(t, { policy: policy([{ label: 'Mum', key: MUM_KEY }]) });
    await visit(R, '/verify', IPV4_ONE, '/?Mum').expect(403);
});

test('a labelled login logs the label and not the key', async (t) => {
    const R = await startApp(t, { logLevel: 'debug', policy: policy([{ label: 'Mum', key: MUM_KEY }, PLAIN_KEY]) });
    const lines: string[] = [];
    const original = console.log;
    console.log = (line) => lines.push(String(line));
    try {
        await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).expect(200);
        await visit(R, '/verify', IPV4_TWO, `/?${PLAIN_KEY}`).expect(200);
    } finally {
        console.log = original;
    }
    const text = lines.join('\n');
    assert.ok(text.includes('"key_label":"Mum"'), 'the label is logged');
    assert.ok(text.includes('Matched key #1.'), 'an unlabelled key is still logged by number');
    assert.ok(!text.includes(MUM_KEY) && !text.includes(PLAIN_KEY), 'a key was logged');
});
