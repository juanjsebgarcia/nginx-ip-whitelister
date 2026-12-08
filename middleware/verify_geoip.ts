import type { AppHandler } from '../lib/context.ts';
import { policyOf } from '../lib/context.ts';
import type { CountryLookup } from '../lib/geo.ts';
import { isPrivateIP } from '../lib/private_ip.ts';

export const verifyGeoIP =
    (countryOf: CountryLookup): AppHandler =>
    (_req, res) => {
        const { logger, forwardedIP } = res.locals;
        const { goodCountries: allow, badCountries: deny } = policyOf(res);
        if (allow.length === 0 && deny.length === 0) return;

        if (isPrivateIP(forwardedIP)) {
            logger.queue('Private IP, skips country check.');
            return;
        }

        const countryCode = countryOf(forwardedIP);
        if (countryCode) {
            logger.addMeta('country', countryCode);
            res.locals.ipCountryCode = countryCode;

            if (allow.length > 0) {
                if (allow.includes(countryCode)) {
                    logger.queue(`IP matched allowed country ${countryCode}.`);
                    return;
                }
                res.statusCode = 403;
                logger.warn('No allowed country matched. Rejected.');
                res.end();
                return;
            }

            if (deny.includes(countryCode)) {
                res.statusCode = 403;
                logger.warn(`IP matched denied country ${countryCode}. Rejected.`);
                res.end();
            }
        } else if (allow.length > 0) {
            // an allow-list must not admit addresses we cannot place
            res.statusCode = 403;
            logger.warn('Country unknown and an allow-list is set. Rejected.');
            res.end();
        }
    };
