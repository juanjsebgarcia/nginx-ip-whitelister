// What Nginx Pinhole's container uses, read from outside it: the image has no
// shell and the app exposes no memory figures, so nothing here reaches into
// the process. Three views:
//
//   cgroup  what the container's memory limit counts (Docker's own stats):
//           `usage` is what the cap is measured against, `anon` is the part
//           that is the process's own memory (the V8 heap and everything else
//           Node allocates), the rest is page cache, mostly the state database
//   rss     the Node process's resident set as `ps` in the Docker VM sees it;
//           it also counts the Node binary's shared pages, which the cgroup
//           charged elsewhere, so it reads higher than `anon`
//   state   the Status page's figures for the state database
import { adminGet } from './admin.ts';
import { containerOf, docker, run } from './stack.ts';

const MIB = 1024 * 1024;

export interface Memory {
    // MiB
    usage: number;
    anon: number;
    file: number;
    limit: number;
    rss: number;
}

let socket: string | undefined;

// The Docker API's socket, from the current context (Docker Desktop keeps it in ~/.docker/run).
const dockerSocket = async (): Promise<string> => {
    if (socket !== undefined) return socket;
    const host = (await docker('context', 'inspect', '--format', '{{.Endpoints.docker.Host}}')).stdout.trim();
    socket = host.startsWith('unix://') ? host.slice('unix://'.length) : '/var/run/docker.sock';
    return socket;
};

export const pinholeMemory = async (): Promise<Memory> => {
    const name = containerOf('nginx-pinhole');
    const stats = await run('curl', [
        '-s',
        '--max-time',
        '10',
        '--unix-socket',
        await dockerSocket(),
        `http://localhost/containers/${name}/stats?stream=false&one-shot=true`,
    ]);
    const parsed = JSON.parse(stats.stdout || '{}') as {
        memory_stats?: { usage?: number; limit?: number; stats?: Record<string, number> };
    };
    const memory = parsed.memory_stats ?? {};
    const top = await docker('top', name, '-o', 'pid,rss,args');
    // the line of the Node process itself, not of the init in front of it
    // (Node flags may stand between the two words)
    const line = top.stdout
        .split('\n')
        .find((row) => /\/node\b.*\bindex\.ts/.test(row) && !row.includes('docker-init'));
    const rssKb = Number(line?.trim().split(/\s+/)[1] ?? 0);
    return {
        usage: (memory.usage ?? 0) / MIB,
        anon: (memory.stats?.['anon'] ?? 0) / MIB,
        file: (memory.stats?.['file'] ?? 0) / MIB,
        limit: (memory.limit ?? 0) / MIB,
        rss: rssKb / 1024,
    };
};

// Did the memory cap kill it, and how often has Docker restarted it?
export const pinholeKilled = async (): Promise<{ oomKilled: boolean; restarts: number; startedAt: string }> => {
    const done = await docker(
        'inspect',
        '--format',
        '{{.State.OOMKilled}} {{.RestartCount}} {{.State.StartedAt}}',
        containerOf('nginx-pinhole'),
    );
    const [oom, restarts, startedAt] = done.stdout.trim().split(' ');
    return { oomKilled: oom === 'true', restarts: Number(restarts) || 0, startedAt: startedAt ?? '' };
};

export interface StateFigures {
    // bytes, the database and its write-ahead log together
    size: number;
    entries: number;
    invites: number;
    rows: Record<string, number>;
}

const UNITS: Readonly<Record<string, number>> = { B: 1, kB: 1e3, MB: 1e6, GB: 1e9 };

const textOf = (html: string): string =>
    html
        .replace(/<script.*?<\/script>|<style.*?<\/style>/gs, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ');

// The State file section of the Status page.
export const stateFigures = async (): Promise<StateFigures> => {
    const text = textOf((await adminGet('/admin/status')).body);
    const size = /Size ([\d.]+) (B|kB|MB|GB)/.exec(text);
    const rows: Record<string, number> = {};
    const table = /Rows per table (.*?) Oldest/.exec(text)?.[1] ?? '';
    for (const [, name, count] of table.matchAll(/(\w+) ([\d,]+)/g)) {
        rows[name ?? ''] = Number((count ?? '0').replaceAll(',', ''));
    }
    return {
        size: size ? Number(size[1]) * (UNITS[size[2] ?? ''] ?? Number.NaN) : Number.NaN,
        entries: Number(/Whitelist entries ([\d,]+)/.exec(text)?.[1]?.replaceAll(',', '') ?? Number.NaN),
        invites: Number(/ Invites ([\d,]+) Rows/.exec(text)?.[1]?.replaceAll(',', '') ?? Number.NaN),
        rows,
    };
};
