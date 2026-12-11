import type { AppHandler } from '../lib/context.ts';
import { secretsOf } from '../lib/policy.ts';
import type { PolicyProvider } from '../lib/policy.ts';

const WHITELIST_NAME = /^[a-zA-Z0-9]+$/;

// The visitor's URL as the proxy passed it on, or null when it cannot be read.
// A path is read as a path even when it starts with `//` (an app whose server
// address ends in a slash asks for `//System/Info`), which on its own would be
// taken for a host name.
const readOriginalURI = (uri: string): URL | null => {
    try {
        return new URL(uri.startsWith('/') ? `http://ignore.this${uri}` : uri, 'http://ignore.this');
    } catch {
        return null;
    }
};

export const verifyGetPolicy =
    (policyProvider: PolicyProvider): AppHandler =>
    (req, res) => {
        const { logger, url } = res.locals;
        // which site: /verify -> default, /verify?name -> "name" (with a config
        // file the whitelist is then called "default" for both spellings)
        const requested = url.search.substring(1);
        if (requested && !WHITELIST_NAME.test(requested)) {
            res.statusCode = 403;
            logger.error('Whitelist name may only contain letters and digits. Check the proxy config. Rejected.');
            res.end();
            return;
        }
        res.locals.storeName = policyProvider.canonicalName?.(requested) ?? requested;
        logger.addMeta('whitelist', requested);

        const policy = policyProvider(req, requested);
        if (!policy) {
            res.statusCode = 403;
            logger.error(
                `No policy found for ${requested ? `whitelist "${requested}"` : 'the default whitelist'}. Check the Nginx Pinhole and proxy config. Rejected.`,
            );
            res.end();
            return;
        }
        res.locals.policy = policy;

        // The provider already told the logger every secret it knows up front.
        // Secrets that only arrive with this request (header modes) are added
        // here, before anything that may contain them is logged.
        secretsOf(policy).forEach((secret) => {
            logger.addScrubString(secret);
        });

        const originalURL = readOriginalURI(res.locals.originalURI);
        if (!originalURL) {
            res.statusCode = 403;
            logger.warn('X-Original-URI cannot be read as a URL. Rejected.');
            res.end();
            return;
        }
        // The query string is where keys and TOTP codes travel, so only the
        // path is logged, with a flag saying that something was presented.
        logger.addMeta('orig_path', originalURL.pathname, true);
        logger.addMeta('has_query', originalURL.search.length > 1);

        // extract query string values in format ?key:totp
        const params = /^\?([^:]*)(?::([^:]+))?/.exec(originalURL.search);
        res.locals.visitorKey = params?.[1] ?? '';
        res.locals.visitorTOTP = params?.[2] ?? '';
    };
