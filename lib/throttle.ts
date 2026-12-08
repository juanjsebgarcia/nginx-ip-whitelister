import { ipv6Bucket64 } from './cidr.ts';
import type { Clock } from './time.ts';

interface Failures {
    count: number;
    firstAt: number;
}

// Counts failed attempts per client and blocks the client once it exceeds
// `maxFailures` within `windowMs`. IPv6 clients are bucketed by /64 because a
// single subscriber typically controls the whole prefix.
export class Throttle {
    readonly #now: Clock;
    readonly #maxFailures: number;
    readonly #windowMs: number;
    readonly #maxEntries: number;
    readonly #failures = new Map<string, Failures>();

    constructor(now: Clock, maxFailures = 10, windowMs = 10 * 60 * 1000, maxEntries = 10000) {
        this.#now = now;
        this.#maxFailures = maxFailures;
        this.#windowMs = windowMs;
        this.#maxEntries = maxEntries;
    }

    isBlocked(ip: string): boolean {
        const [, entry] = this.#get(ip, this.#now());
        return entry !== undefined && entry.count >= this.#maxFailures;
    }

    // Returns true for the failure that reaches the limit, and only for that
    // one, so callers can raise a single alert per lockout.
    fail(ip: string): boolean {
        const now = this.#now();
        const [bucket, entry] = this.#get(ip, now);
        if (entry) {
            entry.count++;
            return entry.count === this.#maxFailures;
        }
        if (this.#failures.size >= this.#maxEntries) this.#sweep(now);
        this.#failures.set(bucket, { count: 1, firstAt: now });
        return this.#maxFailures === 1;
    }

    reset(ip: string): void {
        this.#failures.delete(bucketOf(ip));
    }

    #sweep(now: number): void {
        for (const [bucket, entry] of this.#failures) {
            if (now - entry.firstAt >= this.#windowMs) this.#failures.delete(bucket);
        }
        // still full of live entries: drop the oldest ones (Map keeps insertion order)
        for (const bucket of this.#failures.keys()) {
            if (this.#failures.size < this.#maxEntries) break;
            this.#failures.delete(bucket);
        }
    }

    #get(ip: string, now: number): [bucket: string, entry: Failures | undefined] {
        const bucket = bucketOf(ip);
        const entry = this.#failures.get(bucket);
        if (entry && now - entry.firstAt >= this.#windowMs) {
            this.#failures.delete(bucket);
            return [bucket, undefined];
        }
        return [bucket, entry];
    }
}

const bucketOf = (ip: string): string => (ip.includes(':') ? ipv6Bucket64(ip) : ip);
