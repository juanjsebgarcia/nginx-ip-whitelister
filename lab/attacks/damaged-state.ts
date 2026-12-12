// A damaged or unusable state database: cut short, overwritten with garbage,
// its -wal and -shm files deleted (while Nginx Pinhole runs and while it is
// stopped), a write lock held by another process (as a sqlite3 shell left at
// `BEGIN IMMEDIATE;` would), the file or the whole volume read-only, and the
// disk full. For each: does Nginx Pinhole start, does it say clearly why not,
// does anyone get in who should not (a stranger, or a visitor who was kicked),
// and does it recover once the fault is gone?
//
// docs/database.md promises that a file it cannot understand stops the start
// with one `crit` line, and that it refuses to start if it cannot write the
// file. The lab's container has no restart policy, so a refused start is seen
// once; with `restart: unless-stopped` it would be a crash loop until the
// fault is gone.
//
// Pure state: run through plain nginx only. The full disk is a 1 MB tmpfs
// volume (lab/faults/state-tool.yaml), never the Docker VM's own disk. The
// database is copied aside first and put back after every damage, so the
// scenarios after this one start from the same state.
import { adminPost, createInvite, forgetLiveInvites, kickAll, revokeInvite, statusPage } from '../lib/admin.ts';
import type { Page } from '../lib/admin.ts';
import { visit } from '../lib/devices.ts';
import {
    DB,
    backUpState,
    forgetBackup,
    holdWriteLock,
    killPinhole,
    loudLines,
    pinholeLogs,
    removeStateTool,
    pinholeState,
    recreatePinhole,
    restoreState,
    startPinholeAs,
    startStateTool,
    stopPinholeCleanly,
    tool,
} from '../lib/faults.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { ADDRESS, ensureDocker, keyOf, serviceOf, sleep, spareAddress, waitFor } from '../lib/stack.ts';

const BACKUP = 'lab-backup-damage';

export default scenario({
    id: 'damaged-state',
    title: 'a damaged, locked, read-only or full state database',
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
        const tvStatus = async (): Promise<number> => (await visit('tv', { proxy })).status;
        const strangerStatus = async (): Promise<number> =>
            (await visit('attacker', { proxy, from: spareAddress() })).status;
        const crit = (log: string): string[] => log.split('\n').filter((line) => line.includes('"level":"crit"'));

        await startStateTool();
        await kickAll(service);
        await forgetLiveInvites();
        // the TV is admitted in the copy, so a start that keeps it can be told from one that does not
        await admit();
        await sleep(1500);
        await backUpState(BACKUP);

        // Damages the database while Nginx Pinhole is stopped, starts it, and
        // reports what happened; the copy is put back afterwards.
        const damagedAtStart = async (
            what: string,
            script: string,
            expectStart: boolean,
            judgeMessage = false,
        ): Promise<void> => {
            await ensureDocker();
            await stopPinholeCleanly();
            const damaged = await tool(script, true);
            expect(damaged.code === 0, `damaging the file failed: ${damaged.stderr}`);
            const since = new Date().toISOString();
            const answered = await startPinholeAs(15);
            const state = await pinholeState();
            const log = await pinholeLogs(since);
            try {
                await t.step(
                    `${what}: ${expectStart ? 'starts with nobody admitted' : 'refuses to start, with one crit line'}`,
                    async () => {
                        await Promise.resolve();
                        t.note(`answered: ${answered}, container ${state.status}, exit code ${state.exitCode}`);
                        for (const line of loudLines(log, 2)) t.note(line);
                        if (expectStart) {
                            expect(answered, 'it did not start');
                        } else {
                            expect(!answered && state.status === 'exited' && state.exitCode === 1, 'it did not refuse');
                            expect(crit(log).length === 1, `${crit(log).length} crit lines`);
                        }
                    },
                );
                await t.step(`${what}: the admitted TV and a stranger are both refused`, async () => {
                    const [tvGot, strangerGot] = [await tvStatus(), await strangerStatus()];
                    t.note(`the TV gets ${tvGot}, a stranger ${strangerGot}`);
                    expect(tvGot !== 200 && strangerGot !== 200, 'someone was let in');
                });
                if (judgeMessage) {
                    await t.step(
                        `${what}: the crit line names STATE_FILE and says the database is damaged`,
                        async () => {
                            await Promise.resolve();
                            const line = crit(log)[0] ?? '';
                            expect(line.includes('STATE_FILE'), 'it does not name STATE_FILE');
                            expect(!line.includes('not valid JSON'), 'it calls the database a broken JSON file');
                            expect(/malformed|damaged|corrupt/i.test(line), 'it does not say the file is damaged');
                        },
                    );
                }
            } finally {
                await restoreState(BACKUP);
            }
        };

        try {
            // ---- damage found at start ----
            await damagedAtStart('cut to half its size', `truncate -s $(($(stat -c %s ${DB}) / 2)) ${DB}`, false);
            await damagedAtStart(
                'garbage over its first 100 bytes',
                `dd if=/dev/urandom of=${DB} bs=100 count=1 conv=notrunc 2>/dev/null`,
                false,
                true,
            );
            // the page that holds the admitted visitors, which every start reads;
            // the file's last page may be a free one, and garbage there harms nothing
            await damagedAtStart(
                'garbage over the page that holds the admitted visitors',
                `P=$(node -e 'const { DatabaseSync } = require("node:sqlite"); console.log(new DatabaseSync(new URL("file://${DB}?immutable=1")).prepare("SELECT rootpage FROM sqlite_schema WHERE name = ?").get("whitelist_entries").rootpage)') && dd if=/dev/urandom of=${DB} bs=4096 seek=$((P - 1)) count=1 conv=notrunc 2>/dev/null`,
                false,
                true,
            );
            // documented: an empty file is an empty database
            await damagedAtStart('cut to nothing', `truncate -s 0 ${DB}`, true);

            // ---- a write lock held by another process ----
            await ensureDocker();
            await stopPinholeCleanly();
            await holdWriteLock(20);
            const lockedSince = new Date().toISOString();
            const lockedAnswered = await startPinholeAs(12);
            const lockedState = await pinholeState();
            const lockedLog = await pinholeLogs(lockedSince);
            await t.step('locked at start: refuses to start, everyone refused', async () => {
                t.note(`answered: ${lockedAnswered}, container ${lockedState.status} ${lockedState.exitCode}`);
                for (const line of crit(lockedLog)) t.note(line);
                expect(!lockedAnswered && lockedState.exitCode === 1, 'it did not refuse');
                expect((await tvStatus()) !== 200 && (await strangerStatus()) !== 200, 'someone was let in');
            });
            await t.step(
                'locked at start: the crit line names STATE_FILE and says another process holds it',
                async () => {
                    await Promise.resolve();
                    const line = crit(lockedLog)[0] ?? '';
                    expect(line.includes('STATE_FILE'), `it says only: ${line}`);
                    expect(line.includes('locked by another process'), `it does not say why: ${line}`);
                },
            );
            await sleep(12_000);
            await t.step('locked at start: starts once the lock is gone, the TV kept', async () => {
                expect(await startPinholeAs(), 'it did not start');
                expect((await tvStatus()) === 200, 'the TV lost its access');
            });

            await ensureDocker();
            const runningSince = new Date().toISOString();
            await holdWriteLock(20);
            const timings: string[] = [];
            let slowest = 0;
            let strangerIn = false;
            let tvRefused = 0;
            const lockEnds = Date.now() + 18_000;
            while (Date.now() < lockEnds) {
                const started = Date.now();
                const [tvGot, strangerGot] = await Promise.all([
                    visit('tv', { proxy, timeoutMs: 30_000 }),
                    visit('attacker', { proxy, from: spareAddress(), timeoutMs: 30_000 }),
                ]);
                const ms = Date.now() - started;
                slowest = Math.max(slowest, ms);
                if (strangerGot.status === 200) strangerIn = true;
                if (tvGot.status !== 200) tvRefused++;
                timings.push(
                    `TV ${tvGot.status || tvGot.error}, stranger ${strangerGot.status || strangerGot.error}: ${ms} ms`,
                );
            }
            await t.step('locked while running: a stranger is still refused', async () => {
                await Promise.resolve();
                for (const line of timings) t.note(line);
                expect(!strangerIn, 'a stranger was let in');
            });
            await t.step('locked while running: the admitted TV is answered within 2 s', async () => {
                t.note(`slowest answer ${slowest} ms; the TV was refused ${tvRefused} times`);
                for (const line of loudLines(await pinholeLogs(runningSince), 2)) t.note(line);
                expect(slowest < 2000 && tvRefused === 0, 'the lock stalled Nginx Pinhole');
            });
            await sleep(3000);
            await t.step('locked while running: back to normal once the lock is gone', async () => {
                const started = Date.now();
                expect((await tvStatus()) === 200, 'the TV is refused');
                expect(Date.now() - started < 2000, 'still slow');
                expect((await pinholeLogs(runningSince)).includes('can be written again'), 'no recovery line');
            });

            // ---- the -wal and -shm files deleted ----
            // The TV's entry is folded into the main file by a clean restart
            // first, so that only what happens after the deletion is at stake.
            const walGone = async (when: 'running' | 'stopped', ending: 'clean' | 'kill'): Promise<void> => {
                await ensureDocker();
                await kickAll(service);
                await admit();
                await stopPinholeCleanly();
                expect(await startPinholeAs(), 'it did not start');
                if (when === 'running') await tool(`rm -f ${DB}-wal ${DB}-shm`);
                await kick();
                const from = spareAddress();
                const newcomer = await visit('attacker', { proxy, from, path: `/?${keyOf(proxy, 'Mum')}` });
                expect(newcomer.status === 200, 'the newcomer was not let in');
                // the kick and the login are written within a second
                await sleep(2500);
                if (ending === 'clean') await stopPinholeCleanly();
                else await killPinhole();
                if (when === 'stopped') await tool(`rm -f ${DB}-wal ${DB}-shm`);
                expect(await startPinholeAs(), 'it did not start');
                const label = `-wal and -shm deleted while ${when}, then ${ending === 'clean' ? 'a clean stop' : 'a kill'}`;
                const known = ending === 'kill' ? 'D1' : undefined;
                await t.step(
                    `${label}: the visitor kicked meanwhile stays out`,
                    async () => {
                        const got = await tvStatus();
                        const newcomerGot = (await visit('attacker', { proxy, from })).status;
                        t.note(`the kicked TV gets ${got}; the newcomer admitted meanwhile gets ${newcomerGot}`);
                        expect(got !== 200, 'the kicked TV is let in again');
                    },
                    known === undefined ? {} : { finding: known },
                );
            };
            try {
                await walGone('running', 'clean');
                await walGone('running', 'kill');
                await walGone('stopped', 'clean');
                await walGone('stopped', 'kill');
            } finally {
                await restoreState(BACKUP);
            }

            // ---- read-only ----
            await ensureDocker();
            await stopPinholeCleanly();
            await tool(`chown 0:0 ${DB} && chmod 644 ${DB}`, true);
            const roSince = new Date().toISOString();
            const roAnswered = await startPinholeAs(15);
            const roState = await pinholeState();
            await t.step(
                'the file owned by root, read-only to Nginx Pinhole: refuses to start, with one crit line',
                async () => {
                    const log = await pinholeLogs(roSince);
                    for (const line of crit(log)) t.note(line);
                    expect(!roAnswered && roState.exitCode === 1, `answered ${roAnswered}, ${roState.status}`);
                    expect(
                        crit(log).length === 1 && crit(log)[0]?.includes('STATE_FILE') === true,
                        'no clear crit line',
                    );
                    expect((await tvStatus()) !== 200, 'the TV was let in');
                },
            );
            await restoreState(BACKUP);

            await ensureDocker();
            const runningRoSince = new Date().toISOString();
            await tool(`chown 0:0 ${DB} && chmod 644 ${DB}`, true);
            await kick();
            await sleep(3000);
            await t.step('the file made read-only while running: keeps serving, kick holds, says so', async () => {
                const log = await pinholeLogs(runningRoSince);
                for (const line of loudLines(log, 3)) t.note(line);
                expect((await tvStatus()) !== 200, 'the kicked TV is let in');
                expect((await strangerStatus()) !== 200, 'a stranger is let in');
                expect(
                    log.includes('Could not write the state database'),
                    'it does not say the database cannot be written',
                );
            });
            await restoreState(BACKUP);

            await ensureDocker();
            const volumeSince = new Date().toISOString();
            const volumeAnswered = await recreatePinhole(['readonly-state'], 15);
            const volumeState = await pinholeState();
            await t.step('the volume mounted read-only: refuses to start, with one crit line', async () => {
                const log = await pinholeLogs(volumeSince);
                for (const line of crit(log)) t.note(line);
                expect(
                    !volumeAnswered && volumeState.exitCode === 1,
                    `answered ${volumeAnswered}, ${volumeState.status}`,
                );
                expect(crit(log).length === 1, `${crit(log).length} crit lines`);
                expect((await tvStatus()) !== 200 && (await strangerStatus()) !== 200, 'someone was let in');
            });
            await restoreState(BACKUP);

            // ---- the disk full ----
            await ensureDocker();
            await tool('rm -f /small/*');
            expect(await recreatePinhole(['small-disk']), 'it did not start on the small disk');
            await admit();
            const invite = await createInvite(service, `Full disk ${proxy}`, { redeem: '1h', access: '4h' });
            await sleep(1500);
            const filled = await tool('node /lab/state-tool.ts fill /small/filler');
            const fullSince = new Date().toISOString();
            const kicked = await kick();
            const revoked = await revokeInvite(invite.id);
            await sleep(2500);
            await t.step('disk full: a kick and a revoke still take effect at once', async () => {
                t.note(`filler: ${filled.stdout.trim()}`);
                expect((await tvStatus()) !== 200, 'the kicked TV is let in');
                expect(
                    (await visit('outsider', { proxy, path: `/?${invite.token}` })).status !== 200,
                    'the revoked link works',
                );
            });
            await t.step('disk full: the admin is told that the kick and the revoke were not saved', async () => {
                await Promise.resolve();
                t.note(`the kick was answered ${kicked.status}, the revoke ${revoked.status}`);
                for (const page of [kicked, revoked]) {
                    expect(page.status === 500, `answered ${page.status}, not the "Not saved" page`);
                    expect(page.body.includes('a restart of Nginx Pinhole would undo it'), 'the page does not say so');
                }
            });
            await t.step('disk full: the Status page and the log say the database cannot be written', async () => {
                for (const line of loudLines(await pinholeLogs(fullSince), 2)) t.note(line);
                expect((await statusPage()).includes('The latest write failed'), 'the Status page does not say so');
            });
            const fullStop = new Date().toISOString();
            await stopPinholeCleanly();
            await t.step('disk full: the shutdown says the state could not be saved, not that it was', async () => {
                const log = await pinholeLogs(fullStop);
                for (const line of loudLines(log, 2)) t.note(line);
                expect(log.includes('the state could not be saved'), 'the shutdown does not say so');
                expect(!log.includes('state saved'), 'the shutdown says the state was saved');
            });
            const fullRestart = new Date().toISOString();
            const fullAnswered = await startPinholeAs(15);
            await t.step(
                'disk full: a restart on a full disk is refused with a crit line, as one that cannot write the file is',
                async () => {
                    const log = await pinholeLogs(fullRestart);
                    t.note(`answered: ${fullAnswered}`);
                    for (const line of loudLines(log, 3)) t.note(line);
                    expect(!fullAnswered && crit(log).length === 1, 'it started as if all were well');
                    expect(/STATE_FILE.*full/.test(crit(log)[0] ?? ''), 'the crit line does not say the disk is full');
                },
            );
            await t.step('disk full: while it is refused, the visitor kicked while it was full stays out', async () => {
                const got = await tvStatus();
                t.note(`the kicked TV gets ${got}`);
                expect(got !== 200, 'the kicked TV is let in again');
            });
            await t.step('disk full: while it is refused, the link revoked while it was full stays dead', async () => {
                const got = (await visit('outsider', { proxy, path: `/?${invite.token}` })).status;
                t.note(`the revoked link gets ${got}`);
                expect(got !== 200, 'the revoked link let a network in');
            });
            await tool('rm -f /small/filler');
            await t.step('disk full: once there is room it starts again, and the Status page is clear', async () => {
                expect(await startPinholeAs(), 'it did not start once there was room');
                const clear = await waitFor(async () => !(await statusPage()).includes('The latest write failed'), 10);
                expect(clear, 'the Status page still says the latest write failed');
                // what the admin was told: the kick made while the disk was full was not saved
                t.note(`after the restart the TV kicked while the disk was full gets ${await tvStatus()}`);
            });
        } finally {
            await restoreState(BACKUP);
            await tool('rm -f /small/*');
            await forgetBackup(BACKUP);
            await forgetLiveInvites();
            await removeStateTool();
        }
    },
});
