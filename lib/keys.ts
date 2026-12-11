import crypto from 'node:crypto';
import type { AccessKey } from './policy.ts';

// What identifies a key once it has been used to log in: whitelist entries
// keep this and never the key itself, so that nothing that is written to disk
// can be used as a key. Keys are meant to be long and random (see the README),
// which is what makes a plain hash enough.
export const hashKey = (key: string): string => crypto.createHash('sha256').update(key, 'utf8').digest('hex');

// ---- comparing a presented key with the configured ones ----
// Every configured key is compared, whether or not an earlier one matched,
// and each comparison is of two SHA-256 digests with timingSafeEqual: how long
// it takes says nothing about how much of a guess was right, or which key it
// was close to. A configured key is hashed once, the first time it is needed
// (lib/app.ts asks for every key of the config file at start-up); the keys of
// the header modes come with each request, so they are hashed per request.

const digests = new WeakMap<AccessKey, Buffer>();
const digestOf = (text: string): Buffer => crypto.createHash('sha256').update(text, 'utf8').digest();

export const keyDigest = (accessKey: AccessKey): Buffer => {
    let digest = digests.get(accessKey);
    if (digest === undefined) {
        digest = digestOf(accessKey.key);
        digests.set(accessKey, digest);
    }
    return digest;
};

// The positions of every key in `keys` that equals `presented`, in order.
export const matchingKeys = (keys: readonly AccessKey[], presented: string): number[] => {
    const wanted = digestOf(presented);
    const equal = keys.map((accessKey) => crypto.timingSafeEqual(keyDigest(accessKey), wanted));
    return equal.flatMap((same, index) => (same ? [index] : []));
};

// never show enough of a key to help someone guess the rest
export const keyHint = (key: string): string =>
    key.length >= 16 ? `${key.slice(0, 3)}..${key.slice(-3)}` : '(hidden)';

// scrypt cost: N = 2^15, r = 8, p = 1 (about 32 MiB of memory per hash, which
// needs the raised maxmem below).
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 } as const;
export const SALT_BYTES = 16;
const CACHE_LIMIT = 1000;

// What identifies a key inside a whitelist entry. Without a state file it is
// the plain SHA-256, which never leaves memory. Once a salt is set (a state
// file is in use) it is scrypt(key, salt), which is also what gets written to
// disk, so a leaked file does not let anyone cheaply recover a short or
// guessable key. scrypt is slow on purpose, so the hashes of the configured
// keys are made once at start-up (`prime`) and everything else is cached; a
// key that is not configured never reaches `hash` (it must match first).
export class KeyHasher {
    #salt: Buffer | undefined;
    readonly #fixed = new Map<string, string>();
    readonly #cache = new Map<string, string>();

    setSalt(salt: Buffer): void {
        this.#salt = salt;
        this.#fixed.clear();
        this.#cache.clear();
    }

    get salted(): boolean {
        return this.#salt !== undefined;
    }

    prime(keys: Iterable<string>): void {
        for (const key of keys) this.#fixed.set(key, this.#compute(key));
    }

    hash(key: string): string {
        if (!this.#salt) return hashKey(key);
        const known = this.#fixed.get(key) ?? this.#cache.get(key);
        if (known !== undefined) return known;
        const computed = this.#compute(key);
        if (this.#cache.size >= CACHE_LIMIT) {
            const oldest = this.#cache.keys().next();
            if (!oldest.done) this.#cache.delete(oldest.value);
        }
        this.#cache.set(key, computed);
        return computed;
    }

    #compute(key: string): string {
        return crypto.scryptSync(key, this.#salt ?? Buffer.alloc(0), 32, SCRYPT).toString('hex');
    }
}
