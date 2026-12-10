// What the crash, damage and clock scenarios share: killing Nginx Pinhole
// outright, starting it with one of the variants in lab/faults/, reading its
// database from the outside (lab/containers/state-tool.ts), and putting the
// database back as it was so that the scenarios after them start clean.
import fs from 'node:fs';
import path from 'node:path';
import { adminGet } from './admin.ts';
import { pinholeAnswers } from './attack.ts';
import {
    COMPOSE_ARGS,
    LAB_DIR,
    PROJECT,
    STATE_DIR,
    containerOf,
    docker,
    ensureDocker,
    run,
    sleep,
    waitFor,
    type Executed,
} from './stack.ts';

export type Variant = 'small-disk' | 'readonly-state' | 'faketime';

const fileOf = (name: string): string => path.join(LAB_DIR, 'faults', `${name}.yaml`);
const withFiles = (variants: readonly string[]): string[] => variants.flatMap((variant) => ['-f', fileOf(variant)]);

// docker compose with lab/compose.yaml, the state tool, and any variants
const composeWith = (variants: readonly string[], ...args: string[]): Promise<Executed> =>
    run('docker', [...COMPOSE_ARGS, ...withFiles(['state-tool', ...variants]), ...args]);

const orThrow = async (done: Promise<Executed>, what: string): Promise<Executed> => {
    const result = await done;
    if (result.code !== 0) throw new Error(`${what} failed:\n${result.stderr}`);
    return result;
};

const PINHOLE = containerOf('nginx-pinhole');
const TOOL = `${PROJECT}-state-tool-1`;
export const DB = '/state/state.db';

// ---- the state tool ----

export const startStateTool = async (): Promise<void> => {
    await orThrow(composeWith([], 'up', '-d', '--no-deps', 'state-tool'), 'starting the state tool');
};

export const removeStateTool = async (): Promise<void> => {
    await composeWith([], 'rm', '-sf', 'state-tool');
    // the small disk is declared only in lab/faults/, so lab:down would not remove it
    await docker('volume', 'rm', '-f', `${PROJECT}_pinhole-small`);
};

// A shell command in the state tool, as Nginx Pinhole's user (or as root).
export const tool = (script: string, asRoot = false): Promise<Executed> =>
    docker('exec', ...(asRoot ? ['-u', '0'] : []), TOOL, 'sh', '-c', script);

export interface Inspected {
    check?: string;
    entries?: { site: string; ip: string; invite: string | null }[];
    invites?: {
        id: string;
        site: string;
        redeemedAt: number | null;
        boundIp: string | null;
        revokedAt: number | null;
    }[];
    activity?: number;
    traffic?: number;
    error?: string;
}

// The database as it is on disk now (Nginx Pinhole running or not).
export const inspect = async (file = DB): Promise<Inspected> => {
    const done = await docker('exec', TOOL, 'node', '/lab/state-tool.ts', 'inspect', file);
    try {
        return JSON.parse(done.stdout) as Inspected;
    } catch {
        return { error: done.stderr || done.stdout || `exit code ${done.code}` };
    }
};

export const hasEntry = (state: Inspected, site: string, ip: string): boolean =>
    (state.entries ?? []).some((entry) => entry.site === site && entry.ip === ip);

// Holds a write transaction on the database for `seconds`, in the background.
export const holdWriteLock = async (seconds: number, file = DB): Promise<void> => {
    await orThrow(
        docker('exec', '-d', TOOL, 'node', '/lab/state-tool.ts', 'lock', file, String(seconds)),
        'taking the write lock',
    );
    // the lock is taken within a moment of the process starting
    await sleep(1000);
};

// ---- Nginx Pinhole's container ----

export interface ContainerState {
    status: string;
    exitCode: number;
}

export const pinholeState = async (): Promise<ContainerState> => {
    const done = await docker('inspect', '--format', '{{.State.Status}} {{.State.ExitCode}}', PINHOLE);
    const [status = 'missing', code = '0'] = done.stdout.trim().split(' ');
    return { status, exitCode: Number(code) };
};

// SIGKILL, as a power cut, the OOM killer or `docker kill` would: no shutdown handler runs.
export const killPinhole = async (): Promise<void> => {
    await orThrow(docker('kill', '--signal', 'KILL', PINHOLE), 'killing Nginx Pinhole');
};

// SIGTERM and a wait for it to exit, as `docker stop` does.
export const stopPinholeCleanly = async (): Promise<void> => {
    await orThrow(docker('stop', '--time', '10', PINHOLE), 'stopping Nginx Pinhole');
};

// Starts the stopped container as it is. Returns whether it answered within
// `seconds`; when it did not, the caller looks at pinholeState and the logs.
export const startPinholeAs = async (seconds = 30): Promise<boolean> => {
    await docker('start', PINHOLE);
    return waitFor(pinholeAnswers, seconds);
};

// Makes Nginx Pinhole's container again, as lab/compose.yaml says plus the
// given variants. The state volume and the network address stay the same.
export const recreatePinhole = async (variants: readonly Variant[], seconds = 30): Promise<boolean> => {
    await ensureDocker();
    await orThrow(
        composeWith(variants, 'up', '-d', '--no-deps', '--force-recreate', 'nginx-pinhole'),
        `making Nginx Pinhole with ${variants.join(', ') || 'no variant'}`,
    );
    return waitFor(pinholeAnswers, seconds);
};

// Its log since `since` (a Docker time such as an ISO date).
export const pinholeLogs = async (since?: string): Promise<string> => {
    const done = await docker('logs', ...(since === undefined ? [] : ['--since', since]), PINHOLE);
    return done.stdout + done.stderr;
};

// The lines of a log at notice level or worse, shortened for a report.
export const loudLines = (log: string, most = 6): string[] =>
    log
        .split('\n')
        .filter((line) => /\b(crit|error|warn|notice)\b/i.test(line) || /Error|exception/.test(line))
        .slice(-most)
        .map((line) => (line.length > 300 ? `${line.slice(0, 300)}...` : line));

// ---- keeping the database safe across a destructive scenario ----

// Copies the database aside with Nginx Pinhole stopped cleanly, so that the
// copy is whole (the write-ahead log is folded into it on a clean stop).
export const backUpState = async (name: string): Promise<void> => {
    await stopPinholeCleanly();
    await orThrow(tool(`rm -rf /state/${name} && mkdir /state/${name} && cp -p ${DB}* /state/${name}/`), 'backing up');
    if (!(await startPinholeAs())) throw new Error('Nginx Pinhole did not come back after the backup');
};

// Puts the copy back on the lab's own volume and starts Nginx Pinhole as
// lab/compose.yaml says, whatever state the container was left in.
export const restoreState = async (name: string): Promise<void> => {
    await ensureDocker();
    await docker('stop', '--time', '10', PINHOLE);
    // a variant on another volume, or with its own clock, is replaced by the plain container first
    await orThrow(composeWith([], 'up', '--no-start', '--no-deps', '--force-recreate', 'nginx-pinhole'), 'recreating');
    await orThrow(
        tool(
            `chown -R 1000:1000 /state 2>/dev/null; chmod 777 /state; rm -f ${DB} ${DB}-wal ${DB}-shm && cp -p /state/${name}/* /state/`,
            true,
        ),
        'restoring the database',
    );
    if (!(await startPinholeAs(40))) {
        throw new Error(
            `Nginx Pinhole did not come back after the restore:\n${loudLines(await pinholeLogs()).join('\n')}`,
        );
    }
    // the admin panel answers a moment before the first write has settled
    await waitFor(async () => (await adminGet('/admin/status')).status === 200, 10);
};

export const forgetBackup = async (name: string): Promise<void> => {
    await tool(`rm -rf /state/${name}`);
};

// ---- the fake clock ----

const FAKETIME_DIR = path.join(STATE_DIR, 'faketime');
const OFFSET_FILE = path.join(FAKETIME_DIR, 'offset');

// Fetches Debian 13's libfaketime once (Nginx Pinhole's image is built on
// Debian 13's distroless Node image), into lab/.state, which lab:down removes.
export const ensureFaketime = async (): Promise<void> => {
    if (fs.existsSync(path.join(FAKETIME_DIR, 'libfaketime.so.1'))) return;
    fs.mkdirSync(FAKETIME_DIR, { recursive: true });
    const done = await run('docker', [
        'run',
        '--rm',
        '--memory=256m',
        '-v',
        `${FAKETIME_DIR}:/out`,
        'debian:trixie-slim',
        'sh',
        '-ec',
        'apt-get update -qq && apt-get install -y -qq libfaketime >/dev/null && cp "$(find /usr/lib -name libfaketime.so.1 | head -1)" /out/',
    ]);
    if (done.code !== 0) throw new Error(`could not fetch libfaketime:\n${done.stderr}`);
};

// Moves Nginx Pinhole's wall clock to `offset` from the real one: "+0",
// "+31m", "-2h", "+1d" (libfaketime's relative form). It is read on every
// call, so it takes effect at once.
export const setClock = (offset: string): void => {
    fs.mkdirSync(FAKETIME_DIR, { recursive: true });
    fs.writeFileSync(OFFSET_FILE, `${offset}\n`);
};
