// Counts failed attempts per client and blocks the client once it exceeds
// `maxFailures` within `windowMs`. IPv6 clients are bucketed by /64 because a
// single subscriber typically controls the whole prefix.
import { ipv6Bucket64 } from './cidr.js';

export default function Throttle(dateFactory, maxFailures = 10, windowMs = 10 * 60 * 1000, maxEntries = 10000) {
    const __failures = new Map();

    const __bucket = (ip) => ip.includes(':') ? ipv6Bucket64(ip) : ip;
    const __now = () => dateFactory().getTime();

    const __sweep = (now) => {
        for (const [bucket, entry] of __failures) {
            if (now - entry.firstAt >= windowMs) __failures.delete(bucket);
        }
        // still full of live entries: drop the oldest ones (Map keeps insertion order)
        for (const bucket of __failures.keys()) {
            if (__failures.size < maxEntries) break;
            __failures.delete(bucket);
        }
    };

    const __get = (ip, now) => {
        const bucket = __bucket(ip);
        const entry = __failures.get(bucket);
        if (entry && now - entry.firstAt >= windowMs) {
            __failures.delete(bucket);
            return [bucket, undefined];
        }
        return [bucket, entry];
    };

    this.isBlocked = (ip) => {
        const [, entry] = __get(ip, __now());
        return !!entry && entry.count >= maxFailures;
    };

    this.fail = (ip) => {
        const now = __now();
        const [bucket, entry] = __get(ip, now);
        if (entry) {
            entry.count++;
            return;
        }
        if (__failures.size >= maxEntries) __sweep(now);
        __failures.set(bucket, {count: 1, firstAt: now});
    };

    this.reset = (ip) => {
        __failures.delete(__bucket(ip));
    };
}
