import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { siteOf } from './activity.ts';
import { clockTime } from './admin_format.ts';
import type { CountryLookup } from './geo.ts';
import { normaliseIP } from './ip.ts';
import { isPrivateIP } from './private_ip.ts';
import type { Clock } from './time.ts';

// The setup checker of the admin pages. "Check setup" on a site's page makes a
// probe: a random token that the owner opens as `https://site/?niw-probe=<token>`
// from outside. When the proxy asks /verify about that request, what the proxy
// sent is written down (middleware/verify_probe.ts) and the site's page turns
// it into a checklist. Separately, the look of the latest ordinary request is
// kept per site, so that a site the proxy has never asked about stands out.
//
// A probe never changes an answer: the request that carries it is judged as a
// visit without a key. Everything here lives in memory only and is bounded.
// The token is kept only while the link is waiting to be opened (the page
// shows it), and is in no log line, alert, activity event or state file.

export const PROBE_PARAM = 'niw-probe';
export const PROBE_TTL_MS = 10 * 60 * 1000;
export const MAX_LIVE_PROBES = 20;
// sites whose latest probe or latest request is remembered
const MAX_SITES = 200;
const MAX_SHOWN = 100;
const SITE_NAME = /^[a-zA-Z0-9]*$/;

export type Forwarded =
    | { kind: 'missing' }
    // more than one address, as $proxy_add_x_forwarded_for makes
    | { kind: 'many'; shown: string; count: number }
    | { kind: 'invalid'; shown: string }
    | { kind: 'ip'; ip: string; isPrivate: boolean; country: string };

// What one /verify request looked like, as the proxy sent it. Only facts that
// are safe to show: no header names (in the header modes they hold the
// secret), no query string, no raw User-Agent.
export interface Observation {
    at: number;
    forwarded: Forwarded;
    // X-Forwarded-For is the address the request came from: the proxy's own
    fromProxyItself: boolean;
    hasOriginalUri: boolean;
    // what followed /verify? (cut short); '' for plain /verify
    requestedName: string;
    // the site that name selects, or null when it is not a possible name
    requestedSite: string | null;
    // false: the config file has no such site
    siteKnown: boolean;
    // how many x-nipw-* headers came with it
    policyHeaders: number;
    browser: string;
    // the answer NIW gave, once it has been sent
    status?: number;
}

const cut = (value: string): string => (value.length > MAX_SHOWN ? `${value.slice(0, MAX_SHOWN)}...` : value);

// "Chrome on Android" and the like: enough to recognise one's own phone.
export const browserFamily = (userAgent: string | undefined): string => {
    const ua = userAgent ?? '';
    if (ua === '') return 'unknown (no User-Agent)';
    const browser = /\b(Edg|EdgA|EdgiOS)\//.test(ua)
        ? 'Edge'
        : /\b(OPR|Opera)\//.test(ua)
          ? 'Opera'
          : /\bSamsungBrowser\//.test(ua)
            ? 'Samsung Internet'
            : /\b(Firefox|FxiOS)\//.test(ua)
              ? 'Firefox'
              : /\b(Chrome|CriOS|Chromium)\//.test(ua)
                ? 'Chrome'
                : /\bSafari\//.test(ua)
                  ? 'Safari'
                  : ua.startsWith('curl/')
                    ? 'curl'
                    : 'another client';
    const system = ua.includes('Android')
        ? 'Android'
        : /iPhone|iPad|iPod/.test(ua)
          ? 'iOS'
          : ua.includes('Windows')
            ? 'Windows'
            : /Macintosh|Mac OS X/.test(ua)
              ? 'macOS'
              : /Linux|X11/.test(ua)
                ? 'Linux'
                : '';
    return system ? `${browser} on ${system}` : browser;
};

export interface ObserveDeps {
    now: Clock;
    countryOf: CountryLookup;
    // the site a name after /verify? selects (config file: "" is "default")
    canonicalName: ((requested: string) => string) | undefined;
    // whether the config file has the site; undefined in the header modes
    isKnownSite: ((site: string) => boolean) | undefined;
}

// Reads the facts off a /verify request. `requested` is what followed "?".
export const observe = (req: IncomingMessage, requested: string, deps: ObserveDeps): Observation => {
    const lines = req.headersDistinct['x-forwarded-for'] ?? [];
    const parts = lines.flatMap((line) => line.split(',')).map((part) => part.trim());
    const one = parts.length === 1 ? normaliseIP(parts[0]) : null;
    let forwarded: Forwarded;
    if (parts.length === 0 || parts.every((part) => part === '')) {
        forwarded = { kind: 'missing' };
    } else if (parts.length > 1) {
        forwarded = { kind: 'many', shown: cut(parts.join(', ')), count: parts.length };
    } else if (one === null) {
        forwarded = { kind: 'invalid', shown: cut(parts[0] ?? '') };
    } else {
        const isPrivate = isPrivateIP(one);
        let country = '';
        if (!isPrivate) {
            try {
                country = deps.countryOf(one) ?? '';
            } catch {
                country = '';
            }
        }
        forwarded = { kind: 'ip', ip: one, isPrivate, country };
    }

    const nameOk = SITE_NAME.test(requested);
    const requestedSite = nameOk ? siteOf(deps.canonicalName?.(requested) ?? requested) : null;
    return {
        at: deps.now(),
        forwarded,
        fromProxyItself: forwarded.kind === 'ip' && forwarded.ip === normaliseIP(req.socket.remoteAddress),
        hasOriginalUri: (req.headersDistinct['x-original-uri']?.[0] ?? '') !== '',
        requestedName: cut(requested),
        requestedSite,
        siteKnown: requestedSite !== null && (deps.isKnownSite?.(requestedSite) ?? true),
        policyHeaders: Object.keys(req.headersDistinct).filter((name) => name.startsWith('x-nipw-')).length,
        browser: browserFamily(req.headersDistinct['user-agent']?.[0]),
    };
};

export interface Probe {
    site: string;
    createdAt: number;
    expiresAt: number;
    // only while the link is waiting to be opened
    token?: string;
    // the request that carried the token: the first one only
    seen?: Observation;
    // while waiting: when a request for the site last came without X-Original-URI
    noUriAt?: number;
    // while waiting: other requests for the site that did not carry the token
    otherRequests: number;
}

export type ProbeState = 'waiting' | 'seen' | 'expired';

export const probeState = (probe: Probe, nowMs: number): ProbeState =>
    probe.seen ? 'seen' : nowMs < probe.expiresAt ? 'waiting' : 'expired';

const hashOf = (token: string): string => crypto.createHash('sha256').update(token).digest('hex');

// Keeps a map at its bound by dropping what was put in first.
const bounded = <V>(map: Map<string, V>, key: string, value: V): void => {
    map.delete(key);
    map.set(key, value);
    while (map.size > MAX_SITES) {
        const oldest = map.keys().next();
        if (oldest.done) break;
        map.delete(oldest.value);
    }
};

export class ProbeStore {
    readonly #now: Clock;
    // tokens that are still recognised, by SHA-256: at most MAX_LIVE_PROBES
    readonly #live = new Map<string, Probe>();
    // the latest probe of each site, for its page
    readonly #bySite = new Map<string, Probe>();
    readonly #lastRequest = new Map<string, Observation>();

    constructor(now: Clock) {
        this.#now = now;
    }

    // Forgets the tokens whose time is up.
    purge(): void {
        const nowMs = this.#now();
        for (const [hash, probe] of this.#live) {
            if (nowMs >= probe.expiresAt) {
                this.#live.delete(hash);
                delete probe.token;
            }
        }
    }

    get liveCount(): number {
        this.purge();
        return this.#live.size;
    }

    // A new probe for the site, replacing the one it had. null when too many
    // are live already.
    create(site: string): { probe: Probe; token: string } | null {
        this.purge();
        for (const [hash, probe] of this.#live) {
            if (probe.site === site) {
                this.#live.delete(hash);
                delete probe.token;
            }
        }
        if (this.#live.size >= MAX_LIVE_PROBES) return null;
        const nowMs = this.#now();
        const token = crypto.randomBytes(32).toString('base64url');
        const probe: Probe = { site, createdAt: nowMs, expiresAt: nowMs + PROBE_TTL_MS, token, otherRequests: 0 };
        this.#live.set(hashOf(token), probe);
        bounded(this.#bySite, site, probe);
        return { probe, token };
    }

    // The live probe whose token is in the query of this original URI.
    match(originalUri: string): Probe | undefined {
        // nearly every request: no parsing at all
        if (this.#live.size === 0 || !originalUri.includes(`${PROBE_PARAM}=`)) return undefined;
        const query = originalUri.indexOf('?');
        if (query === -1) return undefined;
        const token = new URLSearchParams(originalUri.slice(query + 1)).get(PROBE_PARAM);
        if (!token) return undefined;
        const probe = this.#live.get(hashOf(token));
        if (!probe || this.#now() >= probe.expiresAt) return undefined;
        return probe;
    }

    // Writes down the request that carried the probe's token. Only the first
    // one counts; the token stays recognised until it expires, so that a
    // reload of the link is not mistaken for a wrong key.
    record(probe: Probe, observation: Observation): boolean {
        if (probe.seen) return false;
        probe.seen = observation;
        delete probe.token;
        return true;
    }

    // Any request for a site. `carriedProbe`: it is the one a probe was waiting for.
    note(site: string, observation: Observation, carriedProbe = false): void {
        bounded(this.#lastRequest, site, observation);
        const probe = this.#bySite.get(site);
        if (!carriedProbe && probe && probeState(probe, observation.at) === 'waiting') {
            probe.otherRequests++;
            if (!observation.hasOriginalUri) probe.noUriAt = observation.at;
        }
    }

    forSite(site: string): Probe | undefined {
        this.purge();
        return this.#bySite.get(site);
    }

    lastRequest(site: string): Observation | undefined {
        return this.#lastRequest.get(site);
    }

    // changes when the page of the site has something new to show about its probe
    revision(site: string): string {
        const probe = this.#bySite.get(site);
        if (!probe) return '';
        return `${probe.createdAt}:${probeState(probe, this.#now())}:${probe.noUriAt ?? ''}:${probe.seen?.status ?? ''}`;
    }
}

// ---- what the facts mean ----

export type CheckState = 'pass' | 'warn' | 'fail' | 'info' | 'wait';

export interface Check {
    id: string;
    state: CheckState;
    title: string;
    // what it means and, for a problem, what to change
    detail: string;
}

const verifyUrl = (name: string): string => (name === '' ? '/verify' : `/verify?${name}`);

const NO_URI_FIX =
    'Add "proxy_set_header X-Original-URI $request_uri;" inside the "location = /__auth" block. Without it NIW cannot see the address the visitor asked for, so it can see neither this link nor any key.';

const forwardedChecks = (observation: Observation): Check[] => {
    const { forwarded } = observation;
    switch (forwarded.kind) {
        case 'missing':
            return [
                {
                    id: 'forwarded',
                    state: 'fail',
                    title: 'No X-Forwarded-For',
                    detail: 'The proxy did not say who the visitor is, so NIW refuses every request. Add "proxy_set_header X-Forwarded-For $remote_addr;" inside the "location = /__auth" block.',
                },
            ];
        case 'many':
            return [
                {
                    id: 'forwarded',
                    state: 'fail',
                    title: `X-Forwarded-For held ${forwarded.count} addresses`,
                    detail: `It was "${forwarded.shown}". NIW needs exactly one address and refuses a list. Use "proxy_set_header X-Forwarded-For $remote_addr;", not $proxy_add_x_forwarded_for, which adds to whatever the visitor sent.`,
                },
            ];
        case 'invalid':
            return [
                {
                    id: 'forwarded',
                    state: 'fail',
                    title: 'X-Forwarded-For was not an IP address',
                    detail: `It was "${forwarded.shown}". Use "proxy_set_header X-Forwarded-For $remote_addr;".`,
                },
            ];
        case 'ip':
            break;
    }
    const checks: Check[] = [
        {
            id: 'forwarded',
            state: 'pass',
            title: 'X-Forwarded-For was one valid address',
            detail: forwarded.ip,
        },
    ];
    if (observation.fromProxyItself) {
        checks.push({
            id: 'visitor-address',
            state: 'fail',
            title: 'The address was the proxy itself, not a visitor',
            detail: `X-Forwarded-For was ${forwarded.ip}, which is your proxy's own address: use "proxy_set_header X-Forwarded-For $remote_addr;". If it already says that, the link was opened from the machine the proxy runs on: open it from a phone on mobile data instead.`,
        });
    } else if (forwarded.isPrivate) {
        checks.push({
            id: 'visitor-address',
            state: 'warn',
            title: 'The address was a private one',
            detail: `X-Forwarded-For was ${forwarded.ip}, which is not an address on the internet. If the link was opened from the home network, run the check again from a phone on mobile data (Wi-Fi off). If it was opened from outside, something in front of the proxy (a router that rewrites addresses, Docker's port forwarding, another proxy or a CDN) hides the visitors: they would all share this one address, and one login would let all of them in. Make the proxy see the real address first (nginx: the real_ip module).`,
        });
    } else {
        checks.push({
            id: 'visitor-address',
            state: 'pass',
            title: 'The address was a public one',
            detail: `${forwarded.ip}${forwarded.country ? ` (${forwarded.country})` : ' (country unknown)'}. It should be the phone's address, not your home's.`,
        });
    }
    return checks;
};

const siteCheck = (observation: Observation, site: string): Check => {
    const asked = verifyUrl(observation.requestedName);
    if (observation.requestedSite === site) {
        return { id: 'site', state: 'pass', title: 'The proxy asked for this site', detail: asked };
    }
    const tail =
        observation.requestedSite === null
            ? 'which is not a possible site name (letters and digits only)'
            : observation.siteKnown
              ? `which is the ${observation.requestedSite} site`
              : `which is not a site NIW knows`;
    return {
        id: 'site',
        state: 'fail',
        title: 'The proxy asked for another site',
        detail: `Request reached NIW as ${asked}, ${tail}, but this is the ${site} site. Change the end of the proxy_pass line to ${verifyUrl(site)}. As it is, this proxy host shares the other site's keys and whitelist, or is refused.`,
    };
};

const headerCheck = (observation: Observation, fileMode: boolean): Check => {
    if (!fileMode) {
        return observation.policyHeaders > 0
            ? {
                  id: 'policy-headers',
                  state: 'info',
                  title: 'Policy headers arrived',
                  detail: `${observation.policyHeaders} x-nipw-* headers came with the request, as this mode needs. NIW cannot tell from here whether the proxy or the visitor set them.`,
              }
            : {
                  id: 'policy-headers',
                  state: 'fail',
                  title: 'No policy headers arrived',
                  detail: 'NIW takes the policy from x-nipw-* headers here and none came with the request, so it is refused. Add the proxy_set_header lines for them inside the "location = /__auth" block.',
              };
    }
    return observation.policyHeaders === 0
        ? {
              id: 'policy-headers',
              state: 'pass',
              title: 'No x-nipw-* headers arrived',
              detail: 'The policy comes from the config file, so none are needed.',
          }
        : {
              id: 'policy-headers',
              state: 'warn',
              title: 'x-nipw-* headers arrived',
              detail: `${observation.policyHeaders} x-nipw-* headers came with the request. The policy comes from the config file, so they change nothing and can be removed from the proxy; if the proxy does not set them, the visitor did, and the proxy passed them on. That is harmless here, and would let a visitor write their own policy with LEGACY_HEADERS.`,
          };
};

// The checklist for a probe: one row per thing that can be right or wrong.
export const probeChecks = (probe: Probe, nowMs: number, fileMode: boolean): Check[] => {
    const state = probeState(probe, nowMs);
    const checks: Check[] = [];
    const seen = probe.seen;
    if (seen) {
        checks.push({
            id: 'reached',
            state: 'pass',
            title: 'The request reached NIW',
            detail: `At ${clockTime(seen.at)}, from ${seen.browser}.`,
        });
        checks.push({
            id: 'original-uri',
            state: 'pass',
            title: 'X-Original-URI arrived',
            detail: 'NIW saw the address the visitor asked for, which is where it looks for a key.',
        });
        checks.push(siteCheck(seen, probe.site), ...forwardedChecks(seen), headerCheck(seen, fileMode));
        if (seen.status !== undefined) {
            checks.push({
                id: 'answer',
                state: 'info',
                title: `NIW answered ${seen.status}`,
                detail:
                    seen.status === 200
                        ? 'The address was already let in (or the site lets it in without a key), so the phone saw the site. The check itself lets nobody in.'
                        : 'The phone saw an error page, which is right: the check lets nobody in, and a visitor without a key is refused.',
            });
        }
        return checks;
    }

    checks.push(
        state === 'waiting'
            ? {
                  id: 'reached',
                  state: 'wait',
                  title: 'Waiting for the link to be opened',
                  detail: `Nothing has arrived yet. The link works until ${clockTime(probe.expiresAt)}.`,
              }
            : {
                  id: 'reached',
                  state: 'fail',
                  title: 'No request with the link reached NIW',
                  detail: 'The link was not opened in time, or the proxy never asked NIW about it. Check that the snippet is saved on the proxy host that serves this site, that the host is switched on, and that the address after proxy_pass is one the proxy can reach NIW at (its error log says "host not found" or "connect() failed" when it is not). Then run the check again.',
              },
    );
    if (probe.noUriAt !== undefined) {
        checks.push({
            id: 'original-uri',
            state: 'fail',
            title: 'No X-Original-URI',
            detail: `A request for this site reached NIW at ${clockTime(probe.noUriAt)} without X-Original-URI. ${NO_URI_FIX}`,
        });
    } else if (probe.otherRequests > 0) {
        checks.push({
            id: 'other-requests',
            state: 'info',
            title: 'The proxy does ask NIW about this site',
            detail: `${probe.otherRequests} ${probe.otherRequests === 1 ? 'request for this site has' : 'requests for this site have'} reached NIW since the check started, none with the link. If the link has been opened, X-Original-URI is not carrying the whole address: it must be $request_uri (not $uri, which leaves out everything after the "?").`,
        });
    }
    return checks;
};

// What is wrong with an ordinary request, in a few words each; none when it
// looked right. Only what the proxy alone decides is judged: a visitor can
// send x-nipw-* headers at will, so those say nothing here.
export const requestProblems = (observation: Observation): string[] => {
    const problems: string[] = [];
    const { forwarded } = observation;
    if (forwarded.kind === 'missing') problems.push('no X-Forwarded-For');
    if (forwarded.kind === 'many') problems.push(`X-Forwarded-For held ${forwarded.count} addresses`);
    if (forwarded.kind === 'invalid') problems.push('X-Forwarded-For was not an IP address');
    if (observation.fromProxyItself) problems.push("X-Forwarded-For was the proxy's own address");
    if (!observation.hasOriginalUri) problems.push('no X-Original-URI');
    return problems;
};
