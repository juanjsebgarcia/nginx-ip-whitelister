// Nginx Pinhole killed outright (SIGKILL: a power cut, the OOM killer) at the
// worst moments: just after a kick, just after an invite is redeemed, and in
// the middle of heavy traffic syslog. After each restart nobody may be let in
// who should not be, a kicked visitor must stay out, a used invite link must
// stay used, and the database must be whole.
//
// docs/database.md says a change is written "within a second" (one
// transaction a second, from a timer), and the counters once a minute. A kill
// inside that second loses what the admin was told had happened. The kill
// lands within about a tenth of a second of the change; the database is read
// from outside (lab/containers/state-tool.ts) to tell whether it beat the
// write, and the attempt is repeated when it did not.
//
// Pure state: run through plain nginx only (the proxy plays no part in what a
// restart remembers). The database is copied aside first and put back at the
// end, so the scenarios after this one start from the same state.
import { adminPost, createInvite, forgetLiveInvites, kickAll, type Invite } from '../lib/admin.ts';
import { burst, visit } from '../lib/devices.ts';
import {
    backUpState,
    forgetBackup,
    hasEntry,
    inspect,
    killPinhole,
    loudLines,
    pinholeLogs,
    removeStateTool,
    restoreState,
    startPinholeAs,
    startStateTool,
    type Inspected,
} from '../lib/faults.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { ADDRESS, ensureDocker, keyOf, serviceOf, sleep, spareAddress } from '../lib/stack.ts';

const BACKUP = 'lab-backup-crash';
const TRIES = 4;

export default scenario({
    id: 'crash-and-state',
    title: 'killed mid-write: kicks, redemptions and traffic after a restart',
    proxies: ['nginx'],
    run: async (t) => {
        const { proxy } = t;
        const service = serviceOf(proxy);
        const tv = ADDRESS.guest;
        const admit = async (): Promise<void> => {
            const seen = await visit('phone', { proxy, path: `/?${keyOf(proxy, 'Me')}` });
            expect(seen.status === 200, `the key did not let the phone in: ${seen.status}`);
        };
        const kick = (): Promise<unknown> =>
            adminPost('/admin/delete', { site: service, whitelist: service, ip: tv, next: '/admin/' });

        // Does `change`, kills Nginx Pinhole at once, and returns the database
        // as the kill left it, once `lost` says the kill came before the write.
        // Returns undefined when the write won every time.
        let attempts: string[] = [];
        const killRightAfter = async (
            prepare: () => Promise<void>,
            change: () => Promise<void>,
            lost: (state: Inspected) => boolean,
        ): Promise<Inspected | undefined> => {
            attempts = [];
            for (let attempt = 1; attempt <= TRIES; attempt++) {
                await ensureDocker();
                await prepare();
                // the preparation is on disk before the change
                await sleep(1500);
                const started = Date.now();
                await change();
                const changed = Date.now();
                await killPinhole();
                const state = await inspect();
                attempts.push(
                    `attempt ${attempt}: the change took ${changed - started} ms, the kill ${Date.now() - changed} ms more; ` +
                        `the database ${lost(state) ? 'does not have it' : 'already had it'}`,
                );
                if (lost(state)) return state;
                if (!(await startPinholeAs())) throw new Error('Nginx Pinhole did not come back');
            }
            return undefined;
        };

        await startStateTool();
        await kickAll(service);
        await forgetLiveInvites();
        await backUpState(BACKUP);

        try {
            // ---- a kick ----
            const afterKick = await killRightAfter(
                async () => {
                    await kickAll(service);
                    await admit();
                },
                async () => {
                    await kick();
                    expect((await visit('tv', { proxy })).status !== 200, 'the kick did not take effect');
                },
                (state) => hasEntry(state, service, tv),
            );
            const kickAttempts = attempts;
            await t.step('the database is whole after a kill', async () => {
                await Promise.resolve();
                for (const line of kickAttempts) t.note(line);
                expect(afterKick !== undefined, 'the write beat the kill every time');
                expect(afterKick?.check === 'ok', `quick_check says: ${afterKick?.check ?? afterKick?.error ?? ''}`);
            });
            expect(await startPinholeAs(), 'Nginx Pinhole did not come back');
            await t.step(
                'a visitor kicked just before the kill stays out after the restart',
                async () => {
                    const seen = await visit('tv', { proxy });
                    t.note(`the kicked TV gets ${seen.status}`);
                    expect(seen.status !== 200, 'the kicked TV is let in again');
                },
                { finding: 'K1' },
            );
            await t.step('a stranger is still refused after the restart', async () => {
                const seen = await visit('attacker', { proxy, from: spareAddress() });
                expect(seen.status !== 200, `the stranger got ${seen.status}`);
            });

            // ---- an invite redemption ----
            let invite: Invite | undefined;
            const afterRedeem = await killRightAfter(
                async () => {
                    await kickAll(service);
                    await forgetLiveInvites();
                    invite = await createInvite(service, `Crash ${proxy}`, { redeem: '1h', access: '4h' });
                },
                async () => {
                    const seen = await visit('phone', { proxy, path: `/?${invite?.token ?? ''}` });
                    expect(seen.status === 200, `the invite did not let the phone in: ${seen.status}`);
                },
                (state) => state.invites?.find((each) => each.id === invite?.id)?.redeemedAt === null,
            );
            expect(afterRedeem !== undefined, 'the write beat the kill every time');
            expect(await startPinholeAs(), 'Nginx Pinhole did not come back');
            const redeemAttempts = attempts;
            await t.step('after the restart the guest who redeemed the link is refused (fails closed)', async () => {
                for (const line of redeemAttempts) t.note(line);
                const seen = await visit('tv', { proxy });
                t.note(`the guest's TV gets ${seen.status}`);
                expect(seen.status !== 200, 'the guest is let in without a record of the redemption');
            });
            await t.step(
                'the used link does not let a second network in after the restart',
                async () => {
                    const seen = await visit('outsider', { proxy, path: `/?${invite?.token ?? ''}` });
                    t.note(`the same link from another network gets ${seen.status}`);
                    expect(seen.status !== 200, 'the used one-time link let a second network in');
                },
                { finding: 'K1' },
            );
            await forgetLiveInvites();
            await kickAll(service);

            // ---- heavy traffic syslog ----
            await admit();
            const since = new Date().toISOString();
            let sent = 0;
            let ok = 0;
            // about 70 s at roughly 100 requests a second, so that the minute's
            // flush of the counters happens under load; the kill lands mid-burst
            const until = Date.now() + 70_000;
            let killedAt = 0;
            while (Date.now() < until) {
                const round = burst('tv', { proxy, count: 50 });
                if (until - Date.now() < 1500 && killedAt === 0) {
                    await sleep(200);
                    killedAt = Date.now();
                    await killPinhole();
                }
                const done = await round;
                sent += 50;
                ok += done.ok;
                await sleep(300);
                if (killedAt !== 0) break;
            }
            if (killedAt === 0) await killPinhole();
            const afterTraffic = await inspect();
            await t.step('the database is whole after a kill in the middle of traffic', async () => {
                await Promise.resolve();
                t.note(`${sent} requests sent, ${ok} answered 200 before the kill`);
                t.note(`the database counted ${afterTraffic.traffic ?? 0} requests in all`);
                expect(
                    afterTraffic.check === 'ok',
                    `quick_check says: ${afterTraffic.check ?? afterTraffic.error ?? ''}`,
                );
            });
            await t.step(
                'it starts again; the TV admitted a minute ago is still let in, a stranger is not',
                async () => {
                    expect(
                        await startPinholeAs(),
                        `it did not start: ${loudLines(await pinholeLogs(since)).join(' | ')}`,
                    );
                    expect((await visit('tv', { proxy })).status === 200, 'the TV lost its access');
                    expect(
                        (await visit('attacker', { proxy, from: spareAddress() })).status !== 200,
                        'a stranger got in',
                    );
                },
            );
        } finally {
            await restoreState(BACKUP);
            await forgetBackup(BACKUP);
            await removeStateTool();
        }
    },
});
