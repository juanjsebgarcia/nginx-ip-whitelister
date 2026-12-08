import fs from 'node:fs';
import { createTOTP } from './totp.js';
import * as timeLib from "./time.js";
import isPrivateIP from './private_ip.js';
import factories from './factories.js';
import { normaliseIP, escapeHTML } from './ip.js';

import mVerify_selectWhitelist from '../middleware/verify_select_whitelist.js';
import mVerify_forwardedIP from '../middleware/verify_forwarded_ip.js';
import mVerify_exclusions from '../middleware/verify_exclusions.js';
import mVerify_checkWhitelist from '../middleware/verify_check_whitelist.js';
import mVerify_getPolicy from '../middleware/verify_get_policy.js';
import mVerify_key from '../middleware/verify_key.js';
import mVerify_geoip from '../middleware/verify_geoip.js';
import mVerify_addToWhitelist from '../middleware/verify_add_whitelist.js';
import mVerify_totp from '../middleware/verify_totp.js';
import mVerify_logout from '../middleware/verify_logout.js';
import mAdmin_whitelist from '../middleware/admin_whitelist.js';
import mAdmin_delete from '../middleware/admin_delete.js';
import mAdmin_auth from '../middleware/admin_auth.js';

const buffer = fs.readFileSync('./dbip-country-lite.mmdb');
const geoIP = factories.mmdbReaderFactory(buffer);

const htmlResources = {
    css: fs.readFileSync('./static/style.css'),
    js: fs.readFileSync('./static/script.js'),
};

// Builds the app. `policyProvider(req, whitelistName)` returns the rules a
// /verify request is judged by (see lib/policy.js). When `adminPassword` is
// given, the admin pages are built as a second app in `app.admin`, to be
// served on their own port; otherwise there are no admin pages at all.
export default (LOG_LEVEL, ALLOWED_LOG_LEVELS, policyProvider, adminPassword) => {
    const whitelistStore = factories.mapFactory();
    const totpThrottle = factories.throttleFactory();

    // stuff common to all routes of both apps
    const addCommonHandlers = (app) => {
        app.use(null, (req, res) => {
            res.local = {};
            res.local.URL = factories.urlFactory(req.url, 'http://ignore.this');
            res.local.logger = factories.structLoggerFactory(LOG_LEVEL, ALLOWED_LOG_LEVELS);
            res.local.remoteIP = req.socket.remoteAddress;
            res.local.logger.addMeta('remote_ip', res.local.remoteIP);
            res.local.whitelistStore = whitelistStore;
        });
    };

    const rejectOtherMethods = (allowPOST) => (req, res) => {
        if ('POST' === req.method && allowPOST && allowPOST.test(res.local.URL.pathname)) {
            return;
        }
        if ('GET' !== req.method) {
            res.local.logger.error(`Unsupported method "${req.method}" attempt.`);
            res.statusCode = 405;
            res.end('METHOD NOT ALLOWED');
        }
    };

    // fallback handlers for unknown routes and uncaught errors
    const addFallbackHandlers = (app) => {
        app.use(null,
            (req, res) => {
                res.local.logger.addMeta('path', req.url, true);
                res.local.logger.error('Route not found.');
                res.statusCode = 404;
                res.end('NOT FOUND');
            },
            (_, req, res) => {
                res.local.logger.addMeta('path', req.url, true);
                res.local.logger.crit('Server error.');
                res.statusCode = 500;
                res.end('FATAL ERROR');
            },
        );
    };

    // the router answers 400 itself when a URL or Host header cannot be parsed
    const routerOptions = {
        onBadRequest: (req) => {
            const logger = factories.structLoggerFactory(LOG_LEVEL, ALLOWED_LOG_LEVELS);
            logger.addMeta('remote_ip', req.socket.remoteAddress);
            logger.error('Unparsable request URL or Host header.');
        },
    };

    // ---- the verify app: what the reverse proxy talks to ----
    const app = factories.routerFactory(routerOptions);
    addCommonHandlers(app);
    app.use(null, rejectOtherMethods(null));

    // explicit approve/reject routes, for reference/testing
    app.use(new RegExp("^/approve/?$"), (_, res) => {
        res.local.logger.info('Explicit approve.');
        res.statusCode = 200;
        res.end('APPROVED');
    });
    app.use(new RegExp("^/reject/?$"), (_, res) => {
        res.local.logger.info('Explicit reject.');
        res.statusCode = 403;
        res.end('REJECTED');
    });

    app.use(new RegExp("^/verify/?$"),
        // what the proxy tells us about the visitor
        (req, res) => {
            const first = name => (req.headersDistinct[name] || [])[0] || '';
            res.local.forwardedIP = first('x-forwarded-for');
            res.local.logger.addMeta('forwarded_ip', res.local.forwardedIP);
            res.local.logger.addMeta('host', first('x-forwarded-host'));
            res.local.originalURI = first('x-original-uri');
        },
        mVerify_forwardedIP(normaliseIP),
        mVerify_getPolicy(policyProvider, factories.urlFactory),

        mVerify_exclusions(factories.netmaskFactory),
        mVerify_geoip(geoIP, isPrivateIP),

        mVerify_selectWhitelist(whitelistStore, factories.mapFactory),
        mVerify_logout,
        mVerify_checkWhitelist(factories.dateFactory),
        // TOTP is part of logging in, so it comes after the whitelist check:
        // an IP that is already whitelisted is not asked for a code again
        mVerify_totp(createTOTP, totpThrottle),
        mVerify_key(factories.dateFactory),
        mVerify_addToWhitelist(factories.dateFactory),

        (_, res) => {
            res.statusCode = 200;
            res.local.logger.debug('Allowed.');
            res.end();
        },
    );
    addFallbackHandlers(app);

    // ---- the admin app: separate port, always behind a password ----
    if (adminPassword) {
        const admin = factories.routerFactory(routerOptions);
        const csrfToken = factories.randomTokenFactory();
        const DELETE_ROUTE = new RegExp("^/admin/delete/?$");

        addCommonHandlers(admin);
        admin.use(null, rejectOtherMethods(DELETE_ROUTE));
        admin.use(null, mAdmin_auth(factories.tokenCheckerFactory(adminPassword), factories.throttleFactory(), normaliseIP));
        admin.use(new RegExp("^/(admin/?)?$"), (_, res) => {
            res.statusCode = 303;
            res.setHeader('Location', '/admin/whitelist');
            res.end();
        });
        admin.use(new RegExp("^/admin/whitelist/?$"),
            mAdmin_whitelist(factories.dateFactory, geoIP, timeLib.humanInterval, timeLib.logTimestamp, htmlResources,
                escapeHTML, factories.randomTokenFactory, csrfToken));
        admin.use(DELETE_ROUTE,
            mAdmin_delete(factories.mapFactory, factories.tokenCheckerFactory(csrfToken)));
        addFallbackHandlers(admin);

        app.admin = admin;
    }

    return app;
};
