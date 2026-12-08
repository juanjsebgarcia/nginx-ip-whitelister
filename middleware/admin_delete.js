export default
(mapFactory, isValidToken) =>
(req, res) => {
    res.local.logger.addMeta('ADMIN', 'DELETE');

    // State changes must be a POST carrying the token embedded in the admin
    // page, so that other web pages cannot trigger them (CSRF).
    if ('POST' !== req.method) {
        res.statusCode = 405;
        res.setHeader('Allow', 'POST');
        res.local.logger.warn(`Delete attempted with method ${req.method}.`);
        return res.end('METHOD NOT ALLOWED');
    }
    if (!isValidToken(res.local.URL.searchParams.get('token') || '')) {
        res.statusCode = 403;
        res.local.logger.warn('Delete attempted with a missing or wrong token.');
        return res.end('BAD TOKEN');
    }

    const name = res.local.URL.searchParams.get('whitelist') || '';
    if (!res.local.whitelistStore.has(name)) {
        res.statusCode = 400;
        res.local.logger.warn(`No such whitelist: ${name}.`);
        return res.end('NO SUCH WHITELIST');
    }
    const ip = res.local.URL.searchParams.get('ip') || '';
    if (!ip) {
        res.statusCode = 400;
        res.local.logger.warn(`No IP provided.`);
        return res.end('IP REQUIRED');
    }

    const whitelist = res.local.whitelistStore.get(name);
    if (ip !== 'all') {
        if (whitelist.has(ip)) {
            whitelist.delete(ip);
            res.local.logger.info(`Deleted IP ${ip} from ${name ? `whitelist "${name}"` : `default whitelist`}.`);
        }
        else {
            res.statusCode = 400;
            res.local.logger.warn(`No such IP ${ip} in ${name ? `whitelist "${name}"` : `default whitelist`}.`);
            return res.end('NO SUCH IP');
        }
    }
    else {
        res.local.whitelistStore.set(name, mapFactory());
        res.local.logger.info(`${name ? `Whitelist "${name}"` : `Default whitelist`} was reset.`);
    }

    res.statusCode = 303;
    res.setHeader('Location', '/admin/whitelist');
    res.end();
};
