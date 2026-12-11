// Nginx Pinhole killed outright (SIGKILL: a power cut, the OOM killer) at the
// worst moments: just after a kick, just after an invite is redeemed, and in
// the middle of heavy traffic syslog. After each restart nobody may be let in
// who should not be, a kicked visitor must stay out, a used invite link must
// stay used, and the database must be whole.
//
// docs/database.md says a kick, a revoke and an invite being opened are
// written before the answer, everything else within a second and the counters
// once a minute. So the kill comes straight after the answer to the kick or the
// redemption, with nothing waited for: the database is then read from outside
// (lab/containers/state-tool.ts) and must already hold the change. Nothing
// here races the kill against a timer, so the outcome does not depend on how
// fast the machine is.
//
// Pure state: run through plain nginx only (the proxy plays no part in what a
// restart remembers). The database is copied aside first and put back at the
// end, so the scenarios after this one start from the same state.
import { adminPost, createInvite, forgetLiveInvites, kickAll, type Invite } from '../lib/admin.ts';
import type { Page } from '../lib/admin.ts';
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
        const kick = (): Promise<Page> =>
            adminPost('/admin/delete', { site: service, whitelist: service, ip: tv, next: '/admin/' });

        // Prepares, does `change`, kills Nginx Pinhole the moment the answer
        // is in, and returns the database as the kill left it.
        let timing = '';
        const killRightAfter = async (
            prepare: () => Promise<void>,
            change: () => Promise<void>,
        ): Promise<Inspected> => {
            await ensureDocker();
            await prepare();
            // the preparation is on disk before the change
            await sleep(1500);
            const started = Date.now();
            await change();
            const changed = Date.now();
            await killPinhole();
            timing = `the change took ${changed - started} ms, the kill ${Date.now() - changed} ms more`;
            return inspect();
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
                    const answer = await kick();
                    expect(answer.status === 303, `the kick was answered ${answer.status}`);
                },
            );
            const kickTiming = timing;
            await t.step('the database is whole after a kill', async () => {
                await Promise.resolve();
                t.note(kickTiming);
                expect(afterKick.check === 'ok', `quick_check says: ${afterKick.check ?? afterKick.error ?? ''}`);
            });
            await t.step('a kick is in the database by the time it is answered', async () => {
                await Promise.resolve();
                expect(!hasEntry(afterKick, service, tv), 'the kicked TV is still in the database after the answer');
            });
            expect(await startPinholeAs(), 'Nginx Pinhole did not come back');
            await t.step('a visitor kicked just before the kill stays out after the restart', async () => {
                const seen = await visit('tv', { proxy });
                t.note(`the kicked TV gets ${seen.status}`);
                expect(seen.status !== 200, 'the kicked TV is let in again');
            });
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
            );
            const redeemTiming = timing;
            await t.step('a redemption is in the database by the time it is answered', async () => {
                await Promise.resolve();
                t.note(redeemTiming);
                const saved = afterRedeem.invites?.find((each) => each.id === invite?.id);
                t.note(
                    `the invite in the database: redeemed ${String(saved?.redeemedAt ?? null)}, bound to ${saved?.boundIp ?? 'nothing'}`,
                );
                expect(typeof saved?.redeemedAt === 'number', 'the redemption is not in the database');
            });
            expect(await startPinholeAs(), 'Nginx Pinhole did not come back');
            await t.step('the guest who opened the link is still let in after the restart', async () => {
                const seen = await visit('phone', { proxy });
                t.note(`the guest's phone gets ${seen.status}`);
                expect(seen.status === 200, 'the guest lost the access the invite gave');
            });
            await t.step('the used link does not let a second network in after the restart', async () => {
                const seen = await visit('outsider', { proxy, path: `/?${invite?.token ?? ''}` });
                t.note(`the same link from another network gets ${seen.status}`);
                expect(seen.status !== 200, 'the used one-time link let a second network in');
            });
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
