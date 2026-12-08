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
            const totp = calculateTOTP(secrets[i]);
            if (totp === res.local.visitorTOTP) {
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
