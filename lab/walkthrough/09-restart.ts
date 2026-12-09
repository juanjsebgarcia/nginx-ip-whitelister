// docs/database.md: with STATE_FILE, a restart keeps the admitted devices, the
// invites and the admin's preferences, and lets nobody else in.
import {
    adminGet,
    admittedOn,
    createInvite,
    forgetLiveInvites,
    inviteRow,
    preferences,
    revokeInvite,
    setTheme,
} from '../lib/admin.ts';
import { visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { ADDRESS, compose, keyOf, serviceOf, spareAddress, waitFor } from '../lib/stack.ts';

export default scenario({
    id: '09-restart',
    title: 'a restart keeps admitted devices, invites and preferences',
    run: async (t) => {
        const { proxy } = t;
        const service = serviceOf(proxy);
        const label = `Before restart ${proxy}`;
        let inviteId = '';
        let token = '';
        // so the walk-through can be run again on the same lab without meeting the live-invite limit
        await forgetLiveInvites();

        await t.step('before: the phone opens a pinhole, an invite is pending, the theme is set to dark', async () => {
            expect(
                (await visit('phone', { proxy, path: `/?${keyOf(proxy, 'Restart')}` })).status === 200,
                'the key did not work',
            );
            ({ id: inviteId, token } = await createInvite(service, label));
            expect((await setTheme('dark')).status === 303, 'the theme was not accepted');
            t.note(JSON.stringify(await preferences()));
        });

        await t.step('Nginx Pinhole restarts and its admin panel is back', async () => {
            const restarted = await compose('restart', 'nginx-pinhole');
            expect(restarted.code === 0, restarted.stderr);
            const back = await waitFor(async () => (await adminGet('/admin/')).status === 200, 30);
            expect(back, 'the admin panel did not come back');
        });

        await t.step('the TV is still let in without a key, and the outsider is still refused', async () => {
            // the proxy may need a moment to reach the restarted container
            const tvIn = await waitFor(async () => (await visit('tv', { proxy })).status === 200, 15);
            expect(tvIn, `the TV got ${(await visit('tv', { proxy })).status}`);
            expect((await admittedOn(service)).includes(ADDRESS.guest), 'the admin panel lost the address');
            expect((await visit('outsider', { proxy })).status === 403, 'the outsider was let in after the restart');
        });

        await t.step('the pending invite is still there and can still be opened', async () => {
            const row = await inviteRow(service, inviteId);
            t.note(row);
            expect(/pending/i.test(row), 'the invite is not listed as pending after the restart');
            const guest = spareAddress();
            const seen = await visit('attacker', { proxy, from: guest, path: `/?${token}` });
            expect(seen.status === 200, `the invite link answered ${seen.status}`);
        });

        await t.step('the theme is remembered', async () => {
            const kept = await preferences();
            t.note(JSON.stringify(kept));
            expect(/dark/i.test(kept['theme'] ?? ''), `the Status page says: ${kept['theme'] ?? 'nothing'}`);
        });

        await revokeInvite(inviteId);
        await setTheme('auto');
    },
});
