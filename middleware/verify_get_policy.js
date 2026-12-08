const WHITELIST_NAME = /^[a-zA-Z0-9]+$/;

export default
(policyProvider, urlFactory) =>
(req, res) => {
    // which whitelist: /verify -> default, /verify?name -> "name"
    const requested = res.local.URL.search.substring(1);
    if (requested && !WHITELIST_NAME.test(requested)) {
        res.statusCode = 403;
        res.local.logger.error('Whitelist name may only contain letters and digits. Check the proxy config. Rejected.');
        return res.end();
    }
    res.local.storeName = requested;
    res.local.logger.addMeta('whitelist', requested);

    const policy = policyProvider(req, requested);
    if (!policy) {
        res.statusCode = 403;
        res.local.logger.error(`No policy found for ${requested ? `whitelist "${requested}"` : 'the default whitelist'}. Check the NIW and proxy config. Rejected.`);
        return res.end();
    }
    Object.assign(res.local, policy);

    // keys must be known to the logger before anything that may contain them is logged
    policy.accessKeys.forEach(key => res.local.logger.addScrubString(key));
    res.local.logger.addMeta('orig_uri', res.local.originalURI, true);

    // extract query string values in format ?key:totp
    const url = urlFactory(res.local.originalURI, 'http://ignore.this');
    const params = (url.search || '').match(/^\?([^:]*)(?::([^:]+))?/) || [];
    res.local.visitorKey = params[1] || '';
    res.local.visitorTOTP = params[2] || '';
};
