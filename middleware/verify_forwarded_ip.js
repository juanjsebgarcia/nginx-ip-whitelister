export default
(normaliseIP) =>
(_, res) => {
    const ip = normaliseIP(res.local.forwardedIP);
    if (!ip) {
        // Without a real client address every visitor would share one
        // whitelist entry, so this must fail closed.
        res.statusCode = 403;
        res.local.logger.error('Missing or invalid X-Forwarded-For. Check the proxy config. Rejected.');
        return res.end();
    }
    res.local.forwardedIP = ip;
    res.local.logger.addMeta('forwarded_ip', ip);
};
