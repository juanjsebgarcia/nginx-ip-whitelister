import type { ActivityLog } from '../lib/activity.ts';
import { PRODUCT_NAME } from '../lib/admin_html.ts';
import { FAILURE_LIMIT, FAILURE_WINDOW_MS } from '../lib/alerts.ts';
import type { AppHandler } from '../lib/context.ts';
import { normaliseIP } from '../lib/ip.ts';
import { FailureCounter, bucketOf } from '../lib/throttle.ts';
import type { Clock } from '../lib/time.ts';

const USERNAME = 'admin';

// After FAILURE_LIMIT wrong passwords from one address within the window,
// each further wrong one is answered only after a delay: 1 s, then twice as
// long each time, up to MAX_DELAY_MS. Once there have been GLOBAL_SLOW_AFTER
// wrong passwords from all addresses together, every wrong one waits at least
// GLOBAL_DELAY_MS. The right password is checked first and is never held back
// or refused, so a guesser cannot lock the owner out of the admin pages. What
// keeps the password from being guessed is its length (at least 12
// characters); the delays make guessing slower still and noisier.
export const MAX_DELAY_MS = 30_000;
export const GLOBAL_SLOW_AFTER = 10 * FAILURE_LIMIT;
export const GLOBAL_DELAY_MS = 5000;
const MAX_ADDRESSES = 10_000;

export type Wait = (ms: number) => Promise<void>;
const realWait: Wait = (ms) =>
    new Promise((resolve) => {
        setTimeout(resolve, ms).unref();
    });

// Counts wrong admin passwords per address (IPv6 by /64) and in all, and says
// how long the answer to each one waits.
export class AdminGuard {
    readonly #addresses: FailureCounter;
    readonly #all: FailureCounter;
    readonly wait: Wait;

    constructor(now: Clock, wait: Wait = realWait) {
        this.#addresses = new FailureCounter(now, FAILURE_WINDOW_MS, MAX_ADDRESSES, 'evict');
        this.#all = new FailureCounter(now, FAILURE_WINDOW_MS, 1, 'evict');
        this.wait = wait;
    }

    // Counts one wrong password. `alert` is true for the one that starts the
    // delays of its address, once per window.
    fail(ip: string): { delayMs: number; alert: boolean } {
        const count = this.#addresses.add(bucketOf(ip));
        const everyone = this.#all.add('');
        const own = count <= FAILURE_LIMIT ? 0 : Math.min(1000 * 2 ** (count - FAILURE_LIMIT - 1), MAX_DELAY_MS);
        const global = everyone > GLOBAL_SLOW_AFTER ? GLOBAL_DELAY_MS : 0;
        return { delayMs: Math.max(own, global), alert: count === FAILURE_LIMIT };
    }
}

export const adminAuth =
    (isValidPassword: (given: string) => boolean, guard: AdminGuard, activity: ActivityLog): AppHandler =>
    async (req, res) => {
        const { logger } = res.locals;
        // failures are counted per connecting address (the proxy's, when proxied)
        const client = normaliseIP(req.socket.remoteAddress) ?? '0.0.0.0';
        const challenge = (status: number, message: string) => {
            res.statusCode = status;
            res.setHeader('WWW-Authenticate', `Basic realm="${PRODUCT_NAME} admin", charset="UTF-8"`);
            res.setHeader('Cache-Control', 'no-store');
            res.end(message);
        };

        const header = req.headers.authorization ?? '';
        const encoded = /^Basic\s+([A-Za-z0-9+/=]+)$/i.exec(header)?.[1];
        if (encoded === undefined) {
            challenge(401, 'AUTHENTICATION REQUIRED');
            return;
        }

        const decoded = Buffer.from(encoded, 'base64').toString('utf8');
        const separator = decoded.indexOf(':');
        const username = separator === -1 ? '' : decoded.slice(0, separator);
        const password = separator === -1 ? '' : decoded.slice(separator + 1);
        // evaluate both so the answer takes the same time either way
        const passwordOK = isValidPassword(password);
        if (username === USERNAME && passwordOK) return;

        activity.add({ kind: 'admin_login_failed', ip: client });
        const { delayMs, alert } = guard.fail(client);
        if (alert) {
            res.locals.alerts.adminLockout(client);
            logger.warn(
                `${FAILURE_LIMIT} wrong admin passwords from this address within ${FAILURE_WINDOW_MS / 60000} minutes: further wrong ones are answered slowly.`,
            );
        }
        logger.warn(delayMs > 0 ? `Failed admin login, answered after ${delayMs / 1000} s.` : 'Failed admin login.');
        if (delayMs > 0) await guard.wait(delayMs);
        challenge(401, 'AUTHENTICATION FAILED');
    };
