// A "policy" is the set of rules a /verify request is judged by. It can come
// from a config file (one policy per whitelist name) or from request headers
// set by the reverse proxy. Both sources produce the same object shape.

const SITE_NAME = /^[a-zA-Z0-9]+$/;
const DEFAULT_SITE = 'default';
const KNOWN_FIELDS = ['keys', 'keyIsolation', 'totp', 'geoAllow', 'geoDeny', 'ipExclude', 'fixedTimeout', 'slidingTimeout'];
const BASE32 = /^[A-Z2-7]+=*$/i;

const isEmptyPolicy = (policy) =>
    policy.accessKeys.length === 0
    && policy.totpSecrets.length === 0
    && policy.goodCountries.length === 0
    && policy.badCountries.length === 0
    && policy.excludeRanges.length === 0;

const stringList = (site, field, value) => {
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.some(item => typeof item !== 'string' || item.trim() === '')) {
        throw new Error(`site "${site}": "${field}" must be a list of non-empty strings`);
    }
    return value;
};

const interval = (site, field, value, parseInterval) => {
    if (value === undefined) return null;
    const parsed = typeof value === 'string' ? parseInterval(value) : null;
    if (!parsed) throw new Error(`site "${site}": "${field}" must look like "30m", "2h" or "1d"`);
    return parsed;
};

export const parseSite = (site, raw, parseInterval, netmaskFactory) => {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
        throw new Error(`site "${site}" must be an object`);
    }
    for (const field of Object.keys(raw)) {
        if (!KNOWN_FIELDS.includes(field)) throw new Error(`site "${site}": unknown setting "${field}"`);
    }
    if (raw.keyIsolation !== undefined && typeof raw.keyIsolation !== 'boolean') {
        throw new Error(`site "${site}": "keyIsolation" must be true or false`);
    }

    const policy = {
        accessKeys: stringList(site, 'keys', raw.keys),
        keyIsolation: raw.keyIsolation !== false,
        totpSecrets: stringList(site, 'totp', raw.totp),
        goodCountries: stringList(site, 'geoAllow', raw.geoAllow).map(code => code.trim().toUpperCase()),
        badCountries: stringList(site, 'geoDeny', raw.geoDeny).map(code => code.trim().toUpperCase()),
        excludeRanges: stringList(site, 'ipExclude', raw.ipExclude).map(range => range.trim()),
        anyLegacyNetmasks: false,
        fixedTimeout: interval(site, 'fixedTimeout', raw.fixedTimeout, parseInterval),
        slidingTimeout: interval(site, 'slidingTimeout', raw.slidingTimeout, parseInterval),
    };

    for (const key of policy.accessKeys) {
        if (key.includes(':')) throw new Error(`site "${site}": keys cannot contain ":" (it separates the key from the TOTP code)`);
        if (key.toLowerCase() === 'logout') throw new Error(`site "${site}": "logout" is reserved and cannot be a key`);
    }
    for (const secret of policy.totpSecrets) {
        if (!BASE32.test(secret)) throw new Error(`site "${site}": a "totp" secret is not valid base32`);
    }
    for (const code of [...policy.goodCountries, ...policy.badCountries]) {
        if (!/^[A-Z]{2}$/.test(code)) throw new Error(`site "${site}": "${code}" is not a two-letter country code`);
    }
    for (const range of policy.excludeRanges) {
        try {
            netmaskFactory(range);
        }
        catch {
            throw new Error(`site "${site}": "${range}" is not an IP address or CIDR range`);
        }
    }
    if (isEmptyPolicy(policy)) {
        throw new Error(`site "${site}" has no rules at all; give it at least one of keys, totp, geoAllow, geoDeny or ipExclude`);
    }
    return policy;
};

// Returns {sites: Map(name -> policy), warnings: [string]}; throws on any mistake
// so that a bad config file stops the app instead of weakening it.
export const parseConfig = (text, parseInterval, netmaskFactory) => {
    let config;
    try {
        config = JSON.parse(text);
    }
    catch (e) {
        throw new Error(`config file is not valid JSON: ${e.message}`);
    }
    if (config === null || typeof config !== 'object' || Array.isArray(config)
        || config.sites === null || typeof config.sites !== 'object' || Array.isArray(config.sites)) {
        throw new Error('config file must be an object with a "sites" object inside');
    }
    for (const field of Object.keys(config)) {
        if (field !== 'sites') throw new Error(`config file: unknown top-level setting "${field}"`);
    }

    const sites = new Map();
    const warnings = [];
    for (const [name, raw] of Object.entries(config.sites)) {
        if (!SITE_NAME.test(name)) throw new Error(`site name "${name}" may only contain letters and digits`);
        const policy = parseSite(name, raw, parseInterval, netmaskFactory);
        if (policy.accessKeys.length === 0) {
            warnings.push(`Site "${name}" has no keys: every visitor who passes its other rules is let in.`);
        }
        if (policy.accessKeys.some(key => key.length < 16)) {
            warnings.push(`Site "${name}" has a key shorter than 16 characters.`);
        }
        sites.set(name, policy);
    }
    if (sites.size === 0) throw new Error('config file defines no sites');
    return {sites, warnings};
};

// Policy from the config file: `/verify` uses the site called "default",
// `/verify?name` uses the site called "name". Unknown names get no policy.
export const filePolicyProvider = (sites) =>
    (_, siteName) => sites.get(siteName || DEFAULT_SITE) || null;

// Policy from request headers named `<prefix>key`, `<prefix>totp` and so on.
// With a secret in the prefix a visitor cannot guess the names, so cannot
// supply policy of their own.
export const headerPolicyProvider = (prefix, parseInterval) =>
    (req) => {
        const getHeaders = name => Array.isArray(req.headersDistinct[prefix + name]) ? req.headersDistinct[prefix + name] : [];
        const policy = {
            accessKeys: getHeaders('key'),
            keyIsolation: (String(getHeaders('key-isolation')[0]).toLowerCase() !== 'disabled'),
            totpSecrets: getHeaders('totp'),
            goodCountries: getHeaders('geoip-allow').map(code => code.trim().toUpperCase()),
            badCountries: getHeaders('geoip-deny').map(code => code.trim().toUpperCase()),
            // a blank value is how a proxy config explicitly clears this header
            excludeRanges: getHeaders('ip-exclude').map(range => range.trim()).filter(range => range !== ''),
            anyLegacyNetmasks: !!(getHeaders('netmask-allow').length || getHeaders('netmask-deny').length),
            fixedTimeout: parseInterval(getHeaders('fixed-timeout')[0] || ''),
            slidingTimeout: parseInterval(getHeaders('sliding-timeout')[0] || ''),
        };
        // No policy headers at all means the proxy config is wrong (for example
        // still using the old header names). Approving would let everyone in.
        if (isEmptyPolicy(policy) && !policy.anyLegacyNetmasks) return null;
        return policy;
    };
