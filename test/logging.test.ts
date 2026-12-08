import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, login, KEY_LIST_ONE, IPV4_ONE } from './helpers.ts';

test('access keys are scrubbed from the logs', async (t) => {
    const R = await startApp(t, { logLevel: 'debug' });
    const lines: string[] = [];
    const original = console.log;
    console.log = (line) => lines.push(String(line));
    try {
        await login(R, IPV4_ONE).expect(200);
    } finally {
        console.log = original;
    }
    assert.notEqual(lines.length, 0, 'nothing was logged');
    assert.ok(!lines.some((line) => line.includes(KEY_LIST_ONE[0])), 'key found in log output');
});
