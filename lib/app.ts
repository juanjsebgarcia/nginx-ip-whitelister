import fs from 'node:fs';
import type { IncomingMessage } from 'node:http';
import { adminAuth } from '../middleware/admin_auth.ts';
import { adminDelete } from '../middleware/admin_delete.ts';
import {
    CREATE_ROUTE,
    REVOKE_ROUTE,
    adminInviteCreate,
    adminInviteRevoke,
    invitesSection,
} from '../middleware/admin_invites.ts';
import { adminWhitelist } from '../middleware/admin_whitelist.ts';
import { verifyAddWhitelist } from '../middleware/verify_add_whitelist.ts';
import { verifyCheckWhitelist } from '../middleware/verify_check_whitelist.ts';
import { verifyExclusions } from '../middleware/verify_exclusions.ts';
import { verifyForwardedIP } from '../middleware/verify_forwarded_ip.ts';
import { verifyGeoIP } from '../middleware/verify_geoip.ts';
import { verifyGetPolicy } from '../middleware/verify_get_policy.ts';
import { verifyInvite } from '../middleware/verify_invite.ts';
import { verifyKey } from '../middleware/verify_key.ts';
import { verifyLockout } from '../middleware/verify_lockout.ts';
import { verifyLogout } from '../middleware/verify_logout.ts';
import { verifySelectWhitelist } from '../middleware/verify_select_whitelist.ts';
import { verifyTOTP } from '../middleware/verify_totp.ts';
import { noAlerts } from './alerts.ts';
import type { Alerter } from './alerts.ts';
import type { AppResponse, WhitelistStore } from './context.ts';
import { parseRange } from './cidr.ts';
import { createCountryLookup } from './geo.ts';
import type { TrafficCounter } from './traffic.ts';
import type { PolicyProvider } from './policy.ts';
import { Router } from './router.ts';
import { InviteStore } from './invites.ts';
import { KeyHasher } from './keys.ts';
import { Persistence } from './state.ts';
import type { Clock } from './time.ts';
import { formatTimestamp } from './time.ts';
import { StructLogger } from './structLogger.ts';
import { Throttle } from './throttle.ts';
import { newGuessThrottle } from './guesses.ts';
import { randomToken, tokenChecker } from './tokens.ts';
import { createTOTP } from './totp.ts';

const countryOf = createCountryLookup(fs.readFileSync('./dbip-country-lite.mmdb'));

const htmlResources = {
    css: fs.readFileSync('./static/style.css'),
    js: fs.readFileSync('./static/script.js'),
};

type AppRouter = Router<AppResponse>;

// The verify app, with the admin app (when there is one) attached.
export type App = AppRouter & { admin?: AppRouter; persistence?: Persistence };

// Builds the app. `policyProvider(req, whitelistName)` returns the rules a
// /verify request is judged by (see lib/policy.ts). When `adminPassword` is
// given, the admin pages are built as a second app in `app.admin`, to be
// served on their own port; otherwise there are no admin pages at all.
// `alerts` receives the events worth a notification (lib/alerts.ts); the
// default does nothing. `traffic`, when given, counts the bytes nginx reports
// per visitor and key, and the admin page shows them (lib/traffic.ts).
export const createApp = (
    logLevel: string,
    policyProvider: PolicyProvider,
    adminPassword?: string,
    now: Clock = Date.now,
    alerts: Alerter = noAlerts(),
    stateFile?: string,
    traffic?: TrafficCounter,
): App => {
    const whitelistStore: WhitelistStore = new Map();
    traffic?.attach(whitelistStore);
    const guesses = newGuessThrottle(now);
    // The one place where the provider's known secrets reach the logger, so
    // every logger of every request (verify, admin, bad request) hides them.
    const newLogger = () => new StructLogger(logLevel, () => formatTimestamp(now()), policyProvider.secrets);

    // With a state file the whitelists are loaded now, and the caller starts
    // the saving. A file that cannot be used throws, so the app does not start.
    const keyHasher = new KeyHasher();
    // Invites need to know their sites in advance, which only the config file does.
    const invites = policyProvider.lookup ? new InviteStore(now) : undefined;
    const persistence = stateFile
        ? new Persistence({
              file: stateFile,
              store: whitelistStore,
              now,
              hasher: keyHasher,
              keys: policyProvider.configuredKeys ?? [],
              logger: newLogger(),
              ...(invites ? { invites } : {}),
              ...(policyProvider.lookup ? { lookup: policyProvider.lookup } : {}),
          })
        : undefined;
    persistence?.load();

    // stuff common to all routes of both apps
    const addCommonHandlers = (app: AppRouter) => {
        app.use(null, (req, res) => {
            const logger = newLogger();
            const remoteIP = req.socket.remoteAddress;
            logger.addMeta('remote_ip', remoteIP);
            res.locals = {
                url: new URL(req.url ?? '', 'http://ignore.this'),
                logger,
                remoteIP,
                whitelistStore,
                alerts,
                forwardedIP: '',
                originalURI: '',
                storeName: '',
                visitorKey: '',
                visitorTOTP: '',
                ipCountryCode: '',
            };
        });
    };

    const rejectOtherMethods =
        (allowPOST?: RegExp): ((req: IncomingMessage, res: AppResponse) => void) =>
        (req, res) => {
            if (req.method === 'POST' && allowPOST?.test(res.locals.url.pathname)) {
                return;
            }
            if (req.method !== 'GET') {
                res.locals.logger.error(`Unsupported method "${req.method ?? ''}" attempt.`);
                res.statusCode = 405;
                res.end('METHOD NOT ALLOWED');
            }
        };

    // fallback handlers for unknown routes and uncaught errors
    const addFallbackHandlers = (app: AppRouter) => {
        app.use(null, (req, res) => {
            res.locals.logger.addMeta('path', res.locals.url.pathname, true);
            res.locals.logger.error('Route not found.');
            res.statusCode = 404;
            res.end('NOT FOUND');
        });
        // (handlers with three parameters are the error handlers)
        app.use(null, (_error: unknown, req: IncomingMessage, res: AppResponse) => {
            res.locals.logger.addMeta('path', res.locals.url.pathname, true);
            res.locals.logger.crit('Server error.');
            res.statusCode = 500;
            res.end('FATAL ERROR');
        });
    };

    // the router answers 400 itself when a URL or Host header cannot be parsed
    const routerOptions = {
        onBadRequest: (req: IncomingMessage) => {
            const logger = newLogger();
            logger.addMeta('remote_ip', req.socket.remoteAddress);
            logger.error('Unparsable request URL or Host header.');
        },
    };

    // ---- the verify app: what the reverse proxy talks to ----
    const app: App = new Router<AppResponse>(routerOptions);
    addCommonHandlers(app);
    app.use(null, rejectOtherMethods());

    // liveness probe for the container health check: bare on purpose, and
    // logged at debug only because Docker polls it every few seconds
    app.use(/^\/healthz$/, (_req, res) => {
        res.locals.logger.debug('Health check.');
        res.statusCode = 200;
        res.end('OK');
    });

    // explicit approve/reject routes, for reference/testing
    app.use(/^\/approve\/?$/, (_req, res) => {
        res.locals.logger.info('Explicit approve.');
        res.statusCode = 200;
        res.end('APPROVED');
    });
    app.use(/^\/reject\/?$/, (_req, res) => {
        res.locals.logger.info('Explicit reject.');
        res.statusCode = 403;
        res.end('REJECTED');
    });

    app.use(
        /^\/verify\/?$/,
        // what the proxy tells us about the visitor
        (req, res) => {
            const first = (name: string) => req.headersDistinct[name]?.[0] ?? '';
            res.locals.forwardedIP = first('x-forwarded-for');
            res.locals.logger.addMeta('forwarded_ip', res.locals.forwardedIP);
            res.locals.logger.addMeta('host', first('x-forwarded-host'));
            res.locals.originalURI = first('x-original-uri');
        },
        verifyForwardedIP,
        verifyGetPolicy(policyProvider),

        verifyExclusions(parseRange),
        verifyGeoIP(countryOf),

        verifySelectWhitelist,
        verifyLogout,
        verifyCheckWhitelist(now),
        // after the whitelist check, so that only attempts to log in can be
        // refused: addresses already let in, and visits that present nothing, pass
        verifyLockout(guesses),
        // an invite link replaces the TOTP and key checks
        verifyInvite(now, invites, guesses),
        // TOTP is part of logging in, so it comes after the whitelist check:
        // an IP that is already whitelisted is not asked for a code again
        verifyTOTP(createTOTP, guesses),
        verifyKey(now, keyHasher, guesses),
        verifyAddWhitelist(now),

        (_req, res) => {
            res.statusCode = 200;
            res.locals.logger.debug('Allowed.');
            res.end();
        },
    );
    addFallbackHandlers(app);
    if (persistence) app.persistence = persistence;

    // ---- the admin app: separate port, always behind a password ----
    if (adminPassword) {
        const admin = new Router<AppResponse>(routerOptions);
        const csrfToken = randomToken();
        const deleteRoute = /^\/admin\/delete\/?$/;
        const postRoutes = /^\/admin\/(delete|invites\/(create|revoke))\/?$/;
        const isValidToken = tokenChecker(csrfToken);
        const inviteAdmin = {
            now,
            invites,
            policyProvider,
            persistent: persistence !== undefined,
            csrfToken,
            isValidToken,
            htmlResources,
        };

        addCommonHandlers(admin);
        admin.use(null, rejectOtherMethods(postRoutes));
        admin.use(null, adminAuth(tokenChecker(adminPassword), new Throttle(now)));
        admin.use(/^\/(admin\/?)?$/, (_req, res) => {
            res.statusCode = 303;
            res.setHeader('Location', '/admin/whitelist');
            res.end();
        });
        admin.use(
            /^\/admin\/whitelist\/?$/,
            adminWhitelist(now, countryOf, htmlResources, csrfToken, traffic, (res, write) => {
                invitesSection(inviteAdmin, res, write);
            }),
        );
        admin.use(deleteRoute, adminDelete(isValidToken));
        admin.use(new RegExp(`^${CREATE_ROUTE}/?$`), adminInviteCreate(inviteAdmin));
        admin.use(new RegExp(`^${REVOKE_ROUTE}/?$`), adminInviteRevoke(inviteAdmin));
        addFallbackHandlers(admin);

        app.admin = admin;
    }

    return app;
};
