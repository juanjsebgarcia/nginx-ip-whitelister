import { parseConfig, filePolicyProvider, headerPolicyProvider } from './policy.js';

const HEADER_SECRET = /^[a-z0-9]{16,64}$/;
const MIN_ADMIN_PASSWORD = 12;
const isOn = (value) => ['true', 'yes', '1', 'on'].includes(String(value ?? '').trim().toLowerCase());

// Turns environment variables into validated settings. Throws with a message
// meant for the operator when something is missing or unsafe; the app must not
// start in that case.
export default (env, readFile, parseInterval, netmaskFactory) => {
    const settings = {
        port: parseInt(env.PORT) || 3000,
        host: env.HOST || '',
        warnings: [],
        policySource: '',
        policyProvider: null,
        admin: null,
    };

    const configFile = (env.CONFIG_FILE || '').trim();
    const headerSecret = (env.HEADER_SECRET || '').trim();
    const legacyHeaders = isOn(env.LEGACY_HEADERS);
    const chosen = [configFile, headerSecret, legacyHeaders].filter(Boolean).length;
    if (chosen === 0) {
        throw new Error('No policy source. Set CONFIG_FILE (recommended) or HEADER_SECRET. See the README.');
    }
    if (chosen > 1) {
        throw new Error('Set only one of CONFIG_FILE, HEADER_SECRET and LEGACY_HEADERS.');
    }

    if (configFile) {
        let text;
        try {
            text = readFile(configFile, 'utf8');
        }
        catch (e) {
            throw new Error(`Cannot read CONFIG_FILE "${configFile}": ${e.message}`);
        }
        const {sites, warnings} = parseConfig(text, parseInterval, netmaskFactory);
        settings.policySource = `config file ${configFile} (sites: ${[...sites.keys()].join(', ')})`;
        settings.policyProvider = filePolicyProvider(sites);
        settings.warnings.push(...warnings);
    }
    else if (headerSecret) {
        if (!HEADER_SECRET.test(headerSecret)) {
            throw new Error('HEADER_SECRET must be 16 to 64 lowercase letters and digits.');
        }
        settings.policySource = 'request headers named x-nipw-<HEADER_SECRET>-*';
        settings.policyProvider = headerPolicyProvider(`x-nipw-${headerSecret}-`, parseInterval);
    }
    else {
        settings.policySource = 'plain x-nipw-* request headers (LEGACY_HEADERS)';
        settings.policyProvider = headerPolicyProvider('x-nipw-', parseInterval);
        settings.warnings.push('LEGACY_HEADERS is on: visitors can send x-nipw-* headers themselves unless the proxy clears every one of them. Move to CONFIG_FILE or HEADER_SECRET.');
    }

    const adminPort = (env.ADMIN_PORT || '').trim();
    const adminPassword = env.ADMIN_PASSWORD || '';
    if (adminPort || adminPassword) {
        const port = parseInt(adminPort);
        if (!port || port < 1 || port > 65535) {
            throw new Error('ADMIN_PASSWORD is set but ADMIN_PORT is not a valid port. Set both to enable the admin pages, or neither.');
        }
        if (port === settings.port) {
            throw new Error('ADMIN_PORT must differ from PORT.');
        }
        if (adminPassword.length < MIN_ADMIN_PASSWORD) {
            throw new Error(`ADMIN_PASSWORD must be at least ${MIN_ADMIN_PASSWORD} characters. Set both ADMIN_PORT and ADMIN_PASSWORD to enable the admin pages, or neither.`);
        }
        settings.admin = {port, host: env.ADMIN_HOST ?? settings.host, password: adminPassword};
    }

    return settings;
};
