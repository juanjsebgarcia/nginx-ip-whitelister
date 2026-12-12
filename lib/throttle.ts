import { ipv6Bucket64 } from './cidr.ts';
import type { Clock } from './time.ts';

interface Failures {
    count: number;
    firstAt: number;
}

// What a full table does with a name it has not seen yet:
// - 'evict' makes room by forgetting the oldest names. Right for counting
//   what is only reported (alerts, the activity feed), where forgetting
//   costs a missed notification at worst.
// - 'refuse' keeps every live count and treats the new name as being at its
//   limit. Right for a lockout: otherwise thousands of fresh addresses that
//   fail once each would push a locked-out one off the table and let it guess
//   again.
export type WhenFull = 'evict' | 'refuse';

// How often a full table is searched for counts whose window is over. Between
// two searches a full table stays full, so that a flood of new names costs
// one pass over the table a second at most.
const SWEEP_EVERY_MS = 1000;

// Failures counted per name within a window that starts with the first
// failure of that name. The names are whatever the caller counts by.
export class FailureCounter {
    readonly #now: Clock;
    readonly #windowMs: number;
    readonly #maxEntries: number;
    readonly #whenFull: WhenFull;
    readonly #failures = new Map<string, Failures>();
    #lastSweep = -Infinity;

    constructor(now: Clock, windowMs: number, maxEntries: number, whenFull: WhenFull) {
        this.#now = now;
        this.#windowMs = windowMs;
        this.#maxEntries = maxEntries;
        this.#whenFull = whenFull;
    }

    // The failures of `name` in its current window; Infinity for a name that
    // a full 'refuse' table has no room for.
    count(name: string): number {
        const entry = this.#get(name, this.#now());
        if (entry) return entry.count;
        return this.#whenFull === 'refuse' && this.#full(this.#now()) ? Infinity : 0;
    }

    // Counts one failure; returns the new count, or Infinity when a full
    // 'refuse' table has no room for the name.
    add(name: string): number {
        const now = this.#now();
        const entry = this.#get(name, now);
        if (entry) return ++entry.count;
        if (this.#full(now)) {
            if (this.#whenFull === 'refuse') return Infinity;
            // still full of live entries: drop the oldest ones (Map keeps insertion order)
            for (const oldest of this.#failures.keys()) {
                if (this.#failures.size < this.#maxEntries) break;
                this.#failures.delete(oldest);
            }
        }
        this.#failures.set(name, { count: 1, firstAt: now });
        return 1;
    }

    delete(name: string): void {
        this.#failures.delete(name);
    }

    get size(): number {
        return this.#failures.size;
    }

    #full(now: number): boolean {
        if (this.#failures.size < this.#maxEntries) return false;
        if (now - this.#lastSweep >= SWEEP_EVERY_MS || now < this.#lastSweep) {
            this.#lastSweep = now;
            for (const [name, entry] of this.#failures) {
                if (now - entry.firstAt >= this.#windowMs) this.#failures.delete(name);
            }
        }
        return this.#failures.size >= this.#maxEntries;
    }

    #get(name: string, now: number): Failures | undefined {
        const entry = this.#failures.get(name);
        if (entry && now - entry.firstAt >= this.#windowMs) {
            this.#failures.delete(name);
            return undefined;
        }
        return entry;
    }
}

// Counts failed attempts per client and blocks the client once it exceeds
// `maxFailures` within `windowMs`. IPv6 clients are bucketed by /64 because a
// single subscriber typically controls the whole prefix.
export class Throttle {
    readonly #maxFailures: number;
    readonly #counter: FailureCounter;

    constructor(
        now: Clock,
        maxFailures = 10,
        windowMs = 10 * 60 * 1000,
        maxEntries = 10000,
        whenFull: WhenFull = 'evict',
    ) {
        this.#maxFailures = maxFailures;
        this.#counter = new FailureCounter(now, windowMs, maxEntries, whenFull);
    }

    isBlocked(ip: string): boolean {
        return this.#counter.count(bucketOf(ip)) >= this.#maxFailures;
    }

    // Returns true for the failure that reaches the limit, and only for that
    // one, so callers can raise a single alert per lockout.
    fail(ip: string): boolean {
        return this.#counter.add(bucketOf(ip)) === this.#maxFailures;
    }

    reset(ip: string): void {
        this.#counter.delete(bucketOf(ip));
    }
}

export const bucketOf = (ip: string): string => (ip.includes(':') ? ipv6Bucket64(ip) : ip);
