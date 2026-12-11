import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { siteOf } from './activity.ts';
import type { CountryLookup } from './geo.ts';
import type { I18n } from './i18n.ts';
import { normaliseIP } from './ip.ts';
import { isPrivateIP } from './private_ip.ts';
import { PEER_ADDRESS_HEADER } from './snippets.ts';
import type { Clock } from './time.ts';

// The setup checker of the admin pages. "Check setup" on a site's page makes a
// probe: a random token that the owner opens as `https://site/?pinhole-probe=<token>`
// from outside. When the proxy asks /verify about that request, what the proxy
// sent is written down (middleware/verify_probe.ts) and the site's page turns
// it into a checklist. Separately, the look of the latest ordinary request is
// kept per site, so that a site the proxy has never asked about stands out.
//
// A probe never changes an answer: the request that carries it is judged as a
// visit without a key. Everything here lives in memory only and is bounded.
// The token is kept only while the link is waiting to be opened (the page
// shows it), and is in no log line, alert, activity event or state file.

export const PROBE_PARAM = 'pinhole-probe';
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
    // nginx's $remote_addr, when the snippet passes it on and it is another
    // address than X-Forwarded-For: real_ip settings replace the connection's
    // address with one a request header names (lib/snippets.ts)
    realIpAddress?: string;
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
    // the answer Nginx Pinhole gave, once it has been sent
    status?: number;
}

const UNKNOWN_BROWSER = 'unknown (no User-Agent)';
const OTHER_BROWSER = 'another client';

const cut = (value: string): string => (value.length > MAX_SHOWN ? `${value.slice(0, MAX_SHOWN)}...` : value);

// "Chrome on Android" and the like: enough to recognise one's own phone. It
// is kept in these words; `browserText` says it in the language of a page.
export const browserFamily = (userAgent: string | undefined): string => {
    const ua = userAgent ?? '';
    if (ua === '') return UNKNOWN_BROWSER;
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
                    : OTHER_BROWSER;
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

    const peerLines = req.headersDistinct[PEER_ADDRESS_HEADER] ?? [];
    const remoteAddr = peerLines.length === 1 ? normaliseIP(peerLines[0]) : null;
    const realIpAddress =
        forwarded.kind === 'ip' && remoteAddr !== null && remoteAddr !== forwarded.ip ? remoteAddr : undefined;

    const nameOk = SITE_NAME.test(requested);
    const requestedSite = nameOk ? siteOf(deps.canonicalName?.(requested) ?? requested) : null;
    return {
        at: deps.now(),
        forwarded,
        fromProxyItself: forwarded.kind === 'ip' && forwarded.ip === normaliseIP(req.socket.remoteAddress),
        ...(realIpAddress === undefined ? {} : { realIpAddress }),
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
// In the language of the page that shows them (`i`). The names of headers and
// what is typed into the proxy are the same in every language.

export type CheckState = 'pass' | 'warn' | 'fail' | 'info' | 'wait';

export interface Check {
    id: string;
    state: CheckState;
    title: string;
    // what it means and, for a problem, what to change
    detail: string;
}

const verifyUrl = (name: string): string => (name === '' ? '/verify' : `/verify?${name}`);

// What browserFamily made, in the language of the page.
export const browserText = ({ t }: I18n, family: string): string => {
    if (family === UNKNOWN_BROWSER) return t('probe.browser.unknown');
    const [browser = '', system] = family.split(' on ');
    const name = browser === OTHER_BROWSER ? t('probe.browser.other') : browser;
    return system === undefined ? name : t('probe.browser.on', { browser: name, system });
};

const forwardedChecks = ({ t }: I18n, observation: Observation): Check[] => {
    const { forwarded } = observation;
    switch (forwarded.kind) {
        case 'missing':
            return [
                {
                    id: 'forwarded',
                    state: 'fail',
                    title: t('probe.forwarded.missing.title'),
                    detail: t('probe.forwarded.missing.detail'),
                },
            ];
        case 'many':
            return [
                {
                    id: 'forwarded',
                    state: 'fail',
                    title: t('probe.forwarded.many.title', { count: forwarded.count }),
                    detail: t('probe.forwarded.many.detail', { shown: forwarded.shown }),
                },
            ];
        case 'invalid':
            return [
                {
                    id: 'forwarded',
                    state: 'fail',
                    title: t('probe.forwarded.invalid.title'),
                    detail: t('probe.forwarded.invalid.detail', { shown: forwarded.shown }),
                },
            ];
        case 'ip':
            break;
    }
    const checks: Check[] = [
        { id: 'forwarded', state: 'pass', title: t('probe.forwarded.one.title'), detail: forwarded.ip },
    ];
    if (observation.fromProxyItself) {
        checks.push({
            id: 'visitor-address',
            state: 'fail',
            title: t('probe.address.proxy.title'),
            detail: t('probe.address.proxy.detail', { ip: forwarded.ip }),
        });
    } else if (forwarded.isPrivate) {
        checks.push({
            id: 'visitor-address',
            state: 'warn',
            title: t('probe.address.private.title'),
            detail: t('probe.address.private.detail', { ip: forwarded.ip }),
        });
    } else {
        checks.push({
            id: 'visitor-address',
            state: 'pass',
            title: t('probe.address.public.title'),
            detail: t('probe.address.public.detail', {
                ip: `${forwarded.ip} (${forwarded.country || t('probe.address.countryUnknown')})`,
            }),
        });
    }
    if (observation.realIpAddress !== undefined) {
        checks.push({
            id: 'real-ip',
            state: 'warn',
            title: t('probe.realip.title'),
            detail: t('probe.realip.detail', { peer: forwarded.ip, claimed: observation.realIpAddress }),
        });
    }
    return checks;
};

const siteCheck = ({ t }: I18n, observation: Observation, site: string): Check => {
    const asked = verifyUrl(observation.requestedName);
    if (observation.requestedSite === site) {
        return { id: 'site', state: 'pass', title: t('probe.site.ok.title'), detail: asked };
    }
    const found =
        observation.requestedSite === null
            ? t('probe.site.other.impossible', { asked, site })
            : observation.siteKnown
              ? t('probe.site.other.known', { asked, other: observation.requestedSite, site })
              : t('probe.site.other.unknown', { asked, site });
    return {
        id: 'site',
        state: 'fail',
        title: t('probe.site.other.title'),
        detail: `${found} ${t('probe.site.other.fix', { fix: verifyUrl(site) })}`,
    };
};

const headerCheck = ({ t }: I18n, observation: Observation, fileMode: boolean): Check => {
    const count = observation.policyHeaders;
    if (!fileMode) {
        return count > 0
            ? {
                  id: 'policy-headers',
                  state: 'info',
                  title: t('probe.headers.needed.title'),
                  detail: t('probe.headers.needed.detail', { count }),
              }
            : {
                  id: 'policy-headers',
                  state: 'fail',
                  title: t('probe.headers.missing.title'),
                  detail: t('probe.headers.missing.detail'),
              };
    }
    return count === 0
        ? {
              id: 'policy-headers',
              state: 'pass',
              title: t('probe.headers.none.title'),
              detail: t('probe.headers.none.detail'),
          }
        : {
              id: 'policy-headers',
              state: 'warn',
              title: t('probe.headers.extra.title'),
              detail: t('probe.headers.extra.detail', { count }),
          };
};

// The checklist for a probe: one row per thing that can be right or wrong.
export const probeChecks = (probe: Probe, nowMs: number, fileMode: boolean, i: I18n): Check[] => {
    const { t } = i;
    const state = probeState(probe, nowMs);
    const checks: Check[] = [];
    const seen = probe.seen;
    if (seen) {
        checks.push({
            id: 'reached',
            state: 'pass',
            title: t('probe.reached.title'),
            detail: t('probe.reached.detail', { time: i.clock(seen.at), browser: browserText(i, seen.browser) }),
        });
        checks.push({
            id: 'original-uri',
            state: 'pass',
            title: t('probe.uri.ok.title'),
            detail: t('probe.uri.ok.detail'),
        });
        checks.push(siteCheck(i, seen, probe.site), ...forwardedChecks(i, seen), headerCheck(i, seen, fileMode));
        if (seen.status !== undefined) {
            checks.push({
                id: 'answer',
                state: 'info',
                title: t('probe.answer.title', { status: seen.status }),
                detail: seen.status === 200 ? t('probe.answer.allowed') : t('probe.answer.refused'),
            });
        }
        return checks;
    }

    checks.push(
        state === 'waiting'
            ? {
                  id: 'reached',
                  state: 'wait',
                  title: t('probe.waiting.title'),
                  detail: t('probe.waiting.detail', { time: i.clock(probe.expiresAt) }),
              }
            : {
                  id: 'reached',
                  state: 'fail',
                  title: t('probe.expired.title'),
                  detail: t('probe.expired.detail'),
              },
    );
    if (probe.noUriAt !== undefined) {
        checks.push({
            id: 'original-uri',
            state: 'fail',
            title: t('probe.uri.missing.title'),
            detail: `${t('probe.uri.missing.detail', { time: i.clock(probe.noUriAt) })} ${t('probe.uri.fix')}`,
        });
    } else if (probe.otherRequests > 0) {
        checks.push({
            id: 'other-requests',
            state: 'info',
            title: t('probe.other.title'),
            detail: t('probe.other.detail', { count: probe.otherRequests }),
        });
    }
    return checks;
};

// What is wrong with an ordinary request, in a few words each; none when it
// looked right. Only what the proxy alone decides is judged: a visitor can
// send x-nipw-* headers at will, so those say nothing here.
export const requestProblems = (observation: Observation, { t }: I18n): string[] => {
    const problems: string[] = [];
    const { forwarded } = observation;
    if (forwarded.kind === 'missing') problems.push(t('problem.noForwarded'));
    if (forwarded.kind === 'many') problems.push(t('probe.forwarded.many.title', { count: forwarded.count }));
    if (forwarded.kind === 'invalid') problems.push(t('probe.forwarded.invalid.title'));
    if (observation.fromProxyItself) problems.push(t('problem.proxyOwn'));
    if (!observation.hasOriginalUri) problems.push(t('problem.noUri'));
    return problems;
};
