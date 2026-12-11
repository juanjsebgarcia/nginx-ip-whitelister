import { THEMES, isTheme } from './admin_html.ts';
import type { Theme } from './admin_html.ts';
import { DEFAULT_LOCALE, LOCALES, findLocale } from './i18n.ts';
import type { Locale } from './i18n.ts';
import { readAlertSettings } from './alerts.ts';
import type { AlertSettings } from './alerts.ts';
import { readTrafficSettings } from './traffic.ts';
import type { TrafficSettings } from './traffic.ts';
import { parseProxyUpstream } from './snippets.ts';
import type { Clock } from './time.ts';
import { expiryWarnings, filePolicyProvider, headerPolicyProvider, parseConfig } from './policy.ts';
import type { IntervalParser, PolicyProvider, RangeParser } from './policy.ts';

const HEADER_SECRET = /^[a-z0-9]{16,64}$/;
export const MIN_ADMIN_PASSWORD = 12;
const isOn = (value: string | undefined): boolean =>
    ['true', 'yes', '1', 'on'].includes((value ?? '').trim().toLowerCase());

export interface AdminSettings {
    port: number;
    host: string;
    password: string;
    // the theme of visitors who have not chosen one
    theme: Theme;
    // the language for a browser that asks for none of ours
    language: Locale;
}

export interface Settings {
    port: number;
    host: string;
    warnings: string[];
    // a sentence for the start-up log
    policySource: string;
    // the same, for the admin Status page; never holds HEADER_SECRET
    policyOrigin: PolicyOrigin;
    policyProvider: PolicyProvider;
    admin: AdminSettings | null;
    // where the state database is kept; null keeps everything in memory only
    stateFile: string | null;
    // where notifications go; null when alerts are off
    alerts: AlertSettings | null;
    // where nginx's access log arrives; null when traffic accounting is off
    traffic: TrafficSettings | null;
    // the address the proxy reaches Nginx Pinhole at, for the snippets of the admin pages; null when not given
    proxyUpstream: string | null;
}

export type PolicyOrigin = { kind: 'file'; path: string } | { kind: 'secret-headers' } | { kind: 'legacy-headers' };

type Env = Readonly<Record<string, string | undefined>>;

// Turns environment variables into validated settings. Throws with a message
// meant for the operator when something is missing or unsafe; the app must not
// start in that case.
export const readSettings = (
    env: Env,
    readFile: (path: string) => string,
    parseInterval: IntervalParser,
    parseRange: RangeParser,
    now: Clock = Date.now,
): Settings => {
    const port = parseInt(env['PORT'] ?? '') || 3000;
    const host = env['HOST'] ?? '';
    const warnings: string[] = [];

    const configFile = (env['CONFIG_FILE'] ?? '').trim();
    const headerSecret = (env['HEADER_SECRET'] ?? '').trim();
    const legacyHeaders = isOn(env['LEGACY_HEADERS']);
    const chosen = [configFile, headerSecret, legacyHeaders].filter(Boolean).length;
    if (chosen === 0) {
        throw new Error('No policy source. Set CONFIG_FILE (recommended) or HEADER_SECRET. See the README.');
    }
    if (chosen > 1) {
        throw new Error('Set only one of CONFIG_FILE, HEADER_SECRET and LEGACY_HEADERS.');
    }

    let policySource: string;
    let policyOrigin: PolicyOrigin;
    let policyProvider: PolicyProvider;
    if (configFile) {
        let text: string;
        try {
            text = readFile(configFile);
        } catch (e) {
            throw new Error(`Cannot read CONFIG_FILE "${configFile}": ${e instanceof Error ? e.message : String(e)}`, {
                cause: e,
            });
        }
        const config = parseConfig(text, parseInterval, parseRange);
        policySource = `config file ${configFile} (services: ${[...config.sites.keys()].join(', ')})`;
        policyOrigin = { kind: 'file', path: configFile };
        policyProvider = filePolicyProvider(config.sites);
        warnings.push(...config.warnings, ...expiryWarnings(config.sites, now()));
    } else if (headerSecret) {
        if (!HEADER_SECRET.test(headerSecret)) {
            throw new Error('HEADER_SECRET must be 16 to 64 lowercase letters and digits.');
        }
        policySource = 'request headers named x-nipw-<HEADER_SECRET>-*';
        policyOrigin = { kind: 'secret-headers' };
        policyProvider = headerPolicyProvider(`x-nipw-${headerSecret}-`, parseInterval);
    } else {
        policySource = 'plain x-nipw-* request headers (LEGACY_HEADERS)';
        policyOrigin = { kind: 'legacy-headers' };
        policyProvider = headerPolicyProvider('x-nipw-', parseInterval);
        warnings.push(
            'LEGACY_HEADERS is on: visitors can send x-nipw-* headers themselves unless the proxy clears every one of them. Move to CONFIG_FILE or HEADER_SECRET.',
        );
    }

    return {
        port,
        host,
        warnings,
        policySource,
        policyOrigin,
        policyProvider,
        admin: readAdminSettings(env, port, host),
        stateFile: (env['STATE_FILE'] ?? '').trim() || null,
        alerts: readAlertSettings(env),
        traffic: readTrafficSettings(env, parseRange, host),
        proxyUpstream: (env['PROXY_UPSTREAM'] ?? '').trim() ? parseProxyUpstream(env['PROXY_UPSTREAM'] ?? '') : null,
    };
};

const readAdminSettings = (env: Env, port: number, host: string): AdminSettings | null => {
    const adminPort = (env['ADMIN_PORT'] ?? '').trim();
    const password = env['ADMIN_PASSWORD'] ?? '';
    if (!adminPort && !password) return null;

    // the variable that is wrong is the one named, whichever of the two is set
    if (!adminPort) {
        throw new Error('ADMIN_PASSWORD is set but ADMIN_PORT is not. Set both to enable the admin pages, or neither.');
    }
    const parsedPort = /^\d+$/.test(adminPort) ? Number(adminPort) : NaN;
    if (!(parsedPort >= 1 && parsedPort <= 65535)) {
        throw new Error(
            `ADMIN_PORT "${adminPort}" is not a valid port (1 to 65535). Set both ADMIN_PORT and ADMIN_PASSWORD to enable the admin pages, or neither.`,
        );
    }
    if (parsedPort === port) {
        throw new Error('ADMIN_PORT must differ from PORT.');
    }
    if (password.length < MIN_ADMIN_PASSWORD) {
        throw new Error(
            `ADMIN_PASSWORD must be at least ${MIN_ADMIN_PASSWORD} characters. Set both ADMIN_PORT and ADMIN_PASSWORD to enable the admin pages, or neither.`,
        );
    }
    const theme = (env['ADMIN_THEME'] ?? '').trim().toLowerCase() || 'auto';
    if (!isTheme(theme)) {
        throw new Error(`ADMIN_THEME must be one of ${THEMES.map((t) => t.value).join(', ')}.`);
    }
    // "no" is what Norwegian is often called; the pages have Bokmål
    const wanted = (env['ADMIN_LANGUAGE'] ?? '').trim();
    const language = wanted === '' ? DEFAULT_LOCALE : findLocale(wanted.toLowerCase() === 'no' ? 'nb' : wanted);
    if (language === undefined) {
        throw new Error(`ADMIN_LANGUAGE must be one of ${LOCALES.map((locale) => locale.tag).join(', ')}.`);
    }
    return { port: parsedPort, host: env['ADMIN_HOST'] ?? host, password, theme, language };
};
