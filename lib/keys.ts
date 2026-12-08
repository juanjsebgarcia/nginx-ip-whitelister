import crypto from 'node:crypto';

// What identifies a key once it has been used to log in: whitelist entries
// keep this and never the key itself, so that nothing that is written to disk
// can be used as a key. Keys are meant to be long and random (see the README),
// which is what makes a plain hash enough.
export const hashKey = (key: string): string => crypto.createHash('sha256').update(key, 'utf8').digest('hex');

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
