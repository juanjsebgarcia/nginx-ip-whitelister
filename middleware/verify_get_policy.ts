import type { AppHandler } from '../lib/context.ts';
import type { PolicyProvider } from '../lib/policy.ts';

const WHITELIST_NAME = /^[a-zA-Z0-9]+$/;

export const verifyGetPolicy =
    (policyProvider: PolicyProvider): AppHandler =>
    (req, res) => {
        const { logger, url } = res.locals;
        // which whitelist: /verify -> default, /verify?name -> "name"
        const requested = url.search.substring(1);
        if (requested && !WHITELIST_NAME.test(requested)) {
            res.statusCode = 403;
            logger.error('Whitelist name may only contain letters and digits. Check the proxy config. Rejected.');
            res.end();
            return;
        }
        res.locals.storeName = requested;
        logger.addMeta('whitelist', requested);

        const policy = policyProvider(req, requested);
        if (!policy) {
            res.statusCode = 403;
            logger.error(
                `No policy found for ${requested ? `whitelist "${requested}"` : 'the default whitelist'}. Check the NIW and proxy config. Rejected.`,
            );
            res.end();
            return;
        }
        res.locals.policy = policy;

        // keys must be known to the logger before anything that may contain them is logged
        policy.accessKeys.forEach(({ key }) => {
            logger.addScrubString(key);
        });
        logger.addMeta('orig_uri', res.locals.originalURI, true);

        // extract query string values in format ?key:totp
        const originalURL = new URL(res.locals.originalURI, 'http://ignore.this');
        const params = /^\?([^:]*)(?::([^:]+))?/.exec(originalURL.search);
        res.locals.visitorKey = params?.[1] ?? '';
        res.locals.visitorTOTP = params?.[2] ?? '';
    };
