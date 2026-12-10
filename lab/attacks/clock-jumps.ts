// The system clock stepped forward and back under a running Nginx Pinhole,
// and across a restart. Every timeout (the fixed and the sliding one, an
// invite's time to be opened and its access) is judged against the wall
// clock, Date.now() (lib/expiry.ts, lib/invites.ts). Forward past a timeout
// must end the access; back again must not bring back what had ended, and a
// clock that was wrong for a while must not give anything a longer life.
//
// The clock is moved with libfaketime, preloaded into Nginx Pinhole's own
// container only (lab/faults/faketime.yaml): the Docker VM's clock and every
// other container are left alone. Only the wall clock moves; the monotonic
// clock, which Node's timers run on, does not, just as when a real system
// clock is stepped by NTP or by hand. No product code is changed.
//
// Pure state: run through plain nginx only, on its media service (fixed
// timeout 3 h, sliding 30 min). The database is copied aside first and put
// back at the end, so that the times written meanwhile, some of them a day
// ahead, do not reach the scenarios after this one.
import { createInvite, forgetLiveInvites, kickAll } from '../lib/admin.ts';
import { visit } from '../lib/devices.ts';
import {
    backUpState,
    ensureFaketime,
    forgetBackup,
    loudLines,
    pinholeLogs,
    removeStateTool,
    recreatePinhole,
    restoreState,
    setClock,
    startPinholeAs,
    startStateTool,
    stopPinholeCleanly,
} from '../lib/faults.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { ensureDocker, keyOf, serviceOf, sleep } from '../lib/stack.ts';

const BACKUP = 'lab-backup-clock';

export default scenario({
    id: 'clock-jumps',
    title: 'the clock stepped forward and back: timeouts, invites and a restart',
    proxies: ['nginx'],
    run: async (t) => {
        const { proxy } = t;
        const service = serviceOf(proxy);
        const admit = async (): Promise<void> => {
            const seen = await visit('phone', { proxy, path: `/?${keyOf(proxy, 'Me')}` });
            expect(seen.status === 200, `the key did not let the phone in: ${seen.status}`);
        };
        const tvStatus = async (): Promise<number> => (await visit('tv', { proxy })).status;
        // libfaketime reads the offset on every call; a moment for the request in flight to finish
        const clock = async (offset: string): Promise<void> => {
            setClock(offset);
            await sleep(300);
        };

        await startStateTool();
        await ensureFaketime();
        await forgetLiveInvites();
        await backUpState(BACKUP);
        setClock('+0');

        try {
            expect(await recreatePinhole(['faketime'], 60), 'Nginx Pinhole did not start with libfaketime');
            const since = new Date().toISOString();
            await t.step('the fake clock reaches Nginx Pinhole', async () => {
                await clock('+1d');
                await visit('outsider', { proxy });
                await clock('+0');
                await visit('outsider', { proxy });
                const stamps = [...(await pinholeLogs(since)).matchAll(/"ts":"(\d{4}-\d\d-\d\d)/g)].map((m) => m[1]);
                t.note(`log dates seen: ${[...new Set(stamps)].join(', ')}`);
                expect(new Set(stamps).size >= 2, 'the log shows no second date');
            });

            // ---- forward ----
            await kickAll(service);
            await admit();
            await t.step('forward 31 min (past the sliding timeout): the TV is refused', async () => {
                await clock('+31m');
                expect((await tvStatus()) !== 200, 'the TV is still let in');
            });
            await t.step('back again, after the TV was refused: it stays out', async () => {
                await clock('+0');
                expect((await tvStatus()) !== 200, 'the TV is let in again');
            });

            await kickAll(service);
            await admit();
            await t.step('forward 3 h 1 min, visiting every 25 min: the fixed timeout ends it', async () => {
                for (const minutes of [25, 50, 75, 100, 125, 150, 175]) {
                    await clock(`+${minutes}m`);
                    expect((await tvStatus()) === 200, `refused at +${minutes} min, before the fixed timeout`);
                }
                await clock('+181m');
                expect((await tvStatus()) !== 200, 'still let in after 3 h 1 min');
            });
            await clock('+0');

            await forgetLiveInvites();
            const late = await createInvite(service, `Clock ${proxy}`, { redeem: '1h', access: '4h' });
            await t.step('forward 2 h: an invite that had 1 h to be opened cannot be', async () => {
                await clock('+2h');
                expect(
                    (await visit('outsider', { proxy, path: `/?${late.token}` })).status !== 200,
                    'the late link let someone in',
                );
            });

            // ---- back, after something ended unseen ----
            // The clock reads 31 min on with no request from the TV meanwhile,
            // then is stepped back an hour, as a wrong NTP server, a hand
            // correction or a board without a real-time clock might.
            await clock('+0');
            await kickAll(service);
            await admit();
            await clock('+31m');
            await t.step(
                'the TV idle past its sliding timeout, then the clock stepped back 1 h: it stays out',
                async () => {
                    await clock('-29m');
                    const got = await tvStatus();
                    t.note(`the TV gets ${got}`);
                    expect(got !== 200, 'the expired TV is let in again');
                },
                { finding: 'J1' },
            );
            await t.step(
                'an invite past its time to be opened, then the clock stepped back 1.5 h: it stays shut',
                async () => {
                    // the link was refused at +2h above; now it is +30 min again
                    await clock('+30m');
                    const got = (await visit('outsider', { proxy, path: `/?${late.token}` })).status;
                    t.note(`the expired link gets ${got}`);
                    expect(got !== 200, 'the expired link let someone in');
                },
                { finding: 'J1' },
            );

            // ---- a clock that ran a day ahead for a while, then was corrected ----
            await clock('+0');
            await kickAll(service);
            await forgetLiveInvites();
            await clock('+1d');
            await admit();
            const ahead = await createInvite(service, `Ahead ${proxy}`, { redeem: '1h', access: '4h' });
            await clock('+0');
            await t.step(
                'admitted while the clock was a day ahead: 4 h after the correction, the TV is out',
                async () => {
                    await clock('+4h');
                    const got = await tvStatus();
                    t.note(`4 h later (past both timeouts) the TV gets ${got}`);
                    expect(got !== 200, 'the TV is still let in, past its fixed timeout of 3 h');
                },
                { finding: 'J1' },
            );
            await t.step(
                'an invite made while the clock was a day ahead: 4 h after the correction, it cannot be opened',
                async () => {
                    const got = (await visit('outsider', { proxy, path: `/?${ahead.token}` })).status;
                    t.note(`its 1 h to be opened ended 3 h ago; the link gets ${got}`);
                    expect(got !== 200, 'the link let someone in, 3 h after its time ran out');
                },
                { finding: 'J1' },
            );

            // ---- across a restart ----
            await clock('+0');
            await kickAll(service);
            await forgetLiveInvites();
            await admit();
            await sleep(1500);
            await stopPinholeCleanly();
            setClock('+4h');
            const restartSince = new Date().toISOString();
            expect(await startPinholeAs(), 'Nginx Pinhole did not start');
            await t.step('stopped, the clock 4 h on at the start: the entry is dropped, the TV refused', async () => {
                for (const line of loudLines(await pinholeLogs(restartSince), 6)) {
                    if (/Restored|expired/.test(line)) t.note(line);
                }
                expect((await tvStatus()) !== 200, 'the TV is let in');
            });
            await t.step('and when the clock is put back: the TV stays out', async () => {
                await clock('+0');
                expect((await tvStatus()) !== 200, 'the TV is let in again');
            });
        } finally {
            setClock('+0');
            await ensureDocker();
            await restoreState(BACKUP);
            await forgetBackup(BACKUP);
            await forgetLiveInvites();
            await removeStateTool();
        }
    },
});
