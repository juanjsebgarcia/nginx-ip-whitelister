import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { parseRange } from '../lib/cidr.ts';
import { MIGRATIONS, SCHEMA_VERSION, openDatabase, schemaVersionOf } from '../lib/db.ts';
import { filePolicyProvider, parseConfig } from '../lib/policy.ts';
import { readPreference } from '../lib/preferences.ts';
import type { Preferences } from '../lib/preferences.ts';
import { parseInterval } from '../lib/time.ts';
import { TrafficCounter } from '../lib/traffic.ts';
import { ADMIN_AUTH, IPV4_ONE, adminToken, queryDatabase, startApp, tempDir, visit } from './helpers.ts';

// What the admin chose for the admin pages (the theme, the language and the
// Live switch) is kept in the state database when there is one, for every
// browser; without one the cookies and the browser remember, as before. With
// one, the cookies of the time before it are taken over once and then count
// for nothing.

const KEY = 'mums-secret-key-0123456789';
const policy = () =>
    filePolicyProvider(
        parseConfig(
            JSON.stringify({ services: { default: { keys: [{ label: 'Mum', key: KEY }], fixedTimeout: '7d' } } }),
            parseInterval,
            parseRange,
        ).sites,
    );

type Started = Awaited<ReturnType<typeof startApp>>;
const start = (t: TestContext, file?: string, extra: Parameters<typeof startApp>[1] = {}) =>
    startApp(t, { policy: policy(), ...(file === undefined ? {} : { stateFile: file }), ...extra });
const get = (R: Started, where: string, headers: Record<string, string> = {}) => {
    let call = R.admin.get(where).set('authorization', ADMIN_AUTH);
    for (const [name, value] of Object.entries(headers)) call = call.set(name, value);
    return call;
};
const post = (R: Started, where: string, fields: Record<string, string>) =>
    R.admin.post(where).set('authorization', ADMIN_AUTH).form(fields);
const themeOf = (html: string): string => /<html lang="[^"]+" data-theme="([^"]+)"/.exec(html)?.[1] ?? 'auto';
const langOf = (html: string): string => /<html lang="([^"]+)"/.exec(html)?.[1] ?? '';
const switchOf = (html: string): string => /<input type="checkbox" data-live-toggle[^>]*>/.exec(html)?.[0] ?? '';
const saved = (file: string) =>
    queryDatabase(file, 'SELECT name, value FROM admin_preferences ORDER BY name').map((row) => ({ ...row }));
const stateSection = (html: string): string =>
    /<section class="card" aria-labelledby="state-title">[^]*?<\/section>/.exec(html)?.[0] ?? '';

test('schema: a database of the version before gains the table of preferences and keeps everything else', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const before = MIGRATIONS.length - 1;
    assert.equal(SCHEMA_VERSION, 2, 'this test is about the step from version 1 to version 2');
    const old = openDatabase(file, () => 1000, MIGRATIONS.slice(0, before));
    assert.equal(schemaVersionOf(old), before);
    assert.equal(
        old.prepare("SELECT COUNT(*) AS n FROM sqlite_schema WHERE name = 'admin_preferences'").get()?.['n'],
        0,
    );
    old.prepare("INSERT INTO meta (name, value) VALUES ('kept', 'yes')").run();
    old.prepare(
        "INSERT INTO activity (at, kind, severity, site, ip, label) VALUES (900, 'login', 'info', 'default', '1.2.3.4', 'Mum')",
    ).run();
    old.close();

    const R = await start(t, file, { now: () => 2000 });
    R.app.persistence.start();
    assert.deepEqual(
        queryDatabase(file, 'SELECT version, applied_at FROM schema_version ORDER BY version').map((row) => ({
            ...row,
        })),
        [
            { version: 1, applied_at: 1000 },
            { version: 2, applied_at: 2000 },
        ],
    );
    assert.deepEqual(
        queryDatabase(
            file,
            'SELECT name, type, "notnull" AS required, pk FROM pragma_table_info(\'admin_preferences\')',
        ).map((row) => ({ ...row })),
        [
            { name: 'name', type: 'TEXT', required: 1, pk: 1 },
            { name: 'value', type: 'TEXT', required: 1, pk: 0 },
            { name: 'updated_at', type: 'INTEGER', required: 1, pk: 0 },
        ],
    );
    assert.deepEqual(saved(file), []);
    assert.equal(queryDatabase(file, "SELECT value FROM meta WHERE name = 'kept'")[0]?.['value'], 'yes');
    assert.equal(queryDatabase(file, 'SELECT COUNT(*) AS n FROM activity')[0]?.['n'], 1);
    assert.match((await get(R, '/admin/activity').expect(200)).text, /logged in on default/);
    // nothing was chosen, so everything is as it would be without the table
    const page = (await get(R, '/admin/').expect(200)).text;
    assert.equal(themeOf(page), 'auto');
    assert.equal(langOf(page), 'en-GB');
});

test('with STATE_FILE the theme, the language and Live are kept in the database, for every browser and across a restart', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const clock = { now: 5000 };
    const R = await start(t, file, { now: () => clock.now });
    R.app.persistence.start();
    const token = await adminToken(R);

    // nothing chosen yet: the default theme and the browser's language
    assert.equal(themeOf((await get(R, '/admin/').expect(200)).text), 'auto');
    assert.equal(langOf((await get(R, '/admin/', { 'accept-language': 'fr' }).expect(200)).text), 'fr');
    const fresh = switchOf((await get(R, '/admin/').expect(200)).text);
    assert.ok(fresh.includes('data-live-route="/admin/live"') && fresh.includes('data-live-stored=""'), fresh);
    assert.ok(fresh.includes(`data-token="${token}"`) && !fresh.includes('checked'), fresh);
    const unset = stateSection((await get(R, '/admin/status').expect(200)).text);
    assert.match(unset, /<dt>Remembered choices<\/dt><dd><span data-preference="theme">Theme: not chosen<\/span>/);
    assert.ok(unset.includes('Language: not chosen') && unset.includes('Live: not chosen'));

    // the theme: the form as before, the cookie as before, and the database
    const themed = await post(R, '/admin/theme', { token, theme: 'dark', next: '/admin/keys' }).expect(303);
    assert.equal(themed.headers.location, '/admin/keys');
    assert.ok(String(themed.headers['set-cookie']).startsWith('admin_theme=dark;'));
    assert.equal(themeOf((await get(R, '/admin/').expect(200)).text), 'dark', 'a browser without the cookie');
    assert.equal(
        themeOf((await get(R, '/admin/', { cookie: 'admin_theme=router' }).expect(200)).text),
        'dark',
        'a cookie counts for nothing',
    );
    assert.equal(
        langOf((await get(R, '/admin/', { cookie: 'admin_lang=ja' }).expect(200)).text),
        'en-GB',
        'a theme was chosen here, so no cookie of before is taken over any more',
    );
    assert.deepEqual(R.app.persistence.preferences, { theme: 'dark' });
    // written with the next write, not while the request is answered
    assert.deepEqual(saved(file), []);
    clock.now += 1000;
    R.app.persistence.tick();
    assert.deepEqual(saved(file), [{ name: 'theme', value: 'dark' }]);
    assert.equal(
        queryDatabase(file, "SELECT updated_at FROM admin_preferences WHERE name = 'theme'")[0]?.['updated_at'],
        6000,
    );

    // Live: a POST from the script, with the token, answered without a page
    const live = await post(R, '/admin/live', { token, live: 'on' }).expect(204);
    assert.equal(live.text, '');
    const on = switchOf((await get(R, '/admin/services/default').expect(200)).text);
    assert.ok(on.includes('data-live-stored="on"') && on.endsWith(' checked>'), on);
    const status = stateSection((await get(R, '/admin/status').expect(200)).text);
    assert.ok(status.includes('<span data-preference="theme">Theme: Dark</span>'), status);
    assert.ok(
        status.includes('<span data-preference="language">Language: not chosen (follows the browser)</span>'),
        status,
    );
    assert.ok(status.includes('<span data-preference="live">Live: on</span>'));

    // the language
    const spoken = await post(R, '/admin/language', { token, language: 'de' }).expect(303);
    assert.ok(String(spoken.headers['set-cookie']).startsWith('admin_lang=de;'));
    assert.equal(langOf((await get(R, '/admin/', { 'accept-language': 'fr' }).expect(200)).text), 'de');
    assert.equal(langOf((await get(R, '/admin/', { cookie: 'admin_lang=ja' }).expect(200)).text), 'de');
    assert.ok(
        stateSection((await get(R, '/admin/status').expect(200)).text).includes(
            '<span data-preference="language">Sprache: Deutsch</span>',
        ),
    );
    await post(R, '/admin/live', { token, live: 'off' }).expect(204);
    const off = switchOf((await get(R, '/admin/').expect(200)).text);
    assert.ok(off.includes('data-live-stored="off"') && !off.includes('checked'), off);
    await post(R, '/admin/live', { token, live: 'on' }).expect(204);
    R.app.persistence.flush();
    assert.deepEqual(saved(file), [
        { name: 'language', value: 'de' },
        { name: 'live', value: 'on' },
        { name: 'theme', value: 'dark' },
    ]);
    // every value is one of the few words it may be: nothing of the request is kept
    for (const row of queryDatabase(file, 'SELECT * FROM admin_preferences'))
        assert.ok(!JSON.stringify(row).includes(token));

    // a restart, and a browser that has never been here
    R.app.persistence.stop();
    const again = await start(t, file);
    const page = (await get(again, '/admin/', { 'accept-language': 'fr' }).expect(200)).text;
    assert.equal(themeOf(page), 'dark');
    assert.equal(langOf(page), 'de');
    assert.ok(switchOf(page).includes('data-live-stored="on"'));
    assert.deepEqual(again.app.persistence.preferences, { theme: 'dark', language: 'de', live: true });
});

const languageMenuOf = (html: string): string =>
    /<details class="menu language" data-menu>[^]*?<\/details>/.exec(html)?.[0] ?? '';
const AUTOMATIC_MARKED = 'name="language" value="auto" aria-current="true">';
const adoptedAt = (file: string): unknown =>
    queryDatabase(file, "SELECT value FROM meta WHERE name = 'preferences_adopted'")[0]?.['value'];

test('with STATE_FILE the cookies of before are taken over once, and then the database alone counts', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const clock = { now: 5000 };
    const R = await start(t, file, { now: () => clock.now });
    R.app.persistence.start();
    // requests without a cookie, and with cookies that name nothing we know, leave the chance open
    const token = await adminToken(R);
    await get(R, '/admin/', { cookie: 'admin_theme=paper; admin_lang=xx; other=1' }).expect(200);
    assert.equal(R.app.persistence.preferencesAdopted, false);
    // nor is it for anybody who has not signed in
    await R.admin.get('/admin/').set('cookie', 'admin_theme=router').expect(401);
    assert.deepEqual(R.app.persistence.preferences, {});

    // the browser of before arrives: its theme and its language become the stored ones, in that very page
    const first = await get(R, '/admin/', {
        'accept-language': 'fr',
        cookie: 'admin_theme=router; admin_lang=ja',
    }).expect(200);
    assert.equal(themeOf(first.text), 'router');
    assert.equal(langOf(first.text), 'ja');
    assert.equal(first.headers['set-cookie'], undefined);
    assert.deepEqual(R.app.persistence.preferences, { theme: 'router', language: 'ja' });
    assert.equal(R.app.persistence.preferencesAdopted, true);
    // every browser sees them, and the Status page says so
    const other = (await get(R, '/admin/status', { 'accept-language': 'fr' }).expect(200)).text;
    assert.equal(themeOf(other), 'router');
    assert.equal(langOf(other), 'ja');
    assert.ok(
        stateSection(other).includes('<span data-preference="language">言語：日本語</span>'),
        stateSection(other),
    );
    assert.ok(!stateSection(other).includes('data-preference="theme">テーマ：未選択'));
    clock.now += 1000;
    R.app.persistence.tick();
    assert.deepEqual(saved(file), [
        { name: 'language', value: 'ja' },
        { name: 'theme', value: 'router' },
    ]);
    assert.equal(adoptedAt(file), 6000);

    // once: another browser's cookies change nothing now
    const late = (await get(R, '/admin/', { cookie: 'admin_theme=console; admin_lang=de' }).expect(200)).text;
    assert.equal(themeOf(late), 'router');
    assert.equal(langOf(late), 'ja');
    // "Automatic" in one browser is not undone by the cookie another still holds
    await post(R, '/admin/language', { token, language: 'auto' }).expect(303);
    const after = (await get(R, '/admin/', { 'accept-language': 'fr', cookie: 'admin_lang=ja' }).expect(200)).text;
    assert.equal(langOf(after), 'fr');
    assert.ok(languageMenuOf(after).includes(AUTOMATIC_MARKED));

    // and not after a restart either: the database remembers that it was done
    R.app.persistence.flush();
    R.app.persistence.stop();
    const again = await start(t, file);
    assert.equal(again.app.persistence.preferencesAdopted, true);
    const page = (await get(again, '/admin/', { 'accept-language': 'it', cookie: 'admin_lang=de' }).expect(200)).text;
    assert.equal(langOf(page), 'it');
    assert.equal(themeOf(page), 'router');
});

test('with STATE_FILE a cookie is taken over only where nothing is chosen, and a choice made first ends the chance', async (t) => {
    // a stored theme stays; the language, never chosen, is taken from the cookie
    const kept = path.join(tempDir(t), 'state.db');
    openDatabase(kept, () => 1000).close();
    const db = new DatabaseSync(kept);
    db.prepare("INSERT INTO admin_preferences (name, value, updated_at) VALUES ('theme', 'dark', 1000)").run();
    db.close();
    const R = await start(t, kept);
    const page = (await get(R, '/admin/', { cookie: 'admin_theme=router; admin_lang=ko' }).expect(200)).text;
    assert.equal(themeOf(page), 'dark');
    assert.equal(langOf(page), 'ko');
    assert.deepEqual(R.app.persistence.preferences, { theme: 'dark', language: 'ko' });

    // "Automatic" chosen before any cookie was seen: the cookie that comes later is not taken over
    const fresh = path.join(tempDir(t), 'state.db');
    const S = await start(t, fresh);
    await post(S, '/admin/language', { token: await adminToken(S), language: 'auto' }).expect(303);
    assert.equal(S.app.persistence.preferencesAdopted, true);
    const later = (
        await get(S, '/admin/', { 'accept-language': 'fr', cookie: 'admin_theme=router; admin_lang=de' }).expect(200)
    ).text;
    assert.equal(langOf(later), 'fr');
    assert.equal(themeOf(later), 'auto');
    assert.deepEqual(S.app.persistence.preferences, {});
    S.app.persistence.flush();
    assert.equal(typeof adoptedAt(fresh), 'number');
    // the Live switch is not a choice of theme or language, and ends nothing
    const third = path.join(tempDir(t), 'state.db');
    const T = await start(t, third);
    await post(T, '/admin/live', { token: await adminToken(T), live: 'on' }).expect(204);
    assert.equal(T.app.persistence.preferencesAdopted, false);
});

test('choices are checked when they are made: unknown values, a missing token and other methods change nothing', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const R = await start(t, file);
    const token = await adminToken(R);
    await post(R, '/admin/theme', { token, theme: 'paper' }).expect(403);
    await post(R, '/admin/language', { token, language: 'xx' }).expect(403);
    for (const live of ['maybe', '', '1', 'ON']) await post(R, '/admin/live', { token, live }).expect(403);
    await post(R, '/admin/live', { live: 'on' }).expect(403);
    await post(R, '/admin/live', { token: 'x'.repeat(token.length), live: 'on' }).expect(403);
    await R.admin.post('/admin/live').form({ token, live: 'on' }).expect(401);
    await get(R, '/admin/live').expect(405);
    await R.post('/admin/live').form({ token, live: 'on' }).expect(405);
    R.app.persistence.flush();
    assert.deepEqual(R.app.persistence.preferences, {});
    assert.deepEqual(saved(file), []);
});

const count = (text: string, part: string): number => text.split(part).length - 1;
const GONE = 'admin_lang=; Path=/admin; Max-Age=0; SameSite=Strict; HttpOnly';

test('with STATE_FILE "Automatic" deletes the stored language and the cookie, and the page follows the browser again', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const R = await start(t, file, { language: 'ko' });
    R.app.persistence.start();
    const token = await adminToken(R);

    // nothing chosen: Automatic is the one marked, and the name says what it came to
    const first = (await get(R, '/admin/', { 'accept-language': 'fr' }).expect(200)).text;
    assert.equal(langOf(first), 'fr');
    assert.ok(languageMenuOf(first).includes(`${AUTOMATIC_MARKED}Automatique</button>`), languageMenuOf(first));
    assert.ok(languageMenuOf(first).includes('<summary aria-label="Langue : Automatique (Français)"'));

    // set
    await post(R, '/admin/language', { token, language: 'de' }).expect(303);
    R.app.persistence.flush();
    assert.deepEqual(saved(file), [{ name: 'language', value: 'de' }]);
    const set = (await get(R, '/admin/', { 'accept-language': 'fr' }).expect(200)).text;
    assert.equal(langOf(set), 'de');
    assert.ok(languageMenuOf(set).includes('name="language" value="auto">Automatisch</button>'));
    assert.ok(languageMenuOf(set).includes('value="de" lang="de" aria-current="true">Deutsch</button>'));
    assert.ok(languageMenuOf(set).includes('<summary aria-label="Sprache: Deutsch"'));
    assert.equal(count(languageMenuOf(set), 'aria-current="true"'), 1);

    // automatic: the row and the cookie go, with the way back as for any choice
    const cleared = await post(R, '/admin/language', { token, language: 'auto', next: '/admin/keys' }).expect(303);
    assert.equal(cleared.headers.location, '/admin/keys');
    assert.equal(String(cleared.headers['set-cookie']), GONE);
    assert.deepEqual(R.app.persistence.preferences, {});
    assert.deepEqual(saved(file), [{ name: 'language', value: 'de' }], 'not written during the request');
    R.app.persistence.flush();
    assert.deepEqual(saved(file), []);

    // fallback: the browser's language, then ADMIN_LANGUAGE
    const french = (await get(R, '/admin/', { 'accept-language': 'fr' }).expect(200)).text;
    assert.equal(langOf(french), 'fr');
    assert.ok(languageMenuOf(french).includes(`${AUTOMATIC_MARKED}Automatique</button>`));
    assert.equal(count(languageMenuOf(french), 'aria-current="true"'), 1);
    const korean = (await get(R, '/admin/').expect(200)).text;
    assert.equal(langOf(korean), 'ko');
    assert.ok(languageMenuOf(korean).includes('<summary aria-label="언어: 자동(한국어)"'), languageMenuOf(korean));
    const status = stateSection((await get(R, '/admin/status', { 'accept-language': 'en-GB' }).expect(200)).text);
    assert.ok(
        status.includes('<span data-preference="language">Language: not chosen (follows the browser)</span>'),
        status,
    );

    // it stays so across a restart, and the other choices are not touched by it
    await post(R, '/admin/theme', { token, theme: 'dark' }).expect(303);
    await post(R, '/admin/language', { token, language: 'ja' }).expect(303);
    await post(R, '/admin/language', { token, language: 'auto' }).expect(303);
    R.app.persistence.flush();
    assert.deepEqual(saved(file), [{ name: 'theme', value: 'dark' }]);
    R.app.persistence.stop();
    const again = await start(t, file, { language: 'ko' });
    assert.deepEqual(again.app.persistence.preferences, { theme: 'dark' });
    assert.equal(langOf((await get(again, '/admin/', { 'accept-language': 'it' }).expect(200)).text), 'it');

    // "auto" is a word of the form only: it is never stored as a language
    assert.equal(again.app.persistence.forgetLanguage(), true);
    const read: Preferences = {};
    readPreference(read, 'language', 'auto');
    assert.deepEqual(read, {});
});

test('without STATE_FILE "Automatic" deletes the cookie, and the page follows the browser again', async (t) => {
    const R = await start(t, undefined, { language: 'ko' });
    R.app.persistence.start();
    const token = await adminToken(R);
    // set: the cookie is the choice
    const spoken = await post(R, '/admin/language', { token, language: 'de' }).expect(303);
    assert.ok(String(spoken.headers['set-cookie']).startsWith('admin_lang=de;'));
    const set = (await get(R, '/admin/', { 'accept-language': 'fr', cookie: 'admin_lang=de' }).expect(200)).text;
    assert.equal(langOf(set), 'de');
    assert.ok(languageMenuOf(set).includes('name="language" value="auto">Automatisch</button>'));
    assert.ok(languageMenuOf(set).includes('value="de" lang="de" aria-current="true">Deutsch</button>'));
    // automatic: the browser is told to drop the cookie
    const cleared = await post(R, '/admin/language', { token, language: 'auto' }).expect(303);
    assert.equal(String(cleared.headers['set-cookie']), GONE);
    assert.equal(R.app.persistence.forgetLanguage(), false, 'nothing to forget without a state file');
    // fallback, as the browser now asks: without the cookie
    const french = (await get(R, '/admin/', { 'accept-language': 'fr' }).expect(200)).text;
    assert.equal(langOf(french), 'fr');
    assert.ok(languageMenuOf(french).includes(`${AUTOMATIC_MARKED}Automatique</button>`));
    assert.ok(languageMenuOf(french).includes('<summary aria-label="Langue : Automatique (Français)"'));
    assert.equal(count(languageMenuOf(french), 'aria-current="true"'), 1);
    assert.equal(langOf((await get(R, '/admin/').expect(200)).text), 'ko', 'ADMIN_LANGUAGE');
    // an emptied cookie, should a browser still send it, is as good as none
    assert.equal(
        langOf((await get(R, '/admin/', { 'accept-language': 'fr', cookie: 'admin_lang=' }).expect(200)).text),
        'fr',
    );
    // the token is asked for, as for any choice
    await post(R, '/admin/language', { token: 'wrong', language: 'auto' }).expect(403);
    await post(R, '/admin/language', { language: 'auto' }).expect(403);
    await post(R, '/admin/language', { token, language: 'AUTO' }).expect(403);
});

test('without STATE_FILE nothing changes: cookies for the theme and the language, the browser for Live', async (t) => {
    const R = await start(t, undefined, { language: 'ko' });
    R.app.persistence.start();
    const token = await adminToken(R);
    const themed = await post(R, '/admin/theme', { token, theme: 'dark' }).expect(303);
    assert.ok(String(themed.headers['set-cookie']).startsWith('admin_theme=dark;'));
    const spoken = await post(R, '/admin/language', { token, language: 'de' }).expect(303);
    assert.ok(String(spoken.headers['set-cookie']).startsWith('admin_lang=de;'));
    // only the browser that holds the cookie sees the choice
    const other = (await get(R, '/admin/').expect(200)).text;
    assert.equal(themeOf(other), 'auto');
    assert.equal(langOf(other), 'ko', 'ADMIN_LANGUAGE');
    assert.equal(langOf((await get(R, '/admin/', { 'accept-language': 'fr' }).expect(200)).text), 'fr');
    const same = (await get(R, '/admin/', { cookie: 'admin_theme=dark; admin_lang=de' }).expect(200)).text;
    assert.equal(themeOf(same), 'dark');
    assert.equal(langOf(same), 'de');
    // the switch is as it was: nothing for the script to post to, so it keeps to localStorage
    assert.equal(switchOf(same), '<input type="checkbox" data-live-toggle>');
    assert.equal((await post(R, '/admin/live', { token, live: 'on' }).expect(409)).text, 'NO STATE FILE');
    R.app.persistence.flush();
    assert.deepEqual(R.app.persistence.preferences, {});
    assert.equal(R.app.persistence.setPreference('theme', 'dark'), false);
    assert.equal(R.app.persistence.status().tables.find((table) => table.name === 'admin_preferences')?.rows, 0);
    const status = stateSection((await get(R, '/admin/status', { cookie: 'admin_lang=en-GB' }).expect(200)).text);
    assert.match(
        status,
        /<dt>Remembered choices<\/dt><dd><span class="muted">kept by each browser \(STATE_FILE is not set\)<\/span><\/dd>/,
    );
});

test('a stored value that this version does not know is passed over, as if nothing had been chosen', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    openDatabase(file, () => 1000).close();
    const db = new DatabaseSync(file);
    const add = db.prepare('INSERT INTO admin_preferences (name, value, updated_at) VALUES (?, ?, 1000)');
    // a theme that was removed, a language of a newer version, nonsense, and a preference of a newer version
    for (const [name, value] of [
        ['theme', 'paper'],
        ['language', 'xx-YY'],
        ['live', 'maybe'],
        ['density', 'compact'],
    ]) {
        add.run(name ?? '', value ?? '');
    }
    db.close();

    const R = await start(t, file);
    assert.deepEqual(R.app.persistence.preferences, {});
    const page = (await get(R, '/admin/', { 'accept-language': 'it' }).expect(200)).text;
    assert.equal(themeOf(page), 'auto');
    assert.equal(langOf(page), 'it');
    assert.ok(switchOf(page).includes('data-live-stored=""') && !switchOf(page).includes('checked'));
    assert.ok(!page.includes('paper') && !page.includes('xx-YY'));
    const status = stateSection((await get(R, '/admin/status').expect(200)).text);
    assert.ok(status.includes('Theme: not chosen') && status.includes('Live: not chosen'));
    // a new choice takes the place of the unknown one; what is not understood is left alone
    await post(R, '/admin/theme', { token: await adminToken(R), theme: 'teletext' }).expect(303);
    R.app.persistence.flush();
    assert.deepEqual(saved(file), [
        { name: 'density', value: 'compact' },
        { name: 'language', value: 'xx-YY' },
        { name: 'live', value: 'maybe' },
        { name: 'theme', value: 'teletext' },
    ]);

    // the reader itself: only the three names, only their known values, only text
    const read: Preferences = {};
    for (const [name, value] of [
        ['theme', 'bios'],
        ['theme', 7],
        ['language', 'EN-gb'],
        ['live', 'true'],
        ['live', 1],
        ['token', 'on'],
    ] as const) {
        readPreference(read, name, value);
    }
    assert.deepEqual(read, {});
    readPreference(read, 'theme', 'hackerman');
    readPreference(read, 'language', 'pt-BR');
    readPreference(read, 'live', 'off');
    assert.deepEqual(read, { theme: 'hackerman', language: 'pt-BR', live: false });
});

test('"Reset traffic data" leaves the preferences alone', async (t) => {
    const file = path.join(tempDir(t), 'state.db');
    const traffic = new TrafficCounter({ now: Date.now, upload: true, canonicalSite: (name) => name });
    const R = await start(t, file, { traffic });
    R.app.persistence.start();
    const token = await adminToken(R);
    await visit(R, '/verify', IPV4_ONE, `/?${KEY}`).expect(200);
    traffic.record({ site: 'default', ip: IPV4_ONE, bytes: 1000, up: 10 });
    await post(R, '/admin/theme', { token, theme: 'rain' }).expect(303);
    await post(R, '/admin/language', { token, language: 'en-US' }).expect(303);
    await post(R, '/admin/live', { token, live: 'on' }).expect(204);
    R.app.persistence.flush();
    const before = saved(file);
    assert.equal(before.length, 3);
    assert.equal(queryDatabase(file, 'SELECT COUNT(*) AS n FROM traffic_day')[0]?.['n'], 1);

    await post(R, '/admin/status/reset-traffic/confirm', { token }).expect(303);
    assert.equal(queryDatabase(file, 'SELECT COUNT(*) AS n FROM traffic_day')[0]?.['n'], 0);
    assert.deepEqual(saved(file), before);
    assert.deepEqual(R.app.persistence.preferences, { theme: 'rain', language: 'en-US', live: true });
    const page = (await get(R, '/admin/').expect(200)).text;
    assert.equal(themeOf(page), 'rain');
    assert.equal(langOf(page), 'en-US');
    assert.ok(switchOf(page).includes('data-live-stored="on"'));
});

test('the script posts the Live switch to the server when the page names an address, and keeps to the browser otherwise', () => {
    const script = fs.readFileSync(new URL('../static/admin.js', import.meta.url), 'utf8');
    assert.ok(script.includes("toggle?.getAttribute('data-live-route')"));
    assert.ok(script.includes("toggle?.getAttribute('data-live-stored')"));
    assert.match(script, /fetch\(liveRoute, \{\s+method: 'POST',\s+credentials: 'same-origin',/);
    assert.ok(script.includes("toggle?.getAttribute('data-token')"), 'the token of the forms goes in the body');
    assert.ok(script.includes('localStorage.setItem(LIVE_KEY') && script.includes("'admin-live'"));
    // the page is not reloaded for it
    const remember = /const remember = [^]*?\n};/.exec(script)?.[0] ?? '';
    assert.ok(remember.includes('fetch(') && !/location\.|\.reload\(|submit\(/.test(remember));
});
