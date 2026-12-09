// Nginx Pinhole's admin panel, used as a person would use it: pages are read
// and forms are posted, over the port the lab publishes on 127.0.0.1. Nothing
// here reaches into the app: what the pages say is what the lab knows.
import { ADMIN_PASSWORD, ADMIN_URL, RECEIVER_URL } from './stack.ts';

const AUTH = `Basic ${Buffer.from(`admin:${ADMIN_PASSWORD}`).toString('base64')}`;

export interface Page {
    status: number;
    body: string;
    location: string | null;
    headers: Headers;
}

const call = async (path: string, init: RequestInit = {}): Promise<Page> => {
    const response = await fetch(`${ADMIN_URL}${path}`, {
        redirect: 'manual',
        ...init,
        headers: { Authorization: AUTH, 'Accept-Language': 'en-GB', ...(init.headers as Record<string, string>) },
    });
    return {
        status: response.status,
        body: await response.text(),
        location: response.headers.get('location'),
        headers: response.headers,
    };
};

export const adminGet = (path: string): Promise<Page> => call(path);

// The token every admin form carries.
export const csrfToken = async (): Promise<string> => {
    const token = /name="token" value="([\w-]+)"/.exec((await adminGet('/admin/invites')).body)?.[1];
    if (!token) throw new Error('the admin pages have no form token');
    return token;
};

export const adminPost = async (path: string, fields: Record<string, string>): Promise<Page> =>
    call(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ token: await csrfToken(), ...fields }).toString(),
    });

const unescape = (html: string): string =>
    html
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>')
        .replaceAll('&quot;', '"')
        .replaceAll('&#39;', "'")
        .replaceAll('&#x27;', "'")
        .replaceAll('&amp;', '&');

// The text of the element with that id, as a browser would copy it.
const codeOf = (page: string, id: string): string | undefined => {
    const found = new RegExp(`<code id="${id}"[^>]*>([^<]*)</code>`).exec(page)?.[1];
    return found === undefined ? undefined : unescape(found);
};

// ---- the Setup page ----

export interface Snippets {
    npm: string;
    nginx: string;
    caddy: string;
}

// What the Setup page offers to copy for one service.
export const snippetsOf = async (service: string): Promise<Snippets> => {
    const page = (await adminGet('/admin/setup')).body;
    const [npm, nginx, caddy] = ['npm', 'nginx', 'caddy'].map((kind) => codeOf(page, `snippet-${kind}-${service}`));
    if (npm === undefined || nginx === undefined || caddy === undefined) {
        throw new Error(`the Setup page shows no snippets for ${service}`);
    }
    return { npm, nginx, caddy };
};

// The one http-level line Nginx Proxy Manager needs for traffic accounting.
export const httpTopSnippet = async (): Promise<string> => {
    const found = codeOf((await adminGet('/admin/setup')).body, 'snippet-npm-http');
    if (found === undefined) throw new Error('the Setup page shows no http_top.conf line');
    return found;
};

// One service's section of the Setup page.
export const setupSection = async (service: string): Promise<string> => {
    const page = (await adminGet(`/admin/setup?service=${service}`)).body;
    const start = page.indexOf(`id="setup-${service}"`);
    if (start < 0) throw new Error(`the Setup page has no section for ${service}`);
    const next = page.indexOf('<details class="fold card setup"', start);
    return page.slice(start, next < 0 ? undefined : next);
};

// Presses "Check setup" and returns the link the page then shows.
export const startCheck = async (service: string): Promise<string> => {
    const started = await adminPost('/admin/setup-check', { site: service });
    if (started.status !== 303) throw new Error(`Check setup answered ${started.status}: ${started.body}`);
    const link = codeOf(await setupSection(service), `probe-link-${service}`);
    if (link === undefined) throw new Error('the Setup page shows no link after Check setup');
    return link;
};

export interface CheckResult {
    // 'waiting' until the link has been opened, then 'seen'
    state: string;
    // check id to pass, warn, fail, info or wait
    checks: Record<string, string>;
    // the words of every row that warns, fails or still waits (notes are not problems)
    problems: string[];
}

export const checkResult = async (service: string): Promise<CheckResult> => {
    const section = await setupSection(service);
    const rows = [...section.matchAll(/<li class="check ck-(\w+)" data-check="([\w-]+)">(.*?)<\/li>/gs)].map((row) => ({
        state: row[1] ?? '',
        id: row[2] ?? '',
        text: unescape((row[3] ?? '').replace(/<[^>]+>/g, ' ')),
    }));
    return {
        state: /data-probe="(\w+)"/.exec(section)?.[1] ?? 'none',
        checks: Object.fromEntries(rows.map((row) => [row.id, row.state])),
        problems: rows
            .filter((row) => row.state === 'warn' || row.state === 'fail' || row.state === 'wait')
            .map((row) => `${row.id} (${row.state}): ${row.text.replace(/\s+/g, ' ').trim()}`),
    };
};

// The badges a service shows on the Setup page: proxy-ok, proxy-never, traffic-ok, ...
export const setupStates = async (service: string): Promise<string[]> =>
    [...(await setupSection(service)).matchAll(/data-state="([\w-]+)"/g)].map((match) => match[1] ?? '');

// ---- invites ----

export interface InviteTimes {
    redeem?: string;
    access?: string;
    idle?: string;
    // a custom time: [amount, unit], for example ['10', 'm']
    redeemCustom?: [string, string];
    accessCustom?: [string, string];
    idleCustom?: [string, string];
}

export interface Invite {
    link: string;
    token: string;
    id: string;
}

const linkOn = (page: Page, what: string): { link: string; token: string } => {
    const link = codeOf(page.body, 'invite-link');
    const token = /\?([\w-]{43})$/.exec(link ?? '')?.[1];
    if (link === undefined || token === undefined) {
        throw new Error(`${what} showed no link (status ${page.status}): ${page.body.slice(0, 300)}`);
    }
    return { link, token };
};

// The ids of every invite on the Invites page. The page shows every service's
// invites at once (the ?service= query only chooses which section opens), so a
// scenario tells its own invites apart by id, not by position or label.
export const allInviteIds = async (): Promise<string[]> => {
    const page = (await adminGet('/admin/invites')).body;
    return [...page.matchAll(/<tr id="[^"]*" data-invite="([\w-]+)">/g)].map((row) => row[1] ?? '');
};

export const createInvite = async (service: string, label: string, times: InviteTimes = {}): Promise<Invite> => {
    const custom = (field: string, value: [string, string] | undefined): Record<string, string> =>
        value === undefined ? {} : { [field]: 'custom', [`${field}_amount`]: value[0], [`${field}_unit`]: value[1] };
    // find the new invite by the id that was not there before, so accumulated invites with the same label do not confuse it
    const before = new Set(await allInviteIds());
    const created = await adminPost('/admin/invites/create', {
        site: service,
        label,
        redeem: times.redeem ?? '1h',
        access: times.access ?? '4h',
        idle: times.idle ?? 'default',
        ...custom('redeem', times.redeemCustom),
        ...custom('access', times.accessCustom),
        ...custom('idle', times.idleCustom),
    });
    const id = (await allInviteIds()).find((candidate) => !before.has(candidate));
    if (id === undefined) {
        throw new Error(`creating the invite "${label}" added none: ${created.status} ${created.body.slice(0, 200)}`);
    }
    return { ...linkOn(created, 'Create invite'), id };
};

// "New link": the same invite, a fresh link; the old one stops working.
export const relinkInvite = async (id: string): Promise<{ link: string; token: string }> =>
    linkOn(await adminPost('/admin/invites/relink', { invite: id }), 'New link');

export const revokeInvite = (id: string): Promise<Page> => adminPost('/admin/invites/revoke', { id });

// The ids of every live (pending or active) invite across all services: the
// ones that count towards the live-invite limit. A live invite's row carries a
// pending or active status badge (and the revoke button).
export const liveInviteIds = async (): Promise<string[]> => {
    const page = (await adminGet('/admin/invites')).body;
    return [...page.matchAll(/<tr id="[^"]*" data-invite="([\w-]+)">(.*?)<\/tr>/gs)]
        .filter((row) => /class="badge st-(pending|active)"/.test(row[2] ?? ''))
        .map((row) => row[1] ?? '');
};

// Revokes every live invite, so a scenario that makes its own can be run again
// on the same lab without meeting the live-invite limit. Revoked invites stay
// listed (the product keeps them for a week) but no longer count.
export const forgetLiveInvites = async (): Promise<void> => {
    for (const id of await liveInviteIds()) await revokeInvite(id);
};

// The row of one invite on the Invites page, tags removed.
export const inviteRow = async (service: string, id: string): Promise<string> => {
    const page = (await adminGet(`/admin/invites?service=${service}`)).body;
    const row = new RegExp(`<tr id="[^"]*" data-invite="${id}">(.*?)</tr>`, 's').exec(page)?.[1] ?? '';
    return unescape(row.replace(/<form.*?<\/form>/gs, '').replace(/<[^>]+>/g, ' '))
        .replace(/\s+/g, ' ')
        .trim();
};

// ---- services and their visitors ----

export const servicePage = async (service: string): Promise<string> =>
    (await adminGet(`/admin/services/${service}`)).body;

// The addresses a service's page lists as admitted.
export const admittedOn = async (service: string): Promise<string[]> => [
    ...new Set(
        [...(await servicePage(service)).matchAll(new RegExp(`data-live="v\\|${service}\\|([^|"]+)\\|`, 'g'))].map(
            (match) => match[1] ?? '',
        ),
    ),
];

const UNITS: Readonly<Record<string, number>> = { B: 1, kB: 1e3, MB: 1e6, GB: 1e9 };

// The data a service's page shows for one visitor: bytes down and up, 0 when nothing is shown.
export const visitorTraffic = async (service: string, ip: string): Promise<{ down: number; up: number }> => {
    const page = await servicePage(service);
    const amount = (field: string): number => {
        const found = new RegExp(
            `data-live="v\\|${service}\\|${ip.replaceAll('.', '\\.')}\\|${field}">([\\d.]+) (B|kB|MB|GB)<`,
        ).exec(page);
        return found ? Number(found[1]) * (UNITS[found[2] ?? ''] ?? Number.NaN) : 0;
    };
    return { down: amount('data'), up: amount('data-up') };
};

// The "By key" figures a service's page shows for one key label.
export const keyTraffic = async (service: string, label: string): Promise<{ down: number; up: number }> => {
    const page = await servicePage(service);
    const amount = (cls: string): number => {
        const found = new RegExp(
            `class="who-name" title="${label}">${label}</span>[^]*?class="${cls}">([\\d.]+) (B|kB|MB|GB)<`,
        ).exec(page);
        return found ? Number(found[1]) * (UNITS[found[2] ?? ''] ?? Number.NaN) : 0;
    };
    return { down: amount('barvalue'), up: amount('barvalue up') };
};

// "Kick" for everyone on a service: how the scenarios leave it as they found it.
export const kickAll = (service: string): Promise<Page> =>
    adminPost('/admin/delete', { site: service, ip: 'all', next: '/admin/' });

// ---- status ----

// The number on the header's padlock: lines of the security checklist that want attention.
export const padlock = async (): Promise<number> => {
    const found = /data-lock="(\d+)"/.exec((await adminGet('/admin/')).body)?.[1];
    if (found === undefined) throw new Error('the admin pages show no padlock');
    return Number(found);
};

export const statusPage = async (): Promise<string> => (await adminGet('/admin/status')).body;

// What the Status page says the state database remembers of the admin's choices.
export const preferences = async (): Promise<Record<string, string>> =>
    Object.fromEntries(
        [...(await statusPage()).matchAll(/<span data-preference="(\w+)">([^<]*)<\/span>/g)].map((match) => [
            match[1] ?? '',
            unescape(match[2] ?? ''),
        ]),
    );

export const setTheme = (theme: string): Promise<Page> => adminPost('/admin/theme', { theme, next: '/admin/' });

// ---- what the alert receiver got ----

export interface NtfyMessage {
    topic: string;
    title?: string;
    priority?: string;
    tags?: string;
    authorization?: string;
    body: string;
}
export interface Alerts {
    webhook: Record<string, unknown>[];
    ntfy: NtfyMessage[];
}

export const alerts = async (): Promise<Alerts> => (await (await fetch(`${RECEIVER_URL}/received`)).json()) as Alerts;

export const forgetAlerts = async (): Promise<void> => {
    await fetch(`${RECEIVER_URL}/received`, { method: 'DELETE' });
};
