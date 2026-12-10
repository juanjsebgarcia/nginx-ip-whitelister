// Times requests that carry a secret, one after another, for the timing
// scenarios (lab/attacks/timing-*.ts), run inside the `timer` container that
// lab/faults/timing.yaml adds:
//
//   node /lab/timer.ts '<one JSON plan>'
//
// and it prints one JSON result: for every class of guess, how long each
// answer took (in microseconds, from sending the request to the last byte of
// the answer) and which statuses came back.
//
// The guesses of all classes are shuffled together and sent one at a time,
// never two at once, so that whatever slows the lab down slows every class
// alike. Each guess is made fresh here from the class's recipe, so the plan
// stays small: the real secret, how much of it to keep, and how long to make it.
//
// Nginx Pinhole locks an address (an IPv6 /64) out after 10 wrong guesses in
// 10 minutes, and a locked-out address is refused before any secret is looked
// at. So the guesses are spread over many addresses, at most `perSource` that
// count as wrong from each: either named in X-Forwarded-For (straight to Nginx
// Pinhole) or connected from (through a proxy, or to the admin port).
//
// Runs in node:24-alpine, so it uses nothing but the standard library.
import { randomInt } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';

// The lab's caps (docs/development.md, "Resource caps"): one connection at a
// time here, and never more than this many requests a second.
const MAX_PER_SECOND = 150;
const MAX_REQUESTS = 40000;

interface ClassSpec {
    name: string;
    // fixed guesses, used in turn
    values?: string[];
    // or: the real secret, the first `keep` characters of it kept, the next
    // one always wrong, and random characters up to `length`
    secret?: string;
    keep?: number;
    length?: number;
    // whether a guess of this class counts towards the lockout (a wrong one does)
    counts: boolean;
}

interface Plan {
    target: { scheme: 'http' | 'https'; host: string; port: number; servername?: string; hostHeader?: string };
    // how the guess is carried: in X-Original-URI to /verify (as a proxy
    // would ask), in the address of a visit through a proxy, or as the admin
    // password
    carry: 'verify' | 'visit' | 'admin';
    // the site asked about on /verify
    site?: string;
    // more headers on every request (header-mode policy)
    headers?: Record<string, string>;
    // where the guesses come from: named in X-Forwarded-For, or connected from
    source: 'xff' | 'bind';
    // the addresses to use, or a /48 to take /64s from, starting at `first`
    addresses?: string[];
    v6base?: string;
    first?: number;
    perSource: number;
    perClass: number;
    classes: ClassSpec[];
    // the least time between the starts of two requests
    gapMs: number;
}

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const B64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const pick = (alphabet: string, not?: string): string => {
    for (;;) {
        const c = alphabet[randomInt(alphabet.length)] ?? 'x';
        if (c !== not) return c;
    }
};

// a guess of the class: kept prefix, one wrong character, random rest
const guessOf = (spec: ClassSpec, used: number): string => {
    if (spec.values !== undefined) return spec.values[used % spec.values.length] ?? '';
    const secret = spec.secret ?? '';
    const length = spec.length ?? secret.length;
    const keep = Math.min(spec.keep ?? 0, length);
    if (keep >= length) return secret.slice(0, length);
    // stay inside the secret's own alphabet, so only the content differs
    const alphabet = /^[\w-]+$/.test(secret) && /[A-Z_]/.test(secret) ? B64URL : ALPHABET;
    let guess = secret.slice(0, keep) + pick(alphabet, secret[keep]);
    while (guess.length < length) guess += pick(alphabet);
    return guess;
};

const shuffle = <T>(items: T[]): T[] => {
    for (let i = items.length - 1; i > 0; i--) {
        const j = randomInt(i + 1);
        [items[i], items[j]] = [items[j] as T, items[i] as T];
    }
    return items;
};

const addressAt = (plan: Plan, n: number): string => {
    if (plan.addresses !== undefined) {
        const found = plan.addresses[n];
        if (found === undefined) throw new Error(`the plan needs more than ${plan.addresses.length} addresses`);
        return found;
    }
    const block = (plan.first ?? 0) + n;
    if (plan.v6base === undefined || block > 0xffff) throw new Error('no address left for the plan');
    return `${plan.v6base}:${block.toString(16)}::1`;
};

interface Answer {
    status: number;
    us: number;
    reused: boolean;
}

const sleep = (ms: number): Promise<void> =>
    new Promise((resolve) => {
        setTimeout(resolve, ms);
    });

const main = async (): Promise<void> => {
    const plan = JSON.parse(process.argv[2] ?? '{}') as Plan;
    const total = plan.perClass * plan.classes.length;
    if (!Number.isInteger(total) || total < 1 || total > MAX_REQUESTS) throw new Error(`refusing ${total} requests`);
    if (!(plan.perSource >= 1 && plan.perSource <= 9)) throw new Error('perSource must be 1 to 9: 10 is a lockout');
    const gapMs = Math.max(plan.gapMs, 1000 / MAX_PER_SECOND);
    const secure = plan.target.scheme === 'https';
    const ca = secure ? fs.readFileSync('/certs/ca.crt') : undefined;

    // every guess of every class, shuffled together, then dealt out to the
    // addresses so that none gets more than perSource that count
    const order = shuffle(plan.classes.flatMap((spec, index) => Array.from({ length: plan.perClass }, () => index)));
    const batches: number[][] = [];
    let batch: number[] = [];
    let counting = 0;
    for (const index of order) {
        const counts = plan.classes[index]?.counts ?? true;
        if (counts && counting === plan.perSource) {
            batches.push(batch);
            batch = [];
            counting = 0;
        }
        batch.push(index);
        if (counts) counting++;
    }
    if (batch.length > 0) batches.push(batch);

    const used = plan.classes.map(() => 0);
    const results = plan.classes.map((): { us: number[]; statuses: Record<string, number> } => ({
        us: [],
        statuses: {},
    }));
    let lastStart = 0;
    let fresh = 0;
    let requests = 0;
    const began = Date.now();

    const send = async (agent: http.Agent, path: string, headers: Record<string, string>): Promise<Answer> => {
        const wait = lastStart + gapMs - performance.now();
        if (wait > 0) await sleep(wait);
        lastStart = performance.now();
        requests++;
        return new Promise((resolve, reject) => {
            const started = process.hrtime.bigint();
            const options = {
                host: plan.target.host,
                port: plan.target.port,
                path,
                headers,
                agent,
                ...(secure ? { ca, servername: plan.target.servername } : {}),
            };
            const req = (secure ? https : http).request(options, (res) => {
                res.on('data', () => undefined);
                res.on('end', () => {
                    resolve({
                        status: res.statusCode ?? 0,
                        us: Number(process.hrtime.bigint() - started) / 1000,
                        reused: req.reusedSocket,
                    });
                });
            });
            req.setTimeout(15000, () => req.destroy(new Error('no answer within 15 s')));
            req.on('error', reject);
            req.end();
        });
    };

    const request = (guess: string | undefined, address: string): { path: string; headers: Record<string, string> } => {
        const headers: Record<string, string> = { ...(plan.headers ?? {}) };
        if (plan.target.hostHeader !== undefined) headers['Host'] = plan.target.hostHeader;
        if (plan.carry === 'verify') {
            headers['X-Forwarded-For'] = address;
            headers['X-Original-URI'] = guess === undefined ? '/' : `/?${guess}`;
            return { path: plan.site === undefined ? '/verify' : `/verify?${plan.site}`, headers };
        }
        if (plan.carry === 'visit') return { path: guess === undefined ? '/' : `/?${guess}`, headers };
        if (guess !== undefined) headers['Authorization'] = `Basic ${Buffer.from(`admin:${guess}`).toString('base64')}`;
        return { path: '/admin/timing-probe', headers };
    };

    const newAgent = (address: string | undefined): http.Agent => {
        const options = { keepAlive: true, maxSockets: 1, ...(address === undefined ? {} : { localAddress: address }) };
        return secure ? new https.Agent(options) : new http.Agent(options);
    };

    // straight to Nginx Pinhole the address is only a header: one connection does
    let shared = plan.source === 'xff' ? newAgent(undefined) : undefined;
    for (const [n, indices] of batches.entries()) {
        const address = addressAt(plan, n);
        const agent = shared ?? newAgent(address);
        // a request that presents nothing opens the connection (and warms it)
        // and never counts towards the lockout
        if (shared === undefined || n === 0) {
            const warm = request(undefined, address);
            await send(agent, warm.path, warm.headers);
        }
        for (const index of indices) {
            const spec = plan.classes[index];
            const result = results[index];
            if (spec === undefined || result === undefined) continue;
            const guess = guessOf(spec, used[index] ?? 0);
            used[index] = (used[index] ?? 0) + 1;
            const { path, headers } = request(guess, address);
            const answer = await send(agent, path, headers);
            if (!answer.reused) fresh++;
            result.us.push(Math.round(answer.us * 10) / 10);
            result.statuses[answer.status] = (result.statuses[answer.status] ?? 0) + 1;
        }
        if (shared === undefined) agent.destroy();
        // a long run on one connection is renewed now and then, as a browser's would be
        if (shared !== undefined && n % 500 === 499) {
            shared.destroy();
            shared = newAgent(undefined);
            const warm = request(undefined, address);
            await send(shared, warm.path, warm.headers);
        }
    }
    shared?.destroy();

    process.stdout.write(
        JSON.stringify({
            classes: Object.fromEntries(plan.classes.map((spec, i) => [spec.name, results[i]])),
            addresses: batches.length,
            requests,
            fresh,
            ms: Date.now() - began,
        }),
    );
};

main().catch((error: unknown) => {
    process.stdout.write(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }));
    process.exitCode = 1;
});
