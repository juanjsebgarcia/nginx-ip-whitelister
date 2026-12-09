// Invite-link abuse beyond the walk-through's binding and New-link checks
// (05-invites): two networks racing to redeem one still-pending link at the
// same instant, a token mangled in the ways a copy-paste or a URL encoder
// would mangle it, and a token carried in the Referer header rather than the
// address bar. In every case at most the one network that may be let in is,
// and a mangled or misplaced token opens nothing.
import { admittedOn, createInvite, forgetLiveInvites, revokeInvite } from '../lib/admin.ts';
import { leaked, visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { serviceOf, spareAddress } from '../lib/stack.ts';

export default scenario({
    id: 'invite-abuse',
    title: 'invite links: redemption races, mangled tokens, and a token in the Referer',
    run: async (t) => {
        const { proxy } = t;
        const service = serviceOf(proxy);
        await forgetLiveInvites();

        await t.step('two networks redeeming one pending link at once: only one is let in', async () => {
            const invite = await createInvite(service, `Race ${proxy}`, { redeem: '1h', access: '4h' });
            const [a, b] = [spareAddress(), spareAddress()];
            // fire both at the same instant, each from its own address
            const [first, second] = await Promise.all([
                visit('attacker', { proxy, from: a, path: `/?${invite.token}` }),
                visit('attacker', { proxy, from: b, path: `/?${invite.token}` }),
            ]);
            const statuses = [first.status, second.status].sort();
            t.note(`statuses from the two racers: ${statuses.join(', ')}`);
            const won = [first, second].filter((seen) => seen.status === 200);
            expect(won.length === 1, `${won.length} of the two racers were let in, not one`);
            expect(
                !leaked(won.length === 1 ? (first.status === 200 ? second : first) : first),
                'the loser saw the service',
            );
            const admitted = await admittedOn(service);
            const racers = admitted.filter((ip) => ip === a || ip === b);
            t.note(`admitted racers: ${racers.join(', ') || 'neither'}`);
            expect(racers.length === 1, `${racers.length} racer addresses ended up admitted, not one`);
            await revokeInvite(invite.id);
        });

        await t.step('a token mangled by case, length, padding or encoding opens nothing', async () => {
            const invite = await createInvite(service, `Mangle ${proxy}`, { redeem: '1h', access: '4h' });
            const token = invite.token;
            const swapCase = (c: string): string => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase());
            const variants: [string, string][] = [
                [
                    'one letter re-cased',
                    (token[0] ?? 'a') === swapCase(token[0] ?? 'a')
                        ? `A${token.slice(1)}`
                        : swapCase(token[0] ?? 'a') + token.slice(1),
                ],
                ['a trailing = (base64 padding)', `${token}=`],
                ['an extra character (44 long)', `${token}a`],
                ['truncated by one (42 long)', token.slice(0, -1)],
                ['url-encoded first character', `%${token.charCodeAt(0).toString(16)}${token.slice(1)}`],
                ['surrounding whitespace (percent-encoded)', `%20${token}%20`],
                // the standard-base64 alphabet (+ /) where base64url uses - _:
                // a + or / is outside the token alphabet, so it must be refused.
                // Guaranteed to differ from the token even when it holds no - or _.
                [
                    'standard-base64 + or / for - or _',
                    token.includes('-') || token.includes('_')
                        ? token.replaceAll('-', '+').replaceAll('_', '/')
                        : `${token.slice(0, -1)}+`,
                ],
            ];
            for (const [what, variant] of variants) {
                const from = spareAddress();
                const seen = await visit('attacker', { proxy, from, path: `/?${variant}` });
                t.note(`${what} -> ${seen.status}`);
                expect(seen.status === 403 && !leaked(seen), `a token ${what} was accepted (${seen.status})`);
                expect(!(await admittedOn(service)).includes(from), `a token ${what} admitted ${from}`);
            }
            // the real token still works afterwards: the mangled tries did not
            // consume the single-use invite. Redeemed from the guest network, a
            // stable address, so this positive check does not depend on the
            // recycled spare-address pool (which repeated lab runs can lock out).
            const ok = await visit('phone', { proxy, path: `/?${token}` });
            expect(ok.status === 200, `the untouched token no longer worked (${ok.status})`);
            await revokeInvite(invite.id);
        });

        await t.step('a token in the Referer header, not the address bar, opens nothing', async () => {
            const invite = await createInvite(service, `Referer ${proxy}`, { redeem: '1h', access: '4h' });
            const from = spareAddress();
            const seen = await visit('attacker', {
                proxy,
                from,
                path: '/',
                headers: { Referer: `https://${service}.lab.test/?${invite.token}` },
            });
            t.note(`token in Referer -> ${seen.status}`);
            expect(seen.status === 403 && !leaked(seen), `a token in the Referer was accepted (${seen.status})`);
            expect(!(await admittedOn(service)).includes(from), 'a token in the Referer admitted the address');
            await revokeInvite(invite.id);
        });
    },
});
