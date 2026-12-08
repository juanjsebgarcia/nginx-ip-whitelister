import crypto from 'node:crypto';

// constant-time comparison; different lengths never match
const sameCode = (a, b) =>
    a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export default
(calculateTOTP, throttle) =>
(_, res) => {
    const secrets = res.local.totpSecrets;
    if (secrets.length) {
        const ip = res.local.forwardedIP;
        if (throttle.isBlocked(ip)) {
            res.statusCode = 403;
            res.local.logger.warn('Too many failed TOTP attempts. Rejected.');
            return res.end();
        }
        for (let i = 0; i < secrets.length; i++) {
            let totp;
            try {
                totp = calculateTOTP(secrets[i]);
            }
            catch {
                // an unusable secret never matches (the visitor is refused)
                res.local.logger.error(`TOTP secret #${i} is not valid base32.`);
                continue;
            }
            if (sameCode(totp, res.local.visitorTOTP)) {
                res.local.logger.queue(`TOTP matched secret #${i}.`);
                return;
            }
        }
        // only count requests that actually presented a code
        if (res.local.visitorTOTP) throttle.fail(ip);
        res.statusCode = 403;
        res.local.logger.debug('TOTP matched zero secrets. Rejected.');
        return res.end();
    }
};
