import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createAlerter } from '../lib/alerts.ts';
import type { DeliveryRequest } from '../lib/alerts.ts';
import { parseRange } from '../lib/cidr.ts';
import { KEEP_AFTER_END_MS, MAX_LIVE_INVITES, customTime, hashToken } from '../lib/invites.ts';
import { filePolicyProvider, parseConfig } from '../lib/policy.ts';
import { parseInterval } from '../lib/time.ts';
import {
    ADMIN_AUTH,
    adminToken,
    dumpDatabase,
    IPV4_ONE,
    IPV4_TWO,
    IPV4_US,
    legacyState,
    queryDatabase,
    TOTP_SECRET,
    startApp,
    visit,
} from './helpers.ts';
import type { Client } from './helpers.ts';
import { decodeQr, svgModules } from './qr_decode.ts';

const MUM_KEY = 'mums-secret-key-0123456789';
const TOTP_KEY = 'totp-site-secret-key-0123456';
const GEO_KEY = 'geo-site-secret-key-01234567';
const GB_IP = '81.2.69.142';
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const MINUTE = 60 * 1000;

const CONFIG = {
    default: {
        keys: [{ label: 'Mum', key: MUM_KEY }],
        fixedTimeout: '2h',
        slidingTimeout: '30m',
        publicUrl: 'https://media.example.com/',
    },
    plain: { keys: ['plain-site-secret-key-012345678'] },
    totp: { keys: [TOTP_KEY], totp: [TOTP_SECRET] },
    geo: { keys: [GEO_KEY], geoAllow: ['GB'] },
    nokeys: { geoAllow: ['GB'] },
};

const sites = (config: Record<string, unknown> = CONFIG) =>
    filePolicyProvider(parseConfig(JSON.stringify({ sites: config }), parseInterval, parseRange).sites);

const tempFile = (t: TestContext, name = 'state.db'): string => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pinhole-invites-'));
    t.after(() => {
        fs.rmSync(dir, { recursive: true, force: true });
    });
    return path.join(dir, name);
};

const captureLogs = async (action: () => unknown): Promise<string> => {
    const lines: string[] = [];
    const original = console.log;
    console.log = (line) => lines.push(String(line));
    try {
        await action();
    } finally {
        console.log = original;
    }
    return lines.join('\n');
};

interface Rig {
    R: Awaited<ReturnType<typeof startApp>>;
    clock: { now: number };
    // webhook documents and ntfy requests, as they were sent
    hooks: Record<string, unknown>[];
    ntfy: DeliveryRequest[];
    settle: () => Promise<void>;
    csrf: () => Promise<string>;
    create: (fields?: Record<string, string>) => Promise<{ status: number; text: string; token: string }>;
    revoke: (id: string, token?: string) => { expect: (status: number) => Promise<void> };
    overview: () => Promise<string>;
}

// An app with invites, a clock the test moves and recording alert transports.
const rig = async (
    t: TestContext,
    {
        policy = sites(),
        stateFile,
        clock = { now: Date.UTC(2030, 0, 1, 12) },
    }: Partial<Parameters<typeof startApp>[1]> & {
        clock?: { now: number };
    } = {},
): Promise<Rig> => {
    const hooks: Record<string, unknown>[] = [];
    const ntfy: DeliveryRequest[] = [];
    const alerts = createAlerter(
        { webhookUrl: 'https://hooks.example.com/nginx-pinhole', ntfyUrl: 'https://ntfy.example.com/nginx-pinhole' },
        {
            now: () => clock.now,
            sender: (request) => {
                if (request.destination === 'webhook') hooks.push(JSON.parse(request.body) as Record<string, unknown>);
                else ntfy.push(request);
                return Promise.resolve();
            },
            countryOf: (ip) => (ip.startsWith('81.2.69.') ? 'GB' : ip.startsWith('8.8.8.') ? 'US' : undefined),
        },
    );
    const R = await startApp(t, {
        logLevel: 'debug',
        policy,
        now: () => clock.now,
        alerts,
        ...(stateFile === undefined ? {} : { stateFile }),
    });
    const auth = { authorization: ADMIN_AUTH };
    const overview = async () =>
        (await R.admin.get('/admin/invites').set('authorization', auth.authorization).expect(200)).text;
    const csrf = async () => {
        const match = /name="token" value="([\w-]+)"/.exec(await overview());
        assert.ok(match?.[1], 'the page carries a token in its forms');
        return match[1];
    };
    return {
        R,
        clock,
        hooks,
        ntfy,
        settle: () => new Promise<void>((resolve) => setImmediate(resolve)),
        csrf,
        overview,
        create: async (fields = {}) => {
            const token = await csrf();
            const reply = await R.admin
                .post('/admin/invites/create')
                .set('authorization', auth.authorization)
                .form({
                    token,
                    site: 'default',
                    label: "Dave's TV",
                    redeem: '48h',
                    access: '24h',
                    idle: 'default',
                    ...fields,
                });
            const link = /<code id="invite-link">([^<]*)<\/code>/.exec(reply.text)?.[1] ?? '';
            return { status: reply.status, text: reply.text, token: /\?([\w-]{43})$/.exec(link)?.[1] ?? '' };
        },
        revoke: (id, token) => ({
            expect: async (status) => {
                const reply = await R.admin
                    .post('/admin/invites/revoke')
                    .set('authorization', auth.authorization)
                    .form({ token: token ?? (await csrf()), id });
                assert.equal(reply.status, status, `revoke answered ${reply.status}`);
            },
        }),
    };
};

// the id of the nth invite of the overview page (newest first)
const inviteIds = (page: string): string[] =>
    [...page.matchAll(/name="id" value="([0-9a-f]{16})"/g)].map((m) => m[1] ?? '');

const only = <T>(list: T[]): T => {
    const [item] = list;
    assert.ok(item !== undefined);
    return item;
};

const redeem = (R: Client, token: string, ip: string, site = '/verify') => visit(R, site, ip, `/?${token}`);
const plain = (R: Client, ip: string, site = '/verify') => visit(R, site, ip, '/');

// ---- creating ----

test('creating an invite shows the link once, with the public URL, and the list never shows it again', async (t) => {
    const { create, overview } = await rig(t);
    const { status, text, token } = await create();
    assert.equal(status, 200);
    assert.equal(token.length, 43, 'a token is 32 random bytes in base64url');
    assert.ok(text.includes(`<code id="invite-link">https://media.example.com/?${token}</code>`), 'the full link');
    assert.ok(text.includes('This link is shown only once'));
    assert.ok(text.includes('id="copy-link"'), 'a copy button');
    assert.match(text, /<script nonce="[\w-]+">/);
    const page = await overview();
    assert.ok(!page.includes(token), 'the token is on the overview page');
    assert.ok(page.includes('Dave&#39;s TV'), 'the label is listed');
    assert.ok(page.includes('pending until'));
    assert.ok(page.includes('revoke'));
});

test('without a publicUrl the link is shown from the slash, with a note', async (t) => {
    const { create } = await rig(t);
    const { text, token } = await create({ site: 'plain' });
    assert.ok(text.includes(`<code id="invite-link">/?${token}</code>`));
    assert.match(text, /no <code>publicUrl<\/code> setting/);
    assert.ok(!text.includes('<svg class="qr"'), 'half a link is not worth a QR code');
    assert.ok(!text.includes('id="qr-refused"'));
});

// ---- the QR code of the link ----

const qrOf = (page: string): string => /<svg class="qr"[\s\S]*?<\/svg>/.exec(page)?.[0] ?? '';

test('the page that shows the link also shows a QR code of exactly that link', async (t) => {
    const { create, overview } = await rig(t);
    const { status, text, token } = await create();
    assert.equal(status, 200);
    const svg = qrOf(text);
    assert.ok(svg, 'the page has a QR code');
    assert.equal(decodeQr(svgModules(svg)).text, `https://media.example.com/?${token}`);
    assert.match(
        text,
        /<figure class="qr-frame"><svg class="qr"[^>]*>.*<\/svg><figcaption>[^<]+<\/figcaption><\/figure>/,
    );

    // named for a screen reader without the secret
    assert.ok(svg.includes('role="img" aria-label="QR code of the invite link"'));
    assert.equal(text.split(token).length - 1, 1, 'the token is on the page once, as the link itself');
    // drawn dark on light whatever the theme, and sized by the style sheet only
    assert.ok(svg.includes('fill="#ffffff"') && svg.includes('fill="#000000"'));
    assert.ok(!/\sstyle=/.test(text), 'no inline style attributes, which the CSP would block');
    assert.match(text, /\.qr \{[^}]*width:/);

    assert.ok(!(await overview()).includes('<svg class="qr"'), 'the list has no QR code');
});

test('the QR code is the same in every theme', async (t) => {
    const { R, csrf } = await rig(t);
    for (const theme of ['light', 'dark']) {
        const reply = await R.admin
            .post('/admin/invites/create')
            .set('authorization', ADMIN_AUTH)
            .set('cookie', `admin_theme=${theme}`)
            .form({ token: await csrf(), site: 'default', label: 'x', redeem: '48h', access: '24h', idle: 'default' })
            .expect(200);
        assert.ok(reply.text.includes(`data-theme="${theme}"`), theme);
        const svg = qrOf(reply.text);
        assert.ok(svg.includes('<rect width="'), theme);
        assert.ok(svg.includes('fill="#ffffff"/><path fill="#000000"'), theme);
        assert.match(String(reply.headers['cache-control']), /no-store/);
    }
});

test('the longest link that fits has a QR code; a longer one has none, and the page says why', async (t) => {
    // a link is the publicUrl, "/?" and 43 characters: 213 bytes with a publicUrl of 168
    const url = (length: number) => `https://media.example.com/${'a'.repeat(length - 26)}`;
    const policy = sites({
        default: { keys: [MUM_KEY], publicUrl: url(168) },
        long: { keys: ['long-site-secret-key-0123456789'], publicUrl: url(169) },
    });
    const { create } = await rig(t, { policy });

    const fits = await create();
    assert.equal(fits.status, 200);
    const decoded = decodeQr(svgModules(qrOf(fits.text)));
    assert.equal(decoded.text, `${url(168)}/?${fits.token}`);
    assert.equal(decoded.text.length, 213);
    assert.equal(decoded.version, 10);

    const tooLong = await create({ site: 'long' });
    assert.equal(tooLong.status, 200, 'the invite is still made');
    assert.ok(tooLong.text.includes(`<code id="invite-link">${url(169)}/?${tooLong.token}</code>`), 'with its link');
    assert.ok(!tooLong.text.includes('<svg class="qr"'), 'no broken code');
    assert.match(
        tooLong.text,
        /<p class="note" id="qr-refused">No QR code is shown: the link is longer than the 213 bytes/,
    );
});

test('an invite label follows the rules of key labels', async (t) => {
    const { create, overview } = await rig(t);
    for (const label of ['', '   ', 'x'.repeat(65), 'tab\there', 'zero​width', 'line\nbreak']) {
        const { status, text } = await create({ label });
        assert.equal(status, 400, JSON.stringify(label));
        assert.ok(!text.includes('<code id="invite-link">'));
    }
    assert.equal((await create({ label: 'x'.repeat(64) })).status, 200, 'exactly 64 is fine');
    assert.equal((await create({ label: '  Mum  ' })).status, 200);
    assert.ok((await overview()).includes('>Mum<'), 'trimmed');
});

test('the times must be among the offered choices, and the site must have keys', async (t) => {
    const { create, overview } = await rig(t);
    for (const bad of [
        { redeem: '5m' },
        { redeem: '' },
        { access: '1d' },
        { access: '4H' },
        { idle: '5m' },
        { idle: 'never' },
        { site: 'nokeys' },
        { site: 'missing' },
        { site: '' },
    ]) {
        assert.equal((await create(bad)).status, 400, JSON.stringify(bad));
    }
    for (const redeem of ['1h', '24h', '48h', '7d']) assert.equal((await create({ redeem })).status, 200, redeem);
    for (const access of ['4h', '24h', '3d', '7d', '14d']) assert.equal((await create({ access })).status, 200, access);
    for (const idle of ['default', '1h', '12h', 'none']) assert.equal((await create({ idle })).status, 200, idle);
    assert.ok((await overview()).includes('has no keys'), 'the keyless site says why it has no form');
});

test('there is a limit of 50 live invites per site; ended ones do not count', async (t) => {
    const { create, revoke, overview, clock } = await rig(t);
    for (let i = 0; i < MAX_LIVE_INVITES; i++) assert.equal((await create({ label: `guest ${i}` })).status, 200);
    const refusedCreate = await create({ label: 'one too many' });
    assert.equal(refusedCreate.status, 409);
    assert.match(refusedCreate.text, /limit/);
    // another site has its own limit
    assert.equal((await create({ site: 'plain' })).status, 200);
    // revoking one makes room
    const [id] = inviteIds(await overview());
    assert.ok(id);
    await revoke(id).expect(303);
    assert.equal((await create({ label: 'now it fits' })).status, 200);
    assert.equal((await create({ label: 'but not another' })).status, 409);
    // all of them run out: room again
    clock.now += 3 * DAY;
    assert.equal((await create({ label: 'after expiry' })).status, 200);
});

// ---- redeeming ----

test('opening the link lets the visitor in, and only that address; the invite is bound to it', async (t) => {
    const { R, create, overview, hooks, settle } = await rig(t);
    const { token } = await create();
    await plain(R, IPV4_ONE).expect(403);
    await redeem(R, token, IPV4_ONE).expect(200);
    await plain(R, IPV4_ONE).expect(200);
    await plain(R, IPV4_TWO).expect(403);
    const page = await overview();
    assert.match(page, new RegExp(`redeemed by ${IPV4_ONE.replaceAll('.', '\\.')} at`));
    const site = (await R.admin.get('/admin/services/default').set('authorization', ADMIN_AUTH).expect(200)).text;
    assert.ok(site.includes('Dave&#39;s TV (invite)'), 'the whitelist shows who it is');
    await settle();
    const redeemed = hooks.filter((h) => h['event'] === 'invite_redeemed');
    assert.equal(redeemed.length, 1);
    assert.equal(only(redeemed)['label'], "Dave's TV");
    assert.equal(only(redeemed)['site'], 'default');
    assert.equal(only(redeemed)['ip'], IPV4_ONE);
    assert.ok(typeof only(redeemed)['accessEndsAt'] === 'string');
});

test('an invite works on the site it was made for and on no other', async (t) => {
    const { R, create } = await rig(t);
    const { token } = await create({ site: 'plain' });
    await redeem(R, token, IPV4_ONE).expect(403); // the default site
    await redeem(R, token, IPV4_ONE, '/verify?totp').expect(403);
    await redeem(R, token, IPV4_ONE, '/verify?plain').expect(200);
    await plain(R, IPV4_ONE).expect(403);
    await plain(R, IPV4_ONE, '/verify?plain').expect(200);
});

test('the default site is the same site for /verify and /verify?default, and a revoke clears either', async (t) => {
    const { R, create, overview, revoke } = await rig(t);
    const { token } = await create();
    await redeem(R, token, IPV4_ONE, '/verify?default').expect(200);
    await plain(R, IPV4_ONE, '/verify?default').expect(200);
    const [id] = inviteIds(await overview());
    assert.ok(id);
    await revoke(id).expect(303);
    await plain(R, IPV4_ONE, '/verify?default').expect(403);
});

test('invites created on default are redeemed through either path, and the entry is seen through both', async (t) => {
    const { R, create } = await rig(t);
    const first = await create();
    await redeem(R, first.token, IPV4_ONE, '/verify').expect(200);
    await plain(R, IPV4_ONE, '/verify?default').expect(200);
    await plain(R, IPV4_ONE, '/verify').expect(200);
    const second = await create({ label: 'Other TV' });
    await redeem(R, second.token, IPV4_TWO, '/verify?default').expect(200);
    await plain(R, IPV4_TWO, '/verify').expect(200);
});

test('wrong keys, wrong links and wrong codes lock an address out of redeeming a good link', async (t) => {
    const { R, create } = await rig(t);
    const { token } = await create();
    for (let i = 0; i < 4; i++) await redeem(R, `not-a-link-${i}`, IPV4_TWO).expect(403);
    for (let i = 0; i < 3; i++) await redeem(R, `wrong-key-${i}`, IPV4_TWO, '/verify?plain').expect(403);
    for (let i = 0; i < 3; i++) await redeem(R, `wrong-code-${i}:000000`, IPV4_TWO, '/verify?totp').expect(403);
    await redeem(R, token, IPV4_TWO).expect(403);
    // another address is not affected, and the link is still good
    await redeem(R, token, IPV4_ONE).expect(200);
});

test('redeeming skips TOTP and key isolation, but not the geo rules', async (t) => {
    const { R, create } = await rig(t);
    // a TOTP site: the key alone is not enough, the invite is
    await visit(R, '/verify?totp', IPV4_TWO, `/?${TOTP_KEY}`).expect(403);
    const guest = await create({ site: 'totp' });
    await redeem(R, guest.token, IPV4_ONE, '/verify?totp').expect(200);
    await plain(R, IPV4_ONE, '/verify?totp').expect(200);

    // a geo site: the wrong country is refused and does not use the invite up
    const abroad = await create({ site: 'geo' });
    await redeem(R, abroad.token, IPV4_US, '/verify?geo').expect(403);
    await plain(R, IPV4_US, '/verify?geo').expect(403);
    await redeem(R, abroad.token, GB_IP, '/verify?geo').expect(200);
    await plain(R, GB_IP, '/verify?geo').expect(200);
});

test('a second address opening a redeemed link is refused and raises invite_reuse; the first still works', async (t) => {
    const { R, create, hooks, ntfy, settle } = await rig(t);
    const { token } = await create();
    await redeem(R, token, IPV4_ONE).expect(200);
    await redeem(R, token, IPV4_TWO).expect(403);
    await plain(R, IPV4_TWO).expect(403);
    await redeem(R, token, IPV4_TWO).expect(403);
    await settle();
    const reuse = hooks.filter((h) => h['event'] === 'invite_reuse');
    assert.equal(reuse.length, 1, 'one alert for the same invite and address, however often it is tried');
    assert.deepEqual(
        { label: reuse[0]?.['label'], boundIp: reuse[0]?.['boundIp'], ip: reuse[0]?.['ip'], site: reuse[0]?.['site'] },
        { label: "Dave's TV", boundIp: IPV4_ONE, ip: IPV4_TWO, site: 'default' },
    );
    const sent = ntfy.find((request) => request.headers['Title'] === 'Nginx Pinhole: invite used from another network');
    assert.equal(sent?.headers['Priority'], 'high');
    // the bound address is not affected
    await redeem(R, token, IPV4_ONE).expect(200);
    await plain(R, IPV4_ONE).expect(200);
    // a different address is a new alert
    await redeem(R, token, GB_IP).expect(403);
    await settle();
    assert.equal(hooks.filter((h) => h['event'] === 'invite_reuse').length, 2);
});

test('wrong attempts at a forwarded link count as failed attempts for that address', async (t) => {
    const { R, create, hooks, settle } = await rig(t);
    const { token } = await create();
    await redeem(R, token, IPV4_ONE).expect(200);
    for (let attempt = 0; attempt < 10; attempt++) await redeem(R, token, IPV4_TWO).expect(403);
    await settle();
    assert.equal(hooks.filter((h) => h['event'] === 'failures').length, 1, 'ten failures raise the failures alert');
});

test('a link that is not redeemed in its window is refused like a wrong key, without an alert', async (t) => {
    const { R, create, clock, hooks, settle, overview } = await rig(t);
    const { token } = await create({ redeem: '1h' });
    clock.now += HOUR - MINUTE;
    // just inside the window, from a visitor who then does not come
    clock.now += 2 * MINUTE;
    await redeem(R, token, IPV4_ONE).expect(403);
    await settle();
    assert.equal(hooks.filter((h) => h['event'] === 'invite_reuse' || h['event'] === 'invite_redeemed').length, 0);
    assert.match(await overview(), /expired at .*never used/);
    // the exact end of the window is outside it
    const exact = await create({ redeem: '1h', label: 'exact' });
    clock.now += HOUR;
    await redeem(R, exact.token, IPV4_ONE).expect(403);
});

test('access ends at the fixed duration, whatever the visitor does', async (t) => {
    const { R, create, clock, overview } = await rig(t);
    const { token } = await create({ access: '4h', idle: '1h' });
    await redeem(R, token, IPV4_ONE).expect(200);
    for (let hours = 0; hours < 3; hours++) {
        clock.now += 50 * MINUTE; // always within the idle timeout
        await plain(R, IPV4_ONE).expect(200);
    }
    clock.now += 50 * MINUTE; // 3h20 in
    await plain(R, IPV4_ONE).expect(200);
    clock.now += 41 * MINUTE; // past 4h
    await plain(R, IPV4_ONE).expect(403);
    await redeem(R, token, IPV4_ONE).expect(403);
    assert.match(await overview(), /expired at/);
});

test('the idle timeout is the site default, a chosen one, or none', async (t) => {
    const { R, create, clock } = await rig(t);
    // site default: 30m on the default site
    const byDefault = await create({ idle: 'default', access: '7d', label: 'default idle' });
    await redeem(R, byDefault.token, IPV4_ONE).expect(200);
    clock.now += 29 * MINUTE;
    await plain(R, IPV4_ONE).expect(200);
    clock.now += 31 * MINUTE;
    await plain(R, IPV4_ONE).expect(403);
    // once idle for too long the link is spent: even the same address cannot use it again
    await redeem(R, byDefault.token, IPV4_ONE).expect(403);

    // 12 hours: far beyond the site's 30 minutes, within its own
    const twelve = await create({ idle: '12h', access: '7d', label: 'twelve' });
    await redeem(R, twelve.token, IPV4_TWO).expect(200);
    clock.now += 11 * HOUR;
    await plain(R, IPV4_TWO).expect(200);
    clock.now += 13 * HOUR;
    await plain(R, IPV4_TWO).expect(403);

    // none: only the access duration ends it
    const none = await create({ idle: 'none', access: '3d', label: 'none' });
    await redeem(R, none.token, GB_IP).expect(200);
    clock.now += 2 * DAY + 23 * HOUR;
    await plain(R, GB_IP).expect(200);
    clock.now += 2 * HOUR;
    await plain(R, GB_IP).expect(403);
});

test('an invite works whatever the policy timeouts are, and key entries are unaffected next to it', async (t) => {
    const { R, create, clock } = await rig(t);
    const { token } = await create({ idle: 'none', access: '24h' });
    await redeem(R, token, IPV4_ONE).expect(200);
    await visit(R, '/verify', IPV4_TWO, `/?${MUM_KEY}`).expect(200);
    // a key login purges expired entries; the invite's entry must survive it
    clock.now += 3 * HOUR;
    await plain(R, IPV4_TWO).expect(403); // Mum's entry: fixed 2h
    await visit(R, '/verify', IPV4_TWO, `/?${MUM_KEY}`).expect(200);
    await plain(R, IPV4_ONE).expect(200);
});

// ---- revoking ----

test('revoking a pending invite makes its link worthless', async (t) => {
    const { R, create, revoke, overview, hooks, settle } = await rig(t);
    const { token } = await create();
    const [id] = inviteIds(await overview());
    assert.ok(id);
    await revoke(id).expect(303);
    await redeem(R, token, IPV4_ONE).expect(403);
    await plain(R, IPV4_ONE).expect(403);
    const page = await overview();
    assert.match(page, /revoked at/);
    assert.ok(!page.includes('name="id"'), 'a revoked invite has no revoke button');
    await settle();
    assert.equal(hooks.filter((h) => h['event'] === 'invite_reuse').length, 0, 'revoked links are not "forwarded"');
    // revoking again, or something that does not exist
    await revoke(id).expect(409);
    await revoke('0123456789abcdef').expect(404);
});

test('revoking a redeemed invite also removes the whitelist entry it made', async (t) => {
    const { R, create, revoke, overview } = await rig(t);
    const { token } = await create();
    await redeem(R, token, IPV4_ONE).expect(200);
    await visit(R, '/verify', IPV4_TWO, `/?${MUM_KEY}`).expect(200);
    await plain(R, IPV4_ONE).expect(200);
    const [id] = inviteIds(await overview());
    assert.ok(id);
    await revoke(id).expect(303);
    await plain(R, IPV4_ONE).expect(403);
    await redeem(R, token, IPV4_ONE).expect(403);
    await plain(R, IPV4_TWO).expect(200); // somebody else's entry stays
    assert.ok(!(await overview()).includes(`>${IPV4_ONE}<`), 'the address is gone from the whitelist');
});

test('removing an invite visitor from the whitelist ends the invite; the link cannot be used again', async (t) => {
    const { R, create, overview } = await rig(t);
    const { token } = await create();
    await redeem(R, token, IPV4_ONE).expect(200);
    const token2 = await adminToken(R);
    await R.admin
        .post(`/admin/delete?ip=${IPV4_ONE}&whitelist=default&token=${token2}`)
        .set('authorization', ADMIN_AUTH)
        .expect(303);
    await plain(R, IPV4_ONE).expect(403);
    await redeem(R, token, IPV4_ONE).expect(403);
    assert.match(await overview(), /access ended early/);
});

test('expired and revoked invites stay listed for 7 days, then are purged', async (t) => {
    const { create, revoke, overview, clock } = await rig(t);
    await create({ label: 'unused', redeem: '1h' });
    await create({ label: 'to revoke' });
    const ids = inviteIds(await overview());
    const revokeId = ids[0];
    assert.ok(revokeId);
    await revoke(revokeId).expect(303);
    clock.now += 2 * HOUR; // "unused" has now expired
    let page = await overview();
    assert.ok(page.includes('unused') && page.includes('to revoke'));
    clock.now += KEEP_AFTER_END_MS - 3 * HOUR; // 7 days after the revoke, less one hour... still kept
    page = await overview();
    assert.ok(page.includes('to revoke'), 'kept for the full 7 days');
    clock.now += 2 * HOUR;
    page = await overview();
    assert.ok(!page.includes('to revoke') && !page.includes('unused'), 'purged after 7 days');
    assert.ok(page.includes('No invites.'));
});

// ---- who may do it ----

test('creating and revoking need the token, a POST, and the admin password', async (t) => {
    const { R, create, overview, csrf } = await rig(t);
    const { token } = await create();
    const [id] = inviteIds(await overview());
    assert.ok(id);
    const good = await csrf();
    const fields = { site: 'default', label: 'x', redeem: '48h', access: '24h', idle: 'default' };
    const post = (url: string) => R.admin.post(url).set('authorization', ADMIN_AUTH);
    for (const url of ['/admin/invites/create', '/admin/invites/revoke']) {
        await post(url)
            .form({ ...fields, id })
            .expect(403); // no token
        await post(url)
            .form({ ...fields, id, token: 'wrong' })
            .expect(403);
        // in the URL is not enough: it would end up in logs
        await post(`${url}?token=${good}`)
            .form({ ...fields, id })
            .expect(403);
        await R.admin.get(url).set('authorization', ADMIN_AUTH).expect(405);
        await R.admin
            .post(url)
            .form({ ...fields, id, token: good })
            .expect(401); // no password
    }
    assert.match(await overview(), /pending until/, 'nothing was revoked');
    assert.equal((await create({ label: 'only counted once' })).status, 200);
    await redeem(R, token, IPV4_ONE).expect(200);
    // a body that is too large is refused, not read for ever
    await post('/admin/invites/create')
        .form({ ...fields, token: good, label: 'x'.repeat(10_000) })
        .expect(413);
});

// One site's folded section of the Invites page.
const sectionOf = (page: string, name: string): string =>
    new RegExp(
        `<details class="fold card invites" id="inv-${name}"[^]*?</table></div></div></details>|<details class="fold card invites" id="inv-${name}"[^]*?</p></div></details>`,
    ).exec(page)?.[0] ?? '';

test('the Invites page says with each form that the link and QR code are shown once, and what a site without publicUrl misses', async (t) => {
    const R = await startApp(t, { policy: sites() });
    const page = (await R.admin.get('/admin/invites').set('authorization', ADMIN_AUTH).expect(200)).text;
    const once = 'After you create an invite, its link and a QR code are shown once.';
    const hint = 'Set <code>publicUrl</code> for this service in the config file to get a full link and QR code.';
    assert.ok(sectionOf(page, 'default').includes(`<p class="note invite-hint">${once}</p>`));
    assert.ok(sectionOf(page, 'plain').includes(`<p class="note invite-hint">${once} ${hint}</p>`));
    // a site that cannot have invites has no form, so nothing to explain
    assert.ok(sectionOf(page, 'nokeys').includes('This service has no keys'));
    assert.ok(!sectionOf(page, 'nokeys').includes('invite-hint') && !sectionOf(page, 'nokeys').includes('<form'));
});

test('the Invites page folds each site away under its name, with its live invites counted', async (t) => {
    const { R, create, overview, revoke } = await rig(t);
    await create({ label: 'Plumber' });
    const used = await create({ label: 'Aunt' });
    await redeem(R, used.token, GB_IP).expect(200);
    await create({ site: 'plain', label: 'Guest' });
    const page = await overview();
    const opened = (html: string): string[] =>
        [...html.matchAll(/<details class="fold card invites" id="inv-(\w+)" data-site="\w+" open>/g)].map(
            (match) => match[1] ?? '',
        );
    // several sites: all closed, each summary with the site's name and what is live in it
    assert.deepEqual(opened(page), []);
    assert.equal(page.match(/<details class="fold card invites" id="inv-/g)?.length, 5);
    assert.ok(
        sectionOf(page, 'default').includes(
            '<summary><h2 class="fold-title">Service "default"</h2><span class="fold-state"><span class="tally" data-count="pending">Pending <strong>1</strong></span><span class="tally" data-count="active">In use <strong>1</strong></span></span></summary>',
        ),
        sectionOf(page, 'default').slice(0, 500),
    );
    assert.match(
        sectionOf(page, 'plain'),
        /data-count="pending">Pending <strong>1<\/strong>[^]*?In use <strong>0<\/strong>/,
    );
    assert.match(sectionOf(page, 'totp'), /Pending <strong>0<\/strong>[^]*?<p class="note">No invites\.<\/p>/);
    // a site without keys has nothing to count
    assert.ok(!sectionOf(page, 'nokeys').includes('fold-state'));
    // the list is inside its site's section
    assert.ok(sectionOf(page, 'default').includes('>Plumber</td>') && !sectionOf(page, 'plain').includes('Plumber'));

    // "?service=" opens that one, and the forms of the page come back to the same address
    const get = async (where: string) => (await R.admin.get(where).set('authorization', ADMIN_AUTH).expect(200)).text;
    const targeted = await get('/admin/invites?service=plain');
    assert.deepEqual(opened(targeted), ['plain']);
    assert.ok(targeted.includes('<input type="hidden" name="next" value="/admin/invites?service=plain" />'));
    // a site that is not one of them opens nothing and is not echoed
    const nonsense = await get('/admin/invites?service=%22%3E%3Cscript%3E');
    assert.deepEqual(opened(nonsense), []);
    assert.ok(nonsense.includes('<input type="hidden" name="next" value="/admin/invites" />'));

    // after a revoke the page comes back with that site open
    const id = only(inviteIds(sectionOf(page, 'plain')));
    assert.ok(
        sectionOf(page, 'plain').includes('<input type="hidden" name="next" value="/admin/invites?service=plain">'),
    );
    const reply = await R.admin
        .post('/admin/invites/revoke')
        .set('authorization', ADMIN_AUTH)
        .form({
            token: /name="token" value="([\w-]+)"/.exec(page)?.[1] ?? '',
            id,
            next: '/admin/invites?service=plain',
        });
    assert.equal(reply.status, 303);
    assert.equal(reply.headers.location, '/admin/invites?service=plain');
    // without "next" a revoke still leads to its site
    const second = only(inviteIds(sectionOf(await overview(), 'default')).slice(0, 1));
    await revoke(second).expect(303);
    // and the page that shows a new link leads back there too
    const made = await create({ site: 'plain', label: 'Again' });
    assert.ok(made.text.includes('<a href="/admin/invites?service=plain">Back to the invites</a>'));

    // one site only: it is open without being asked for
    const single = await startApp(t, { policy: sites({ default: CONFIG.default }) });
    const alone = (await single.admin.get('/admin/invites').set('authorization', ADMIN_AUTH).expect(200)).text;
    assert.deepEqual(opened(alone), ['default']);
});

test('"Create invite" is a link to a page with the form, and a dialog with the same form for the script to open', async (t) => {
    const { R, csrf } = await rig(t);
    const token = await csrf();
    const get = (where: string) => R.admin.get(where).set('authorization', ADMIN_AUTH);
    const fields = ['name="label" required maxlength="64"', 'name="redeem"', 'name="access"', 'name="idle"'];
    for (const where of ['/admin/invites', '/admin/services/plain']) {
        const page = (await get(where).expect(200)).text;
        // the button is a link that works without scripts, named for its site
        assert.ok(
            page.includes(
                '<a class="button primary create-invite" href="/admin/invites/new?service=plain" data-dialog="new-invite-plain" aria-label="Create an invite for service &quot;plain&quot;">Create invite</a>',
            ),
            where,
        );
        // the dialog is closed until the script opens it, has a name, and posts like the page does
        const dialog =
            /<dialog class="modal" id="new-invite-plain" aria-labelledby="new-invite-plain-title">[^]*?<\/dialog>/.exec(
                page,
            )?.[0] ?? '';
        assert.ok(dialog.includes('<h2 id="new-invite-plain-title">Create an invite for service "plain"</h2>'), where);
        assert.ok(!/<dialog[^>]*\sopen/.test(page), where);
        assert.ok(dialog.includes('<form method="post" action="/admin/invites/create" class="invite-form">'));
        assert.ok(dialog.includes(`<input type="hidden" name="token" value="${token}">`));
        assert.ok(dialog.includes('<input type="hidden" name="site" value="plain">'));
        for (const field of fields) assert.ok(dialog.includes(field), `${where} ${field}`);
        assert.ok(dialog.includes('data-dialog-close>Cancel</a>'));
        // the form is nowhere else on the page: one per site
        assert.equal(page.split('name="site" value="plain"').length - 1, 1, where);
    }
    // a site's page has only its own
    assert.ok(!(await get('/admin/services/plain').expect(200)).text.includes('new-invite-default'));
    assert.ok(!(await get('/admin/services/nokeys').expect(200)).text.includes('create-invite'));

    // the page of the form: the same fields, the same address, the same token
    const alone = await get('/admin/invites/new?service=plain').expect(200);
    assert.match(alone.text, /<h1><span class="h1-text">Create an invite for service "plain"<\/span><\/h1>/);
    assert.ok(alone.text.includes('<form method="post" action="/admin/invites/create" class="invite-form">'));
    assert.ok(alone.text.includes(`<input type="hidden" name="token" value="${token}">`));
    for (const field of fields) assert.ok(alone.text.includes(field), field);
    assert.ok(
        alone.text.includes('<a class="button" href="/admin/invites?service=plain" data-dialog-close>Cancel</a>'),
    );
    assert.ok(!alone.text.includes('<dialog class'));
    assert.match(String(alone.headers['content-security-policy']), /default-src 'none'/);
    // it makes nothing by being looked at, and exists only for a site that can have invites
    assert.ok(!(await get('/admin/invites').expect(200)).text.includes('data-invite='));
    await get('/admin/invites/new?service=nokeys').expect(400);
    await get('/admin/invites/new?service=nope').expect(400);
    await get('/admin/invites/new').expect(400);
    await R.admin.get('/admin/invites/new?service=plain').expect(401);
    const nasty = await get('/admin/invites/new?service=%3Cimg%20src%3Dx%3E').expect(400);
    assert.ok(!nasty.text.includes('<img src=x>'));
    // posting what the form holds makes the invite
    const made = await R.admin
        .post('/admin/invites/create')
        .set('authorization', ADMIN_AUTH)
        .form({ token, site: 'plain', label: 'Guest', redeem: '48h', access: '24h', idle: 'default' });
    assert.equal(made.status, 200);
    assert.match(made.text, /Invite created/);
});

test('the script opens the dialog from its link and leaves the Live view alone while one is open', () => {
    const script = fs.readFileSync(new URL('../static/admin.js', import.meta.url), 'utf8');
    assert.match(script, /closest\('a\[data-dialog\]'\)/);
    assert.match(script, /dialog\.showModal\(\)/);
    assert.match(script, /closest\('\[data-dialog-close\]'\)/);
    assert.match(script, /main\.querySelector\('dialog\[open\]'\)\) return true/);
    // a link's fragment opens the folded section it points into
    assert.match(script, /closest\('details\.fold'\)/);
});

test('in the header modes invites are unavailable: the page says so and the routes refuse', async (t) => {
    const R = await startApp(t);
    const page = (await R.admin.get('/admin/invites').set('authorization', ADMIN_AUTH).expect(200)).text;
    assert.match(page, /Invites are not available/);
    assert.ok(!page.includes('/admin/invites/create'), 'no form');
    const fields = { token: 'anything', site: 'default', label: 'x', redeem: '48h', access: '24h', idle: 'default' };
    await R.admin.post('/admin/invites/create').set('authorization', ADMIN_AUTH).form(fields).expect(403);
    await R.admin
        .post('/admin/invites/revoke')
        .set('authorization', ADMIN_AUTH)
        .form({ token: 'x', id: '0123456789abcdef' })
        .expect(403);
    // and a 43 character key is just a key
    await visit(R, '/verify', IPV4_ONE, `/?${'a'.repeat(43)}`)
        .set('x-nipw-key', 'GoodKey1')
        .expect(403);
});

test('labels are escaped on every page', async (t) => {
    const { create, overview } = await rig(t);
    const label = `<img src=x onerror=alert(1)> "quoted" 'single' &amp;`;
    const created = await create({ label });
    assert.equal(created.status, 200);
    for (const html of [created.text, await overview()]) {
        assert.ok(!html.includes('<img src=x'), 'a tag from the label came through');
        assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt; &quot;quoted&quot; &#39;single&#39; &amp;amp;'));
    }
});

test('the page that shows a link is not cached and has a strict CSP', async (t) => {
    const { R, csrf } = await rig(t);
    const reply = await R.admin
        .post('/admin/invites/create')
        .set('authorization', ADMIN_AUTH)
        .form({ token: await csrf(), site: 'default', label: 'x', redeem: '48h', access: '24h', idle: 'default' })
        .expect(200);
    assert.match(String(reply.headers['content-security-policy']), /script-src 'nonce-[\w-]+'; style-src 'nonce-/);
    assert.match(String(reply.headers['cache-control']), /no-store/);
    const nonce = /script-src 'nonce-([\w-]+)'/.exec(String(reply.headers['content-security-policy']))?.[1];
    assert.ok(reply.text.includes(`<script nonce="${nonce}">`), 'the copy script runs under the nonce');
    assert.ok(!reply.text.includes('onclick'), 'no inline handlers, which the CSP would block');
});

// ---- the token is never kept or logged ----

test('the token is never stored, written or logged; only its hash is', async (t) => {
    const file = tempFile(t);
    let token = '';
    let r: Rig | undefined;
    const logs = await captureLogs(async () => {
        r = await rig(t, { stateFile: file });
        const created = await r.create();
        token = created.token;
        await redeem(r.R, token, IPV4_ONE).expect(200);
        await redeem(r.R, token, IPV4_TWO).expect(403);
        await plain(r.R, IPV4_ONE).expect(200);
        await r.settle();
        r.R.app.persistence.flush();
    });
    assert.ok(r);
    assert.equal(token.length, 43);
    assert.ok(!logs.includes(token), 'the token is in the log');
    assert.ok(logs.includes('Invite created'), 'the creation is logged, without the token');
    assert.ok(logs.includes('Invite redeemed'));
    const saved = dumpDatabase(file);
    assert.ok(!saved.includes(token), 'the token is in the state database');
    assert.ok(saved.includes(hashToken(token)), 'its hash is');
    assert.ok(!JSON.stringify(r.hooks).includes(token), 'the token was sent in a webhook');
    assert.ok(!JSON.stringify(r.ntfy).includes(token), 'the token was sent to ntfy');
    assert.ok(!(await r.overview()).includes(token));
});

// ---- alerts ----

test('invite_created is a low priority alert without the token', async (t) => {
    const { create, hooks, ntfy, settle } = await rig(t);
    const { token } = await create({ redeem: '24h' });
    await settle();
    const created = hooks.filter((h) => h['event'] === 'invite_created');
    assert.equal(created.length, 1);
    assert.equal(only(created)['label'], "Dave's TV");
    assert.equal(only(created)['site'], 'default');
    assert.equal(only(created)['redeemBy'], new Date(Date.UTC(2030, 0, 2, 12)).toISOString());
    assert.ok(!JSON.stringify([hooks, ntfy]).includes(token));
    assert.equal(ntfy.find((r) => r.headers['Title'] === 'Nginx Pinhole: invite created')?.headers['Priority'], 'low');
});

// ---- persistence ----

test('a restart keeps pending and redeemed invites, their binding, and revocations', async (t) => {
    const file = tempFile(t);
    const clock = { now: Date.UTC(2030, 0, 1, 12) };
    const first = await rig(t, { stateFile: file, clock });
    const used = await first.create({ label: 'used', access: '7d', idle: 'none' });
    const waiting = await first.create({ label: 'waiting' });
    const dropped = await first.create({ label: 'dropped' });
    await redeem(first.R, used.token, IPV4_ONE).expect(200);
    const ids = inviteIds(await first.overview());
    assert.equal(ids.length, 3);
    // newest first: dropped, waiting, used
    await first.revoke(ids[0] ?? '').expect(303);
    first.R.app.persistence.flush();

    clock.now += 5 * HOUR;
    const second = await rig(t, { stateFile: file, clock });
    await plain(second.R, IPV4_ONE).expect(200); // the whitelist entry came back, with no idle timeout
    await redeem(second.R, used.token, IPV4_TWO).expect(403); // still bound
    await redeem(second.R, dropped.token, IPV4_TWO).expect(403); // still revoked
    await redeem(second.R, waiting.token, IPV4_TWO).expect(200); // still pending
    const page = await second.overview();
    assert.match(page, /redeemed by 1\.2\.3\.4/);
    assert.match(page, /revoked at/);
    assert.ok(page.includes('Dave&#39;s TV') || page.includes('waiting'));
    // and the list does not carry the "memory only" note
    assert.ok(!page.includes('lost when Nginx Pinhole restarts'));
});

test('without STATE_FILE the page warns that invites will be lost on restart', async (t) => {
    const { overview } = await rig(t);
    assert.match(await overview(), /kept in memory only and will be lost when Nginx Pinhole restarts/);
});

test('a revoked invite does not bring its whitelist entry back after a restart', async (t) => {
    const file = tempFile(t);
    const first = await rig(t, { stateFile: file });
    const { token } = await first.create();
    await redeem(first.R, token, IPV4_ONE).expect(200);
    first.R.app.persistence.flush();
    // the entry is in the database; the invite alone is then revoked there, as a crash could leave it
    const db = new DatabaseSync(file);
    assert.equal(db.prepare('UPDATE invites SET revoked_at = ?').run(Date.now()).changes, 1);
    db.close();
    const second = await rig(t, { stateFile: file });
    await plain(second.R, IPV4_ONE).expect(403);
});

test('a version 2 state file is imported with no invites, and invites work from then on', async (t) => {
    const file = tempFile(t, 'state.json');
    const clock = { now: Date.UTC(2030, 0, 1, 12) };
    // what the release before invites wrote: version 2, without the section
    fs.writeFileSync(file, legacyState({ default: { [IPV4_ONE]: { key: MUM_KEY, at: clock.now } } }, { version: 2 }));

    clock.now += MINUTE;
    const second = await rig(t, { stateFile: file, clock });
    await plain(second.R, IPV4_ONE).expect(200);
    second.R.app.persistence.start();
    const database = file.replace(/\.json$/, '.db');
    const invites = () => queryDatabase(database, 'SELECT COUNT(*) AS n FROM invites')[0]?.['n'];
    assert.equal(invites(), 0);
    assert.equal((await second.create()).status, 200, 'and invites work from then on');
    second.R.app.persistence.flush();
    assert.equal(invites(), 1);
});

test('a state file of an unknown or newer version is still refused, and so is a damaged invites section', async (t) => {
    const salt = Buffer.alloc(16, 7).toString('base64');
    const goodInvite = {
        id: '0123456789abcdef',
        tokenHash: 'a'.repeat(64),
        site: 'default',
        label: 'x',
        createdAt: 1,
        redeemBy: 2,
        accessMs: 3,
        idle: 'default',
    };
    const bad: Record<string, unknown> = {
        'a newer version': { version: 4, salt, whitelists: {}, invites: [] },
        'no invites section': { version: 3, salt, whitelists: {} },
        'invites that are not a list': { version: 3, salt, whitelists: {}, invites: {} },
        'an invite that is not an object': { version: 3, salt, whitelists: {}, invites: ['x'] },
        'an invite with a bad hash': { version: 3, salt, whitelists: {}, invites: [{ ...goodInvite, tokenHash: 'x' }] },
        'an invite with a bad idle': { version: 3, salt, whitelists: {}, invites: [{ ...goodInvite, idle: '5m' }] },
        'an invite bound but not redeemed': {
            version: 3,
            salt,
            whitelists: {},
            invites: [{ ...goodInvite, boundIp: IPV4_ONE }],
        },
        'a redeemed invite with a bad address': {
            version: 3,
            salt,
            whitelists: {},
            invites: [{ ...goodInvite, redeemedAt: 1, boundIp: 'nope', accessEndsAt: 5 }],
        },
    };
    for (const [name, content] of Object.entries(bad)) {
        const file = tempFile(t, 'state.json');
        fs.writeFileSync(file, JSON.stringify(content));
        await assert.rejects(startApp(t, { policy: sites(), stateFile: file }), /move the file aside/, name);
        assert.equal(fs.readFileSync(file, 'utf8'), JSON.stringify(content), `${name}: the file was changed`);
        assert.deepEqual(fs.readdirSync(path.dirname(file)), ['state.json'], `${name}: a database was made`);
    }
});

test('invites of sites that are gone from the config are dropped on start, with a notice', async (t) => {
    const file = tempFile(t);
    const first = await rig(t, { stateFile: file });
    const { token } = await first.create({ site: 'plain' });
    await redeem(first.R, token, IPV4_ONE, '/verify?plain').expect(200);
    first.R.app.persistence.flush();
    const logs = await captureLogs(async () => {
        const second = await rig(t, { stateFile: file, policy: sites({ default: CONFIG.default }) });
        await plain(second.R, IPV4_ONE, '/verify?plain').expect(403);
        assert.ok(!(await second.overview()).includes('Dave&#39;s TV'));
    });
    assert.match(logs, /Dropped 1 invite/);
});

// ---- publicUrl ----

test('publicUrl must be an absolute https URL without a query, fragment or credentials', () => {
    const parse = (publicUrl: unknown) =>
        parseConfig(
            JSON.stringify({ services: { a: { keys: ['k'.repeat(20)], publicUrl } } }),
            parseInterval,
            parseRange,
        ).sites.get('a')?.publicUrl;
    assert.equal(parse('https://media.example.com'), 'https://media.example.com');
    assert.equal(parse('https://media.example.com/'), 'https://media.example.com');
    assert.equal(parse('https://media.example.com/jelly/'), 'https://media.example.com/jelly');
    assert.equal(parse('https://media.example.com:8443'), 'https://media.example.com:8443');
    for (const bad of [
        'http://media.example.com',
        'media.example.com',
        '/relative',
        'https://media.example.com/?x=1',
        'https://media.example.com/?',
        'https://media.example.com/#top',
        'https://media.example.com/#',
        'https://user:pass@media.example.com',
        'https://',
        'ftp://media.example.com',
        'https://media example.com',
        '',
        42,
        null,
    ]) {
        assert.throws(() => parse(bad), /"publicUrl" must be/, JSON.stringify(bad));
    }
    assert.equal(parse(undefined), undefined, 'optional');
});

// ---- custom times ----

test('customTime takes whole numbers of minutes, hours or days within the bounds of its field', () => {
    assert.deepEqual(customTime('redeem', '5', 'm'), { ms: 5 * MINUTE });
    assert.deepEqual(customTime('redeem', '30', 'd'), { ms: 30 * DAY });
    assert.deepEqual(customTime('access', '90', 'd'), { ms: 90 * DAY });
    assert.deepEqual(customTime('access', '36', 'h'), { ms: 36 * HOUR });
    assert.deepEqual(customTime('idle', '1', 'm'), { ms: MINUTE });
    assert.deepEqual(customTime('idle', ' 720 ', 'h'), { ms: 30 * DAY }, 'spaces around the number are nothing');
    for (const [field, amount, unit] of [
        ['redeem', '4', 'm'],
        ['redeem', '31', 'd'],
        ['redeem', '721', 'h'],
        ['access', '4', 'm'],
        ['access', '91', 'd'],
        ['idle', '0', 'm'],
        ['idle', '31', 'd'],
        ['idle', '999999999', 'd'],
    ] as const) {
        assert.deepEqual(customTime(field, amount, unit), { error: 'range' }, `${field} ${amount}${unit}`);
    }
    for (const amount of ['', ' ', '1.5', '1,5', '-3', '+3', '1e3', '0x10', 'ten', '१२', '1 0', '1234567890']) {
        assert.deepEqual(customTime('access', amount, 'h'), { error: 'whole' }, JSON.stringify(amount));
    }
    for (const unit of ['', 's', 'w', 'H', 'toString', '__proto__', 'constructor']) {
        assert.deepEqual(customTime('access', '3', unit), { error: 'unit' }, JSON.stringify(unit));
    }
});

test('each of the three times offers "Custom…", with a number and a unit under it that say what they are for', async (t) => {
    const { R } = await rig(t);
    const { text } = await R.admin
        .get('/admin/invites/new?service=default')
        .set('authorization', ADMIN_AUTH)
        .expect(200);
    for (const [field, name] of [
        ['redeem', 'Link works for'],
        ['access', 'Access lasts'],
        ['idle', 'Idle timeout'],
    ] as const) {
        const select = new RegExp(`<select name="${field}" data-custom-time>(.*?)</select>`, 's').exec(text)?.[1] ?? '';
        assert.match(select, /<option value="custom">Custom…<\/option>$/, `${field}: last of the choices`);
        const row = new RegExp(`<div class="custom-time" data-custom-for="${field}">(.*?)</div>`, 's').exec(text)?.[1];
        assert.ok(row !== undefined, `${field}: a row under the choice`);
        assert.match(row, new RegExp(`<input type="number" name="${field}_amount" min="1" [^>]*step="1"`));
        assert.ok(row.includes(`aria-label="${name}: custom amount"`));
        assert.ok(row.includes(`<select name="${field}_unit" aria-label="${name}: unit">`));
        assert.match(
            row,
            /<option value="m">minutes<\/option><option value="h" selected>hours<\/option><option value="d">days<\/option>/,
        );
        assert.ok(row.includes('<span class="note custom-hint">used when Custom is chosen</span>'));
    }
    // without the script the rows are always there; with it the hint goes and a row is shown when asked for
    assert.ok(!text.includes('hidden>'), 'no row is hidden by the server');
    const css = fs.readFileSync(new URL('../static/admin.css', import.meta.url), 'utf8');
    assert.match(css, /html\.js \.invite-form \.custom-hint \{\s*display: none;/);
});

test('a custom time is used, in each of the three places and in each unit', async (t) => {
    const { R, create, clock } = await rig(t);
    // the link works for 10 minutes
    const short = await create({ redeem: 'custom', redeem_amount: '10', redeem_unit: 'm', label: 'short window' });
    assert.equal(short.status, 200);
    clock.now += 9 * MINUTE;
    await redeem(R, short.token, IPV4_ONE).expect(200);
    const late = await create({ redeem: 'custom', redeem_amount: '10', redeem_unit: 'm', label: 'late' });
    clock.now += 11 * MINUTE;
    await redeem(R, late.token, IPV4_TWO).expect(403);

    // access lasts 36 hours, and the page says so
    const day = await create({ access: 'custom', access_amount: '36', access_unit: 'h', idle: 'none', label: 'x36' });
    assert.equal(day.status, 200);
    assert.ok(day.text.includes('36 hours'));
    await redeem(R, day.token, IPV4_US).expect(200);
    clock.now += 35 * HOUR;
    await plain(R, IPV4_US).expect(200);
    clock.now += 2 * HOUR;
    await plain(R, IPV4_US).expect(403);

    // access of 2 days, in days; idle for 3 minutes ends it
    const idle = await create({
        access: 'custom',
        access_amount: '2',
        access_unit: 'd',
        idle: 'custom',
        idle_amount: '3',
        idle_unit: 'm',
        label: 'three idle',
    });
    assert.equal(idle.status, 200);
    assert.ok(idle.text.includes('2 days'));
    await redeem(R, idle.token, GB_IP).expect(200);
    clock.now += 2 * MINUTE;
    await plain(R, GB_IP).expect(200);
    clock.now += 4 * MINUTE;
    await plain(R, GB_IP).expect(403);
});

test('the custom fields are read only when the choice says custom', async (t) => {
    const { R, create, clock } = await rig(t);
    // what a browser without scripts sends: every field, whatever is in it
    const { status, token } = await create({
        redeem: '1h',
        redeem_amount: 'rubbish',
        redeem_unit: 'x',
        access: '4h',
        access_amount: '99999',
        access_unit: 'd',
        idle: '1h',
        idle_amount: '-1',
        idle_unit: 'm',
    });
    assert.equal(status, 200);
    await redeem(R, token, IPV4_ONE).expect(200);
    clock.now += 50 * MINUTE;
    await plain(R, IPV4_ONE).expect(200);
    clock.now += 61 * MINUTE;
    // idle for over an hour: the choice counted, not the fields
    await plain(R, IPV4_ONE).expect(403);
});

test('a wrong custom time shows the form again with what was entered and what is wrong', async (t) => {
    const { create, overview } = await rig(t);
    const whole = /: enter the custom time as a whole number, without decimals\.$/;
    const cases: [Record<string, string>, RegExp][] = [
        [
            { redeem: 'custom', redeem_amount: '1.5', redeem_unit: 'h' },
            /^Link works for: enter the custom time as a whole/,
        ],
        [{ redeem: 'custom', redeem_amount: '', redeem_unit: 'h' }, whole],
        [{ redeem: 'custom' }, whole],
        [
            { redeem: 'custom', redeem_amount: '4', redeem_unit: 'm' },
            /^Link works for: a custom time must be between 5 minutes and 30 days\.$/,
        ],
        [{ redeem: 'custom', redeem_amount: '31', redeem_unit: 'd' }, /between 5 minutes and 30 days/],
        [
            { access: 'custom', access_amount: '4', access_unit: 'm' },
            /^Access lasts: a custom time must be between 5 minutes and 90 days\.$/,
        ],
        [{ access: 'custom', access_amount: '91', access_unit: 'd' }, /between 5 minutes and 90 days/],
        [
            { access: 'custom', access_amount: '-2', access_unit: 'd' },
            /^Access lasts: enter the custom time as a whole/,
        ],
        [
            { idle: 'custom', idle_amount: '0', idle_unit: 'm' },
            /^Idle timeout: a custom time must be between 1 minute and 30 days\.$/,
        ],
        [{ idle: 'custom', idle_amount: '31', idle_unit: 'd', access: '14d' }, /between 1 minute and 30 days/],
        [{ idle: 'custom', idle_amount: '2', idle_unit: 'w' }, /^Choose one of the offered times\.$/],
        // an idle timeout longer than the access
        [
            { idle: 'custom', idle_amount: '25', idle_unit: 'h', access: '24h' },
            /^The idle timeout \(25 hours\) cannot be longer than the access lasts \(24 hours\)\.$/,
        ],
        [
            {
                idle: 'custom',
                idle_amount: '2',
                idle_unit: 'h',
                access: 'custom',
                access_amount: '90',
                access_unit: 'm',
            },
            /^The idle timeout \(2 hours\) cannot be longer than the access lasts \(90 minutes\)\.$/,
        ],
    ];
    for (const [fields, message] of cases) {
        const { status, text } = await create({ label: 'Aunt <May>', ...fields });
        assert.equal(status, 400, JSON.stringify(fields));
        const error = /<p class="error form-error" role="alert">([^<]*)<\/p>/.exec(text)?.[1] ?? '';
        assert.match(error, message, JSON.stringify(fields));
        // the form again, as it was filled in
        assert.ok(text.includes('<form method="post" action="/admin/invites/create" class="invite-form">'));
        assert.ok(text.includes('value="Aunt &lt;May&gt;"'), 'the label is kept, escaped');
        for (const [name, value] of Object.entries(fields)) {
            if (name.endsWith('_amount')) {
                assert.match(text, new RegExp(`name="${name}"[^>]* value="${value}"`), `${name} keeps ${value}`);
            } else if (!name.endsWith('_unit')) {
                const select =
                    new RegExp(`<select name="${name}" data-custom-time>(.*?)</select>`, 's').exec(text)?.[1] ?? '';
                assert.ok(select.includes(`<option value="${value}" selected>`), `${name} keeps ${value}`);
            }
        }
        assert.ok(!text.includes('<code id="invite-link">'));
    }
    assert.ok(!(await overview()).includes('Aunt'), 'nothing was made');
    // an idle timeout as long as the access is fine, and so is an offered one that is longer, as before
    assert.equal((await create({ idle: 'custom', idle_amount: '24', idle_unit: 'h', access: '24h' })).status, 200);
    assert.equal((await create({ idle: '12h', access: '4h' })).status, 200);
});

test('a wrong label shows the form again too, with the times that were chosen', async (t) => {
    const { create } = await rig(t);
    const { status, text } = await create({
        label: '',
        access: '3d',
        idle: 'custom',
        idle_amount: '20',
        idle_unit: 'm',
    });
    assert.equal(status, 400);
    assert.match(text, /<p class="error form-error" role="alert">[^<]+<\/p>/);
    assert.ok(text.includes('<option value="3d" selected>'));
    assert.match(text, /name="idle_amount"[^>]* value="20"/);
    assert.ok(text.includes('<option value="m" selected>'));
});

test('the dialog can ask whether the form is in order: nothing is made, and a wrong one comes back', async (t) => {
    const { create, overview } = await rig(t);
    const fine = await create({ check: '1', label: 'only asking' });
    assert.equal(fine.status, 204);
    assert.equal(fine.text, '');
    assert.ok(!(await overview()).includes('only asking'));
    const wrong = await create({ check: '1', access: 'custom', access_amount: '1', access_unit: 'm' });
    assert.equal(wrong.status, 400);
    assert.match(wrong.text, /class="error form-error"/);
    // the script: a custom row is shown when chosen, and the form of a dialog is checked first
    const js = fs.readFileSync(new URL('../static/admin.js', import.meta.url), 'utf8');
    assert.match(js, /body\.set\('check', '1'\)/);
    assert.match(js, /row\.hidden = !on/);
});

test('a custom time survives a restart as it was entered', async (t) => {
    const file = tempFile(t);
    const clock = { now: Date.UTC(2030, 0, 1, 12) };
    const first = await rig(t, { stateFile: file, clock });
    const { token } = await first.create({
        access: 'custom',
        access_amount: '45',
        access_unit: 'm',
        idle: 'custom',
        idle_amount: '7',
        idle_unit: 'm',
    });
    first.R.app.persistence.flush();
    const second = await rig(t, { stateFile: file, clock });
    await redeem(second.R, token, IPV4_ONE).expect(200);
    clock.now += 6 * MINUTE;
    await plain(second.R, IPV4_ONE).expect(200);
    clock.now += 8 * MINUTE;
    await plain(second.R, IPV4_ONE).expect(403);
});

// ---- a new link for a pending invite ----

const linkOf = (page: string): string =>
    /\?([\w-]{43})$/.exec(/<code id="invite-link">([^<]*)<\/code>/.exec(page)?.[1] ?? '')?.[1] ?? '';
// the ids of the invites that the page offers a new link for
const relinkIds = (page: string): string[] =>
    [...page.matchAll(/href="\/admin\/invites\/relink\?invite=([0-9a-f]{16})"/g)].map((m) => m[1] ?? '');
const relink = (r: Rig, invite: string, token: string) =>
    r.R.admin.post('/admin/invites/relink').set('authorization', ADMIN_AUTH).form({ token, invite });

test('a new link replaces the old one: the old is refused like a wrong key, the new one works', async (t) => {
    const file = tempFile(t);
    const r = await rig(t, { stateFile: file });
    const { R, create, overview, csrf, hooks, settle, clock } = r;
    const first = await create({ label: 'Aunt Carol', redeem: '24h', access: '3d', idle: '1h' });
    const [id] = relinkIds(await overview());
    assert.ok(id, 'a pending invite offers a new link');
    clock.now += 5 * HOUR;

    const reply = await relink(r, id, await csrf()).expect(200);
    const second = linkOf(reply.text);
    assert.equal(second.length, 43);
    assert.notEqual(second, first.token);
    // the page that shows a link once, QR code and all, for the same invite
    assert.match(reply.text, /<h1><span class="h1-text">New link created<\/span><\/h1>/);
    assert.ok(reply.text.includes(`https://media.example.com/?${second}`));
    assert.match(reply.text, /<figure class="qr-frame">/);
    assert.ok(reply.text.includes('Aunt Carol') && reply.text.includes('3 days'));
    assert.equal(reply.headers['cache-control'], 'no-store');
    // the same invite: one row, same deadline as before (24 hours from when it was made, not from now)
    const page = await overview();
    assert.deepEqual(inviteIds(page), [id]);
    assert.ok(page.includes('Aunt Carol') && !page.includes(second));
    assert.match(reply.text, /02\/01\/2030, 12:00/, 'the deadline did not move');

    // only the hash of the new token is kept, and the old one is gone
    R.app.persistence.flush();
    const saved = dumpDatabase(file);
    assert.ok(saved.includes(hashToken(second)) && !saved.includes(second));
    assert.ok(!saved.includes(hashToken(first.token)), 'the old hash is forgotten');

    // the old link is an unknown token now: refused, and counted as wrong keys are
    for (let attempt = 0; attempt < 10; attempt++) await redeem(R, first.token, IPV4_TWO).expect(403);
    await settle();
    assert.equal(hooks.filter((h) => h['event'] === 'failures').length, 1, 'ten tries raise the failures alert');
    assert.equal(hooks.filter((h) => h['event'] === 'invite_reuse').length, 0);
    // the new one lets its first visitor in, with the invite's own times
    await redeem(R, second, IPV4_ONE).expect(200);
    clock.now += 50 * MINUTE;
    await plain(R, IPV4_ONE).expect(200);
    clock.now += 61 * MINUTE;
    await plain(R, IPV4_ONE).expect(403);
});

test('a new link keeps the deadline of the invite: it replaces, it does not extend', async (t) => {
    const r = await rig(t);
    const { R, create, overview, csrf, clock } = r;
    await create({ redeem: '1h' });
    const [id] = relinkIds(await overview());
    assert.ok(id);
    clock.now += 50 * MINUTE;
    const second = linkOf((await relink(r, id, await csrf()).expect(200)).text);
    clock.now += 11 * MINUTE;
    await redeem(R, second, IPV4_ONE).expect(403);
    // and an invite past its deadline has no new link to give
    assert.deepEqual(relinkIds(await overview()), []);
    await relink(r, id, await csrf()).expect(409);
});

test('only a pending invite offers a new link, and only a pending one gets it', async (t) => {
    const r = await rig(t);
    const { R, create, overview, csrf, revoke, clock } = r;
    const used = await create({ label: 'used' });
    await create({ label: 'revoked' });
    await create({ label: 'expired', redeem: '1h' });
    await create({ label: 'waiting' });
    // newest first: waiting, expired, revoked, used
    const [waiting = '', expired = '', revoked = '', usedId = ''] = inviteIds(await overview());
    await redeem(R, used.token, IPV4_ONE).expect(200);
    await revoke(revoked).expect(303);
    clock.now += 2 * HOUR;

    const page = await overview();
    assert.deepEqual(relinkIds(page), [waiting], 'the one pending invite');
    const token = await csrf();
    for (const [id, status] of [
        [usedId, 409],
        [revoked, 409],
        [expired, 409],
        ['0123456789abcdef', 404],
        ['', 404],
    ] as const) {
        const reply = await relink(r, id, token);
        assert.equal(reply.status, status, id);
        assert.equal(linkOf(reply.text), '');
        // and the page that asks says the same
        await R.admin.get(`/admin/invites/relink?invite=${id}`).set('authorization', ADMIN_AUTH).expect(status);
    }
    assert.match(
        (await relink(r, usedId, token)).text,
        /A new link can only be made for an invite that is still pending/,
    );
    // the redeemed invite is still bound to its visitor
    assert.match(await overview(), /redeemed by 1\.2\.3\.4/);
    // the service's own page offers it for the same invite
    const service = (await R.admin.get('/admin/services/default').set('authorization', ADMIN_AUTH).expect(200)).text;
    assert.deepEqual(relinkIds(service), [waiting]);
});

test('"New link" asks first: a dialog for the script, and a page without it, both with the warning', async (t) => {
    const r = await rig(t);
    const { R, create, overview } = r;
    const { token } = await create({ label: 'Aunt <Carol>', access: '3d', idle: 'none' });
    const page = await overview();
    const [id] = relinkIds(page);
    assert.ok(id);
    const warning =
        'Creating a new link replaces the existing one: the link and QR code you already shared will stop working.';
    // in the list: a link to the page that asks, and a dialog with the same question
    assert.ok(
        page.includes(
            `<a class="button relink" href="/admin/invites/relink?invite=${id}" data-dialog="relink-${id}" aria-label="New link for invite &quot;Aunt &lt;Carol&gt;&quot;">New link</a>`,
        ),
    );
    const dialog =
        new RegExp(
            `<dialog class="modal" id="relink-${id}" aria-labelledby="relink-${id}-title">(.*?)</dialog>`,
            's',
        ).exec(page)?.[1] ?? '';
    const asked = (await R.admin.get(`/admin/invites/relink?invite=${id}`).set('authorization', ADMIN_AUTH).expect(200))
        .text;
    for (const body of [dialog, asked]) {
        assert.ok(body.includes(`<div class="callout warn"><p>${warning}</p></div>`));
        assert.ok(body.includes('New link for invite &quot;Aunt &lt;Carol&gt;&quot;'));
        assert.match(body, /For &quot;Aunt &lt;Carol&gt;&quot; on service &quot;default&quot;\./);
        assert.match(body, /Access lasts 3 days; idle timeout: none \(only the access duration ends it\)\./);
        assert.match(
            body,
            new RegExp(
                `<form method="post" action="/admin/invites/relink" class="relink-form"><input type="hidden" name="token" value="[\\w-]+"><input type="hidden" name="invite" value="${id}">`,
            ),
        );
        assert.match(body, /<button type="submit" class="primary relink-confirm">Create new link<\/button>/);
        assert.match(body, /<a class="button" href="[^"]+" data-dialog-close>Cancel<\/a>/);
    }
    // asking changes nothing
    await redeem(R, token, IPV4_ONE).expect(200);
});

test('a new link needs the token of the forms, a POST to change anything, and the admin password', async (t) => {
    const r = await rig(t);
    const { R, create, overview, csrf } = r;
    const { token } = await create();
    const [id] = relinkIds(await overview());
    assert.ok(id);
    const good = await csrf();
    const post = () => R.admin.post('/admin/invites/relink').set('authorization', ADMIN_AUTH);
    await post().form({ invite: id }).expect(403);
    await post().form({ invite: id, token: 'wrong' }).expect(403);
    await R.admin
        .post(`/admin/invites/relink?token=${good}`)
        .set('authorization', ADMIN_AUTH)
        .form({ invite: id })
        .expect(403);
    await R.admin.post('/admin/invites/relink').form({ invite: id, token: good }).expect(401);
    await R.admin.get(`/admin/invites/relink?invite=${id}`).expect(401);
    // a GET with the token still only asks
    const asked = await R.admin
        .get(`/admin/invites/relink?invite=${id}&token=${good}`)
        .set('authorization', ADMIN_AUTH)
        .expect(200);
    assert.equal(linkOf(asked.text), '');
    // through all of that the first link stayed good
    await redeem(R, token, IPV4_ONE).expect(200);
});

test('a new link is in the activity feed and the log, without the token, and raises no alert', async (t) => {
    let second = '';
    let r: Rig | undefined;
    const logs = await captureLogs(async () => {
        r = await rig(t);
        await r.create({ label: 'Aunt Carol' });
        await r.settle();
        r.hooks.length = 0;
        r.ntfy.length = 0;
        const [id = ''] = relinkIds(await r.overview());
        second = linkOf((await relink(r, id, await r.csrf()).expect(200)).text);
        await r.settle();
    });
    assert.ok(r);
    assert.equal(second.length, 43);
    assert.ok(!logs.includes(second), 'the token is in the log');
    assert.match(logs, /"ADMIN":"INVITE_RELINK"[^\n]*Invite given a new link; the old one no longer works\./);
    assert.deepEqual([r.hooks, r.ntfy], [[], []], 'no alert');
    const feed = (await r.R.admin.get('/admin/activity').set('authorization', ADMIN_AUTH).expect(200)).text;
    assert.match(feed, /data-kind="invite_relinked"/);
    assert.match(feed, /A new link was issued for invite <(\w+)[^>]*>Aunt Carol<\/\1> on /);
    assert.ok(!feed.includes(second));
});

test('a new link survives a restart, and the old one stays dead', async (t) => {
    const file = tempFile(t);
    const clock = { now: Date.UTC(2030, 0, 1, 12) };
    const first = await rig(t, { stateFile: file, clock });
    const old = await first.create();
    const [id = ''] = relinkIds(await first.overview());
    const fresh = linkOf((await relink(first, id, await first.csrf()).expect(200)).text);
    first.R.app.persistence.flush();
    const second = await rig(t, { stateFile: file, clock });
    await redeem(second.R, old.token, IPV4_TWO).expect(403);
    await redeem(second.R, fresh, IPV4_ONE).expect(200);
});
