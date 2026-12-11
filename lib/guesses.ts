import { ipv6Prefix } from './cidr.ts';
import type { AppResponse } from './context.ts';
import { FAILURE_LIMIT, FAILURE_WINDOW_MS } from './alerts.ts';
import { FailureCounter } from './throttle.ts';
import type { Clock } from './time.ts';

// The limits on guessing the secrets a visitor can get wrong in the URL: a
// key, a TOTP code, an invite link. One counter is shared by the three kinds,
// so an attacker has FAILURE_LIMIT tries in all, not that many at each kind.
// See verifyLockout for where it is enforced. Failures are counted at three
// levels (docs/how-it-works.md says the same for users):
//
// - Per address: FAILURE_LIMIT in FAILURE_WINDOW_MS locks the address out of
//   logging in for the rest of the window. An IPv6 address is counted by its
//   /64, and also by its /56 and /48, which are locked out once several of
//   their /64s have failed: one subscriber usually holds a whole /56 or /48,
//   and would otherwise get FAILURE_LIMIT tries for each of its 256 or 65 536
//   /64s.
// - Per service: many failures from many addresses within the window (a
//   botnet, or many IPv4 addresses) put the service into a back-off, in which
//   only one login attempt every few seconds is looked at and the rest are
//   refused unread. Nobody is locked out by it, and people already admitted
//   are not affected; at worst a login has to be tried again a moment later.
// - Per key, when the service has TOTP: wrong codes given with a right key
//   mean the key is known to someone who is guessing the code. Many of them
//   put that key into a slower back-off of its own.
//
// The tables are bounded. When the address table is full of live counts a
// new address is treated as locked out, rather than pushing out an address
// that is: a table that can be emptied by failing from many fresh addresses
// is no lockout.

// IPv6 prefixes wider than /64, with the failures that lock each out. A /64 is
// held to FAILURE_LIMIT, so these take at least 3 and 6 different /64s.
const PREFIX_LIMITS = [
    { bits: 56, limit: 3 * FAILURE_LIMIT },
    { bits: 48, limit: 6 * FAILURE_LIMIT },
] as const;

// A service backs off after this many failures in the window, and then looks
// at one attempt every SERVICE_SPACING_MS. A household mistyping a key does
// not come near it: one address is locked out after FAILURE_LIMIT.
export const SERVICE_BACKOFF_AFTER = 10 * FAILURE_LIMIT;
export const SERVICE_SPACING_MS = 2000;
// A key whose TOTP codes keep failing backs off after this many, and then
// looks at one attempt every KEY_SPACING_MS.
export const KEY_BACKOFF_AFTER = 3 * FAILURE_LIMIT;
export const KEY_SPACING_MS = 10_000;

// counts kept at most; see above for what a full table does
const MAX_ADDRESSES = 20_000;
const MAX_SCOPES = 1000;

// What one login attempt is counted by.
export interface Attempt {
    ip: string;
    // the whitelist name
    site: string;
    // the position of the key presented, when it is a right key of a service
    // with TOTP: what is being guessed then is the code
    key?: number;
}

export type Refusal = 'address' | 'full' | 'service' | 'key';

interface Bucket {
    name: string;
    limit: number;
}

const bucketsOf = (ip: string): Bucket[] =>
    ip.includes(':')
        ? [
              { name: ipv6Prefix(ip, 64), limit: FAILURE_LIMIT },
              ...PREFIX_LIMITS.map(({ bits, limit }) => ({ name: ipv6Prefix(ip, bits), limit })),
          ]
        : [{ name: ip, limit: FAILURE_LIMIT }];

interface Scope {
    name: string;
    after: number;
    spacing: number;
    kind: 'service' | 'key';
}

const scopesOf = ({ site, key }: Attempt): Scope[] => [
    { name: `service\0${site}`, after: SERVICE_BACKOFF_AFTER, spacing: SERVICE_SPACING_MS, kind: 'service' },
    ...(key === undefined
        ? []
        : [{ name: `key\0${site}\0${key}`, after: KEY_BACKOFF_AFTER, spacing: KEY_SPACING_MS, kind: 'key' as const }]),
];

export class GuessGuard {
    readonly #now: Clock;
    readonly #addresses: FailureCounter;
    readonly #scopes: FailureCounter;
    // when a scope in back-off looks at its next attempt
    readonly #nextAt = new Map<string, number>();

    constructor(now: Clock) {
        this.#now = now;
        this.#addresses = new FailureCounter(now, FAILURE_WINDOW_MS, MAX_ADDRESSES, 'refuse');
        // a few names per service: when full, the oldest are forgotten
        this.#scopes = new FailureCounter(now, FAILURE_WINDOW_MS, MAX_SCOPES, 'evict');
    }

    // Whether this attempt may be looked at, or why not. An attempt that is
    // let through during a back-off takes that scope's next turn.
    check(attempt: Attempt): Refusal | null {
        for (const { name, limit } of bucketsOf(attempt.ip)) {
            const count = this.#addresses.count(name);
            if (count === Infinity) return 'full';
            if (count >= limit) return 'address';
        }
        const nowMs = this.#now();
        const due: Scope[] = [];
        for (const scope of scopesOf(attempt)) {
            if (this.#scopes.count(scope.name) < scope.after) continue;
            const next = this.#nextAt.get(scope.name) ?? -Infinity;
            // a clock that went back does not hold the turn for that long
            if (nowMs < next && next - nowMs <= scope.spacing) return scope.kind;
            due.push(scope);
        }
        for (const scope of due) this.#nextAt.set(scope.name, nowMs + scope.spacing);
        return null;
    }

    // Counts one wrong secret. Returns what this failure started, each once
    // per window: an address or prefix locked out, a back-off begun.
    fail(attempt: Attempt): string[] {
        const started: string[] = [];
        for (const { name, limit } of bucketsOf(attempt.ip)) {
            if (this.#addresses.add(name) === limit) started.push(name);
        }
        for (const scope of scopesOf(attempt)) {
            const count = this.#scopes.add(scope.name);
            if (count === scope.after) {
                started.push(scope.kind === 'service' ? 'service' : 'key');
                this.#nextAt.set(scope.name, this.#now() + scope.spacing);
            }
        }
        if (this.#nextAt.size > MAX_SCOPES) {
            for (const name of this.#nextAt.keys()) {
                if (this.#scopes.count(name) === 0) this.#nextAt.delete(name);
            }
        }
        return started;
    }
}

export const newGuessGuard = (now: Clock): GuessGuard => new GuessGuard(now);

// What a refused attempt is logged as.
export const REFUSAL_TEXT: Readonly<Record<Refusal, string>> = {
    address: 'Locked out after too many wrong keys or codes. Rejected.',
    full: 'Too many addresses are guessing at once: new ones are locked out until it calms down. Rejected.',
    service: 'This service is slowing down logins after many wrong keys or codes from many addresses. Rejected.',
    key: 'This key is slowing down logins after many wrong one-time codes. Rejected.',
};

const STARTED_TEXT = (what: string): string => {
    const minutes = FAILURE_WINDOW_MS / 60000;
    if (what === 'service') {
        return `${SERVICE_BACKOFF_AFTER} wrong keys or codes on this service within ${minutes} minutes, from many addresses: it now looks at one login attempt every ${SERVICE_SPACING_MS / 1000} seconds for the rest of the window.`;
    }
    if (what === 'key') {
        return `${KEY_BACKOFF_AFTER} wrong one-time codes with a right key within ${minutes} minutes: someone who has this key is guessing its code. It now looks at one attempt every ${KEY_SPACING_MS / 1000} seconds for the rest of the window.`;
    }
    if (what.includes('/') && !what.endsWith('/64')) {
        return `Many addresses in ${what} gave wrong keys or codes within ${minutes} minutes: the whole prefix is locked out of logging in for the rest of the window.`;
    }
    return `${FAILURE_LIMIT} wrong keys or codes within ${minutes} minutes: this address is locked out of logging in for the rest of the window.`;
};

// Notes one wrong secret from the visitor of this request. The failure that
// starts a lockout or a back-off is the one that is logged (once per window)
// and, through the alert's own count of the same events, raises the
// `failures` alert.
export const recordWrongSecret = (guard: GuessGuard, res: AppResponse): void => {
    const { forwardedIP, storeName, logger, alerts, guessKey } = res.locals;
    const started = guard.fail({
        ip: forwardedIP,
        site: storeName,
        ...(guessKey === undefined ? {} : { key: guessKey }),
    });
    for (const what of started) logger.warn(STARTED_TEXT(what));
    alerts.failure(forwardedIP, storeName);
};
