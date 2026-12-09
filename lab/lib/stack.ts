// The lab as the scripts see it: names, addresses, the lab-only secrets, and
// how to run something in one of its containers. The addresses repeat what
// lab/compose.yaml sets.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

export const PROJECT = 'pinhole-lab';
export const LAB_DIR = path.join(import.meta.dirname, '..');
export const STATE_DIR = path.join(LAB_DIR, '.state');
export const COMPOSE_ARGS = ['compose', '-p', PROJECT, '-f', path.join(LAB_DIR, 'compose.yaml')];

// ---- lab-only secrets: fake, in the open, good for nothing outside the lab ----

export const ADMIN_PASSWORD = 'lab-only-admin-password';
export const NPM_EMAIL = 'admin@lab.test';
export const NPM_PASSWORD = 'lab-only-npm-password';
export const NTFY_TOPIC = 'lab-only-ntfy-topic';
export const NTFY_TOKEN = 'tk_lab_only_fake_token';

// ---- where things are on the host (all on 127.0.0.1) ----

export const HOST_PORTS = { npm: 39481, npmAdmin: 39482, nginx: 39483, caddy: 39484, pinholeAdmin: 39485 } as const;
export const ADMIN_URL = `http://127.0.0.1:${HOST_PORTS.pinholeAdmin}`;
export const NPM_ADMIN_URL = `http://127.0.0.1:${HOST_PORTS.npmAdmin}`;
export const RECEIVER_URL = 'http://127.0.0.1:39486';
export const UPSTREAM_URL = 'http://127.0.0.1:39487';

// ---- the proxies and the services behind each ----

export const PROXIES = ['npm', 'nginx', 'caddy'] as const;
export type Proxy = (typeof PROXIES)[number];
export const PROXY_NAMES: Readonly<Record<Proxy, string>> = {
    npm: 'Nginx Proxy Manager',
    nginx: 'plain nginx',
    caddy: 'Caddy',
};

// Each proxy fronts the same dummy service four times, under four policies.
export const KINDS = ['media', 'home', 'short', 'geo'] as const;
export type Kind = (typeof KINDS)[number];

// the service name in the policy file, and the public name of its proxy host
export const serviceOf = (proxy: Proxy, kind: Kind = 'media'): string => `${kind}${proxy}`;
export const hostOf = (proxy: Proxy, kind: Kind = 'media'): string => `${kind}-${proxy}.lab.test`;
// the same proxy host under a name a browser on the host resolves to 127.0.0.1
export const localhostOf = (proxy: Proxy, kind: Kind = 'media'): string => `${kind}-${proxy}.localhost`;

interface PolicyFile {
    services: Record<string, { keys: { label: string; key: string }[] }>;
}
const policy = JSON.parse(fs.readFileSync(path.join(LAB_DIR, 'config', 'pinhole.lab.json'), 'utf8')) as PolicyFile;
export const SERVICE_NAMES = Object.keys(policy.services);
export const ALL_KEYS = Object.values(policy.services).flatMap((service) => service.keys.map((key) => key.key));

// The key with that label on a service of the policy file.
export const keyOf = (proxy: Proxy, label: string, kind: Kind = 'media'): string => {
    const found = policy.services[serviceOf(proxy, kind)]?.keys.find((key) => key.label === label);
    if (!found) throw new Error(`the policy file has no key "${label}" for ${serviceOf(proxy, kind)}`);
    return found.key;
};

// ---- addresses ----

export const PROXY_ADDRESS: Readonly<Record<Proxy, { internet: string; internet6: string; lan: string }>> = {
    npm: { internet: '203.0.113.10', internet6: '2001:db8:113::10', lan: '192.168.10.10' },
    nginx: { internet: '203.0.113.11', internet6: '2001:db8:113::11', lan: '192.168.10.11' },
    caddy: { internet: '203.0.113.12', internet6: '2001:db8:113::12', lan: '192.168.10.12' },
};

export const ADDRESS = {
    // what the internet sees of everything on the guest Wi-Fi (United Kingdom)
    guest: '2.125.160.216',
    // (United Kingdom)
    outsider: '81.2.69.142',
    outsider6: '2001:db8:113::66',
    attacker: '203.0.113.99',
    // (United States)
    attackerUs: '8.8.8.8',
    attacker6: '2001:db8:113::99',
    // inside Cloudflare's 173.245.48.0/20, which Nginx Proxy Manager trusts
    attackerCdn: '173.245.48.66',
    // 8.8.8.8 (United States) behind the NAT64 prefix
    attackerNat64: '64:ff9b::808:808',
    lanDevice: '192.168.10.100',
    // the lab's gate (lab/containers/gate.ts) on the backend network: where
    // every request from this machine arrives from, as through a published port
    gate: '172.30.39.2',
    pinhole: '172.30.39.20',
    receiver: '172.30.39.40',
} as const;

// The attacker's 140 spare public addresses, one fresh one per use, so that a
// scenario that guesses wrongly never locks out the next one. The place in the
// row is kept in lab/.state, so a second run within the ten minutes a lockout
// lasts does not start again at the first address.
const SPARE_FIRST = 100;
const SPARE_COUNT = 140;
const SPARE_FILE = path.join(STATE_DIR, 'next-spare-address');
export const spareAddress = (): string => {
    let used = 0;
    try {
        used = Number(fs.readFileSync(SPARE_FILE, 'utf8')) || 0;
    } catch {
        // first use
    }
    fs.mkdirSync(STATE_DIR, { recursive: true });
    fs.writeFileSync(SPARE_FILE, String((used + 1) % SPARE_COUNT));
    return `203.0.113.${SPARE_FIRST + (used % SPARE_COUNT)}`;
};

// ---- running things ----

const execFileAsync = promisify(execFile);

export interface Executed {
    code: number;
    stdout: string;
    stderr: string;
}

// Runs a command and reports its exit code instead of throwing on non-zero.
export const run = async (command: string, args: string[], env?: NodeJS.ProcessEnv): Promise<Executed> => {
    try {
        const { stdout, stderr } = await execFileAsync(command, args, {
            maxBuffer: 64 * 1024 * 1024,
            ...(env === undefined ? {} : { env: { ...process.env, ...env } }),
        });
        return { code: 0, stdout, stderr };
    } catch (error) {
        const failure = error as { code?: unknown; stdout?: unknown; stderr?: unknown };
        return {
            code: typeof failure.code === 'number' ? failure.code : 1,
            stdout: typeof failure.stdout === 'string' ? failure.stdout : '',
            stderr: typeof failure.stderr === 'string' ? failure.stderr : String(error),
        };
    }
};

export const docker = (...args: string[]): Promise<Executed> => run('docker', args);
export const compose = (...args: string[]): Promise<Executed> => run('docker', [...COMPOSE_ARGS, ...args]);

// Like `compose`, but an error is an error.
export const composeOrThrow = async (...args: string[]): Promise<Executed> => {
    const done = await compose(...args);
    if (done.code !== 0) throw new Error(`docker compose ${args.join(' ')} failed:\n${done.stderr}`);
    return done;
};

export type Container =
    | 'nginx-pinhole'
    | 'jellyfin'
    | 'receiver'
    | 'npm'
    | 'nginx'
    | 'caddy'
    | 'guest-router'
    | 'phone'
    | 'tv'
    | 'outsider'
    | 'lan-device'
    | 'attacker'
    | 'toolbox';

// Container name of a service (compose names them <project>-<service>-1).
export const containerOf = (service: Container): string => `${PROJECT}-${service}-1`;
export const networkOf = (name: 'internet' | 'guest' | 'lan' | 'backend'): string => `${PROJECT}_${name}`;

export const inContainer = (service: Container, args: string[]): Promise<Executed> =>
    docker('exec', containerOf(service), ...args);

export const logsOf = async (service: Container, since?: string): Promise<string> => {
    const logs = await docker('logs', ...(since === undefined ? [] : ['--since', since]), containerOf(service));
    return logs.stdout + logs.stderr;
};

export const sleep = (ms: number): Promise<void> =>
    new Promise((resolve) => {
        setTimeout(resolve, ms);
    });

// Asks again until `ready` says yes; false when it never did.
export const waitFor = async (ready: () => Promise<boolean>, seconds: number, everyMs = 500): Promise<boolean> => {
    const until = Date.now() + seconds * 1000;
    for (;;) {
        try {
            if (await ready()) return true;
        } catch {
            // not there yet
        }
        if (Date.now() > until) return false;
        await sleep(everyMs);
    }
};

// Is the Docker daemon answering, within ten seconds?
export const dockerHealthy = async (): Promise<boolean> =>
    new Promise((resolve) => {
        execFile('docker', ['info', '--format', '{{.ServerVersion}}'], { timeout: 10_000 }, (error) => {
            resolve(error === null);
        });
    });

// Thrown when Docker stops answering: the run stops there, and says so.
export class DockerGone extends Error {}

// The lab has brought the Docker VM down under load before. So before every
// scenario Docker must answer `docker info` within ten seconds, and when it
// does not the whole run stops cleanly: no waiting, no retrying in a loop, and
// never starting or restarting Docker Desktop.
export const ensureDocker = async (): Promise<void> => {
    if (await dockerHealthy()) return;
    throw new DockerGone(
        'Docker did not answer `docker info` within 10 seconds: stopping here rather than retrying. ' +
            'Check Docker Desktop yourself, then `npm run lab:down` and `npm run lab:up` again.',
    );
};
