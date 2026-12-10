// The soak test: does Nginx Pinhole's memory, and its state database, stay
// bounded under a long, realistic load, and does memory come back down when
// the load stops? Opt-in, as it takes about three quarters of an hour:
//
//   npm run lab:attack -- soak
//
// For LAB_SOAK_MINUTES (default 25) the attacker's container plays hundreds of
// visitors at once, each from its own public address: its 140 spare IPv4
// addresses and LAB_SOAK_IPV6 (default 300) IPv6 addresses it is given for the
// test (only through Nginx Proxy Manager, to keep the Docker VM's neighbour
// table small). They use the `home` services, whose key may be in use from
// many networks at once (`"keyIsolation": false` in the lab's policy file).
// Every 30 s a round of LAB_SOAK_RATE (default 80, at most 100) requests a
// second is sent, each visitor a short chain of requests:
//
//   - a newcomer opens the service with the key and loads its page; the IPv4
//     addresses and half the IPv6 ones (about 290) are let in like this and stay
//   - an admitted visitor loads the page again (stylesheet, script, API call)
//   - one of the other IPv6 addresses logs in and out again at once: two
//     activity events, and a whitelist entry made and removed
//   - a stranger, never admitted, asks for the media service and is refused
//
// and, beside it, an invite to the short service is made in the admin panel
// every few seconds, opened from one of the addresses, and revoked. nginx and Nginx Proxy
// Manager send their access log as traffic syslog for every request.
//
// Every 30 s the container's memory (lab/lib/memory.ts) and the Status page's
// database figures are sampled, and `docker info` must answer within 10 s or
// the run stops. Then the load stops and sampling goes on for
// LAB_SOAK_REST_MINUTES (default 15): the first half with every visitor still
// admitted, the second after a Kick all. Last, Nginx Pinhole is restarted,
// which prunes the database at start, and its memory is read once more with
// the soak's database loaded. Every sample is kept in lab/.state/soak-*.json.
//
// Valid keys only, and each invite opened once from one address: nothing here
// counts as a wrong guess, so no address is locked out (finding M2).
import fs from 'node:fs';
import path from 'node:path';
import { createInvite, forgetLiveInvites, kickAll, revokeInvite } from '../lib/admin.ts';
import { pinholeAnswers, startPinhole } from '../lib/attack.ts';
import { visit } from '../lib/devices.ts';
import { pinholeKilled, pinholeMemory, stateFigures, type Memory, type StateFigures } from '../lib/memory.ts';
import { expect, scenario } from '../lib/scenario.ts';
import {
    ADDRESS,
    KINDS,
    PROXIES,
    PROXY_ADDRESS,
    STATE_DIR,
    composeOrThrow,
    ensureDocker,
    hostOf,
    inContainer,
    keyOf,
    serviceOf,
    sleep,
    type Kind,
    type Proxy,
} from '../lib/stack.ts';

const setting = (name: string, fallback: number, max: number): number => {
    const value = Number(process.env[name] ?? fallback);
    if (!Number.isFinite(value) || value <= 0) throw new Error(`${name} must be a positive number`);
    return Math.min(value, max);
};

const LOAD_MINUTES = setting('LAB_SOAK_MINUTES', 25, 240);
const REST_MINUTES = setting('LAB_SOAK_REST_MINUTES', 15, 240);
// the lab's caps: 200 requests a second in all, 100 per agent command
const RATE = setting('LAB_SOAK_RATE', 80, 100);
const IPV6_COUNT = Math.floor(setting('LAB_SOAK_IPV6', 300, 400));
const ROUND_SECONDS = 30;
// requests in flight at once, far below the lab's 300 connections
const CONCURRENCY = 40;
const INVITE_EVERY_MS = 4000;
const MIB = 1024 * 1024;

// ---- who visits ----

interface Visitor {
    from: string;
    proxy: Proxy;
    v6: boolean;
    // logs in and out over and over, rather than staying
    churn: boolean;
}

// The extra IPv6 addresses: 2001:db8:113::5:1 and up, beside the attacker's own ::99.
const ipv6Address = (n: number): string => `2001:db8:113::5:${(n + 1).toString(16)}`;

const visitors = (): Visitor[] => [
    ...Array.from({ length: 140 }, (_, n): Visitor => ({
        from: `203.0.113.${100 + n}`,
        proxy: PROXIES[n % PROXIES.length] ?? 'npm',
        v6: false,
        churn: false,
    })),
    ...Array.from({ length: IPV6_COUNT }, (_, n): Visitor => ({
        from: ipv6Address(n),
        proxy: 'npm',
        v6: true,
        churn: n % 2 === 1,
    })),
];

const addIpv6 = async (): Promise<void> => {
    if (IPV6_COUNT === 0) return;
    const adds = Array.from({ length: IPV6_COUNT }, (_, n) => `ip -6 addr add ${ipv6Address(n)}/128 dev eth0`);
    await inContainer('attacker', ['sh', '-c', `${adds.join(' 2>/dev/null; ')} 2>/dev/null; true`]);
    // wait for duplicate address detection to finish, or connecting from them fails
    for (let n = 0; n < 30; n++) {
        const shown = await inContainer('attacker', ['ip', '-6', 'addr', 'show', 'dev', 'eth0']);
        if (!shown.stdout.includes('tentative')) return;
        await sleep(1000);
    }
};

const removeIpv6 = async (): Promise<void> => {
    if (IPV6_COUNT === 0) return;
    const dels = Array.from({ length: IPV6_COUNT }, (_, n) => `ip -6 addr del ${ipv6Address(n)}/128 dev eth0`);
    await inContainer('attacker', ['sh', '-c', `${dels.join(' 2>/dev/null; ')} 2>/dev/null; true`]);
};

// ---- one round of load ----

type Step = [target: number, from: number, path: number, expected: number];

interface MixResult {
    requests: number;
    seconds: number;
    byStatus: Record<string, number>;
    unexpected: Record<string, number>;
    examples: string[];
    leakedToRefused: number;
    p50Ms: number;
    p99Ms: number;
    slowestMs: number;
}

class Plan {
    readonly targets: { connect: string; name: string }[] = [];
    readonly froms: string[] = [];
    readonly paths: string[] = [];
    readonly chains: Step[][] = [];
    readonly #index = new Map<string, number>();

    #of(list: unknown[], key: string, make: () => unknown): number {
        const found = this.#index.get(key);
        if (found !== undefined) return found;
        list.push(make());
        this.#index.set(key, list.length - 1);
        return list.length - 1;
    }

    step(who: Visitor, kind: Kind, path: string, expected: number): Step {
        const target = this.#of(this.targets, `t ${who.proxy} ${kind} ${who.v6}`, () => ({
            connect: who.v6 ? PROXY_ADDRESS[who.proxy].internet6 : PROXY_ADDRESS[who.proxy].internet,
            name: hostOf(who.proxy, kind),
        }));
        const from = this.#of(this.froms, `f ${who.from}`, () => who.from);
        const at = this.#of(this.paths, `p ${path}`, () => path);
        return [target, from, at, expected];
    }

    get size(): number {
        return this.chains.reduce((sum, chain) => sum + chain.length, 0);
    }
}

const PAGE = ['/', '/web/main.css', '/web/app.js', '/echo'];

// where each kind of visitor has got to, from one round to the next
interface Cursor {
    churn: number;
    page: number;
}

// The visitors of one round, mixed so that every kind runs all the round long.
const roundPlan = (round: number, pool: Visitor[], admitted: Set<string>, cursor: Cursor, budget: number): Plan => {
    const plan = new Plan();
    const stranger: Visitor = {
        from: ADDRESS.attacker,
        proxy: PROXIES[round % PROXIES.length] ?? 'npm',
        v6: false,
        churn: false,
    };
    const login = (who: Visitor): string => `/?${keyOf(who.proxy, 'Me', 'home')}`;
    // newcomers first: 30 a round, until everyone who stays is in
    const newcomers = pool.filter((who) => !who.churn && !admitted.has(who.from)).slice(0, 30);
    for (const who of newcomers) {
        plan.chains.push([
            plan.step(who, 'home', login(who), 200),
            ...PAGE.slice(1).map((page) => plan.step(who, 'home', page, 200)),
        ]);
        admitted.add(who.from);
    }
    const inside = pool.filter((who) => admitted.has(who.from));
    const churners = pool.filter((who) => who.churn);
    // then the rest of the budget: half the requests log in and out (in
    // turn, so one address is never in two such chains at once), 5 % are
    // strangers, the rest page loads by admitted visitors
    while (plan.size < budget) {
        const roll = plan.chains.length % 20;
        if (roll < 10 && churners.length > 0) {
            const who = churners[cursor.churn++ % churners.length] ?? stranger;
            plan.chains.push([plan.step(who, 'home', login(who), 200), plan.step(who, 'home', '/?LOGOUT', 403)]);
        } else if (roll === 10) {
            plan.chains.push([plan.step(stranger, 'media', PAGE[round % PAGE.length] ?? '/', 403)]);
        } else {
            const who = inside[cursor.page++ % inside.length] ?? stranger;
            if (who === stranger) continue;
            plan.chains.push(PAGE.map((page) => plan.step(who, 'home', page, 200)));
        }
    }
    // newcomers stay first (their pages come after their logins in later rounds);
    // the rest is shuffled so the kinds interleave
    const rest = plan.chains.splice(newcomers.length);
    for (let i = rest.length - 1; i > 0; i--) {
        const j = (i * 7919 + round) % (i + 1);
        const [a, b] = [rest[i], rest[j]];
        if (a === undefined || b === undefined) continue;
        [rest[i], rest[j]] = [b, a];
    }
    plan.chains.push(...rest);
    return plan;
};

const runRound = async (plan: Plan): Promise<MixResult> => {
    const command = JSON.stringify({
        do: 'mix',
        targets: plan.targets,
        froms: plan.froms,
        paths: plan.paths,
        chains: plan.chains,
        perSecond: RATE,
        concurrency: CONCURRENCY,
    });
    const done = await inContainer('attacker', ['node', '/lab/agent.ts', command]);
    if (done.code !== 0 || done.stdout === '') throw new Error(`the load round failed: ${done.stderr.slice(0, 500)}`);
    return JSON.parse(done.stdout) as MixResult;
};

// ---- invites, beside the load ----

interface InviteTally {
    made: number;
    opened: number;
    refused: number;
    slowestCreateMs: number;
    errors: string[];
}

const inviteLoop = async (pool: Visitor[], until: () => boolean, tally: InviteTally): Promise<void> => {
    let n = 0;
    while (!until()) {
        const who = pool[n % 140] ?? { from: ADDRESS.attacker, proxy: 'npm', v6: false, churn: false };
        const { proxy } = who;
        n++;
        try {
            const started = Date.now();
            const invite = await createInvite(serviceOf(proxy, 'short'), `Soak ${n}`, { redeem: '1h', access: '4h' });
            tally.slowestCreateMs = Math.max(tally.slowestCreateMs, Date.now() - started);
            tally.made++;
            const seen = await visit('attacker', { proxy, kind: 'short', from: who.from, path: `/?${invite.token}` });
            if (seen.status === 200) tally.opened++;
            else tally.refused++;
            await revokeInvite(invite.id);
        } catch (error) {
            if (tally.errors.length < 5) tally.errors.push(error instanceof Error ? error.message : String(error));
        }
        await sleep(INVITE_EVERY_MS);
    }
};

// ---- sampling ----

interface Sample {
    minute: number;
    phase: string;
    memory: Memory;
    state: StateFigures;
    dockerInfoMs: number;
}

const sampleNow = async (phase: string, started: number): Promise<Sample> => {
    const before = Date.now();
    // the run stops here, cleanly, if Docker no longer answers within 10 s
    await ensureDocker();
    const dockerInfoMs = Date.now() - before;
    return {
        minute: Math.round(((Date.now() - started) / 60_000) * 10) / 10,
        phase,
        memory: await pinholeMemory(),
        state: await stateFigures(),
        dockerInfoMs,
    };
};

const row = (sample: Sample): string => {
    const { memory, state } = sample;
    const mib = (value: number): string => value.toFixed(0).padStart(4);
    return [
        `${sample.minute.toFixed(1).padStart(5)} min ${sample.phase.padEnd(9)}`,
        `usage ${mib(memory.usage)} anon ${mib(memory.anon)} rss ${mib(memory.rss)} MiB`,
        `db ${(state.size / MIB).toFixed(1).padStart(5)} MiB`,
        `entries ${String(state.entries).padStart(4)} invites ${String(state.invites).padStart(4)}`,
        `activity ${String(state.rows['activity'] ?? '?').padStart(6)} 5min ${String(state.rows['traffic_5min'] ?? '?').padStart(6)}`,
    ].join('  ');
};

const kickEveryone = async (): Promise<void> => {
    for (const proxy of PROXIES) for (const kind of KINDS) await kickAll(serviceOf(proxy, kind));
};

export default scenario({
    id: 'soak',
    title: `soak: ${LOAD_MINUTES} min of load at ${RATE} requests a second, then ${REST_MINUTES} min at rest`,
    proxies: 'once',
    optIn: true,
    run: async (t) => {
        const started = Date.now();
        const samples: Sample[] = [];
        const results: MixResult[] = [];
        const tally: InviteTally = { made: 0, opened: 0, refused: 0, slowestCreateMs: 0, errors: [] };
        const pool = visitors();
        const admitted = new Set<string>();
        const cursor: Cursor = { churn: 0, page: 0 };
        const file = path.join(STATE_DIR, `soak-${new Date(started).toISOString().replaceAll(':', '-')}.json`);
        const keep = (): void => {
            fs.mkdirSync(STATE_DIR, { recursive: true });
            fs.writeFileSync(
                file,
                JSON.stringify(
                    { settings: { LOAD_MINUTES, REST_MINUTES, RATE, IPV6_COUNT }, samples, results, tally },
                    null,
                    1,
                ),
            );
        };
        let baseline: Sample | undefined;
        let restarted: Sample | undefined;
        let loadEnd = 0;

        try {
            await t.step('at rest before the load: the baseline', async () => {
                await kickEveryone();
                await forgetLiveInvites();
                baseline = await sampleNow('baseline', started);
                samples.push(baseline);
                t.note(row(baseline));
                t.note(`memory limit ${baseline.memory.limit.toFixed(0)} MiB`);
            });

            await t.step(
                `under load (${pool.length} visitors): admitted visitors are served, strangers refused, nothing leaks`,
                async () => {
                    await addIpv6();
                    const loadUntil = Date.now() + LOAD_MINUTES * 60_000;
                    let stopInvites = false;
                    const invites = inviteLoop(pool, () => stopInvites, tally);
                    try {
                        for (let round = 0; Date.now() < loadUntil; round++) {
                            // a little under the round's length, so rounds do not overlap
                            const result = await runRound(
                                roundPlan(round, pool, admitted, cursor, Math.floor(RATE * ROUND_SECONDS * 0.9)),
                            );
                            results.push(result);
                            const sample = await sampleNow('load', started);
                            samples.push(sample);
                            t.note(
                                `${row(sample)}  | ${result.requests} req in ${result.seconds.toFixed(0)} s, p99 ${result.p99Ms} ms${Object.keys(result.unexpected).length > 0 ? `, unexpected ${JSON.stringify(result.unexpected)}` : ''}`,
                            );
                            keep();
                        }
                    } finally {
                        stopInvites = true;
                        await invites;
                    }
                    loadEnd = samples.length - 1;
                    const sent = results.reduce((sum, one) => sum + one.requests, 0);
                    const wrong = results.reduce(
                        (sum, one) => sum + Object.values(one.unexpected).reduce((a, b) => a + b, 0),
                        0,
                    );
                    const leaks = results.reduce((sum, one) => sum + one.leakedToRefused, 0);
                    t.note(
                        `${sent} requests; ${wrong} answered other than expected; invites made ${tally.made}, opened ${tally.opened}, refused ${tally.refused}, slowest create ${tally.slowestCreateMs} ms`,
                    );
                    for (const one of results.flatMap((result) => result.examples).slice(0, 5)) t.note(`  e.g. ${one}`);
                    for (const error of tally.errors) t.note(`  invite error: ${error}`);
                    expect(leaks === 0, `${leaks} refused requests carried the service's content`);
                    expect(wrong === 0, `${wrong} of ${sent} requests were not answered as expected`);
                    expect(tally.made > 0 && tally.opened === tally.made, 'not every invite could be made and opened');
                },
            );
        } finally {
            await removeIpv6().catch(() => undefined);
            await forgetLiveInvites().catch(() => undefined);
            keep();
        }

        await t.step('Nginx Pinhole stayed up and well inside its memory cap all along', async () => {
            const killed = await pinholeKilled();
            const peak = Math.max(...samples.map((sample) => sample.memory.usage));
            const limit = baseline?.memory.limit ?? 256;
            t.note(
                `peak usage ${peak.toFixed(0)} of ${limit.toFixed(0)} MiB; OOM-killed ${killed.oomKilled}; restarts ${killed.restarts}`,
            );
            expect(await pinholeAnswers(), 'Nginx Pinhole no longer answers');
            expect(!killed.oomKilled && killed.restarts === 0, 'Nginx Pinhole was killed or restarted');
            expect(peak < limit * 0.8, `peak usage ${peak.toFixed(0)} MiB is within 20 % of the ${limit} MiB cap`);
        });

        await t.step('memory does not keep growing once the number of visitors is steady', () => {
            // the population is complete after the first rounds; compare the
            // second third of the load with the last third
            const load = samples.filter((sample) => sample.phase === 'load');
            const third = Math.floor(load.length / 3);
            expect(third >= 2, 'the load was too short to tell');
            const mean = (list: Sample[]): number => list.reduce((sum, one) => sum + one.memory.anon, 0) / list.length;
            const middle = mean(load.slice(third, 2 * third));
            const last = mean(load.slice(2 * third));
            t.note(`mean anon: second third ${middle.toFixed(1)} MiB, last third ${last.toFixed(1)} MiB`);
            expect(last - middle < 16, `anon memory grew by ${(last - middle).toFixed(1)} MiB at a steady load`);
            return Promise.resolve();
        });

        await t.step(`at rest for ${REST_MINUTES} min (Kick all half way): memory comes back down`, async () => {
            const restUntil = Date.now() + REST_MINUTES * 60_000;
            const kickAt = Date.now() + (REST_MINUTES * 60_000) / 2;
            let kicked = false;
            while (Date.now() < restUntil) {
                await sleep(30_000);
                if (!kicked && Date.now() >= kickAt) {
                    await kickEveryone();
                    kicked = true;
                }
                const sample = await sampleNow(kicked ? 'kicked' : 'rest', started);
                samples.push(sample);
                t.note(row(sample));
                keep();
            }
            const peak = Math.max(...samples.map((sample) => sample.memory.anon));
            const atLoadEnd = samples[loadEnd]?.memory.anon ?? peak;
            const end = samples.at(-1)?.memory.anon ?? peak;
            const base = baseline?.memory.anon ?? 0;
            t.note(
                `anon: baseline ${base.toFixed(0)}, peak ${peak.toFixed(0)}, end of load ${atLoadEnd.toFixed(0)}, end of rest ${end.toFixed(0)} MiB`,
            );
            // V8 keeps some of a grown heap; what matters is that it gives back
            // at least half of what the load took, or ends near the baseline
            expect(
                end <= base + 25 || end <= base + (peak - base) / 2,
                `anon memory stayed at ${end.toFixed(0)} MiB after the load (baseline ${base.toFixed(0)}, peak ${peak.toFixed(0)})`,
            );
        });

        // docs/database.md: the activity feed holds "at most 50 000 events". The
        // cap is applied by the prune, which runs at start and then once an
        // hour, so in between the table grows past it by up to an hour's events
        // (finding P1). Judged only when the soak wrote that many.
        const mostActivity = Math.max(...samples.map((sample) => sample.state.rows['activity'] ?? 0));
        if (mostActivity <= 50_000) {
            t.skip(
                'the activity table never holds more than 50 000 rows while running',
                `the soak left only ${mostActivity} rows; a longer or faster soak is needed to judge it`,
            );
        } else {
            await t.step(
                'the activity table never holds more than 50 000 rows while running',
                () => {
                    t.note(`most rows seen while running: ${mostActivity}`);
                    expect(false, `the activity table held ${mostActivity} rows between two prunes`);
                    return Promise.resolve();
                },
                { finding: 'P1' },
            );
        }

        await t.step('the database stays bounded: a restart prunes the activity feed to its cap', async () => {
            const before = samples.at(-1)?.state;
            await composeOrThrow('restart', 'nginx-pinhole');
            await startPinhole();
            await sleep(30_000);
            restarted = await sampleNow('restarted', started);
            samples.push(restarted);
            keep();
            t.note(row(restarted));
            t.note(`kept in ${file}`);
            const activity = restarted.state.rows['activity'] ?? Number.NaN;
            t.note(
                `activity rows ${before?.rows['activity'] ?? '?'} before the restart, ${activity} after; database ${((before?.size ?? Number.NaN) / MIB).toFixed(1)} → ${(restarted.state.size / MIB).toFixed(1)} MiB`,
            );
            expect(activity <= 50_000, `the activity table holds ${activity} rows after the prune at start`);
        });
    },
});
