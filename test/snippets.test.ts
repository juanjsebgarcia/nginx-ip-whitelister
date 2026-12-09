import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { parseRange } from '../lib/cidr.ts';
import { filePolicyProvider, headerPolicyProvider, parseConfig } from '../lib/policy.ts';
import { readSettings } from '../lib/settings.ts';
import {
    DEFAULT_PROXY_FACTS,
    NGINX_LOG_FORMAT,
    NPM_HTTP_TOP_FILE,
    caddySnippet,
    nginxAuthSnippet,
    nginxTrafficLines,
    parseProxyUpstream,
    snippetsFor,
} from '../lib/snippets.ts';
import type { ProxyFacts } from '../lib/snippets.ts';
import { parseInterval } from '../lib/time.ts';
import { TrafficCounter } from '../lib/traffic.ts';
import { ADMIN_AUTH, ADMIN_PASSWORD, IPV4_ONE, adminToken, startApp, visit } from './helpers.ts';

const MUM_KEY = 'mum-key-0000000000000001';
const PLAIN_KEY = 'plain-key-0000000000000003';
const FILMS_KEY = 'films-key-000000000000004';
const TOTP = 'JBSWY3DPEHPK3PXP';
const HEADER_SECRET = 'k3j9x7q2m5v8b1n4';
const SECRETS = [MUM_KEY, PLAIN_KEY, FILMS_KEY, TOTP, ADMIN_PASSWORD, HEADER_SECRET];

const SITES = {
    default: { keys: [{ label: 'Mum', key: MUM_KEY }, PLAIN_KEY], totp: [TOTP] },
    films: { keys: [FILMS_KEY], publicUrl: 'https://films.example.com' },
};
const policy = (sites: Record<string, unknown> = SITES) =>
    filePolicyProvider(parseConfig(JSON.stringify({ sites }), parseInterval, parseRange).sites);

const README = fs.readFileSync('README.md', 'utf8');
const PROXY_SETUP = fs.readFileSync('docs/proxy-setup.md', 'utf8');
const TRAFFIC = fs.readFileSync('docs/traffic.md', 'utf8');
const indent = (text: string, spaces: number): string =>
    text
        .split('\n')
        .map((line) => (line === '' ? '' : ' '.repeat(spaces) + line))
        .join('\n');

const escapeHtml = (text: string): string =>
    text
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');

const unescape = (html: string): string =>
    html
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>')
        .replaceAll('&quot;', '"')
        .replaceAll('&#39;', "'")
        .replaceAll('&amp;', '&');

// the text of every snippet on a page, by the id its copy button names
const snippetsOn = (page: string): Record<string, string> =>
    Object.fromEntries(
        [...page.matchAll(/<pre><code id="(snippet-[\w-]+)">([^]*?)<\/code><\/pre>/g)].map((found) => [
            found[1] ?? '',
            unescape(found[2] ?? ''),
        ]),
    );

test('the README and the docs show exactly what the generator makes for their example site', () => {
    const upstream = 'http://nginx-pinhole:3000';
    const auth = nginxAuthSnippet('jellyfin', upstream);
    // a block of its own, from the line after the opening fence to the closing one
    const fenced = (language: string, text: string): string => `\n\`\`\`${language}\n${text}\n\`\`\`\n`;
    // step 3 of the README's setup, and "Nginx Proxy Manager" in the proxy page
    assert.ok(README.includes(fenced('nginx', auth)), 'the nginx snippet of the README differs');
    assert.ok(PROXY_SETUP.includes(fenced('nginx', auth)), 'the nginx snippet of docs/proxy-setup.md differs');
    assert.ok(PROXY_SETUP.includes(fenced('', caddySnippet('jellyfin', upstream))), 'the Caddy snippet');
    // every line of the snippets has a row in the tables that explain them
    const rowsFor = (snippet: string): string[] =>
        snippet
            .split('\n')
            .map((line) => line.trim())
            .filter((line) => line !== '' && line !== '}' && !line.startsWith('#') && line !== 'transport http {');
    for (const line of [...rowsFor(auth), ...rowsFor(caddySnippet('jellyfin', upstream))]) {
        assert.ok(PROXY_SETUP.includes(`\n| \`${line}\` | `), `docs/proxy-setup.md has no row for: ${line}`);
    }
    // "The nginx side" in the traffic page: the format, then the two lines of a site
    const traffic = nginxTrafficLines('jellyfin', upstream, 5514);
    assert.ok(TRAFFIC.includes(`\n${NGINX_LOG_FORMAT}\n`), 'the log_format line');
    assert.ok(TRAFFIC.includes(`\n${traffic}\n\`\`\`\n`), 'the traffic lines');
    for (const line of traffic.split('\n')) {
        assert.ok(TRAFFIC.includes(`\n| \`${line}\` | `), `docs/traffic.md has no row for: ${line}`);
    }
    assert.ok(TRAFFIC.includes(`\`${NPM_HTTP_TOP_FILE}\``), 'the Nginx Proxy Manager file');
    // and the defaults are the documented ones: PORT 3000, the compose file's host name
    assert.equal(snippetsFor('jellyfin', DEFAULT_PROXY_FACTS).npmAdvanced, auth);
    assert.match(fs.readFileSync('docker-compose.yaml', 'utf8'), /hostname: nginx-pinhole\b/);
});

test('the nginx of the end-to-end tests is configured with the generated text', () => {
    const conf = fs.readFileSync('e2e/nginx.conf', 'utf8');
    const sites = Object.keys(
        (JSON.parse(fs.readFileSync('e2e/pinhole.e2e.json', 'utf8')) as { services: Record<string, unknown> }).services,
    );
    // two blocks are wrong on purpose
    const documented = sites.filter((site) => site !== 'xffsite' && site !== 'nourisite');
    assert.ok(documented.length >= 5);
    for (const site of documented) {
        assert.ok(
            conf.includes(indent(nginxAuthSnippet(site, 'http://nginx-pinhole:3000'), 4)),
            `the ${site} block differs`,
        );
    }
    assert.ok(conf.includes(indent(nginxTrafficLines('jellyfin', 'http://nginx-pinhole:3000', 5514), 4)));
    assert.ok(conf.includes(indent(NGINX_LOG_FORMAT, 2)));
});

test('snippets per mode: the address, the traffic lines and the default whitelist', () => {
    const plain = snippetsFor('films', { upstream: null, port: 8080, trafficPort: null });
    assert.equal(plain.upstream, 'http://nginx-pinhole:8080');
    assert.equal(plain.explicit, false);
    assert.match(
        plain.npmAdvanced,
        /# "films" selects the service; replace nginx-pinhole:8080 with Nginx Pinhole's address\n/,
    );
    assert.match(plain.npmAdvanced, /\n {2}proxy_pass http:\/\/nginx-pinhole:8080\/verify\?films;\n\}$/);
    assert.match(plain.npmAdvanced, /proxy_connect_timeout 5s;\n {2}proxy_read_timeout 10s;/);
    assert.equal(plain.npmHttpTop, null);
    assert.ok(!plain.npmAdvanced.includes('pinhole_site') && !plain.nginx.includes('log_format'));
    assert.equal(plain.nginx, `# in the server block of this service\n${plain.npmAdvanced}`);
    assert.match(plain.caddy, /^forward_auth http:\/\/nginx-pinhole:8080 \{\n {2}uri \/verify\?films\n/);

    const facts: ProxyFacts = { upstream: 'https://auth.example.net:8443', port: 3000, trafficPort: 5514 };
    const full = snippetsFor('films', facts);
    assert.equal(full.explicit, true);
    assert.match(
        full.npmAdvanced,
        /# "films" selects the service\n {2}proxy_pass https:\/\/auth\.example\.net:8443\/verify\?films;/,
    );
    assert.ok(!full.npmAdvanced.includes('replace'));
    assert.ok(
        full.npmAdvanced.startsWith(
            'set $pinhole_site films;\naccess_log syslog:server=auth.example.net:5514,tag=pinhole,nohostname pinhole_traffic;\n\nauth_request /__auth;\n',
        ),
    );
    assert.equal(full.npmHttpTop, NGINX_LOG_FORMAT);
    assert.equal(
        full.nginx,
        `# in the http block, once for all services\n${NGINX_LOG_FORMAT}\n\n# in the server block of this service\n${full.npmAdvanced}`,
    );
    assert.match(full.caddy, /^forward_auth https:\/\/auth\.example\.net:8443 \{/);
    assert.match(
        snippetsFor('films', { ...facts, upstream: 'http://[fd00::5]:3000' }).npmAdvanced,
        /syslog:server=\[fd00::5\]:5514,/,
    );

    // the config file's "default" is a name like any other; the header modes' default is plain /verify
    assert.match(snippetsFor('default', DEFAULT_PROXY_FACTS).npmAdvanced, /\/verify\?default;/);
    const unnamed = snippetsFor('default', DEFAULT_PROXY_FACTS, true);
    assert.match(unnamed.npmAdvanced, /proxy_pass http:\/\/nginx-pinhole:3000\/verify;/);
    assert.match(unnamed.caddy, /uri \/verify\n/);
    assert.match(snippetsFor('films', DEFAULT_PROXY_FACTS, true).npmAdvanced, /\/verify\?films;/);

    // a name that could mean something to nginx never gets into a snippet
    for (const name of ['', 'a b', 'x;y', 'a{', '$host', 'a/b', '"', "it's"]) {
        assert.throws(() => snippetsFor(name, DEFAULT_PROXY_FACTS), /letters and digits/, name);
        assert.throws(() => nginxTrafficLines(name, 'http://nginx-pinhole:3000', 5514), /letters and digits/, name);
        assert.throws(() => caddySnippet(name, 'http://nginx-pinhole:3000'), /letters and digits/, name);
    }
});

test('PROXY_UPSTREAM is an http(s) origin and nothing else', () => {
    const accepted: Record<string, string> = {
        'http://nginx-pinhole:3000': 'http://nginx-pinhole:3000',
        ' http://nginx-pinhole:3000/ ': 'http://nginx-pinhole:3000',
        'HTTP://Proxy_Pinhole:3000': 'http://proxy_pinhole:3000',
        'http://192.168.1.10:3000': 'http://192.168.1.10:3000',
        'https://auth.example.net': 'https://auth.example.net',
        'http://[fd00::5]:3000': 'http://[fd00::5]:3000',
    };
    for (const [given, expected] of Object.entries(accepted)) assert.equal(parseProxyUpstream(given), expected);
    for (const given of [
        'nginx-pinhole:3000',
        'nginx-pinhole',
        'ftp://nginx-pinhole:3000',
        'http://nginx-pinhole:3000/verify',
        'http://nginx-pinhole:3000/?x',
        'http://nginx-pinhole:3000/#x',
        'http://user:pass@nginx-pinhole:3000',
        'http://nginx-pinhole:3000;',
        'http://nginx-pinhole;evil:3000',
        'http://nginx-pinhole{:3000',
        'http://$host:3000',
        'http://nginx-pinhole"x:3000',
        "http://nginx-pinhole'x:3000",
        'http://ni w:3000',
        'http://nginx-pinhole:3000\nproxy_pass http://evil',
        'http://nginx-pinhole:99999',
        'http://',
    ]) {
        assert.throws(() => parseProxyUpstream(given), /PROXY_UPSTREAM must be/, given);
    }

    const env = { CONFIG_FILE: 'x.json' };
    const read = (extra: Record<string, string>) =>
        readSettings({ ...env, ...extra }, () => JSON.stringify({ sites: SITES }), parseInterval, parseRange);
    assert.equal(read({}).proxyUpstream, null);
    assert.equal(read({ PROXY_UPSTREAM: '  ' }).proxyUpstream, null);
    assert.equal(read({ PROXY_UPSTREAM: 'http://10.0.0.2:3000/' }).proxyUpstream, 'http://10.0.0.2:3000');
    assert.throws(() => read({ PROXY_UPSTREAM: 'http://nginx-pinhole:3000/verify' }), /PROXY_UPSTREAM must be/);
});

test('the Setup page shows the generated snippets and the checker for every site, escaped, and no secret of any kind', async (t) => {
    const facts: ProxyFacts = { upstream: null, port: 3000, trafficPort: 5514 };
    const R = await startApp(t, { policy: policy(), proxy: facts });
    const token = await adminToken(R);
    const page = await R.admin.get('/admin/setup').set('authorization', ADMIN_AUTH).expect(200);
    assert.match(page.text, /<h1><span class="h1-text">Setup<\/span><\/h1>/);
    assert.match(page.text, /href="\/admin\/setup"\s+aria-current="page"/);
    const csp = String(page.headers['content-security-policy'] ?? '');
    assert.match(csp, /default-src 'none'/);
    assert.ok(!/unsafe-inline|unsafe-eval/.test(csp));
    const body = page.text.replace(/<style[^>]*>[^]*?<\/style>/, '').replace(/<script[^>]*>[^]*?<\/script>/, '');
    assert.ok(!/<[^>]*\sstyle=/i.test(body), 'inline style attribute');
    assert.ok(!/<[^>]*\son[a-z]+\s*=/i.test(body), 'inline event handler');

    const shown = snippetsOn(page.text);
    const wanted: Record<string, string | null> = { 'snippet-npm-http': NGINX_LOG_FORMAT };
    for (const site of ['default', 'films']) {
        const expected = snippetsFor(site, facts);
        wanted[`snippet-npm-${site}`] = expected.npmAdvanced;
        wanted[`snippet-nginx-${site}`] = expected.nginx;
        wanted[`snippet-caddy-${site}`] = expected.caddy;
        // each site has its own section, with its own "Check setup" button
        const section = new RegExp(
            `<details class="fold card setup" id="setup-${site}"[^]*?</details></div></details>`,
        ).exec(page.text);
        assert.ok(section, `no section for ${site}`);
        assert.match(
            section[0],
            new RegExp(
                `<form method="post" action="/admin/setup-check">[^]*?name="site" value="${site}"[^]*?>Check setup</button>`,
            ),
        );
        assert.match(section[0], /Last request from the proxy/);
        assert.match(section[0], /Caddy \(untested\)/);
    }
    assert.deepEqual(shown, wanted);
    // the line for the whole proxy is there once, above the sites
    assert.equal(
        page.text.split(escapeHtml(NGINX_LOG_FORMAT)).length - 1,
        1 + 2,
        'log_format: once on its own, once in each plain nginx text',
    );
    assert.ok(page.text.indexOf('id="snippet-npm-http"') < page.text.indexOf('id="setup-default"'));
    assert.equal(page.text.split(NPM_HTTP_TOP_FILE).length - 1, 1);
    // the quotes of the snippets are escaped in the markup
    assert.ok(page.text.includes('proxy_set_header Content-Length &quot;&quot;;'));
    for (const id of Object.keys(wanted)) {
        assert.ok(page.text.includes(`data-copy="${id}"`), `no copy button for ${id}`);
    }
    // unset PROXY_UPSTREAM: the page says what "nginx-pinhole" is and how to change it,
    // as one sentence and a list of three facts
    const warning = /<div class="callout warn" data-upstream="default">[^]*?<\/div>/.exec(page.text)?.[0] ?? '';
    assert.match(
        warning,
        /<p>These snippets reach Nginx Pinhole at <code>nginx-pinhole:3000<\/code>\. Nginx Pinhole cannot know how your proxy reaches it, so check this:<\/p>/,
    );
    assert.equal(warning.split('<li>').length - 1, 3);
    assert.match(
        warning,
        /<li><code>nginx-pinhole<\/code> is the name of Nginx Pinhole's container on the Docker network it shares with the proxy \(<code>hostname: nginx-pinhole<\/code> in the example compose file\)\.<\/li>/,
    );
    assert.match(warning, /<li><code>3000<\/code> is <code>PORT<\/code>\.<\/li>/);
    assert.match(
        warning,
        /<li>If the proxy reaches it by another name or address, change it in the text you paste, or set <code>PROXY_UPSTREAM<\/code> \(for example <code>PROXY_UPSTREAM=http:\/\/192\.168\.1\.10:3000<\/code>\) and these snippets will use it\.<\/li>/,
    );
    // the one step for the whole proxy: a title that says it must be done, and two steps
    assert.match(page.text, /<h2 id="setup-once-title">Mandatory global traffic setup<\/h2>/);
    assert.match(
        page.text,
        /<ol class="steps">\s*<li>Put this line in the file <code>[^<]*http_top\.conf<\/code> \(inside the <code>\/data<\/code> volume; create the file if it is not there\):/,
    );
    assert.match(page.text, /<li>Restart Nginx Proxy Manager\.<\/li>/);
    assert.match(page.text, /Without it the proxy hosts below are refused, because the format name is unknown\./);
    for (const secret of SECRETS) assert.ok(!page.text.includes(secret), 'a secret is on the page');
    for (const text of Object.values(shown)) {
        assert.ok(!text.includes(token), 'the form token is in a snippet');
    }
    // a site's own page points here instead of repeating it all
    for (const site of ['default', 'films']) {
        const own = await R.admin.get(`/admin/services/${site}`).set('authorization', ADMIN_AUTH).expect(200);
        assert.ok(own.text.includes(`<a href="/admin/setup?service=${site}#setup-${site}">Setup page</a>`));
        assert.deepEqual(snippetsOn(own.text), {});
        assert.ok(!own.text.includes('action="/admin/setup-check"'));
    }
    // every generated text, in every mode, against every secret
    for (const site of Object.keys(SITES)) {
        for (const upstream of [null, 'https://auth.example.net']) {
            for (const trafficPort of [null, 5514]) {
                const made = snippetsFor(site, { upstream, port: 3000, trafficPort });
                const text = [made.npmAdvanced, made.npmHttpTop ?? '', made.nginx, made.caddy].join('\n');
                for (const secret of [...SECRETS, token]) assert.ok(!text.includes(secret));
            }
        }
    }
});

test('with PROXY_UPSTREAM set and traffic accounting off, the page uses the address and drops the extras', async (t) => {
    const facts: ProxyFacts = { upstream: 'http://192.168.1.10:3000', port: 3000, trafficPort: null };
    const R = await startApp(t, { policy: policy(), proxy: facts });
    const page = await R.admin.get('/admin/setup').set('authorization', ADMIN_AUTH).expect(200);
    const shown = snippetsOn(page.text);
    assert.deepEqual(
        Object.keys(shown).filter((id) => id.endsWith('-films')),
        ['snippet-npm-films', 'snippet-nginx-films', 'snippet-caddy-films'],
    );
    assert.ok(!('snippet-npm-http' in shown));
    assert.match(shown['snippet-npm-films'] ?? '', /proxy_pass http:\/\/192\.168\.1\.10:3000\/verify\?films;/);
    assert.match(page.text, /comes from <code>PROXY_UPSTREAM<\/code>/);
    assert.ok(!page.text.includes("is the name of Nginx Pinhole's container"));
    assert.ok(!page.text.includes('http_top.conf'));
    assert.ok(!page.text.includes('pinhole_site'));
    // no global step without traffic accounting: one line says so
    assert.ok(!page.text.includes('Mandatory global traffic setup'));
    assert.match(
        page.text,
        /<p class="note" id="setup-once" data-global="off">Traffic accounting is off \(<code>TRAFFIC_SYSLOG_PORT<\/code> is not set\), so the proxy needs no global setup/,
    );
    assert.ok(!/data-state="traffic-|data-last-traffic/.test(page.text));
});

test('the Setup page folds each site away, and shows whether the proxy asks and traffic arrives', async (t) => {
    const clock = { ms: Date.UTC(2030, 0, 1, 12) };
    const counter = new TrafficCounter({ now: () => clock.ms });
    const facts: ProxyFacts = { upstream: null, port: 3000, trafficPort: 5514 };
    const R = await startApp(t, { policy: policy(), proxy: facts, traffic: counter, now: () => clock.ms });
    const get = async (where: string) => (await R.admin.get(where).set('authorization', ADMIN_AUTH).expect(200)).text;
    const opened = (html: string): string[] =>
        [...html.matchAll(/<details class="fold card setup" id="setup-(\w+)" data-site="\w+" open>/g)].map(
            (match) => match[1] ?? '',
        );
    const summary = (html: string, site: string): string =>
        new RegExp(`id="setup-${site}"[^>]*><summary>[^]*?</summary>`).exec(html)?.[0] ?? '';
    const sites = Object.keys(SITES);

    // nothing has happened yet: all closed, and nothing claimed
    const before = await get('/admin/setup');
    assert.deepEqual(opened(before), []);
    assert.equal(before.split('<details class="fold card setup"').length - 1, sites.length);
    assert.ok(!before.includes('class="jump"'));
    for (const site of sites) {
        assert.match(summary(before, site), new RegExp(`<h2 class="fold-title">Service ${site}`));
        assert.match(summary(before, site), /data-state="proxy-never">Proxy has not asked</);
        assert.match(summary(before, site), /data-state="traffic-none">No traffic yet</);
    }
    assert.match(
        before,
        /<div class="state-line pending" role="status" data-global="waiting"><p><span class="badge st-pending">Not seen yet<\/span> No traffic message has arrived since Nginx Pinhole started\. Check that the line below is in place and Nginx Proxy Manager was restarted, that each proxy host has its text from this page, and that the proxy can reach <code>nginx-pinhole:5514<\/code> over UDP\. Then open a service through the proxy\.<\/p><\/div>/,
    );
    assert.ok(!before.includes('data-global-ignored'));
    assert.match(
        before,
        /<dt>Last traffic message from the proxy<\/dt><dd data-last-traffic><span class="badge st-pending">Never<\/span>/,
    );

    // "?service=" opens that one, and the page keeps that address for its menus
    const targeted = await get('/admin/setup?service=films');
    assert.deepEqual(opened(targeted), ['films']);
    assert.ok(targeted.includes('name="next" value="/admin/setup?service=films"'));
    assert.deepEqual(opened(await get('/admin/setup?service=%3Cb%3E')), []);

    // the proxy asks about one site, and its log lines arrive: one accepted, one not
    await visit(R, '/verify?films', '1.2.3.4', '/');
    const line = (site: string) =>
        `<190>Dec  8 19:45:42 pinhole: {"site":"${site}","ip":"1.2.3.4","bytes":1500,"status":200}`;
    assert.equal(counter.ingest(line('films'), '172.18.0.2', null), 'recorded');
    assert.equal(counter.ingest(line('films'), '8.8.8.8', null), 'rejected-source');
    clock.ms += 60_000;
    const after = await get('/admin/setup');
    assert.match(summary(after, 'films'), /data-state="proxy-ok">Proxy asks</);
    assert.match(summary(after, 'films'), /data-state="traffic-ok">Traffic arrives</);
    assert.match(summary(after, 'default'), /data-state="proxy-never"/);
    assert.match(summary(after, 'default'), /data-state="traffic-none"/);
    assert.match(
        after,
        /<p class="ok state-line" role="status" data-global="ok"><span class="badge st-ok"><span aria-hidden="true">✓<\/span> OK<\/span> Traffic messages are arriving\. Accepted since Nginx Pinhole started: 1\.<\/p>/,
    );
    assert.match(
        after,
        /<p class="note" data-global-ignored>Messages that arrived but were ignored: 1\. Their sender is not allowed, or they are not log lines of nginx; see <a href="\/admin\/status#traffic-title">Traffic accounting on the Status page<\/a>\.<\/p>/,
    );
    assert.match(after, /id="setup-films"[^]*?<dd data-last-traffic><time datetime="2030-01-01T12:00:00\.000Z"/);
    // an unset site name in a log line is the default site
    counter.ingest(line(''), '172.18.0.2', null);
    assert.match(summary(await get('/admin/setup'), 'default'), /data-state="traffic-ok"/);

    // one site only: open without being asked
    const single = await startApp(t, { policy: policy({ films: SITES.films }), proxy: facts });
    const alone = (await single.admin.get('/admin/setup').set('authorization', ADMIN_AUTH).expect(200)).text;
    assert.deepEqual(opened(alone), ['films']);
});

test('header modes: the page reminds of the policy headers and shows neither the secret nor a key', async (t) => {
    const prefix = `x-nipw-${HEADER_SECRET}-`;
    const R = await startApp(t, { policy: headerPolicyProvider(prefix, parseInterval) });
    // sites of the header modes exist once somebody is on them
    await visit(R, '/verify', IPV4_ONE, `/?${MUM_KEY}`).set(`${prefix}key`, MUM_KEY).expect(200);
    await visit(R, '/verify?films', IPV4_ONE, `/?${FILMS_KEY}`).set(`${prefix}key`, FILMS_KEY).expect(200);
    const page = await R.admin.get('/admin/setup').set('authorization', ADMIN_AUTH).expect(200);
    const shown = snippetsOn(page.text);
    assert.match(shown['snippet-npm-default'] ?? '', /proxy_pass http:\/\/nginx-pinhole:3000\/verify;/);
    assert.match(shown['snippet-npm-films'] ?? '', /proxy_pass http:\/\/nginx-pinhole:3000\/verify\?films;/);
    assert.match(page.text, /They hold your keys, so they are never shown here/);
    for (const secret of SECRETS) assert.ok(!page.text.includes(secret), 'a secret is on the page');
});
