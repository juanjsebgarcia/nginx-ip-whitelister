// The same question as timing-direct, asked as a stranger on the internet
// would: link keys and invite tokens presented in the address of a visit,
// through each proxy, over TLS, from the timer of lab/faults/timing.yaml on
// the internet network. The proxy's own work is added to every answer; what
// matters is whether a guess right but for the last character still stands out
// from one wrong from the first. The admin password is not behind a proxy and
// header mode is a proxy configuration of its own, so both are timed straight
// only (timing-direct).
//
// A stranger is one visitor per IPv6 /64 here: the timer connects from fresh
// /64s of its own /48 (2001:db8:77::/48), at most 9 wrong guesses from each,
// so no lockout and no `failures` alert is set off. The proxy is given a route
// back to that /48 for the length of the scenario, in its own `-routes`
// container. At the end the service is kicked, the invites made here are
// revoked, the route is taken away and the timer is removed.
//
// Opt-in (a few minutes for each proxy): `npm run lab:attack timing`, and
// `--proxy=nginx` for one proxy.
import { createInvite, forgetLiveInvites, kickAll, revokeInvite } from '../lib/admin.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { PROXY_ADDRESS, hostOf, keyOf, serviceOf } from '../lib/stack.ts';
import {
    SAMPLES,
    compare,
    describe,
    inviteClasses,
    judge,
    keep,
    keyClasses,
    measure,
    onlyStatus,
    removeTiming,
    routeProxyToTimer,
    startTiming,
    unrouteProxy,
    type Plan,
} from '../lib/timing.ts';

// the address that holds the key while the right key is tried from elsewhere
// (block 0 of the timer's /48, which the runs never hand out)
const HOLDER = '2001:db8:77::1';
const PENDING_COUNT = 20;

export default scenario({
    id: 'timing-proxy',
    title: 'timing: are link keys and invite tokens told apart by response time, through the proxy',
    optIn: true,
    run: async (t) => {
        const { proxy } = t;
        const service = serviceOf(proxy);
        const key = keyOf(proxy, 'Spare');
        const visit: Pick<Plan, 'target' | 'carry' | 'source'> = {
            target: {
                scheme: 'https',
                host: PROXY_ADDRESS[proxy].internet6,
                port: 443,
                servername: hostOf(proxy),
                hostHeader: hostOf(proxy),
            },
            carry: 'visit',
            source: 'bind',
        };
        const made: string[] = [];
        await startTiming();
        await routeProxyToTimer(proxy);
        try {
            await forgetLiveInvites();

            await t.step(
                'a link key: a guess right but for the last character takes as long as a wrong one',
                async () => {
                    const login = await measure({
                        ...visit,
                        addresses: [HOLDER],
                        perSource: 9,
                        perClass: 1,
                        classes: [{ name: 'login', values: [key], counts: false }],
                    });
                    expect(
                        onlyStatus(login, 'login', 200),
                        `the key holder was not let in: ${JSON.stringify(login.classes)}`,
                    );
                    const measured = await measure({
                        ...visit,
                        perSource: 9,
                        perClass: SAMPLES,
                        classes: keyClasses(key),
                    });
                    keep(`${proxy}-key`, measured);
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
                    const pending = await createInvite(service, 'Timing pending');
                    const revoked = await createInvite(service, 'Timing revoked');
                    made.push(pending.id, revoked.id);
                    await revokeInvite(revoked.id);
                    const measured = await measure({
                        ...visit,
                        perSource: 9,
                        perClass: SAMPLES,
                        classes: inviteClasses(pending.token, revoked.token),
                    });
                    keep(`${proxy}-invite`, measured);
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
                        const invite = await createInvite(service, `Timing redeem ${n}`);
                        made.push(invite.id);
                        tokens.push(invite.token);
                    }
                    const measured = await measure({
                        ...visit,
                        perSource: 1,
                        perClass: PENDING_COUNT,
                        classes: [
                            { name: 'pending token', values: tokens, counts: true },
                            { name: 'unknown token', secret: tokens[0] ?? '', keep: 0, counts: true },
                        ],
                    });
                    keep(`${proxy}-pending`, measured);
                    expect(onlyStatus(measured, 'pending token', 200), 'a pending invite was not redeemed');
                    expect(onlyStatus(measured, 'unknown token', 403), 'an unknown token was not refused');
                    t.note(describe(compare(measured, 'pending token', 'unknown token')));
                    t.note('the answers differ anyway (200 and the service, or 403), so the time tells nothing more');
                },
            );
        } finally {
            await kickAll(service);
            for (const id of made) await revokeInvite(id);
            await unrouteProxy(proxy);
            await removeTiming();
        }
    },
});
