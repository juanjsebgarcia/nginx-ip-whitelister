// Do the answers' times give a secret away? Straight to Nginx Pinhole, from a
// foothold on the backend network (the timer of lab/faults/timing.yaml), with
// no proxy adding its own noise: the best seat an attacker could have.
//
// For each secret a visitor or an admin presents, thousands of wrong guesses
// of the same length are timed, one at a time and shuffled together: guesses
// wrong from the first character, guesses right for the first half, and
// guesses right but for the last character. If a comparison stopped at the
// first wrong character, the last kind would take measurably longer, and a
// secret could be found a character at a time. lib/timing.ts says what "told
// apart" means. The secrets:
//
//   - a link key (file mode), and the right key while it is in use elsewhere
//     (refused by key isolation, so the answer is a 403 either way)
//   - an invite token: unknown, a pending one's but for the last character, a
//     revoked one's; and pending tokens (which are redeemed, a few)
//   - a link key in header mode, against a second Nginx Pinhole that takes its
//     policy from headers (only the timer can reach it)
//   - the admin password, from 170 addresses of the timer's own, each kept
//     below the admin login lockout (10 failures in 10 minutes); the step is
//     skipped when the scenario ran less than ten minutes ago
//
// Every wrong guess comes from an address with fewer than 10 wrong guesses in
// the window (a fresh IPv6 /64 named in X-Forwarded-For), so no lockout and no
// `failures` alert is set off, and the lab's own addresses are never used. At
// the end the service is kicked, the invites made here are revoked, and the
// timer and the header-mode Nginx Pinhole are removed.
//
// Opt-in (several minutes): `npm run lab:attack timing`.
import { createInvite, forgetLiveInvites, kickAll, revokeInvite } from '../lib/admin.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { ADMIN_PASSWORD, keyOf, serviceOf } from '../lib/stack.ts';
import {
    ADMIN_POOL,
    HEADER_PINHOLE,
    HEADER_SECRET,
    PINHOLE,
    SAMPLES,
    adminPoolFreeAt,
    compare,
    describe,
    inviteClasses,
    judge,
    keep,
    keyClasses,
    markAdminPoolUsed,
    measure,
    onlyStatus,
    removeTiming,
    startTiming,
    type Plan,
} from '../lib/timing.ts';

// the service asked about straight: plain nginx's media service
const SERVICE = serviceOf('nginx');
const KEY = keyOf('nginx', 'Spare');
// the address that holds the key while the right key is tried from elsewhere
// (block 0 of the X-Forwarded-For /48, which the runs never hand out)
const HOLDER = '2001:db8:78::1';
const HEADER_KEY = 'lab-only-header-mode-key-not-a-secret';
const PENDING_COUNT = 20;

const straight = (host: string, site?: string): Pick<Plan, 'target' | 'carry' | 'site' | 'source'> => ({
    target: { scheme: 'http', host, port: 3000 },
    carry: 'verify',
    ...(site === undefined ? {} : { site }),
    source: 'xff',
});

// logs the holder in, so that the right key is then refused from anywhere else
const holdKey = async (host: string, key: string, site?: string, headers?: Record<string, string>): Promise<void> => {
    const login = await measure({
        ...straight(host, site),
        ...(headers === undefined ? {} : { headers }),
        addresses: [HOLDER],
        perSource: 9,
        perClass: 1,
        classes: [{ name: 'login', values: [key], counts: false }],
    });
    expect(onlyStatus(login, 'login', 200), `the key holder was not let in: ${JSON.stringify(login.classes)}`);
};

export default scenario({
    id: 'timing-direct',
    title: 'timing: are keys, invite tokens and the admin password told apart by response time, straight to Nginx Pinhole',
    proxies: 'once',
    optIn: true,
    run: async (t) => {
        const made: string[] = [];
        await startTiming();
        try {
            await kickAll(SERVICE);
            await forgetLiveInvites();

            await t.step(
                'a link key: a guess right but for the last character takes as long as a wrong one',
                async () => {
                    await holdKey(PINHOLE, KEY, SERVICE);
                    const measured = await measure({
                        ...straight(PINHOLE, SERVICE),
                        perSource: 9,
                        perClass: SAMPLES,
                        classes: keyClasses(KEY),
                    });
                    keep('direct-key', measured);
                    judge(
                        t.note,
                        measured,
                        'wrong from the first character',
                        {
                            'wrong from the first character': 403,
                            'right first half': 403,
                            'right but for the last character': 403,
                            'the right key': 403,
                        },
                        ['right first half', 'right but for the last character'],
                    );
                },
            );

            await t.step(
                'an invite token: one a character off a pending invite takes as long as an unknown one',
                async () => {
                    const pending = await createInvite(SERVICE, 'Timing pending');
                    const revoked = await createInvite(SERVICE, 'Timing revoked');
                    made.push(pending.id, revoked.id);
                    await revokeInvite(revoked.id);
                    const measured = await measure({
                        ...straight(PINHOLE, SERVICE),
                        perSource: 9,
                        perClass: SAMPLES,
                        classes: inviteClasses(pending.token, revoked.token),
                    });
                    keep('direct-invite', measured);
                    judge(
                        t.note,
                        measured,
                        'unknown token',
                        {
                            'unknown token': 403,
                            'pending token but for the last character': 403,
                            'revoked token': 403,
                        },
                        ['pending token but for the last character'],
                    );
                },
            );

            await t.step(
                'a pending invite is redeemed (200) and an unknown token refused (403): timed for the record',
                async () => {
                    const tokens: string[] = [];
                    for (let n = 0; n < PENDING_COUNT; n++) {
                        const invite = await createInvite(SERVICE, `Timing redeem ${n}`);
                        made.push(invite.id);
                        tokens.push(invite.token);
                    }
                    // one guess per address: a redeemed link lets its address in
                    const measured = await measure({
                        ...straight(PINHOLE, SERVICE),
                        perSource: 1,
                        perClass: PENDING_COUNT,
                        classes: [
                            { name: 'pending token', values: tokens, counts: true },
                            { name: 'unknown token', secret: tokens[0] ?? '', keep: 0, counts: true },
                        ],
                    });
                    keep('direct-pending', measured);
                    expect(onlyStatus(measured, 'pending token', 200), 'a pending invite was not redeemed');
                    expect(onlyStatus(measured, 'unknown token', 403), 'an unknown token was not refused');
                    t.note(describe(compare(measured, 'pending token', 'unknown token')));
                    t.note('the answers differ anyway (200 and the service, or 403), so the time tells nothing more');
                },
            );

            await t.step(
                'header mode: a key guess right but for the last character takes as long as a wrong one',
                async () => {
                    const headers = { [`x-nipw-${HEADER_SECRET}-key`]: HEADER_KEY };
                    await holdKey(HEADER_PINHOLE, HEADER_KEY, undefined, headers);
                    const measured = await measure({
                        ...straight(HEADER_PINHOLE),
                        headers,
                        perSource: 9,
                        perClass: SAMPLES,
                        classes: keyClasses(HEADER_KEY),
                    });
                    keep('direct-header', measured);
                    judge(
                        t.note,
                        measured,
                        'wrong from the first character',
                        {
                            'wrong from the first character': 403,
                            'right first half': 403,
                            'right but for the last character': 403,
                            'the right key': 403,
                        },
                        ['right first half', 'right but for the last character'],
                    );
                },
            );

            const freeAt = adminPoolFreeAt();
            if (Date.now() < freeAt) {
                t.skip(
                    'the admin password: a guess right but for the last character takes as long as a wrong one',
                    `the timer's admin addresses are still counting wrong passwords from a run less than ten minutes ago; run again after ${new Date(freeAt).toISOString()}`,
                );
            } else {
                await t.step(
                    'the admin password: a guess right but for the last character takes as long as a wrong one',
                    async () => {
                        markAdminPoolUsed();
                        // 9 wrong passwords from each of the pool's addresses, shared by the two wrong classes
                        const perClass = Math.floor((ADMIN_POOL.length * 9) / 2);
                        const measured = await measure({
                            target: { scheme: 'http', host: PINHOLE, port: 3001 },
                            carry: 'admin',
                            source: 'bind',
                            addresses: ADMIN_POOL,
                            perSource: 9,
                            perClass,
                            classes: [
                                {
                                    name: 'wrong from the first character',
                                    secret: ADMIN_PASSWORD,
                                    keep: 0,
                                    counts: true,
                                },
                                {
                                    name: 'right but for the last character',
                                    secret: ADMIN_PASSWORD,
                                    keep: ADMIN_PASSWORD.length - 1,
                                    counts: true,
                                },
                                { name: 'the right password', values: [ADMIN_PASSWORD], counts: false },
                            ],
                        });
                        keep('direct-admin', measured);
                        judge(
                            t.note,
                            measured,
                            'wrong from the first character',
                            {
                                'wrong from the first character': 401,
                                'right but for the last character': 401,
                                // past the login, the probe's path is not a page
                                'the right password': 404,
                            },
                            ['right but for the last character'],
                        );
                    },
                );
            }
        } finally {
            await kickAll(SERVICE);
            for (const id of made) await revokeInvite(id);
            await removeTiming();
        }
    },
});
