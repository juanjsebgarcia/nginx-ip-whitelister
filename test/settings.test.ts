import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRange } from '../lib/cidr.ts';
import { readSettings } from '../lib/settings.ts';
import { parseInterval } from '../lib/time.ts';
import { ADMIN_PASSWORD, KEY_LIST_ONE, KEY_LIST_TWO } from './helpers.ts';

const SECRET = 'k3j9x7q2m5v8b1n4';
const CONFIG = JSON.stringify({
    services: {
        default: { keys: [KEY_LIST_ONE[0]], slidingTimeout: '30m' },
        jellyfin: { keys: KEY_LIST_TWO, keyIsolation: false, geoAllow: ['us'], ipExclude: ['192.168.0.0/16'] },
    },
});

test('settings: unsafe or incomplete environments are refused', () => {
    const read = () => CONFIG;
    const settings = (env: Record<string, string>) => readSettings(env, read, parseInterval, parseRange);
    const refused = {
        'no policy source': {},
        'two policy sources': { CONFIG_FILE: '/x', HEADER_SECRET: SECRET },
        'short header secret': { HEADER_SECRET: 'abc' },
        'uppercase header secret': { HEADER_SECRET: SECRET.toUpperCase() },
        'admin port without password': { CONFIG_FILE: '/x', ADMIN_PORT: '3001' },
        'admin password without port': { CONFIG_FILE: '/x', ADMIN_PASSWORD: ADMIN_PASSWORD },
        'short admin password': { CONFIG_FILE: '/x', ADMIN_PORT: '3001', ADMIN_PASSWORD: 'short' },
        'admin port same as port': {
            CONFIG_FILE: '/x',
            PORT: '3001',
            ADMIN_PORT: '3001',
            ADMIN_PASSWORD: ADMIN_PASSWORD,
        },
    };
    for (const [what, env] of Object.entries(refused)) {
        assert.throws(() => settings(env), Error, `accepted: ${what}`);
    }
    // the message blames the variable that is wrong
    assert.throws(
        () => settings({ CONFIG_FILE: '/x', ADMIN_PORT: 'abc' }),
        /^Error: ADMIN_PORT "abc" is not a valid port/,
    );
    assert.throws(
        () => settings({ CONFIG_FILE: '/x', ADMIN_PORT: '70000', ADMIN_PASSWORD }),
        /^Error: ADMIN_PORT "70000" is not a valid port/,
    );
    assert.throws(
        () => settings({ CONFIG_FILE: '/x', ADMIN_PASSWORD }),
        /^Error: ADMIN_PASSWORD is set but ADMIN_PORT is not/,
    );
    assert.throws(() => settings({ CONFIG_FILE: '/x', ADMIN_PORT: '3001' }), /^Error: ADMIN_PASSWORD must be at least/);
    assert.equal(settings({ CONFIG_FILE: '/x' }).admin, null, 'admin on without being asked');
    assert.equal(
        settings({ CONFIG_FILE: '/x', ADMIN_PORT: '3001', ADMIN_PASSWORD }).admin?.port,
        3001,
        'admin settings lost',
    );
    assert.equal(settings({ LEGACY_HEADERS: 'true' }).warnings.length, 1, 'legacy mode must warn');
    assert.throws(
        () =>
            readSettings(
                { CONFIG_FILE: '/x' },
                () => {
                    throw new Error('ENOENT');
                },
                parseInterval,
                parseRange,
            ),
        Error,
        'unreadable config file accepted',
    );
});
