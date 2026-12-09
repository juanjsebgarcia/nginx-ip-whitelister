// docs/invites.md: an invite made in the admin panel with custom times, opened
// from the TV's network, bound to it, refused from anywhere else with an
// invite_reuse alert; and "New link".
import {
    admittedOn,
    alerts,
    createInvite,
    forgetAlerts,
    forgetLiveInvites,
    inviteRow,
    relinkInvite,
    revokeInvite,
    servicePage,
} from '../lib/admin.ts';
import { browse, leaked, reachedService, visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { ADDRESS, hostOf, logsOf, serviceOf, spareAddress, waitFor } from '../lib/stack.ts';

export default scenario({
    id: '05-invites',
    title: 'invites: custom times, binding, reuse refused and alerted, New link',
    run: async (t) => {
        const { proxy } = t;
        const service = serviceOf(proxy);
        const label = `Holiday TV ${proxy}`;
        await forgetAlerts();
        // so the walk-through can be run again on the same lab without meeting the live-invite limit
        await forgetLiveInvites();
        let token = '';
        let id = '';

        await t.step('an invite with custom times is made; the page shows a complete https link once', async () => {
            const invite = await createInvite(service, label, {
                redeemCustom: ['10', 'm'],
                accessCustom: ['2', 'h'],
                idleCustom: ['20', 'm'],
            });
            ({ token, id } = invite);
            expect(
                invite.link === `https://${hostOf(proxy)}/?${token}`,
                `the link is not the public address with the token: ${invite.link.slice(0, 40)}`,
            );
            const row = await inviteRow(service, id);
            t.note(row);
            expect(/pending/i.test(row), 'the invite is not listed as pending');
        });

        await t.step('the TV opens the link and is let in; the invite is bound to the guest network', async () => {
            const seen = await browse('tv', { proxy, path: `/?${token}` });
            expect(reachedService(seen) && seen.ok === seen.requests, `the TV got ${JSON.stringify(seen.statuses)}`);
            expect((await admittedOn(service)).includes(ADDRESS.guest), 'the guest address is not listed as admitted');
            const page = await servicePage(service);
            expect(page.includes(`${label} (invite)`), `the address is not listed as "${label} (invite)"`);
            const row = await inviteRow(service, id);
            t.note(row);
            expect(row.includes(ADDRESS.guest), 'the Invites page does not say which address redeemed it');
        });

        await t.step(
            'the phone on the same Wi-Fi is in too, and the same link opened again changes nothing',
            async () => {
                expect((await visit('phone', { proxy })).status === 200, 'the phone was refused');
                expect(
                    (await visit('tv', { proxy, path: `/?${token}` })).status === 200,
                    'opening the link again was refused',
                );
            },
        );

        await t.step('the same link from another address is refused', async () => {
            const seen = await visit('outsider', { proxy, path: `/?${token}` });
            expect(seen.status === 403 && !leaked(seen), `the outsider got ${seen.status}`);
            expect((await visit('outsider', { proxy })).status === 403, 'the outsider is in after trying the link');
        });

        await t.step(
            'invite_reuse reaches the webhook and ntfy (high priority), with both addresses and no token',
            async () => {
                const reuse = (all: Awaited<ReturnType<typeof alerts>>) =>
                    all.webhook.find((alert) => alert['event'] === 'invite_reuse' && alert['label'] === label);
                await waitFor(async () => reuse(await alerts()) !== undefined, 10);
                const all = await alerts();
                const alert = reuse(all);
                expect(alert !== undefined, `no invite_reuse webhook: ${JSON.stringify(all.webhook)}`);
                t.note(JSON.stringify(alert));
                expect(
                    alert?.['boundIp'] === ADDRESS.guest && alert['ip'] === ADDRESS.outsider,
                    'the addresses are wrong',
                );
                expect(
                    all.webhook.some((seen) => seen['event'] === 'invite_redeemed' && seen['ip'] === ADDRESS.guest),
                    'no invite_redeemed webhook',
                );
                const push = all.ntfy.find((message) => message.priority === 'high' && message.body.includes(label));
                expect(push !== undefined, `no high-priority ntfy message: ${JSON.stringify(all.ntfy)}`);
                t.note(`ntfy: ${push?.title ?? ''} / ${push?.body ?? ''}`);
                expect(!JSON.stringify(all).includes(token), 'the invite token is in an alert');
                expect(!(await logsOf('nginx-pinhole')).includes(token), 'the invite token is in Nginx Pinhole’s log');
            },
        );

        await t.step('New link: the old link stops working at once and the new one works', async () => {
            const second = await createInvite(service, `Lost link ${proxy}`, { redeem: '1h', access: '4h' });
            const fresh = await relinkInvite(second.id);
            expect(fresh.token !== second.token, 'New link showed the old link');
            const [first, other] = [spareAddress(), spareAddress()];
            const old = await visit('attacker', { proxy, from: first, path: `/?${second.token}` });
            expect(old.status === 403, `the old link still answered ${old.status}`);
            const now = await visit('attacker', { proxy, from: other, path: `/?${fresh.token}` });
            expect(now.status === 200, `the new link answered ${now.status}`);
            // revoking a redeemed invite removes the address it admitted
            await revokeInvite(second.id);
            const after = await visit('attacker', { proxy, from: other });
            expect(after.status === 403, `after Revoke the address still got ${after.status}`);
        });

        await revokeInvite(id);
    },
});
