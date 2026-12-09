import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { PRODUCT_NAME } from '../lib/admin_html.ts';
import { parseRange } from '../lib/cidr.ts';
import { LANGUAGE_COOKIE, LOCALES } from '../lib/i18n.ts';
import { filePolicyProvider, parseConfig } from '../lib/policy.ts';
import { PROBE_PARAM } from '../lib/probes.ts';
import { DEFAULT_UPSTREAM_HOST, NGINX_LOG_FORMAT, caddySnippet, nginxAuthSnippet } from '../lib/snippets.ts';
import { parseInterval } from '../lib/time.ts';
import { ADMIN_AUTH, IPV4_ONE, adminToken, startApp, visit } from './helpers.ts';

// The project was called nginx-ip-whitelister, "NIW" for short, until it was
// renamed Nginx Pinhole. Nothing that a user reads or copies may still say the
// old name, except the few places that are about the old name.

// "niw" as a word or as the start or end of a name (niw.json, niw-state,
// niw_site, NIW_COMMIT), and the old long name in any spelling.
const OLD_NAME = /(?<![a-z0-9])niw(?![a-z0-9])|whitelister/i;

// The lines that may say it, by file. A file without an entry may not.
const ALLOWED: Readonly<Record<string, readonly RegExp[]>> = {
    'docs/migrating.md': [
        // "From the original project"
        /^Coming from zuavra\/nginx-ip-whitelister /,
    ],
    'unraid/SUPPORT_THREAD.md': [/fork of \[nginx-ip-whitelister\]\(https:\/\/github\.com\/zuavra\//],
    // so that a search for the old short name still finds the template
    'unraid/nginx-pinhole.xml': [/^ {2}<ExtraSearchTerms>[^<]* niw<\/ExtraSearchTerms>$/],
    // this file, and the tests of what still has to work under the old names
    'test/rename.test.ts': [/./],
    'test/traffic.test.ts': [/parseSyslog\('<190>.* niw[ []/],
    'test/i18n.test.ts': [/names the product/],
};

// The notes for those who ran it under the old name are a section of their
// own, the last one of this page.
const MIGRATION_FILE = 'docs/migrating.md';
const MIGRATION_START = "## From nginx-ip-whitelister (NIW), this project's old name";
// The credit to the original project and the old name of the fork are at the
// end of the README, from this heading on.
const CREDITS_START = '## Licence and credits';

const SKIPPED_ENTRIES = new Set(['.git', 'node_modules', '.claude']);
// The licence is the original's and stays as it is; the lock file holds
// hashes; the rest is not text.
const SKIPPED_FILES = /^(LICENSE|package-lock\.json)$|\.(png|mmdb)$/;

const filesUnder = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const file = path.posix.join(dir, entry.name);
        // in a git worktree .git is a file that names the folder of the main checkout
        if (SKIPPED_ENTRIES.has(entry.name)) return [];
        if (entry.isDirectory()) return filesUnder(file);
        // a policy file or a .env of whoever runs the tests is not part of the project
        if (!entry.isFile() || SKIPPED_FILES.test(entry.name) || /^\.env$|^(niw|pinhole)\.json$/.test(entry.name)) {
            return [];
        }
        return [file];
    });

test('no file of the project says the old name, except where it is about the old name', () => {
    const files = filesUnder('.');
    assert.ok(files.includes('README.md') && files.includes('lib/app.ts') && files.includes('e2e/nginx.conf'));
    assert.ok(files.includes(MIGRATION_FILE) && files.includes('docs/configuration.md'));
    const found: string[] = [];
    for (const file of files) {
        const allowed = ALLOWED[file] ?? [];
        // inside the migration notes, or the credits of the README
        let migration = false;
        assert.ok(!OLD_NAME.test(file), `${file}: the name of the file`);
        for (const [i, line] of fs.readFileSync(file, 'utf8').split('\n').entries()) {
            if (file === MIGRATION_FILE && line === MIGRATION_START) migration = true;
            if (file === 'README.md' && line === CREDITS_START) migration = true;
            if (!OLD_NAME.test(line) || migration || allowed.some((pattern) => pattern.test(line))) continue;
            found.push(`${file}:${i + 1}: ${line.trim().slice(0, 120)}`);
        }
    }
    assert.deepEqual(found, []);
});

test('the README has a clean title, the credit and the old name at the end, and the notes for moving', () => {
    const readme = fs.readFileSync('README.md', 'utf8');
    assert.equal(/^# .*$/m.exec(readme)?.[0], `# ${PRODUCT_NAME}`);
    // nothing above the credits is about the old name or the original
    assert.ok(readme.includes(`\n${CREDITS_START}\n`));
    const top = readme.slice(0, readme.indexOf(`\n${CREDITS_START}\n`));
    assert.ok(top.includes(`# ${PRODUCT_NAME}\n`) && !/niw|whitelister|zuavra|fork|formerly/i.test(top));
    const credits = readme.slice(readme.indexOf(`\n${CREDITS_START}\n`));
    assert.ok(!credits.slice(1).includes('\n## '), 'the credits are the last section');
    assert.match(
        credits,
        /hardened fork of \[zuavra\/nginx-ip-whitelister\]\(https:\/\/github\.com\/zuavra\/nginx-ip-whitelister\)/,
    );
    assert.match(credits, /the fork was called nginx-ip-whitelister \(NIW\)/);
    assert.match(credits, /The main changes from the original:\n\n- /);
    assert.match(credits, /\[European Union Public Licence 1\.2\]\(LICENSE\)/);
    assert.match(credits, /copyright notices of the original are kept/);
    // the credits and the table of pages lead to the notes, which are the end of their page
    assert.match(credits, /See \[Migrating\]\(docs\/migrating\.md\)\./);
    assert.match(top, /\n\| \[Migrating\]\(docs\/migrating\.md\) \| /);
    const migrating = fs.readFileSync(MIGRATION_FILE, 'utf8');
    assert.match(migrating, /\n## From the original project\n\nComing from zuavra\/nginx-ip-whitelister /);
    assert.ok(migrating.includes(`\n${MIGRATION_START}\n`));
    const notes = migrating.slice(migrating.indexOf(`\n${MIGRATION_START}\n`));
    assert.ok(!notes.slice(1).includes('\n## '), 'the notes are the last section');
    for (const word of ['niw.json', 'pinhole.json', 'niw-state', 'PINHOLE_COMMIT', 'x-nipw-*', '/state/state.db']) {
        assert.ok(notes.includes(word), word);
    }
});

test('the names that proxies are configured with are the ones of the original', async (t) => {
    // file mode ignores them; legacy mode still reads plain x-nipw-* headers
    const R = await startApp(t);
    await R.get('/verify')
        .set('x-forwarded-for', IPV4_ONE)
        .set('x-original-uri', '/?a-key-of-the-old-kind')
        .set('x-nipw-key', 'a-key-of-the-old-kind')
        .expect(200);
    await R.get('/verify')
        .set('x-forwarded-for', '5.6.7.8')
        .set('x-original-uri', '/?a-key-of-the-old-kind')
        .set('x-pinhole-key', 'a-key-of-the-old-kind')
        .expect(403);
});

test('the names in what the app hands out are the new ones', () => {
    assert.equal(PRODUCT_NAME, 'Nginx Pinhole');
    assert.equal(DEFAULT_UPSTREAM_HOST, 'nginx-pinhole');
    assert.equal(PROBE_PARAM, 'pinhole-probe');
    const upstream = `http://${DEFAULT_UPSTREAM_HOST}:3000`;
    for (const text of [nginxAuthSnippet('films', upstream), caddySnippet('films', upstream), NGINX_LOG_FORMAT]) {
        assert.ok(!OLD_NAME.test(text) && !/niw/i.test(text), text);
    }
    assert.match(
        fs.readFileSync('docker-compose.yaml', 'utf8'),
        /image: ghcr\.io\/juanjsebgarcia\/nginx-pinhole:latest/,
    );
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { name: string };
    const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8')) as {
        name: string;
        packages: Record<string, { name?: string }>;
    };
    assert.deepEqual(
        [pkg.name, lock.name, lock.packages['']?.name],
        ['nginx-pinhole', 'nginx-pinhole', 'nginx-pinhole'],
    );
});

// A page without what is random in it: the nonce of each response and the
// token of the forms are 32 random characters each, and now and then three of
// them in a row spell the old short name. They are taken out by what they
// are, the attribute of the nonce and the exact token of this app, so that
// everything a person can read is still searched.
const withoutRandom = (html: string, token: string): string =>
    html
        .replace(/data:image\/svg\+xml,[^"]*/g, '')
        .replace(/ nonce="[\w-]+"/g, ' nonce=""')
        .replaceAll(token, '');

test('no admin page says the old name, in any language', async (t) => {
    const policy = filePolicyProvider(
        parseConfig(
            JSON.stringify({ services: { default: { keys: [{ label: 'Mum', key: 'rename-key-0000000000000001' }] } } }),
            parseInterval,
            parseRange,
        ).sites,
    );
    const R = await startApp(t, { policy });
    const token = await adminToken(R);
    // taking the random values out hides nothing else: the old name is still found next to them
    assert.match(withoutRandom(`<style nonce="aNiWb">niw</style>`, token), /niw/i);
    assert.match(withoutRandom(`<input name="token" value="${token}">Whitelister`, token), /whitelister/i);
    assert.doesNotMatch(withoutRandom(`<style nonce="aNiWb-_9"></style><input value="${token}">`, token), /niw/i);
    await visit(R, '/verify', IPV4_ONE, '/?rename-key-0000000000000001').expect(200);
    await visit(R, '/verify', '5.6.7.8', '/?wrong').expect(403);
    const pages = [
        '/admin/',
        '/admin/services/default',
        '/admin/keys',
        '/admin/invites',
        '/admin/activity',
        '/admin/setup',
        '/admin/status',
    ];
    for (const locale of LOCALES) {
        for (const page of pages) {
            const reply = await R.admin
                .get(page)
                .set('authorization', ADMIN_AUTH)
                .set('cookie', `${LANGUAGE_COOKIE}=${locale.tag}`)
                .expect(200);
            const where = `${locale.tag} ${page}`;
            // both random values are on the page in the form they are taken out in
            assert.match(reply.text, /<style nonce="[\w-]{32}">/, where);
            assert.ok(reply.text.includes(`name="token" value="${token}"`), where);
            assert.ok(!/niw|whitelister/i.test(withoutRandom(reply.text, token)), where);
            if (page === '/admin/') {
                assert.ok(reply.text.includes(`- ${PRODUCT_NAME}</title>`), where);
                assert.ok(reply.text.includes(`aria-label="${PRODUCT_NAME}"`), where);
            }
        }
    }
    const refused = await R.admin.get('/admin/').expect(401);
    assert.equal(refused.headers['www-authenticate'], 'Basic realm="Nginx Pinhole admin", charset="UTF-8"');
});
