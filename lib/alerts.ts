import crypto from 'node:crypto';
import net from 'node:net';
import { ipv6Bucket64 } from './cidr.ts';
import type { CountryLookup } from './geo.ts';
import { isPrivateIP } from './private_ip.ts';
import { Throttle } from './throttle.ts';
import type { Clock } from './time.ts';
import { formatTimestamp, humanInterval } from './time.ts';

// Notifications for security-relevant events (see docs/alerts.md).
// Nothing here ever sees or sends an access key: callers hand over the key only
// so that "has this key been used from here before" can be answered, and it is
// kept as a hash.

const MINUTE = 60 * 1000;
export const SEND_TIMEOUT_MS = 5000;
// Per destination and window, at most MAX_PER_WINDOW notifications of the
// ordinary kind and, apart from those, MAX_FAILURES_PER_WINDOW `failures`
// alerts; the rest are counted and summarised in one notification when the
// window rolls over. The events that say someone got in, or tried to use a
// link from elsewhere, or tried the admin password (login, invite_redeemed,
// invite_reuse, admin_lockout) are never held back and are not counted: a
// flood of wrong guesses must not hide the one that worked.
export const MAX_PER_WINDOW = 30;
export const MAX_FAILURES_PER_WINDOW = 10;
export const WINDOW_MS = MINUTE;
// same numbers as the TOTP throttle
export const FAILURE_LIMIT = 10;
export const FAILURE_WINDOW_MS = 10 * MINUTE;
// bounds for the "seen before" memory
const MAX_KEYS_REMEMBERED = 1000;
const MAX_NETWORKS_PER_KEY = 64;
const MAX_COUNTRIES_PER_KEY = 16;
const WEBHOOK_SCHEMA_VERSION = 1;
// the ntfy text mentions a key's expiry only when it is this close
const KEY_EXPIRY_NOTICE_MS = 7 * 24 * 3600 * 1000;
// a test alert from the admin pages: at most one per destination in this time
export const TEST_INTERVAL_MS = 10 * 1000;

// ---- settings ----

export interface AlertSettings {
    webhookUrl?: string;
    ntfyUrl?: string;
    ntfyToken?: string;
}

type Env = Readonly<Record<string, string | undefined>>;

// Name endings that only resolve on a local network: .local is mDNS (RFC 6762),
// .home.arpa is the home network (RFC 8375), .internal is reserved by ICANN for
// private use (2024), and .lan is what many home routers hand out.
const LOCAL_SUFFIXES = ['.local', '.lan', '.home.arpa', '.internal'];

// A URL from the environment, or a message for the operator. The message never
// repeats the URL: it may carry a secret (a topic name, a token in the query).
const parseAlertUrl = (name: string, value: string): string => {
    let url: URL;
    try {
        url = new URL(value);
    } catch {
        throw new Error(`${name} is not a valid URL.`);
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
        throw new Error(`${name} must start with https:// (or http:// for a private address).`);
    }
    if (url.username || url.password) {
        throw new Error(`${name} must not contain a user name or password.`);
    }
    // http only where the traffic stays on a machine or a private network:
    // loopback and private addresses, names without dots (a Docker service)
    // and names under a local-only suffix. URL has already lower-cased the
    // name; a trailing dot is the same name written in full.
    const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
    const local =
        net.isIP(host) !== 0
            ? isPrivateIP(host)
            : !host.includes('.') || LOCAL_SUFFIXES.some((suffix) => host.endsWith(suffix));
    if (url.protocol === 'http:' && !local) {
        throw new Error(
            `${name} must use https:// (http:// is only accepted for private addresses, names without dots, and names ending in .local, .lan, .home.arpa or .internal).`,
        );
    }
    return url.href;
};

// Reads the alert variables. Returns null when alerting is off. Throws a
// message for the operator on a malformed value, so the app refuses to start.
export const readAlertSettings = (env: Env): AlertSettings | null => {
    const webhook = (env['ALERT_WEBHOOK_URL'] ?? '').trim();
    const ntfy = (env['ALERT_NTFY_URL'] ?? '').trim();
    const token = (env['ALERT_NTFY_TOKEN'] ?? '').trim();
    if (token && !ntfy) throw new Error('ALERT_NTFY_TOKEN is set but ALERT_NTFY_URL is not.');
    if (token && !/^[\x21-\x7e]+$/.test(token)) {
        throw new Error('ALERT_NTFY_TOKEN may only contain printable ASCII characters, without spaces.');
    }
    if (!webhook && !ntfy) return null;
    return {
        ...(webhook ? { webhookUrl: parseAlertUrl('ALERT_WEBHOOK_URL', webhook) } : {}),
        ...(ntfy ? { ntfyUrl: parseAlertUrl('ALERT_NTFY_URL', ntfy) } : {}),
        ...(token ? { ntfyToken: token } : {}),
    };
};

// ---- what is sent ----

type Priority = 'low' | 'default' | 'high';

// Which allowance of a destination a notification is counted against.
type Budget = 'always' | 'failures' | 'general';

interface Notification {
    // the webhook document (without the common fields)
    data: Record<string, unknown>;
    event: string;
    // ntfy
    title: string;
    text: string;
    priority: Priority;
    tags: string[];
}

export interface DeliveryRequest {
    destination: 'webhook' | 'ntfy';
    url: string;
    headers: Record<string, string>;
    body: string;
}

// The transport. Injected so that tests never touch the network. It must
// reject when delivery failed.
export type Sender = (request: DeliveryRequest) => Promise<void>;

export const createFetchSender =
    (timeoutMs: number): Sender =>
    async ({ url, headers, body }) => {
        const response = await fetch(url, {
            method: 'POST',
            headers,
            body,
            redirect: 'error',
            signal: AbortSignal.timeout(timeoutMs),
        });
        // free the connection without reading what the receiver says
        await response.body?.cancel();
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
    };

export const fetchSender: Sender = createFetchSender(SEND_TIMEOUT_MS);

export interface LoginAlert {
    site: string;
    key: string;
    // the index of the key in the site's key list, as the log lines show it
    keyIndex: number;
    label: string | undefined;
    ip: string;
    // the country the policy checks found, when it looked one up
    country: string;
    fixedTimeout: number;
    slidingTimeout: number;
    // when the key stops working (epoch ms), if it has an expiry
    keyExpiresAt?: number;
}

export interface InviteRedeemedAlert {
    site: string;
    label: string;
    ip: string;
    country: string;
    // when the access made by the invite ends (epoch ms)
    accessEndsAt: number;
}

export interface InviteReuseAlert {
    site: string;
    label: string;
    // the network the invite is bound to, and the one that tried to use it
    boundIp: string;
    ip: string;
    country: string;
}

export interface InviteCreatedAlert {
    site: string;
    label: string;
    // the last moment the link can be opened for the first time (epoch ms)
    redeemBy: number;
}

export type DestinationKind = DeliveryRequest['destination'];

// How one delivery went. `error` is a sentence from a fixed set (see
// `explainError`), so it cannot repeat a URL, a topic or a token.
export interface DeliveryResult {
    at: number;
    ok: boolean;
    error?: string;
}

// What the admin Status page may know about a destination: never its path,
// query string or token.
export interface DestinationStatus {
    kind: DestinationKind;
    // scheme and host (with the port, when the URL names one)
    origin: string;
    host: string;
    https: boolean;
    // the latest notification of any kind, and the latest test
    lastDelivery?: DeliveryResult;
    lastTest?: DeliveryResult;
}

export type TestOutcome =
    | { status: 'sent'; host: string; result: DeliveryResult }
    // a test was sent to this destination less than TEST_INTERVAL_MS ago
    | { status: 'limited'; host: string; retryInMs: number }
    // there is no such destination
    | { status: 'none' };

export interface Alerter {
    login: (alert: LoginAlert) => void;
    // a failed key or TOTP attempt
    failure: (ip: string, site: string) => void;
    adminLockout: (ip: string) => void;
    logout: (site: string, label: string | undefined, ip: string) => void;
    // None of the invite alerts ever carries the token.
    inviteCreated: (alert: InviteCreatedAlert) => void;
    inviteRedeemed: (alert: InviteRedeemedAlert) => void;
    inviteReuse: (alert: InviteReuseAlert) => void;
    // The configured destinations, for the admin Status page.
    destinations: () => DestinationStatus[];
    // Sends one `test` notification to one destination and, unlike everything
    // above, waits for the result. Never rejects.
    sendTest: (kind: DestinationKind) => Promise<TestOutcome>;
}

const OFF: Alerter = {
    login: () => undefined,
    failure: () => undefined,
    adminLockout: () => undefined,
    logout: () => undefined,
    inviteCreated: () => undefined,
    inviteRedeemed: () => undefined,
    inviteReuse: () => undefined,
    destinations: () => [],
    sendTest: () => Promise.resolve({ status: 'none' }),
};

export const noAlerts = (): Alerter => OFF;

export interface AlerterOptions {
    sender?: Sender;
    now: Clock;
    countryOf?: CountryLookup;
    // called with a sentence for the log; never contains a URL or token
    warn?: (message: string) => void;
    // runs `fn` after `ms`; the default timer does not keep the process alive
    schedule?: (fn: () => void, ms: number) => void;
    // how long a test alert waits for a sender that has no timeout of its own
    testTimeoutMs?: number;
}

interface Destination {
    kind: 'webhook' | 'ntfy';
    url: string;
    token?: string;
    // where the URL points, for the log (the path may be a secret topic)
    origin: string;
    windowStart: number;
    sent: number;
    suppressed: number;
    failuresSent: number;
    failuresSuppressed: number;
    summaryScheduled: boolean;
    lastWarnAt: number;
    unwarned: number;
    lastDelivery?: DeliveryResult;
    lastTest?: DeliveryResult;
    lastTestAt: number;
}

interface SeenFrom {
    networks: Set<string>;
    countries: Set<string>;
}

const networkOf = (ip: string): string => {
    if (ip.includes(':')) return ipv6Bucket64(ip);
    return `${ip.split('.').slice(0, 3).join('.')}.0/24`;
};

const bucketOf = (ip: string): string => (ip.includes(':') ? ipv6Bucket64(ip) : ip);

const hashOf = (site: string, key: string): string =>
    crypto.createHash('sha256').update(site).update('\0').update(key).digest('hex');

const addBounded = (set: Set<string>, value: string, max: number): void => {
    set.add(value);
    if (set.size > max) {
        const oldest = set.values().next();
        if (!oldest.done) set.delete(oldest.value);
    }
};

const describeError = (error: unknown, secrets: string[]): string => {
    let text = error instanceof Error ? error.message : String(error);
    const cause = error instanceof Error ? error.cause : undefined;
    if (cause instanceof Error) {
        const code = 'code' in cause && typeof cause.code === 'string' ? `${cause.code} ` : '';
        text = `${text} (${code}${cause.message})`;
    }
    for (const secret of secrets) if (secret) text = text.replaceAll(secret, '[hidden]');
    return text.slice(0, 200);
};

const ERROR_CODE = /^[A-Z][A-Z0-9_]{1,48}$/;
const codeOf = (value: unknown): string =>
    value instanceof Error && 'code' in value && typeof value.code === 'string' && ERROR_CODE.test(value.code)
        ? value.code
        : '';

// Why a delivery failed, in plain words for the admin Status page. Every
// sentence is written here and only a status number or an error code made of
// capitals is taken from the error, so nothing of the destination's URL or
// token can end up on the page.
export const explainError = (error: unknown): string => {
    const name = error instanceof Error ? error.name : '';
    const message = error instanceof Error ? error.message : '';
    const cause = error instanceof Error ? error.cause : undefined;
    const code = codeOf(cause) || codeOf(error);
    const causeText = cause instanceof Error ? cause.message : '';

    const status = /^HTTP (\d{3})$/.exec(message)?.[1];
    if (status !== undefined) return `The destination answered with HTTP status ${status}.`;
    if (name === 'TimeoutError' || name === 'AbortError' || /TIMEOUT|ETIMEDOUT/.test(code)) {
        return `The destination did not answer within ${SEND_TIMEOUT_MS / 1000} seconds (timeout).`;
    }
    if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') {
        return `The host name could not be found (DNS failure, ${code}).`;
    }
    if (/CERT|TLS|SSL|SIGNATURE|ALTNAME/.test(code)) {
        return `The secure connection could not be made (TLS failure, ${code}).`;
    }
    if (code === 'ECONNREFUSED') return 'The connection was refused: nothing is listening at that host and port.';
    if (code === 'ECONNRESET' || code === 'UND_ERR_SOCKET' || code === 'EPIPE') {
        return `The destination closed the connection (${code}).`;
    }
    if (code === 'EHOSTUNREACH' || code === 'ENETUNREACH') return `The host could not be reached (${code}).`;
    if (/redirect/i.test(causeText) || /redirect/i.test(message)) {
        return 'The destination answered with a redirect, which is never followed.';
    }
    return code ? `The delivery failed (${code}).` : 'The delivery failed; the log has the details.';
};

const siteName = (site: string): string => site || 'default';

export const createAlerter = (settings: AlertSettings | null, options: AlerterOptions): Alerter => {
    if (!settings || (!settings.webhookUrl && !settings.ntfyUrl)) return OFF;
    const { now, countryOf, warn = () => undefined } = options;
    const sender = options.sender ?? fetchSender;
    const schedule =
        options.schedule ??
        ((fn, ms) => {
            setTimeout(fn, ms).unref();
        });

    const destinations: Destination[] = [];
    const add = (kind: Destination['kind'], url: string | undefined, token?: string) => {
        if (!url) return;
        destinations.push({
            kind,
            url,
            ...(token ? { token } : {}),
            origin: new URL(url).origin,
            windowStart: now(),
            sent: 0,
            suppressed: 0,
            failuresSent: 0,
            failuresSuppressed: 0,
            summaryScheduled: false,
            lastWarnAt: -Infinity,
            unwarned: 0,
            lastTestAt: -Infinity,
        });
    };
    add('webhook', settings.webhookUrl);
    add('ntfy', settings.ntfyUrl, settings.ntfyToken);
    const secrets = [settings.webhookUrl, settings.ntfyUrl, settings.ntfyToken].filter(
        (value): value is string => value !== undefined,
    );

    const seen = new Map<string, SeenFrom>();
    // invite reuse: one alert per invite and network per window, however often
    // the forwarded link is retried (a TV retries all the time)
    const reuseAlerted = new Throttle(now, 1, FAILURE_WINDOW_MS, MAX_KEYS_REMEMBERED);
    const failures = new Throttle(now, FAILURE_LIMIT, FAILURE_WINDOW_MS);

    const request = (destination: Destination, notification: Notification, time: number): DeliveryRequest => {
        if (destination.kind === 'webhook') {
            return {
                destination: 'webhook',
                url: destination.url,
                headers: { 'Content-Type': 'application/json', 'User-Agent': 'nginx-pinhole' },
                body: JSON.stringify({
                    version: WEBHOOK_SCHEMA_VERSION,
                    event: notification.event,
                    time: new Date(time).toISOString(),
                    ...notification.data,
                }),
            };
        }
        return {
            destination: 'ntfy',
            url: destination.url,
            headers: {
                'Content-Type': 'text/plain; charset=utf-8',
                'User-Agent': 'nginx-pinhole',
                Title: `Nginx Pinhole: ${notification.title}`,
                Priority: notification.priority,
                Tags: notification.tags.join(','),
                ...(destination.token ? { Authorization: `Bearer ${destination.token}` } : {}),
            },
            body: notification.text,
        };
    };

    const logFailure = (destination: Destination, error: unknown) => {
        const at = now();
        if (at - destination.lastWarnAt < MINUTE) {
            destination.unwarned++;
            return;
        }
        const more = destination.unwarned > 0 ? ` (${destination.unwarned} more failures in the last minute)` : '';
        destination.lastWarnAt = at;
        destination.unwarned = 0;
        warn(
            `Alert delivery to ${destination.kind} at ${destination.origin} failed: ${describeError(error, secrets)}${more}`,
        );
    };

    // what the Status page shows as the latest result
    const delivered = (destination: Destination): void => {
        destination.lastDelivery = { at: now(), ok: true };
    };
    const failed = (destination: Destination, error: unknown): void => {
        destination.lastDelivery = { at: now(), ok: false, error: explainError(error) };
        logFailure(destination, error);
    };

    const deliver = (destination: Destination, notification: Notification, time: number, budget: Budget) => {
        if (budget === 'general') destination.sent++;
        if (budget === 'failures') destination.failuresSent++;
        try {
            sender(request(destination, notification, time)).then(
                () => {
                    delivered(destination);
                },
                (error: unknown) => {
                    failed(destination, error);
                },
            );
        } catch (error) {
            failed(destination, error);
        }
    };

    // A test goes through the same `request` and `sender` as every other
    // notification. It is not counted in the per-minute window (it has a limit
    // of its own), so pressing the button never holds a real alert back.
    const testTimeoutMs = options.testTimeoutMs ?? SEND_TIMEOUT_MS + 1000;
    const sendTest = async (kind: DestinationKind): Promise<TestOutcome> => {
        const destination = destinations.find((d) => d.kind === kind);
        if (!destination) return { status: 'none' };
        const host = new URL(destination.url).host;
        const at = now();
        const waited = at - destination.lastTestAt;
        if (waited < TEST_INTERVAL_MS) return { status: 'limited', host, retryInMs: TEST_INTERVAL_MS - waited };
        destination.lastTestAt = at;

        const text = `This is a test from the admin panel at ${formatTimestamp(at).slice(0, 19)}.`;
        const notification: Notification = {
            event: 'test',
            title: 'test alert',
            text,
            priority: 'low',
            tags: ['test_tube'],
            data: { message: text },
        };
        let result: DeliveryResult;
        let timer: NodeJS.Timeout | undefined;
        try {
            // the real sender gives up by itself; this is for one that does not
            const giveUp = new Promise<never>((_resolve, reject) => {
                timer = setTimeout(() => {
                    const error = new Error('no answer');
                    error.name = 'TimeoutError';
                    reject(error);
                }, testTimeoutMs);
                timer.unref();
            });
            await Promise.race([sender(request(destination, notification, at)), giveUp]);
            result = { at: now(), ok: true };
        } catch (error) {
            result = { at: now(), ok: false, error: explainError(error) };
            warn(`Test alert to ${destination.kind} at ${destination.origin} failed: ${describeError(error, secrets)}`);
        } finally {
            clearTimeout(timer);
        }
        destination.lastTest = result;
        destination.lastDelivery = result;
        return { status: 'sent', host, result };
    };

    const summary = (count: number, failures: number): Notification => ({
        event: 'suppressed',
        title: 'suppressed',
        text:
            `${count + failures} further events were not sent (more than ${MAX_PER_WINDOW} per minute` +
            (failures > 0
                ? `, or more than ${MAX_FAILURES_PER_WINDOW} failed-attempt alerts per minute: ${failures} of them`
                : '') +
            ').',
        priority: 'default',
        tags: ['warning'],
        data: { suppressed: count + failures, failures, windowSeconds: WINDOW_MS / 1000 },
    });

    // Starts a new window when the old one is over, and reports what the old
    // one held back. Called with every event and by the timer of a window that
    // suppressed something, so a quiet period after a burst still gets its summary.
    const roll = (destination: Destination) => {
        const at = now();
        if (at - destination.windowStart < WINDOW_MS) return;
        const held = destination.suppressed;
        const heldFailures = destination.failuresSuppressed;
        destination.windowStart = at;
        destination.sent = 0;
        destination.suppressed = 0;
        destination.failuresSent = 0;
        destination.failuresSuppressed = 0;
        destination.summaryScheduled = false;
        if (held + heldFailures > 0) deliver(destination, summary(held, heldFailures), at, 'general');
    };

    const dispatch = (notification: Notification, budget: Budget = 'general') => {
        // after the decision: the caller's request is answered first
        queueMicrotask(() => {
            const at = now();
            for (const destination of destinations) {
                roll(destination);
                if (
                    budget === 'always' ||
                    (budget === 'general' && destination.sent < MAX_PER_WINDOW) ||
                    (budget === 'failures' && destination.failuresSent < MAX_FAILURES_PER_WINDOW)
                ) {
                    deliver(destination, notification, at, budget);
                    continue;
                }
                if (budget === 'failures') destination.failuresSuppressed++;
                else destination.suppressed++;
                if (!destination.summaryScheduled) {
                    destination.summaryScheduled = true;
                    schedule(
                        () => {
                            roll(destination);
                        },
                        Math.max(0, destination.windowStart + WINDOW_MS - at) + 1,
                    );
                }
            }
        });
    };

    const rememberKey = (id: string): SeenFrom => {
        let entry = seen.get(id);
        if (!entry) {
            entry = { networks: new Set(), countries: new Set() };
            seen.set(id, entry);
            if (seen.size > MAX_KEYS_REMEMBERED) {
                const oldest = seen.keys().next();
                if (!oldest.done) seen.delete(oldest.value);
            }
        }
        return entry;
    };

    return {
        destinations: () =>
            destinations.map((destination) => {
                const url = new URL(destination.url);
                return {
                    kind: destination.kind,
                    origin: destination.origin,
                    host: url.host,
                    https: url.protocol === 'https:',
                    ...(destination.lastDelivery ? { lastDelivery: destination.lastDelivery } : {}),
                    ...(destination.lastTest ? { lastTest: destination.lastTest } : {}),
                };
            }),
        sendTest,

        login: (alert) => {
            const at = now();
            const network = networkOf(alert.ip);
            const country = alert.country || (countryOf && !isPrivateIP(alert.ip) ? (countryOf(alert.ip) ?? '') : '');
            const known = rememberKey(hashOf(alert.site, alert.key));
            // The first login of a key since Nginx Pinhole started has nothing to be
            // compared with, so it is not called a new network.
            const firstUse = known.networks.size === 0;
            const newNetwork = !firstUse && !known.networks.has(network);
            const newCountry = !firstUse && country !== '' && !known.countries.has(country);
            addBounded(known.networks, network, MAX_NETWORKS_PER_KEY);
            if (country) addBounded(known.countries, country, MAX_COUNTRIES_PER_KEY);

            const label = alert.label ?? `key #${alert.keyIndex}`;
            const site = siteName(alert.site);
            const where = country ? `${alert.ip} (${country})` : alert.ip;
            const unusual = newNetwork || newCountry;
            // an entry never outlives its key, so the key's expiry caps the fixed end
            const fixedEnd = Math.min(at + alert.fixedTimeout, alert.keyExpiresAt ?? Infinity);
            const keyLeft = alert.keyExpiresAt === undefined ? undefined : alert.keyExpiresAt - at;
            const keyNote =
                keyLeft !== undefined && keyLeft <= KEY_EXPIRY_NOTICE_MS
                    ? `\nThis key expires in ${humanInterval(Math.max(keyLeft, 1000))}.`
                    : '';
            const flag = newCountry ? ' - new country for this key' : newNetwork ? ' - new network for this key' : '';
            dispatch(
                {
                    event: 'login',
                    title: unusual ? 'login (new network)' : 'login',
                    text:
                        `${label} logged in on ${site} from ${where}${flag}\n` +
                        `Access ends ${humanInterval(fixedEnd - at)} after login, or after ${humanInterval(alert.slidingTimeout)} without use.` +
                        keyNote,
                    priority: unusual ? 'high' : 'default',
                    tags: unusual ? ['key', 'warning'] : ['key'],
                    data: {
                        site,
                        label,
                        keyIndex: alert.keyIndex,
                        ip: alert.ip,
                        network,
                        country: country || null,
                        newNetwork,
                        newCountry,
                        firstUseSinceStart: firstUse,
                        fixedExpiresAt: new Date(fixedEnd).toISOString(),
                        slidingExpiresAt: new Date(at + alert.slidingTimeout).toISOString(),
                        ...(alert.keyExpiresAt === undefined
                            ? {}
                            : { keyExpiresAt: new Date(alert.keyExpiresAt).toISOString() }),
                    },
                },
                'always',
            );
        },

        failure: (ip, site) => {
            // fail() is true only for the attempt that reaches the limit, so
            // an IP raises one alert per window however long it carries on
            if (!failures.fail(ip)) return;
            const name = siteName(site);
            dispatch(
                {
                    event: 'failures',
                    title: 'failed attempts',
                    text: `${FAILURE_LIMIT} failed key or code attempts on ${name} from ${bucketOf(ip)} within ${FAILURE_WINDOW_MS / MINUTE} minutes`,
                    priority: 'high',
                    tags: ['rotating_light'],
                    data: {
                        site: name,
                        ip,
                        network: bucketOf(ip),
                        attempts: FAILURE_LIMIT,
                        windowSeconds: FAILURE_WINDOW_MS / 1000,
                    },
                },
                'failures',
            );
        },

        adminLockout: (ip) => {
            dispatch(
                {
                    event: 'admin_lockout',
                    title: 'admin lockout',
                    text: `${FAILURE_LIMIT} wrong admin passwords from ${ip}: further wrong ones are answered slowly`,
                    priority: 'high',
                    tags: ['rotating_light', 'lock'],
                    data: { ip, attempts: FAILURE_LIMIT, windowSeconds: FAILURE_WINDOW_MS / 1000 },
                },
                'always',
            );
        },

        inviteCreated: ({ site, label, redeemBy }) => {
            const name = siteName(site);
            dispatch({
                event: 'invite_created',
                title: 'invite created',
                text: `Invite "${label}" was created on ${name}. The link works until ${new Date(redeemBy).toISOString()}.`,
                priority: 'low',
                tags: ['envelope'],
                data: { site: name, label, redeemBy: new Date(redeemBy).toISOString() },
            });
        },

        inviteRedeemed: ({ site, label, ip, country, accessEndsAt }) => {
            const name = siteName(site);
            const place = country || (countryOf && !isPrivateIP(ip) ? (countryOf(ip) ?? '') : '');
            const where = place ? `${ip} (${place})` : ip;
            dispatch(
                {
                    event: 'invite_redeemed',
                    title: 'invite used',
                    text: `Invite "${label}" was opened on ${name} from ${where}. Access ends ${new Date(accessEndsAt).toISOString()}.`,
                    priority: 'default',
                    tags: ['key'],
                    data: {
                        site: name,
                        label,
                        ip,
                        network: networkOf(ip),
                        country: place || null,
                        accessEndsAt: new Date(accessEndsAt).toISOString(),
                    },
                },
                'always',
            );
        },

        inviteReuse: ({ site, label, boundIp, ip, country }) => {
            // Throttle.fail is true for the first failure of a bucket in a window
            if (!reuseAlerted.fail(hashOf(site, `${label}\0${bucketOf(boundIp)}\0${bucketOf(ip)}`))) return;
            const name = siteName(site);
            const place = country || (countryOf && !isPrivateIP(ip) ? (countryOf(ip) ?? '') : '');
            const where = place ? `${ip} (${place})` : ip;
            dispatch(
                {
                    event: 'invite_reuse',
                    title: 'invite used from another network',
                    text: `Invite "${label}" on ${name} is bound to ${boundIp}, but was opened from ${where}. The link may have been forwarded or intercepted.`,
                    priority: 'high',
                    tags: ['rotating_light', 'envelope'],
                    data: { site: name, label, boundIp, ip, country: place || null },
                },
                'always',
            );
        },

        logout: (site, label, ip) => {
            const name = siteName(site);
            const who = label ?? 'A visitor';
            dispatch({
                event: 'logout',
                title: 'logout',
                text: `${who} logged out of ${name} from ${ip}`,
                priority: 'low',
                tags: ['wave'],
                data: { site: name, label: label ?? null, ip },
            });
        },
    };
};
