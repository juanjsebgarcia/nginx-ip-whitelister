import type { IncomingMessage } from 'node:http';
import type { IPRange } from './cidr.ts';

// A "policy" is the set of rules a /verify request is judged by. It can come
// from a config file (one policy per whitelist name) or from request headers
// set by the reverse proxy. Both sources produce the same object shape.
// One access key. The label (config file only) says who it was given to; it is
// shown on the admin page and in logs, and never takes part in any comparison.
export interface AccessKey {
    key: string;
    label?: string;
}

export interface Policy {
    accessKeys: AccessKey[];
    keyIsolation: boolean;
    totpSecrets: string[];
    goodCountries: string[];
    badCountries: string[];
    excludeRanges: string[];
    // a proxy still sending the removed netmask-allow/-deny headers; such requests are refused
    anyLegacyNetmasks: boolean;
    // milliseconds; null means the default
    fixedTimeout: number | null;
    slidingTimeout: number | null;
}

// How long a whitelisted IP stays in when the policy does not say: two hours
// from the first login, five minutes from the last request.
export const DEFAULT_FIXED_TIMEOUT = 2 * 60 * 60 * 1000;
export const DEFAULT_SLIDING_TIMEOUT = 5 * 60 * 1000;

// Returns the policy for a whitelist name ('' is the default whitelist), or
// null when there is none, which makes the request fail.
//
// `secrets` lists every key and TOTP secret the provider knows without seeing
// a request, longest first. The app hides all of them in every log line, so a
// visitor who tries a key of another site does not get it logged. It is
// required here so that a new kind of provider cannot forget to say what it
// knows; a provider that learns its secrets from each request (headers) says [].
export type PolicyProvider = ((req: IncomingMessage, siteName: string) => Policy | null) & {
    readonly secrets: readonly string[];
};

// What must never be logged for this policy: its keys and its TOTP secrets.
export const secretsOf = (policy: Policy): string[] => [
    ...policy.accessKeys.map(({ key }) => key),
    ...policy.totpSecrets,
];

// Distinct, non-empty, longest first: when one secret contains another,
// hiding the shorter one first would leave the rest of the longer one visible.
export const sortedSecrets = (secrets: Iterable<string>): string[] =>
    [...new Set(secrets)].filter((secret) => secret !== '').sort((a, b) => b.length - a.length);

// Turns "30m" and the like into milliseconds, or null if it does not parse.
export type IntervalParser = (text: string) => number | null;
export type RangeParser = (notation: string) => IPRange;

export interface ParsedConfig {
    sites: Map<string, Policy>;
    warnings: string[];
}

const SITE_NAME = /^[a-zA-Z0-9]+$/;
const DEFAULT_SITE = 'default';
const KNOWN_FIELDS = [
    'keys',
    'keyIsolation',
    'totp',
    'geoAllow',
    'geoDeny',
    'ipExclude',
    'fixedTimeout',
    'slidingTimeout',
];
const MAX_LABEL_LENGTH = 64;
// control, format (zero-width, bidi) and line/paragraph separator characters
const NON_PRINTABLE = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
const BASE32 = /^[A-Z2-7]+=*$/i;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === 'object' && !Array.isArray(value);

const isEmptyPolicy = (policy: Policy): boolean =>
    policy.accessKeys.length === 0 &&
    policy.totpSecrets.length === 0 &&
    policy.goodCountries.length === 0 &&
    policy.badCountries.length === 0 &&
    policy.excludeRanges.length === 0;

const stringList = (site: string, field: string, value: unknown): string[] => {
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.some((item) => typeof item !== 'string' || item.trim() === '')) {
        throw new Error(`site "${site}": "${field}" must be a list of non-empty strings`);
    }
    return value as string[];
};

// "keys" holds plain strings and {"label": "...", "key": "..."} objects, mixed.
const accessKeyList = (site: string, value: unknown): AccessKey[] => {
    if (value === undefined) return [];
    const bad = () =>
        new Error(`site "${site}": "keys" must be a list of non-empty strings or {"label", "key"} objects`);
    if (!Array.isArray(value)) throw bad();
    const keys: AccessKey[] = [];
    const seenLabels = new Set<string>();
    for (const item of value as unknown[]) {
        if (typeof item === 'string') {
            if (item.trim() === '') throw bad();
            keys.push({ key: item });
            continue;
        }
        if (!isRecord(item)) throw bad();
        for (const field of Object.keys(item)) {
            if (field !== 'label' && field !== 'key')
                throw new Error(`site "${site}": unknown setting "${field}" in a key`);
        }
        const { label, key } = item;
        if (typeof key !== 'string' || key.trim() === '') throw bad();
        if (typeof label !== 'string' || label.trim() === '') {
            throw new Error(`site "${site}": a key's "label" must be a non-empty string`);
        }
        const trimmed = label.trim();
        if (Array.from(trimmed).length > MAX_LABEL_LENGTH) {
            throw new Error(`site "${site}": a key's "label" is longer than ${MAX_LABEL_LENGTH} characters`);
        }
        if (NON_PRINTABLE.test(trimmed)) {
            throw new Error(`site "${site}": a key's "label" contains a control or invisible character`);
        }
        const folded = trimmed.toLowerCase();
        if (seenLabels.has(folded)) throw new Error(`site "${site}": the label "${trimmed}" is used twice`);
        seenLabels.add(folded);
        keys.push({ key, label: trimmed });
    }
    return keys;
};

const interval = (site: string, field: string, value: unknown, parseInterval: IntervalParser): number | null => {
    if (value === undefined) return null;
    const parsed = typeof value === 'string' ? parseInterval(value) : null;
    if (!parsed) throw new Error(`site "${site}": "${field}" must look like "30m", "2h" or "1d"`);
    return parsed;
};

export const parseSite = (
    site: string,
    raw: unknown,
    parseInterval: IntervalParser,
    parseRange: RangeParser,
): Policy => {
    if (!isRecord(raw)) {
        throw new Error(`site "${site}" must be an object`);
    }
    for (const field of Object.keys(raw)) {
        if (!KNOWN_FIELDS.includes(field)) throw new Error(`site "${site}": unknown setting "${field}"`);
    }
    if (raw['keyIsolation'] !== undefined && typeof raw['keyIsolation'] !== 'boolean') {
        throw new Error(`site "${site}": "keyIsolation" must be true or false`);
    }

    const policy: Policy = {
        accessKeys: accessKeyList(site, raw['keys']),
        keyIsolation: raw['keyIsolation'] !== false,
        totpSecrets: stringList(site, 'totp', raw['totp']),
        goodCountries: stringList(site, 'geoAllow', raw['geoAllow']).map((code) => code.trim().toUpperCase()),
        badCountries: stringList(site, 'geoDeny', raw['geoDeny']).map((code) => code.trim().toUpperCase()),
        excludeRanges: stringList(site, 'ipExclude', raw['ipExclude']).map((range) => range.trim()),
        anyLegacyNetmasks: false,
        fixedTimeout: interval(site, 'fixedTimeout', raw['fixedTimeout'], parseInterval),
        slidingTimeout: interval(site, 'slidingTimeout', raw['slidingTimeout'], parseInterval),
    };

    for (const { key, label } of policy.accessKeys) {
        if (label !== undefined && policy.accessKeys.some((other) => other.key === label)) {
            throw new Error(`site "${site}": a label may not be the same as an access key`);
        }
        if (key.includes(':')) {
            throw new Error(`site "${site}": keys cannot contain ":" (it separates the key from the TOTP code)`);
        }
        if (key.toLowerCase() === 'logout') {
            throw new Error(`site "${site}": "logout" is reserved and cannot be a key`);
        }
    }
    for (const secret of policy.totpSecrets) {
        if (!BASE32.test(secret)) throw new Error(`site "${site}": a "totp" secret is not valid base32`);
    }
    for (const code of [...policy.goodCountries, ...policy.badCountries]) {
        if (!/^[A-Z]{2}$/.test(code)) throw new Error(`site "${site}": "${code}" is not a two-letter country code`);
    }
    for (const range of policy.excludeRanges) {
        try {
            parseRange(range);
        } catch {
            throw new Error(`site "${site}": "${range}" is not an IP address or CIDR range`);
        }
    }
    if (isEmptyPolicy(policy)) {
        throw new Error(
            `site "${site}" has no rules at all; give it at least one of keys, totp, geoAllow, geoDeny or ipExclude`,
        );
    }
    return policy;
};

// Throws on any mistake so that a bad config file stops the app instead of
// weakening it.
export const parseConfig = (text: string, parseInterval: IntervalParser, parseRange: RangeParser): ParsedConfig => {
    let config: unknown;
    try {
        config = JSON.parse(text);
    } catch (e) {
        throw new Error(`config file is not valid JSON: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
    }
    if (!isRecord(config) || !isRecord(config['sites'])) {
        throw new Error('config file must be an object with a "sites" object inside');
    }
    for (const field of Object.keys(config)) {
        if (field !== 'sites') throw new Error(`config file: unknown top-level setting "${field}"`);
    }

    const sites = new Map<string, Policy>();
    const warnings: string[] = [];
    for (const [name, raw] of Object.entries(config['sites'])) {
        if (!SITE_NAME.test(name)) throw new Error(`site name "${name}" may only contain letters and digits`);
        const policy = parseSite(name, raw, parseInterval, parseRange);
        if (policy.accessKeys.length === 0) {
            warnings.push(`Site "${name}" has no keys: every visitor who passes its other rules is let in.`);
        }
        if (policy.accessKeys.some(({ key }) => key.length < 16)) {
            warnings.push(`Site "${name}" has a key shorter than 16 characters.`);
        }
        sites.set(name, policy);
    }
    if (sites.size === 0) throw new Error('config file defines no sites');
    return { sites, warnings };
};

// Policy from the config file: `/verify` uses the site called "default",
// `/verify?name` uses the site called "name". Unknown names get no policy.
export const filePolicyProvider = (sites: ReadonlyMap<string, Policy>): PolicyProvider =>
    Object.assign((_req: IncomingMessage, siteName: string) => sites.get(siteName || DEFAULT_SITE) ?? null, {
        // every site's secrets, built once at startup
        secrets: sortedSecrets([...sites.values()].flatMap(secretsOf)),
    });

// Policy from request headers named `<prefix>key`, `<prefix>totp` and so on.
// With a secret in the prefix a visitor cannot guess the names, so cannot
// supply policy of their own.
export const headerPolicyProvider = (prefix: string, parseInterval: IntervalParser): PolicyProvider => {
    const provider = (req: IncomingMessage): Policy | null => {
        const getHeaders = (name: string): string[] => req.headersDistinct[prefix + name] ?? [];
        const policy: Policy = {
            accessKeys: getHeaders('key').map((key) => ({ key })),
            keyIsolation: (getHeaders('key-isolation')[0] ?? '').toLowerCase() !== 'disabled',
            totpSecrets: getHeaders('totp'),
            goodCountries: getHeaders('geoip-allow').map((code) => code.trim().toUpperCase()),
            badCountries: getHeaders('geoip-deny').map((code) => code.trim().toUpperCase()),
            // a blank value is how a proxy config explicitly clears this header
            excludeRanges: getHeaders('ip-exclude')
                .map((range) => range.trim())
                .filter((range) => range !== ''),
            anyLegacyNetmasks: getHeaders('netmask-allow').length > 0 || getHeaders('netmask-deny').length > 0,
            fixedTimeout: parseInterval(getHeaders('fixed-timeout')[0] ?? ''),
            slidingTimeout: parseInterval(getHeaders('sliding-timeout')[0] ?? ''),
        };
        // No policy headers at all means the proxy config is wrong (for example
        // still using the old header names). Approving would let everyone in.
        if (isEmptyPolicy(policy) && !policy.anyLegacyNetmasks) return null;
        return policy;
    };
    // The keys arrive with each request, for whichever site the proxy is asking
    // about, so nothing is known in advance. The request's own keys are hidden
    // by the verify handler once they are read.
    return Object.assign(provider, { secrets: [] });
};
