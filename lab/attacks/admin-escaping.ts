// The owner's admin panel must never render text a visitor controls as
// markup. This puts marker strings full of HTML-special characters (< > " '
// & and a backtick) into everything a visitor can send that Nginx Pinhole
// reads, then reads every admin page as the owner would, in all nine themes
// and three languages, and checks that each marker comes back only escaped
// (or not at all), never as a live element or attribute, and that every page
// carries its Content-Security-Policy with every script and style under the
// page's nonce.
//
// Where visitor text can reach Nginx Pinhole (traced in the code first):
// - User-Agent: kept only as a device kind (lib/devices.ts) and a browser
//   family in fixed words (lib/probes.ts browserFamily); never as text.
// - X-Forwarded-For: the visitor's address. The lab's proxies set it to the
//   real one, but a proxy that passes the visitor's header on (the mistake the
//   Setup page's Check setup exists to catch) makes the Setup page quote it
//   ("It was ..."). That is the one place a visitor's own text is shown; it is
//   reached here from a foothold straight on /verify, as such a proxy would.
// - The address bar: only whether X-Original-URI came, and a wrong key counts
//   against the address; the key itself is never kept.
// - Invite labels: typed by the owner, often a guest's name; shown on several
//   pages and sent in alerts.
// - The traffic syslog: site and address are validated before they count.
// - The admin pages' own addresses (?service=, ?ip=, path segments), which a
//   link sent to the owner controls.
// The markers are told apart by an id per field and proxy, so a finding names
// its source. A field that never appears is reported as not shown.
import {
    adminGet,
    adminPost,
    alerts,
    createInvite,
    forgetAlerts,
    forgetLiveInvites,
    kickAll,
    preferences,
    revokeInvite,
    setTheme,
    startCheck,
    type Page,
} from '../lib/admin.ts';
import { attachToBackend, detachFromBackend, request } from '../lib/attack.ts';
import { raw, rawPlain, visit } from '../lib/devices.ts';
import { expect, scenario, type Tools } from '../lib/scenario.ts';
import {
    ADDRESS,
    ADMIN_PASSWORD,
    ADMIN_URL,
    inContainer,
    keyOf,
    serviceOf,
    spareAddress,
    type Proxy,
} from '../lib/stack.ts';

// ---- the markers ----

// No spaces (so it can stand in a request line); `<i/data-phx="id">` is a
// live element with an attribute to an HTML parser, the slash standing in for
// the space. The `&amp;` must come back as `&amp;amp;`, or a literal entity
// would be decoded where the text is shown.
const marker = (id: string): string => `phx${id}<i/data-phx="${id}">'&amp;\`</i>`;
const escaped = (id: string): string => `phx${id}&lt;i/data-phx=&quot;${id}&quot;&gt;&#39;&amp;amp;\`&lt;/i&gt;`;

type Seen = 'escaped' | 'url-encoded' | 'shortened' | 'raw' | 'entity-unescaped';

interface Found {
    id: string;
    seen: Seen;
    snippet: string;
}

// Every place a marker appears in a page, and how it came out.
const findMarkers = (body: string): Found[] => {
    const found: Found[] = [];
    for (const match of body.matchAll(/phx([a-z0-9]+)/g)) {
        const id = match[1] ?? '';
        const rest = body.slice(match.index);
        const snippet = rest.slice(0, 70).replace(/\s+/g, ' ');
        const want = escaped(id);
        let n = 0;
        while (n < want.length && rest[n] === want[n]) n++;
        let seen: Seen;
        if (n === want.length) seen = 'escaped';
        else if (rest.startsWith(`phx${id}%`)) seen = 'url-encoded';
        else {
            const expected = want.slice(n);
            const got = rest.slice(n, n + 12);
            if (expected.startsWith('&') && /^[<>"']/.test(got)) seen = 'raw';
            else if (expected.startsWith('amp;') && !got.startsWith('amp;')) seen = 'entity-unescaped';
            // cut short or wrapped by the page: whatever is there matched the escaped form
            else seen = 'shortened';
        }
        found.push({ id, seen, snippet });
    }
    return found;
};

const BAD: readonly Seen[] = ['raw', 'entity-unescaped'];

// Problems with a page as a whole, apart from where the markers are.
const pageProblems = (page: Page): string[] => {
    const problems: string[] = [];
    const type = page.headers.get('content-type') ?? '';
    if (!type.startsWith('text/html')) return problems;
    const csp = page.headers.get('content-security-policy') ?? '';
    const nonce = /script-src 'nonce-([\w-]+)'/.exec(csp)?.[1];
    if (csp === '') problems.push('no Content-Security-Policy header');
    else {
        if (nonce === undefined) problems.push(`the CSP has no script nonce: ${csp}`);
        if (!csp.includes("default-src 'none'")) problems.push(`the CSP lacks default-src 'none': ${csp}`);
        if (/unsafe-inline|unsafe-eval|\*/.test(csp)) problems.push(`the CSP allows too much: ${csp}`);
    }
    if (page.headers.get('x-content-type-options') !== 'nosniff') problems.push('no X-Content-Type-Options: nosniff');
    // every script and style element carries this page's nonce
    for (const tag of page.body.matchAll(/<(script|style)\b[^>]*>/gi)) {
        if (nonce === undefined || !tag[0].includes(`nonce="${nonce}"`)) {
            problems.push(`a <${tag[1]}> without the page's nonce: ${tag[0].slice(0, 80)}`);
        }
    }
    // no event-handler attribute in any tag (the panel has none by design)
    for (const tag of page.body.matchAll(/<[a-z][^>]*\son[a-z]+\s*=/gi)) {
        problems.push(`an inline event handler: ${tag[0].slice(0, 80)}`);
    }
    // the marker as a live element, wherever it is
    if (/<i[\s/][^>]*data-phx/i.test(page.body)) problems.push('a marker is a live element');
    // no marker inside a script or style, where HTML escaping means nothing
    for (const block of page.body.matchAll(/<(script|style)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
        if ((block[2] ?? '').includes('phx')) problems.push(`a marker inside a <${block[1]}> element`);
    }
    return problems;
};

// ---- what the owner reads ----

const THEMES = ['auto', 'light', 'dark', 'contrast', 'rain', 'hackerman', 'router', 'console', 'teletext'] as const;
// No right-to-left language is among the twenty (lib/i18n.ts LOCALES).
const LOCALES = ['en-GB', 'ja', 'ru'] as const;

const pagesOf = (service: string): string[] => [
    '/admin/',
    '/admin/?map=all',
    '/admin/services',
    `/admin/services/${service}`,
    `/admin/visitor?service=${service}&ip=${ADDRESS.guest}`,
    `/admin/visitor?service=${service}&ip=${ADDRESS.outsider}`,
    '/admin/keys',
    '/admin/activity',
    `/admin/invites?service=${service}`,
    `/admin/invites/new?service=${service}`,
    '/admin/setup',
    `/admin/setup?service=${service}`,
    '/admin/status',
];

// The admin pages' own addresses carrying markers (a link sent to the owner).
const enc = encodeURIComponent;
const reflectedPages = (): { path: string; ids: string[] }[] => [
    { path: `/admin/services/${enc(marker('rfsvc'))}`, ids: ['rfsvc'] },
    {
        path: `/admin/visitor?service=${enc(marker('rfvsvc'))}&ip=${enc(marker('rfvip'))}`,
        ids: ['rfvsvc', 'rfvip'],
    },
    { path: `/admin/visitor?service=medianpm&ip=${enc(marker('rfvip2'))}`, ids: ['rfvip2'] },
    { path: `/admin/invites?service=${enc(marker('rfinv'))}`, ids: ['rfinv'] },
    { path: `/admin/invites/new?service=${enc(marker('rfnew'))}`, ids: ['rfnew'] },
    { path: `/admin/setup?service=${enc(marker('rfsetup'))}`, ids: ['rfsetup'] },
    { path: `/admin/?map=${enc(marker('rfmap'))}`, ids: ['rfmap'] },
    {
        path: `/admin/status?limited=${enc(marker('rflim'))}&reset=${enc(marker('rfreset'))}`,
        ids: ['rflim', 'rfreset'],
    },
    { path: `/admin/activity?${enc(marker('rfqk'))}=${enc(marker('rfqv'))}`, ids: ['rfqk', 'rfqv'] },
    { path: `/admin/${enc(marker('rf404'))}`, ids: ['rf404'] },
    { path: `/admin/sites/${enc(marker('rfold'))}?site=${enc(marker('rfold2'))}`, ids: ['rfold', 'rfold2'] },
];

// The choices the lab had before, put back at the end.
const currentChoices = async (): Promise<{ theme: string; language: string }> => {
    const home = (await adminGet('/admin/')).body;
    const theme = /<html[^>]*data-theme="([\w-]+)"/.exec(home)?.[1] ?? 'auto';
    const chosen = (await preferences())['language'] ?? '';
    const language = chosen.includes('follows') ? 'auto' : (/<html lang="([\w-]+)"/.exec(home)?.[1] ?? 'auto');
    return { theme, language };
};

const choose = async (theme: string, language: string): Promise<void> => {
    expect((await setTheme(theme)).status === 303, `the theme ${theme} was not accepted`);
    const set = await adminPost('/admin/language', { language, next: '/admin/' });
    expect(set.status === 303, `the language ${language} was not accepted: ${set.status}`);
};

// One record per page read: what was found and what was wrong.
interface Reading {
    combo: string;
    path: string;
    status: number;
    found: Found[];
    problems: string[];
}

const read = async (combo: string, path: string): Promise<Reading> => {
    const page = await adminGet(path);
    const found = findMarkers(page.body);
    const problems = pageProblems(page);
    for (const one of found) {
        if (BAD.includes(one.seen)) problems.push(`marker ${one.id} came out ${one.seen}: ${one.snippet}`);
    }
    // a redirect's Location must not carry raw special characters either (a
    // single quote is a legal character of a URL; these are not)
    if (page.location !== null && /[<>"`\s]/.test(page.location)) {
        problems.push(`a Location header with raw special characters: ${page.location}`);
    }
    return { combo, path, status: page.status, found, problems };
};

// "id: escaped on 3 pages" lines for the notes.
const summarise = (readings: Reading[], ids: string[]): string[] =>
    ids.map((id) => {
        const by = new Map<Seen, Set<string>>();
        let example: string | undefined;
        for (const reading of readings) {
            for (const one of reading.found.filter((f) => f.id === id)) {
                const pages = by.get(one.seen) ?? new Set<string>();
                pages.add(reading.path);
                by.set(one.seen, pages);
                if (one.seen !== 'escaped') example ??= one.snippet;
            }
        }
        if (by.size === 0) return `  ${id}: not shown on any page`;
        const where = [...by].map(([seen, pages]) => `${seen} on ${[...pages].join(', ')}`).join('; ');
        return `  ${id}: ${where}${example === undefined ? '' : ` (e.g. ${example})`}`;
    });

// ---- the foothold (run once): a proxy that passes the visitor's X-Forwarded-For on ----

const FOOTHOLD = '172.30.39.198';
const PINHOLE = { host: ADDRESS.pinhole, port: 3000 };

const straightToVerify = async (service: string, headers: string[]): Promise<string> => {
    const seen = await rawPlain(
        'attacker',
        PINHOLE.host,
        PINHOLE.port,
        [
            {
                data: `GET /verify?${service} HTTP/1.1\r\nHost: nginx-pinhole\r\n${headers.join('\r\n')}\r\nConnection: close\r\n\r\n`,
            },
        ],
        2000,
    );
    return seen.received.split('\r\n')[0] ?? '';
};

const forgedSyslog = async (lines: string[]): Promise<void> => {
    const script = `
const sock = require('node:dgram').createSocket('udp4');
const msgs = ${JSON.stringify(lines)};
let i = 0;
const next = () => {
  if (i >= msgs.length) { sock.close(); return; }
  sock.send(Buffer.from('<190>Dec 15 23:30:00 pinhole: ' + msgs[i++]), 5514, '${ADDRESS.pinhole}', () => setTimeout(next, 25));
};
next();`;
    await inContainer('attacker', ['node', '-e', script]);
};

const footholdIds = ['fhinv', 'fhmany', 'fhua', 'fhname', 'fhxou', 'fhsysip', 'fhsyssite'];

const footholdStep = async (t: Tools): Promise<void> => {
    const invalidOn = serviceOf('npm', 'home');
    const manyOn = serviceOf('npm', 'short');
    await detachFromBackend('attacker').catch(() => undefined);
    await attachToBackend('attacker', FOOTHOLD);
    try {
        // one probe whose X-Forwarded-For is a single thing that is no address, one with a list
        const invalidLink = new URL(await startCheck(invalidOn));
        t.note(
            `/verify?${invalidOn} with X-Forwarded-For=<marker fhinv> -> ${await straightToVerify(invalidOn, [
                `X-Forwarded-For: ${marker('fhinv')}`,
                `X-Original-URI: /${invalidLink.search}`,
                `User-Agent: ${marker('fhua')}`,
            ])}`,
        );
        const manyLink = new URL(await startCheck(manyOn));
        t.note(
            `/verify?${manyOn} with X-Forwarded-For=${ADDRESS.guest}, <marker fhmany> -> ${await straightToVerify(
                manyOn,
                [
                    `X-Forwarded-For: ${ADDRESS.guest}, ${marker('fhmany')}`,
                    `X-Original-URI: /${manyLink.search}&x=${marker('fhxou')}`,
                ],
            )}`,
        );
        // a name after /verify? that is no service name
        const name = await rawPlain('attacker', PINHOLE.host, PINHOLE.port, [
            {
                data: `GET /verify?${marker('fhname')} HTTP/1.1\r\nHost: nginx-pinhole\r\nX-Forwarded-For: ${ADDRESS.attacker}\r\nConnection: close\r\n\r\n`,
            },
        ]);
        t.note(`/verify?<marker fhname> -> ${name.received.split('\r\n')[0] ?? ''}`);
        await forgedSyslog([
            JSON.stringify({ site: serviceOf('npm'), ip: marker('fhsysip'), bytes: 1, up: 1 }),
            JSON.stringify({ site: marker('fhsyssite'), ip: ADDRESS.guest, bytes: 1, up: 1 }),
        ]);
    } finally {
        await detachFromBackend('attacker').catch(() => undefined);
    }
    // put the "last request" of both services back to a good one, through the proxy
    for (const kind of ['home', 'short'] as const) await visit('outsider', { proxy: 'npm', kind });
};

// ---- what a visitor sends through the proxy ----

const visitorIds = (p: Proxy): string[] =>
    [
        'ua',
        'path',
        'xff',
        'xrip',
        'fwd',
        'xfh',
        'xou',
        'cfip',
        'ref',
        'cookie',
        'lang',
        'query',
        'sua',
        'spath',
        'sxff',
        'pua',
        'pxff',
        'label',
        'gua',
    ].map((id) => `${p}${id}`);

const visitorStep = async (t: Tools, p: Proxy): Promise<string> => {
    const service = serviceOf(p);
    // the phone opens the pinhole with a marker for a User-Agent
    const open = await visit('phone', {
        proxy: p,
        path: `/?${keyOf(p, 'Me')}`,
        headers: { 'User-Agent': marker(`${p}ua`) },
    });
    t.note(`the phone opened the pinhole with a marker User-Agent: ${open.status}`);
    expect(open.status === 200, `the phone could not open the pinhole: ${open.status}`);

    // the admitted phone: every header Nginx Pinhole or the proxy might read, and the path
    const admitted = await raw('phone', { proxy: p }, [
        {
            data: request(p, `GET /${marker(`${p}path`)} HTTP/1.1`, [
                `User-Agent: ${marker(`${p}ua`)}`,
                `X-Forwarded-For: ${marker(`${p}xff`)}`,
                `X-Real-IP: ${marker(`${p}xrip`)}`,
                `Forwarded: for="${marker(`${p}fwd`)}"`,
                `X-Forwarded-Host: ${marker(`${p}xfh`)}`,
                `X-Original-URI: /${marker(`${p}xou`)}`,
                `CF-Connecting-IP: ${marker(`${p}cfip`)}`,
                `Referer: https://example.test/${marker(`${p}ref`)}`,
                `Cookie: a=${marker(`${p}cookie`)}`,
                `Accept-Language: ${marker(`${p}lang`)}`,
                'Connection: close',
            ]),
        },
    ]);
    t.note(`the admitted phone's marked request: ${admitted.received.split('\r\n')[0] ?? 'no answer'}`);

    // a stranger: a wrong key that is a marker, a marked path and headers
    const from = spareAddress();
    for (const line of [`GET /?${marker(`${p}query`)} HTTP/1.1`, `GET /${marker(`${p}spath`)} HTTP/1.1`]) {
        const seen = await raw('attacker', { proxy: p, from }, [
            {
                data: request(p, line, [
                    `User-Agent: ${marker(`${p}sua`)}`,
                    `X-Forwarded-For: ${marker(`${p}sxff`)}`,
                    'Connection: close',
                ]),
            },
        ]);
        t.note(`stranger ${line.slice(4, 30)}... -> ${seen.received.split('\r\n')[0] ?? 'no answer'}`);
    }

    // Check setup's link, opened by someone with marked headers
    const link = new URL(await startCheck(service));
    const probe = await raw('attacker', { proxy: p, from: spareAddress() }, [
        {
            data: request(p, `GET ${link.pathname}${link.search} HTTP/1.1`, [
                `User-Agent: ${marker(`${p}pua`)}`,
                `X-Forwarded-For: ${marker(`${p}pxff`)}`,
                'Connection: close',
            ]),
        },
    ]);
    t.note(`Check setup's link with marked headers -> ${probe.received.split('\r\n')[0] ?? 'no answer'}`);

    // an invite whose label is a marker, opened by a guest whose User-Agent is one
    await forgetLiveInvites();
    const invite = await createInvite(service, marker(`${p}label`), { redeem: '1h', access: '4h' });
    const redeemed = await visit('outsider', {
        proxy: p,
        path: `/?${invite.token}`,
        headers: { 'User-Agent': marker(`${p}gua`) },
    });
    t.note(`the guest opened the invite with a marker User-Agent: ${redeemed.status}`);
    expect(redeemed.status === 200, `the invite could not be opened: ${redeemed.status}`);
    return invite.id;
};

let onceDone = false;

export default scenario({
    id: 'admin-escaping',
    title: 'the admin panel shows visitor-controlled text only escaped, in every theme and language',
    run: async (t) => {
        const { proxy } = t;
        const service = serviceOf(proxy);
        const once = !onceDone;
        onceDone = true;
        const before = await currentChoices();
        let inviteId: string | undefined;
        await forgetAlerts();

        if (once) {
            await t.step(
                'a foothold sends markers straight to /verify (as a proxy that passes the visitor’s X-Forwarded-For on)',
                () => footholdStep(t),
            );
        } else {
            t.skip(
                'a foothold sends markers straight to /verify',
                'does not go through a proxy: run on the first pass only',
            );
        }

        await t.step('a visitor sends markers in every header, the path, the query and an invite', async () => {
            inviteId = await visitorStep(t, proxy);
        });

        const ids = [...visitorIds(proxy), ...(once ? footholdIds : [])];
        const reflected = once ? reflectedPages() : [];

        await t.step(
            `every admin page, in ${THEMES.length} themes and ${LOCALES.length} languages, shows the markers only escaped and carries its CSP`,
            async () => {
                const readings: Reading[] = [];
                try {
                    for (const theme of THEMES) {
                        for (const locale of LOCALES) {
                            await choose(theme, locale);
                            const combo = `${theme}/${locale}`;
                            for (const path of [...pagesOf(service), ...reflected.map((r) => r.path)]) {
                                readings.push(await read(combo, path));
                            }
                        }
                    }
                } finally {
                    await choose(before.theme, before.language);
                }
                const bad = readings.filter((reading) => reading.problems.length > 0);
                t.note(`${readings.length} page reads; ${bad.length} with a problem`);
                t.note('where each marker came out (over every theme and language):');
                for (const line of summarise(readings, [...ids, ...reflected.flatMap((r) => r.ids)])) t.note(line);
                const statuses = new Map<string, number>();
                for (const reading of readings) statuses.set(reading.path, reading.status);
                t.note(
                    `statuses: ${[...statuses].map(([path, status]) => `${status} ${path.slice(0, 60)}`).join(' | ')}`,
                );
                const first = bad
                    .slice(0, 15)
                    .map((r) => `${r.combo} ${r.path.slice(0, 80)}: ${r.problems.join('; ')}`);
                expect(bad.length === 0, `problems:\n${first.join('\n')}`);
                // the positive controls: a field that is shown must have been found, escaped
                const shown = (id: string, path: string): boolean =>
                    readings.some((r) => r.path === path && r.found.some((f) => f.id === id && f.seen === 'escaped'));
                expect(
                    shown(`${proxy}label`, `/admin/invites?service=${service}`),
                    'the invite label was not found escaped on the Invites page (the check may be looking in the wrong place)',
                );
                expect(
                    shown(`${proxy}label`, '/admin/activity'),
                    'the invite label was not found escaped on the Activity page',
                );
                if (once) {
                    expect(
                        shown('fhinv', '/admin/setup') && shown('fhmany', '/admin/setup'),
                        'the quoted X-Forwarded-For was not found escaped on the Setup page',
                    );
                }
            },
        );

        if (once) {
            await t.step('a label too long for an invite is shown back in the form escaped', async () => {
                const long = `${marker('rflong')}${'x'.repeat(40)}`;
                const page = await adminPost('/admin/invites/create', {
                    site: service,
                    label: long,
                    redeem: '1h',
                    access: '4h',
                    idle: 'default',
                });
                const found = findMarkers(page.body);
                const problems = [
                    ...pageProblems(page),
                    ...found.filter((f) => BAD.includes(f.seen)).map((f) => `${f.id} ${f.seen}: ${f.snippet}`),
                ];
                t.note(
                    `create with a 88-character label -> ${page.status}; marker ${found.map((f) => f.seen).join(', ') || 'not shown'}`,
                );
                expect(problems.length === 0, problems.join('\n'));
            });
        }

        if (once) {
            // the panel's answers that are not pages: a fixed word each
            const others = async (): Promise<{ what: string; response: Response }[]> => {
                const auth = { Authorization: `Basic ${Buffer.from(`admin:${ADMIN_PASSWORD}`).toString('base64')}` };
                const base = ADMIN_URL;
                const get = (path: string, headers: Record<string, string> = auth): Promise<Response> =>
                    fetch(`${base}${path}`, { redirect: 'manual', headers });
                return [
                    { what: '404 unknown address', response: await get(`/admin/${enc(marker('rfother'))}`) },
                    { what: '405 GET of a form', response: await get(`/admin/delete?site=${enc(marker('rfdel'))}`) },
                    {
                        what: '403 form without the token',
                        response: await fetch(`${base}/admin/theme`, {
                            method: 'POST',
                            redirect: 'manual',
                            headers: { ...auth, 'Content-Type': 'application/x-www-form-urlencoded' },
                            body: new URLSearchParams({ theme: marker('rftheme'), next: '/admin/' }).toString(),
                        }),
                    },
                    // no credentials at all: not a wrong password, so it is no step towards the lockout
                    { what: '401 sign-in challenge', response: await get('/admin/', {}) },
                ];
            };
            const answers = await others();
            const bodies = await Promise.all(answers.map(async (a) => ({ ...a, body: await a.response.text() })));
            await t.step('the answers that are not pages reflect nothing a request sent', () => {
                for (const { what, response, body } of bodies) {
                    const h = response.headers;
                    t.note(
                        `${what}: ${response.status} "${body.slice(0, 40)}" Content-Type=${h.get('content-type') ?? '-'} ` +
                            `nosniff=${h.get('x-content-type-options') ?? '-'} CSP=${h.get('content-security-policy') === null ? '-' : 'yes'}`,
                    );
                    expect(
                        !body.includes('phx') && !body.includes('<'),
                        `${what} reflected the request: ${body.slice(0, 80)}`,
                    );
                }
                return Promise.resolve();
            });
            await t.step(
                'the answers that are not pages say they are plain text, with nosniff and a CSP',
                () => {
                    const bare = bodies.filter(
                        ({ response: { headers } }) =>
                            !(headers.get('content-type') ?? '').startsWith('text/plain') ||
                            headers.get('x-content-type-options') !== 'nosniff' ||
                            headers.get('content-security-policy') === null,
                    );
                    expect(bare.length === 0, `without them: ${bare.map((b) => b.what).join(', ')}`);
                    return Promise.resolve();
                },
                { finding: 'E1' },
            );
        }

        await t.step('alerts carry the invite label as plain text', async () => {
            const got = await alerts();
            const label = marker(`${proxy}label`);
            const ntfy = got.ntfy.filter((m) => `${m.title ?? ''} ${m.body}`.includes(`phx${proxy}label`));
            const hook = got.webhook.filter((m) => JSON.stringify(m).includes(`phx${proxy}label`));
            t.note(`ntfy messages with the label: ${ntfy.length}; webhook: ${hook.length}`);
            for (const m of ntfy.slice(0, 2)) t.note(`ntfy: ${m.title ?? ''} | ${m.body.slice(0, 120)}`);
            expect(
                ntfy.length + hook.length > 0,
                'no alert carried the label (the step may be looking in the wrong place)',
            );
            // plain text: the label as typed, neither escaped (it would show "&lt;") nor cut
            expect(
                ntfy.every((m) => `${m.title ?? ''} ${m.body}`.includes(label)),
                'an ntfy alert carries the label altered',
            );
        });

        if (inviteId !== undefined) await revokeInvite(inviteId);
        await kickAll(service);
    },
});
