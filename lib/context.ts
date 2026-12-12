import type { ServerResponse } from 'node:http';
import type { Alerter } from './alerts.ts';
import type { Policy } from './policy.ts';
import type { Handler } from './router.ts';
import type { StructLogger } from './structLogger.ts';

// What nginx's access log said was sent to one visitor or key (lib/traffic.ts).
export interface TrafficTotals {
    bytes: number;
    // what the visitor sent, only there when upload counting is on
    up?: number;
    requests: number;
    firstSeen: number;
    lastSeen: number;
}

// One IP that has been let in. The timeouts are only filled in once the
// policy that applies has been seen on a later request.
export interface WhitelistEntry {
    createdAt: number;
    lastModifiedAt: number;
    // SHA-256 (hex) of the key it logged in with; the key itself is not kept,
    // so that nothing written to disk can be used as one
    keyHash: string;
    // what is shown of that key and its label, found from the policy again
    // when a restart restores the entry
    keyHint?: string;
    label?: string;
    countryCode: string;
    // when the key it was made with expires (epoch ms), if that key has an expiry
    keyExpiresAt?: number;
    fixedTimeout?: number;
    // For an entry made by an invite, a missing sliding timeout means none
    slidingTimeout?: number;
    // set when the entry was made by redeeming this invite (see lib/invites.ts);
    // such an entry keeps its own timeouts and is not tied to a key
    inviteId?: string;
    // only filled in when traffic accounting is on
    traffic?: TrafficTotals;
    // the kinds of device seen behind the address, one bit each (lib/devices.ts);
    // a guess from the User-Agent, kept in memory only
    devices?: number;
}

// IP address to entry.
export type Whitelist = Map<string, WhitelistEntry>;

// Whitelist name ('' is the default whitelist) to whitelist.
export type WhitelistStore = Map<string, Whitelist>;

// What the handlers of one request know about it, kept in `res.locals`. The
// first handler of each app creates it; the /verify handlers then fill in the
// optional parts in the order they run.
export interface RequestContext {
    url: URL;
    logger: StructLogger;
    remoteIP: string | undefined;
    whitelistStore: WhitelistStore;
    // notifications for security-relevant events; does nothing when alerts are off
    alerts: Alerter;
    // Writes the changes made so far to the state database before the answer
    // is sent (lib/store.ts, saveNow); false when that failed.
    saveNow: () => boolean;

    // /verify: what the proxy tells us about the visitor
    forwardedIP: string;
    originalURI: string;
    // the whitelist name asked for ('' is the default whitelist)
    storeName: string;
    // the key and TOTP code the visitor put in the URL
    visitorKey: string;
    visitorTOTP: string;
    // the label of the key that matched, when it has one
    // the hash of that key (see KeyHasher)
    keyHash?: string;
    keyLabel?: string;
    // the position of the matched key in the site's key list
    keyIndex?: number;
    // when that key expires, if it has an expiry
    keyExpiresAt?: number;
    // the position of the right key that came with a TOTP code, for counting
    // wrong codes per key (lib/guesses.ts)
    guessKey?: number;
    ipCountryCode: string;
    // set once the policy has been found / the whitelist selected
    policy?: Policy;
    whitelist?: Whitelist;
}

export interface AppResponse extends ServerResponse {
    locals: RequestContext;
}

// A step of a request chain, as the middleware files export them.
export type AppHandler = Handler<AppResponse>;

// The policy and whitelist exist from the moment their handlers have run, and
// every handler that needs them comes after those. Asking too early is a
// programming error, and throwing makes the request fail closed.
export const policyOf = (res: AppResponse): Policy => {
    if (!res.locals.policy) throw new Error('policy requested before it was looked up');
    return res.locals.policy;
};

export const whitelistOf = (res: AppResponse): Whitelist => {
    if (!res.locals.whitelist) throw new Error('whitelist requested before it was selected');
    return res.locals.whitelist;
};
