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
import { IPV4_ONE, IPV4_TWO, legacyState, queryDatabase, startApp, visit } from './helpers.ts';

const KEY = 'mums-secret-key-0123456789';
const KEY2 = 'daves-tv-secret-9876543210';
const CONFIG = {
    default: { keys: [{ label: 'Mum', key: KEY }, KEY2] },
    other: { keys: ['other-site-secret-1122334455'] },
};

const provider = () =>
    filePolicyProvider(parseConfig(JSON.stringify({ sites: CONFIG }), parseInterval, parseRange).sites);

const tempFile = (t: TestContext): string => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pinhole-default-'));
    t.after(() => {
        fs.rmSync(dir, { recursive: true, force: true });
    });
    return path.join(dir, 'state.json');
};

// "<site> <ip>" of every entry in the database that the JSON file was imported into
const savedEntries = (jsonFile: string): string[] =>
    queryDatabase(jsonFile.replace(/\.json$/, '.db'), 'SELECT site, ip FROM whitelist_entries ORDER BY ip').map(
        (row) => `${String(row['site'])} ${String(row['ip'])}`,
    );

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
    // what an earlier version wrote for the plain /verify whitelist
    fs.writeFileSync(file, legacyState({ '': { [IPV4_ONE]: { key: KEY, at: Date.now() } } }));
    const R = await startApp(t, { policy: provider(), stateFile: file });
    await visit(R, '/verify', IPV4_ONE, '/').expect(200);
    await visit(R, '/verify?default', IPV4_ONE, '/').expect(200);
    await visit(R, '/verify', IPV4_TWO, '/').expect(403);
    // and it is kept under "default" from then on
    R.app.persistence.flush();
    assert.deepEqual(savedEntries(file), [`default ${IPV4_ONE}`]);
});

test('entries under "" and "default" in one file are merged', async (t) => {
    const file = tempFile(t);
    const at = Date.now();
    fs.writeFileSync(
        file,
        legacyState({ '': { [IPV4_ONE]: { key: KEY, at } }, default: { [IPV4_TWO]: { key: KEY2, at } } }),
    );
    const R = await startApp(t, { policy: provider(), stateFile: file });
    await visit(R, '/verify', IPV4_ONE, '/').expect(200);
    await visit(R, '/verify?default', IPV4_TWO, '/').expect(200);
    R.app.persistence.flush();
    assert.deepEqual(savedEntries(file), [`default ${IPV4_ONE}`, `default ${IPV4_TWO}`]);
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
