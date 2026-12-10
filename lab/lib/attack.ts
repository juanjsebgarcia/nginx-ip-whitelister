// What the attack scenarios share: building raw requests, judging answers,
// and moving the lab's own parts about (stopping Nginx Pinhole, restarting a
// proxy) and putting them back.
import { adminGet } from './admin.ts';
import {
    forgetUpstreamRequests,
    leaked,
    statusLines,
    upstreamRequests,
    type Device,
    type RawSeen,
    type Reached,
    type Seen,
} from './devices.ts';
import { expect } from './scenario.ts';
import {
    HOST_PORTS,
    PROJECT,
    STATE_DIR,
    compose,
    composeOrThrow,
    docker,
    hostOf,
    inContainer,
    localhostOf,
    logsOf,
    run,
    waitFor,
    type Kind,
    type Proxy,
} from './stack.ts';

// ---- raw requests ----

// One HTTP/1.1 request as bytes. `headers` are whole lines; Host is added
// unless one is given.
export const request = (
    proxy: Proxy,
    line: string,
    headers: string[] = [],
    body = '',
    kind: Kind = 'media',
): string => {
    const lines = headers.some((header) => /^host:/i.test(header))
        ? headers
        : [`Host: ${hostOf(proxy, kind)}`, ...headers];
    return `${line}\r\n${lines.join('\r\n')}\r\n\r\n${body}`;
};

// ---- judging ----

// A refusal: an HTTP status that is not a success (or no answer at all), and
// nothing of the service in it.
export const expectRefused = (seen: Seen, what: string): void => {
    expect(seen.status < 200 || seen.status >= 300, `${what}: answered ${seen.status}`);
    expect(!leaked(seen), `${what}: the service's content came back`);
};

// The same for a raw connection, which may hold several answers. A success
// that carries a body is an admission; an empty-bodied success is not (Caddy
// answers an empty 200 to a request whose Host matches no site, finding C2),
// so what counts is that none of the service's content came back and that no
// success carried a body of its own.
export const expectRawRefused = (seen: RawSeen, what: string): void => {
    expect(!leaked(seen), `${what}: the service's content came back`);
    const lines = statusLines(seen.received);
    const success = lines.some((line) => / 2\d\d/.test(line));
    if (!success) return;
    // the body is whatever follows the first blank line
    const body = seen.received.split('\r\n\r\n').slice(1).join('\r\n\r\n');
    expect(body.trim() === '', `${what}: a success carried a body: ${lines.join(' | ')}`);
};

// Runs `attempt` and returns what reached the dummy service meanwhile.
export const reachedDuring = async (attempt: () => Promise<void>): Promise<Reached[]> => {
    await forgetUpstreamRequests();
    await attempt();
    return upstreamRequests();
};

export const describeReached = (reached: Reached[]): string =>
    reached.map((one) => `${one.method} ${one.url}`).join(', ');

// ---- the devices' clock ----

// The device's clock (the Docker VM's) less this machine's, so that a moment
// taken here can be set against the times the device reports.
export const clockOffset = async (device: Device): Promise<{ offset: number; within: number }> => {
    const before = Date.now();
    const done = await inContainer(device, ['node', '-e', 'process.stdout.write(String(Date.now()))']);
    const after = Date.now();
    return { offset: Number(done.stdout) - (before + after) / 2, within: Math.ceil((after - before) / 2) };
};

// ---- Nginx Pinhole's log ----

// Docker's timestamp for "from now on".
export const now = (): string => new Date().toISOString();

// The lines Nginx Pinhole logged since then, as objects.
export const pinholeLogSince = async (since: string): Promise<{ level: string; text: string }[]> =>
    (await logsOf('nginx-pinhole', since))
        .split('\n')
        .filter((line) => line.startsWith('{'))
        .map((line) => {
            try {
                const parsed = JSON.parse(line) as { level?: string };
                return { level: parsed.level ?? '', text: line };
            } catch {
                return { level: '', text: line };
            }
        });

// ---- through the port published on the host ----

// A request from this machine, which reaches the proxy through the lab's gate
// (lab/containers/gate.ts), from a private address on the backend network.
export const fromHost = async (proxy: Proxy, headers: Record<string, string> = {}, path = '/'): Promise<number> => {
    const name = localhostOf(proxy);
    const port = HOST_PORTS[proxy];
    const answer = await run('curl', [
        '-s',
        '--cacert',
        `${STATE_DIR}/certs/ca.crt`,
        '--resolve',
        `${name}:${port}:127.0.0.1`,
        '-o',
        '/dev/null',
        '-m',
        '15',
        '-w',
        '%{http_code}',
        ...Object.entries(headers).flatMap(([header, value]) => ['-H', `${header}: ${value}`]),
        `https://${name}:${port}${path}`,
    ]);
    return Number(answer.stdout) || 0;
};

// ---- moving the lab about ----

export const pinholeAnswers = async (): Promise<boolean> => {
    try {
        return (await adminGet('/admin/')).status === 200;
    } catch {
        return false;
    }
};

// How many times Docker has restarted a container. It climbs when the memory
// cap kills a container that has a restart policy; for the lab it is a flat
// "did this container die and come back" check.
export const restartsOf = async (service: string): Promise<number> => {
    const done = await docker('inspect', '--format', '{{.RestartCount}}', `${PROJECT}-${service}-1`);
    return Number(done.stdout.trim()) || 0;
};

export const stopPinhole = async (): Promise<void> => {
    await composeOrThrow('stop', 'nginx-pinhole');
};

export const startPinhole = async (): Promise<void> => {
    await composeOrThrow('start', 'nginx-pinhole');
    if (!(await waitFor(pinholeAnswers, 30))) throw new Error('Nginx Pinhole did not come back');
};

// Frozen: its port still accepts connections, but nothing answers.
export const freezePinhole = async (): Promise<void> => {
    await composeOrThrow('pause', 'nginx-pinhole');
};
export const thawPinhole = async (): Promise<void> => {
    await compose('unpause', 'nginx-pinhole');
    if (!(await waitFor(pinholeAnswers, 30))) throw new Error('Nginx Pinhole did not come back');
};

// Has the proxy read its configuration again without restarting it.
export const reloadProxy = async (proxy: Proxy): Promise<void> => {
    const done =
        proxy === 'caddy'
            ? await compose('restart', 'caddy')
            : await inContainer(proxy, [
                  'nginx',
                  '-s',
                  'reload',
                  ...(proxy === 'nginx' ? ['-c', '/etc/nginx/lab/nginx.conf'] : []),
              ]);
    if (done.code !== 0) throw new Error(`reloading ${proxy} failed: ${done.stderr}`);
};

// Restarts a proxy's container. The helper that holds the lab's extra routes
// lives in the proxy's network namespace, which a restart replaces, so it is
// made again.
export const restartProxy = async (proxy: Proxy): Promise<void> => {
    await compose('restart', proxy);
    await compose('up', '-d', '--force-recreate', '--no-deps', `${proxy}-routes`);
};

// ---- moving a container's place on the backend network (for the stale-DNS test) ----

const BACKEND = `${PROJECT}_backend`;

export const detachFromBackend = async (service: string): Promise<void> => {
    await docker('network', 'disconnect', BACKEND, `${PROJECT}-${service}-1`);
};

// Puts a container on the backend network at a chosen address, with optional
// extra names (receiver answers to ntfy and webhook).
export const attachToBackend = async (service: string, ip: string, aliases: string[] = []): Promise<void> => {
    await docker(
        'network',
        'connect',
        '--ip',
        ip,
        ...aliases.flatMap((alias) => ['--alias', alias]),
        BACKEND,
        `${PROJECT}-${service}-1`,
    );
};
