// What the timing scenarios share: the `timer` container and the header-mode
// Nginx Pinhole that lab/faults/timing.yaml adds, the fresh addresses each run
// takes, and the statistics that say whether two classes of guess are told
// apart by how long the answer takes.
//
// The test is a Mann-Whitney U on the two sets of times (no assumption about
// their shape, which for response times is long-tailed), with Cliff's delta
// as the size of the difference: the chance that a time of one class is
// larger than a time of the other, less the reverse. Two classes are told
// apart when the difference is significant (p < 0.001), however small: an
// attacker who can repeat a guess can average away noise, so a consistent
// shift of a few microseconds is enough in principle. With 2000 samples a
// class, a shift of about a tenth of the spread of the times is detected.
// About one run in a hundred fails by chance across all the steps, so a
// failure is run again before it is believed: a real leak comes back.
import fs from 'node:fs';
import path from 'node:path';
import {
    COMPOSE_ARGS,
    LAB_DIR,
    PROJECT,
    STATE_DIR,
    docker,
    ensureDocker,
    run,
    waitFor,
    type Executed,
} from './stack.ts';

const OVERLAY = ['-f', path.join(LAB_DIR, 'faults', 'timing.yaml')];
const TIMER = `${PROJECT}-timer-1`;
const SERVICES = ['timer', 'timer-routes', 'pinhole-headers'];

export const HEADER_PINHOLE = '172.30.39.71';
export const HEADER_SECRET = 'labonlyheadersecret';
export const PINHOLE = '172.30.39.20';
const TIMER_INTERNET6 = '2001:db8:113::70';
// the timer's /48 for visits through a proxy, and the one named in
// X-Forwarded-For straight to Nginx Pinhole (never connected from)
const BIND_V6 = '2001:db8:77';
const XFF_V6 = '2001:db8:78';
// the timer's own addresses on the backend network, one admin lockout bucket each
export const ADMIN_POOL = Array.from({ length: 170 }, (_, n) => `172.30.39.${80 + n}`);

// ---- how many samples ----

const setting = (name: string, fallback: number, max: number): number => {
    const value = Number(process.env[name] ?? fallback);
    return Number.isFinite(value) && value >= 1 ? Math.min(Math.floor(value), max) : fallback;
};
// samples per class of guess, straight and through a proxy
export const SAMPLES = setting('LAB_TIMING_SAMPLES', 2000, 5000);
// the least time between two requests: about 140 a second, inside the lab's cap of 200
export const GAP_MS = 7;

// ---- the overlay ----

const composeTiming = (...args: string[]): Promise<Executed> => run('docker', [...COMPOSE_ARGS, ...OVERLAY, ...args]);

export const startTiming = async (): Promise<void> => {
    await ensureDocker();
    const done = await composeTiming('up', '-d', '--no-deps', ...SERVICES);
    if (done.code !== 0) throw new Error(`starting the timer failed:\n${done.stderr}`);
    const ready = await waitFor(async () => {
        const routes = await docker('exec', `${PROJECT}-timer-routes-1`, 'test', '-e', '/tmp/ready');
        const headers = await docker('exec', TIMER, 'wget', '-qO-', `http://${HEADER_PINHOLE}:3000/healthz`);
        return routes.code === 0 && headers.stdout.trim() === 'OK';
    }, 30);
    if (!ready) throw new Error('the timer or the header-mode Nginx Pinhole did not come up');
};

export const removeTiming = async (): Promise<void> => {
    await composeTiming('rm', '-sf', ...SERVICES);
};

// The proxy's way back to the timer's /48, added in its own -routes container
// (which shares the proxy's network namespace) and taken away afterwards.
export const routeProxyToTimer = async (proxy: string): Promise<void> => {
    const done = await docker(
        'exec',
        `${PROJECT}-${proxy}-routes-1`,
        'ip',
        '-6',
        'route',
        'replace',
        `${BIND_V6}::/48`,
        'via',
        TIMER_INTERNET6,
    );
    if (done.code !== 0) throw new Error(`routing ${proxy} to the timer failed: ${done.stderr}`);
};
export const unrouteProxy = async (proxy: string): Promise<void> => {
    await docker('exec', `${PROJECT}-${proxy}-routes-1`, 'ip', '-6', 'route', 'del', `${BIND_V6}::/48`);
};

// ---- fresh addresses ----

// The next `count` /64s of one of the timer's /48s, never handed out twice in
// a row of runs (the place is kept in lab/.state), so no address a run uses
// can still be counting wrong guesses from the run before.
const takeBlocks = (which: 'bind' | 'xff', count: number): { v6base: string; first: number } => {
    const file = path.join(STATE_DIR, `timing-next-${which}`);
    // with no record (a fresh lab:up, or addresses used by hand), start
    // somewhere at random rather than at a block that may have been used
    let next = 1 + Math.floor(Math.random() * 30000);
    try {
        next = Number(fs.readFileSync(file, 'utf8')) || next;
    } catch {
        // first use
    }
    if (next + count > 0xffff) next = 1;
    fs.mkdirSync(STATE_DIR, { recursive: true });
    fs.writeFileSync(file, String(next + count));
    return { v6base: which === 'bind' ? BIND_V6 : XFF_V6, first: next };
};

// The admin pool holds 170 buckets of 9 wrong guesses for ten minutes. When
// they were last used is kept in lab/.state; until ten minutes (and a margin)
// have passed, using them again would lock them out.
const ADMIN_FILE = path.join(STATE_DIR, 'timing-admin-at');
const ADMIN_REST_MS = 10.5 * 60 * 1000;
export const adminPoolFreeAt = (): number => {
    try {
        return (Number(fs.readFileSync(ADMIN_FILE, 'utf8')) || 0) + ADMIN_REST_MS;
    } catch {
        return 0;
    }
};
export const markAdminPoolUsed = (): void => {
    fs.mkdirSync(STATE_DIR, { recursive: true });
    fs.writeFileSync(ADMIN_FILE, String(Date.now()));
};

// ---- running the timer ----

export interface ClassSpec {
    name: string;
    values?: string[];
    secret?: string;
    keep?: number;
    length?: number;
    counts: boolean;
}

export interface Plan {
    target: { scheme: 'http' | 'https'; host: string; port: number; servername?: string; hostHeader?: string };
    carry: 'verify' | 'visit' | 'admin';
    site?: string;
    headers?: Record<string, string>;
    source: 'xff' | 'bind';
    addresses?: string[];
    perSource: number;
    perClass: number;
    classes: ClassSpec[];
}

export interface Measured {
    classes: Record<string, { us: number[]; statuses: Record<string, number> }>;
    addresses: number;
    requests: number;
    fresh: number;
    ms: number;
}

// Runs one plan in the timer. Addresses are taken here: the plan's own list,
// or fresh /64s for as many sources as it can need.
export const measure = async (plan: Plan): Promise<Measured> => {
    await ensureDocker();
    const counting = plan.classes.filter((spec) => spec.counts).length * plan.perClass;
    const sources = Math.ceil(counting / plan.perSource) + 1;
    const where =
        plan.addresses !== undefined ? {} : takeBlocks(plan.source === 'bind' ? 'bind' : 'xff', Math.max(sources, 1));
    const full = { ...plan, ...where, gapMs: GAP_MS };
    const done = await docker('exec', TIMER, 'node', '/lab/timer.ts', JSON.stringify(full));
    let parsed: Measured | { error: string };
    try {
        parsed = JSON.parse(done.stdout) as Measured | { error: string };
    } catch {
        throw new Error(`the timer failed: ${done.stderr || done.stdout}`);
    }
    if ('error' in parsed) throw new Error(`the timer failed: ${parsed.error}`);
    return parsed;
};

// ---- statistics ----

const sorted = (values: number[]): number[] => [...values].sort((a, b) => a - b);
const quantile = (ordered: number[], q: number): number => {
    if (ordered.length === 0) return Number.NaN;
    const at = (ordered.length - 1) * q;
    const low = Math.floor(at);
    const high = Math.ceil(at);
    return (ordered[low] ?? 0) + ((ordered[high] ?? 0) - (ordered[low] ?? 0)) * (at - low);
};

// erfc, accurate to about 1e-7 relative (Numerical Recipes' erfcc), good far into the tail
const erfc = (x: number): number => {
    const z = Math.abs(x);
    const t = 1 / (1 + 0.5 * z);
    const r =
        t *
        Math.exp(
            -z * z -
                1.26551223 +
                t *
                    (1.00002368 +
                        t *
                            (0.37409196 +
                                t *
                                    (0.09678418 +
                                        t *
                                            (-0.18628806 +
                                                t *
                                                    (0.27886807 +
                                                        t *
                                                            (-1.13520398 +
                                                                t *
                                                                    (1.48851587 +
                                                                        t * (-0.82215223 + t * 0.17087277)))))))),
        );
    return x >= 0 ? r : 2 - r;
};

export interface Compared {
    a: string;
    b: string;
    n1: number;
    n2: number;
    median1: number;
    median2: number;
    iqr1: [number, number];
    iqr2: [number, number];
    // median of a less median of b, in microseconds
    difference: number;
    u: number;
    z: number;
    p: number;
    // Cliff's delta: P(a > b) - P(a < b)
    delta: number;
}

export const compare = (measured: Measured, a: string, b: string): Compared => {
    const x = measured.classes[a]?.us ?? [];
    const y = measured.classes[b]?.us ?? [];
    const n1 = x.length;
    const n2 = y.length;
    // ranks of the pooled times, ties sharing the average rank
    const pooled = [...x.map((v) => ({ v, g: 0 })), ...y.map((v) => ({ v, g: 1 }))].sort((p, q) => p.v - q.v);
    let rankSum1 = 0;
    let tieTerm = 0;
    for (let i = 0; i < pooled.length;) {
        let j = i;
        while (j + 1 < pooled.length && pooled[j + 1]?.v === pooled[i]?.v) j++;
        const rank = (i + j) / 2 + 1;
        const size = j - i + 1;
        tieTerm += size ** 3 - size;
        for (let k = i; k <= j; k++) if (pooled[k]?.g === 0) rankSum1 += rank;
        i = j + 1;
    }
    const u = rankSum1 - (n1 * (n1 + 1)) / 2;
    const n = n1 + n2;
    const mean = (n1 * n2) / 2;
    const sd = Math.sqrt(((n1 * n2) / 12) * (n + 1 - tieTerm / (n * (n - 1))));
    const z = sd === 0 ? 0 : (u - mean) / sd;
    const p = Math.min(1, erfc(Math.abs(z) / Math.SQRT2));
    const sx = sorted(x);
    const sy = sorted(y);
    const median1 = quantile(sx, 0.5);
    const median2 = quantile(sy, 0.5);
    return {
        a,
        b,
        n1,
        n2,
        median1,
        median2,
        iqr1: [quantile(sx, 0.25), quantile(sx, 0.75)],
        iqr2: [quantile(sy, 0.25), quantile(sy, 0.75)],
        difference: median1 - median2,
        u,
        z,
        p,
        delta: n1 * n2 === 0 ? 0 : (2 * u) / (n1 * n2) - 1,
    };
};

export const P_LIMIT = 0.001;
export const leaks = (c: Compared): boolean => c.p < P_LIMIT;

const us = (value: number): string => `${value.toFixed(1)} µs`;
const pText = (p: number): string => (p < 1e-12 ? '< 1e-12' : p.toPrecision(2));

export const describe = (c: Compared): string =>
    `${c.a} (n=${c.n1}) median ${us(c.median1)} [IQR ${us(c.iqr1[0])}-${us(c.iqr1[1])}] vs ` +
    `${c.b} (n=${c.n2}) median ${us(c.median2)} [IQR ${us(c.iqr2[0])}-${us(c.iqr2[1])}]: ` +
    `difference ${c.difference >= 0 ? '+' : ''}${us(c.difference)}, U=${Math.round(c.u)}, z=${c.z.toFixed(2)}, ` +
    `p=${pText(c.p)}, Cliff's delta=${c.delta.toFixed(3)} -> ${leaks(c) ? 'TOLD APART' : 'not told apart'}`;

// Every class answered as it must (a refusal is a refusal), or the run is void.
export const statusesOf = (measured: Measured, name: string): Record<string, number> =>
    measured.classes[name]?.statuses ?? {};

export const onlyStatus = (measured: Measured, name: string, status: number): boolean => {
    const statuses = statusesOf(measured, name);
    return Object.keys(statuses).length === 1 && (statuses[String(status)] ?? 0) > 0;
};

export const runFacts = (measured: Measured): string =>
    `${measured.requests} requests from ${measured.addresses} addresses in ${(measured.ms / 1000).toFixed(0)} s ` +
    `(${(measured.requests / (measured.ms / 1000)).toFixed(0)} a second), ${measured.fresh} on a fresh connection`;

// The raw times of a run, kept in lab/.state for a closer look.
export const keep = (name: string, measured: Measured): void => {
    fs.mkdirSync(STATE_DIR, { recursive: true });
    fs.writeFileSync(path.join(STATE_DIR, `timing-${name}.json`), JSON.stringify(measured));
};

// The smallest constant shift of `base`'s own times that this test would
// have told apart from `base` with a chance of 80%: what a pass is worth.
// The shift whose delta is (z for p/2 + z for 80%) standard errors of delta
// under no difference, found by halving.
export const detectableShift = (measured: Measured, base: string): number => {
    const times = measured.classes[base]?.us ?? [];
    const n = times.length;
    if (n < 2) return Number.NaN;
    const wanted = (3.29 + 0.84) * Math.sqrt((2 * n + 1) / (3 * n * n));
    const deltaAt = (shift: number): number =>
        compare(
            {
                ...measured,
                classes: { a: { us: times.map((v) => v + shift), statuses: {} }, b: { us: times, statuses: {} } },
            },
            'a',
            'b',
        ).delta;
    let low = 0;
    let high = 1;
    while (deltaAt(high) < wanted && high < 1e6) high *= 2;
    for (let i = 0; i < 30; i++) {
        const middle = (low + high) / 2;
        if (deltaAt(middle) < wanted) low = middle;
        else high = middle;
    }
    return high;
};

// ---- the classes of guess ----

// For a key (or a password): a guess sharing nothing with it, one sharing its
// first half, one sharing all but the last character, all as long as the key,
// and the key itself (refused all the same when it is in use elsewhere and
// key isolation is on; a right guess does not count towards the lockout).
export const keyClasses = (key: string, withRight = true): ClassSpec[] => [
    { name: 'wrong from the first character', secret: key, keep: 0, counts: true },
    { name: 'right first half', secret: key, keep: Math.floor(key.length / 2), counts: true },
    { name: 'right but for the last character', secret: key, keep: key.length - 1, counts: true },
    ...(withRight ? [{ name: 'the right key', values: [key], counts: false }] : []),
];

// For an invite: a token that is no invite's, one that is a pending invite's
// but for its last character, and the whole token of a revoked invite (which
// is found, then refused).
export const inviteClasses = (pending: string, revoked: string): ClassSpec[] => [
    { name: 'unknown token', secret: pending, keep: 0, counts: true },
    { name: 'pending token but for the last character', secret: pending, keep: pending.length - 1, counts: true },
    { name: 'revoked token', values: [revoked], counts: true },
];

// ---- judging ----

// Notes how the run went and how every class compares with `base`, checks
// that each class got only the status it must, and throws when one of the
// `mustNotLeak` classes is told apart from `base`: a guess that is wrong only
// further along being slower or quicker than one wrong from the start is what
// would let someone find a secret a character at a time.
export const judge = (
    note: (text: string) => void,
    measured: Measured,
    base: string,
    expected: Record<string, number>,
    mustNotLeak: string[],
): Compared[] => {
    note(runFacts(measured));
    for (const [name, status] of Object.entries(expected)) {
        const statuses = statusesOf(measured, name);
        if (!onlyStatus(measured, name, status)) {
            throw new Error(`"${name}" was answered ${JSON.stringify(statuses)}, not only ${status}: the run is void`);
        }
    }
    const compared = Object.keys(measured.classes)
        .filter((name) => name !== base)
        .map((name) => compare(measured, name, base));
    for (const one of compared) note(describe(one));
    note(`this run would have told apart a shift of about ${us(detectableShift(measured, base))} (80% of the time)`);
    const told = compared.filter((one) => mustNotLeak.includes(one.a) && leaks(one));
    if (told.length > 0) {
        throw new Error(`told apart by time: ${told.map((one) => `"${one.a}" from "${one.b}"`).join(', ')}`);
    }
    return compared;
};
