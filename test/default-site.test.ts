import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseRange } from '../lib/cidr.ts';
import { filePolicyProvider, parseConfig } from '../lib/policy.ts';
import { parseInterval } from '../lib/time.ts';
import { TrafficCounter } from '../lib/traffic.ts';
import { IPV4_ONE, IPV4_TWO, startApp, visit } from './helpers.ts';

const KEY = 'mums-secret-key-0123456789';
const KEY2 = 'daves-tv-secret-9876543210';
const CONFIG = {
    default: { keys: [{ label: 'Mum', key: KEY }, KEY2] },
    other: { keys: ['other-site-secret-1122334455'] },
};

const provider = () =>
    filePolicyProvider(parseConfig(JSON.stringify({ sites: CONFIG }), parseInterval, parseRange).sites);

const tempFile = (t: TestContext): string => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'niw-default-'));
    t.after(() => {
        fs.rmSync(dir, { recursive: true, force: true });
    });
    return path.join(dir, 'state.json');
};

test('a login through /verify admits the address on /verify?default, and the other way round', async (t) => {
    const R = await startApp(t, { policy: provider() });
    await visit(R, '/verify', IPV4_ONE, `/?${KEY}`).expect(200);
    await visit(R, '/verify?default', IPV4_ONE, '/').expect(200);
    await visit(R, '/verify?default', IPV4_TWO, `/?${KEY2}`).expect(200);
    await visit(R, '/verify', IPV4_TWO, '/').expect(200);
    // other sites are still separate
    await visit(R, '/verify?other', IPV4_ONE, '/').expect(403);
});

test('state saved by earlier versions under the empty name is loaded into "default"', async (t) => {
    const file = tempFile(t);
    const first = await startApp(t, { policy: provider(), stateFile: file });
    await visit(first, '/verify', IPV4_ONE, `/?${KEY}`).expect(200);
    first.app.persistence?.flush();
    const saved = JSON.parse(fs.readFileSync(file, 'utf8')) as { whitelists: Record<string, unknown> };
    assert.deepEqual(Object.keys(saved.whitelists), ['default']);

    // what an earlier version wrote for the plain /verify whitelist
    const old = { ...saved, whitelists: { '': saved.whitelists['default'] } };
    fs.writeFileSync(file, JSON.stringify(old));
    const second = await startApp(t, { policy: provider(), stateFile: file });
    await visit(second, '/verify', IPV4_ONE, '/').expect(200);
    await visit(second, '/verify?default', IPV4_ONE, '/').expect(200);
    await visit(second, '/verify', IPV4_TWO, '/').expect(403);
});

test('entries under "" and "default" in one file are merged', async (t) => {
    const file = tempFile(t);
    const first = await startApp(t, { policy: provider(), stateFile: file });
    await visit(first, '/verify', IPV4_ONE, `/?${KEY}`).expect(200);
    await visit(first, '/verify', IPV4_TWO, `/?${KEY2}`).expect(200);
    first.app.persistence?.flush();
    const saved = JSON.parse(fs.readFileSync(file, 'utf8')) as {
        whitelists: Record<string, Record<string, unknown>>;
    };
    const entries = saved.whitelists['default'] ?? {};
    const split = {
        ...saved,
        whitelists: { '': { [IPV4_ONE]: entries[IPV4_ONE] }, default: { [IPV4_TWO]: entries[IPV4_TWO] } },
    };
    fs.writeFileSync(file, JSON.stringify(split));
    const second = await startApp(t, { policy: provider(), stateFile: file });
    await visit(second, '/verify', IPV4_ONE, '/').expect(200);
    await visit(second, '/verify?default', IPV4_TWO, '/').expect(200);
});

test('traffic for the site "" and the site "default" lands on the same entry', async (t) => {
    const policy = provider();
    const counter = new TrafficCounter({
        now: () => 1_000_000,
        ...(policy.canonicalName ? { canonicalSite: policy.canonicalName } : {}),
    });
    const R = await startApp(t, { policy, traffic: counter });
    await visit(R, '/verify', IPV4_ONE, `/?${KEY}`).expect(200);
    counter.record({ site: '', ip: IPV4_ONE, bytes: 5 });
    counter.record({ site: 'default', ip: IPV4_ONE, bytes: 10 });
    assert.deepEqual(
        counter.labelsOf('default').map(([label, totals]) => [label, totals.bytes, totals.requests]),
        [['Mum', 15, 2]],
    );
    assert.equal(counter.unattributedOf('default'), undefined);
    assert.equal(counter.unattributedOf(''), undefined);

    // an address with no entry is unattributed, under the same name
    counter.record({ site: '', ip: IPV4_TWO, bytes: 1 });
    counter.record({ site: 'default', ip: IPV4_TWO, bytes: 2 });
    assert.equal(counter.unattributedOf('default')?.bytes, 3);
});
