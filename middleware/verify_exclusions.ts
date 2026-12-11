import type { AppHandler } from '../lib/context.ts';
import { policyOf } from '../lib/context.ts';
import type { RangeParser } from '../lib/policy.ts';

export const verifyExclusions =
    (parseRange: RangeParser): AppHandler =>
    (_req, res) => {
        const { logger, forwardedIP } = res.locals;
        const policy = policyOf(res);
        if (policy.anyLegacyNetmasks) {
            res.statusCode = 403;
            logger.debug('Legacy netmask detected. Rejected.');
            res.end();
            return;
        }

        for (const netmask of policy.excludeRanges) {
            let range: ReturnType<RangeParser>;
            try {
                range = parseRange(netmask);
            } catch {
                // only the header modes get here: the config file is checked at start
                res.statusCode = 403;
                logger.error('An ip-exclude header is not an IP range. Check the proxy config. Rejected.');
                res.end();
                return;
            }
            if (range.contains(forwardedIP)) {
                res.statusCode = 200;
                logger.debug(`IP matched exclusion range ${netmask}. Allowed.`);
                res.end();
                return;
            }
        }
    };
