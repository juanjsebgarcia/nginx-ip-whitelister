// The admin panel's own surface, reached on the port the lab publishes (as a
// home user would reach it behind their proxy). Not a stranger attack through
// the three proxies — it runs once. It checks that state-changing routes need
// a POST carrying the per-process token (so another web page cannot drive
// them), that the redirect target cannot be pointed off the admin pages, that
// a label a guest's invite carries is escaped where it is shown, that the Host
// header does not steer the panel's own links, and that the sign-in gives a
// bare challenge. A full lockout (ten failures in ten minutes) is deliberately
// not tripped: it would also turn away the correct password for ten minutes
// and so poison every later scenario on this shared lab (see BATTLE_REPORT.md).
import { csrfToken, createInvite, forgetLiveInvites, revokeInvite } from '../lib/admin.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { ADMIN_PASSWORD, ADMIN_URL } from '../lib/stack.ts';

const AUTH = `Basic ${Buffer.from(`admin:${ADMIN_PASSWORD}`).toString('base64')}`;

const api = (path: string, init: RequestInit = {}): Promise<Response> =>
    fetch(`${ADMIN_URL}${path}`, {
        redirect: 'manual',
        ...init,
        headers: { Authorization: AUTH, 'Accept-Language': 'en-GB', ...(init.headers as Record<string, string>) },
    });

const form = (fields: Record<string, string>): RequestInit => ({
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields).toString(),
});

export default scenario({
    id: 'admin-surface',
    title: 'the admin panel: CSRF, redirect target, output escaping, Host header and sign-in',
    proxies: 'once',
    run: async (t) => {
        await t.step('a state change needs a POST with the per-process token (CSRF)', async () => {
            const asGet = await api('/admin/delete?site=medianpm&ip=all');
            t.note(`GET /admin/delete -> ${asGet.status}`);
            expect(asGet.status === 405, `a GET changed state or was not refused: ${asGet.status}`);

            const noToken = await api('/admin/delete', form({ site: 'medianpm', ip: 'all', next: '/admin/' }));
            t.note(`POST without a token -> ${noToken.status}`);
            expect(noToken.status === 403, `a tokenless POST was accepted: ${noToken.status}`);

            const wrongToken = await api(
                '/admin/delete',
                form({ token: 'not-the-token', site: 'medianpm', ip: 'all', next: '/admin/' }),
            );
            t.note(`POST with a wrong token -> ${wrongToken.status}`);
            expect(wrongToken.status === 403, `a wrong-token POST was accepted: ${wrongToken.status}`);
        });

        await t.step('the redirect target after a change cannot be pointed off the admin pages', async () => {
            const token = await csrfToken();
            const offsite = [
                'https://evil.example/',
                '//evil.example/',
                'https:evil.example',
                '/\t/evil.example',
                'javascript:alert(1)',
                'http://evil.example/admin/',
            ];
            for (const next of offsite) {
                const res = await api('/admin/theme', form({ token, theme: 'auto', next }));
                const location = res.headers.get('location') ?? '';
                t.note(`next=${JSON.stringify(next)} -> ${res.status} Location: ${location}`);
                expect(res.status === 303, `theme change answered ${res.status}`);
                expect(
                    location.startsWith('/admin') && !location.toLowerCase().includes('evil.example'),
                    `the redirect was steered off-site: ${location}`,
                );
            }
        });

        await t.step('the choice cookie is HttpOnly and SameSite=Strict', async () => {
            const token = await csrfToken();
            const res = await api('/admin/theme', form({ token, theme: 'auto', next: '/admin/' }));
            const cookie = res.headers.get('set-cookie') ?? '';
            t.note(`Set-Cookie: ${cookie}`);
            expect(/httponly/i.test(cookie), 'the choice cookie is not HttpOnly');
            expect(/samesite=strict/i.test(cookie), 'the choice cookie is not SameSite=Strict');
        });

        await t.step('a label carrying HTML is escaped where the panel shows it', async () => {
            await forgetLiveInvites();
            const payload = '<img src=x onerror="alert(1)">';
            const invite = await createInvite('medianpm', payload, { redeem: '1h', access: '4h' });
            const page = await (await api('/admin/invites?service=medianpm')).text();
            const hasRaw = page.includes('<img src=x onerror');
            const hasEscaped = page.includes('&lt;img src=x onerror');
            t.note(`raw payload present: ${hasRaw}; escaped present: ${hasEscaped}`);
            expect(!hasRaw, 'the HTML label was written into the page unescaped');
            expect(hasEscaped, 'the label did not appear escaped (the step may be looking in the wrong place)');
            await revokeInvite(invite.id);
        });

        await t.step('the Host and X-Forwarded-Host headers do not steer the panel’s links', async () => {
            const res = await api('/admin/', { headers: { Host: 'evil.example', 'X-Forwarded-Host': 'evil.example' } });
            const body = await res.text();
            t.note(`/admin/ with a forged Host -> ${res.status}`);
            expect(res.status === 200, `the panel answered ${res.status}`);
            expect(!body.toLowerCase().includes('evil.example'), 'the forged Host was reflected into the page');
        });

        await t.step('the sign-in challenges without creds and fails closed on a wrong password', async () => {
            const anon = await fetch(`${ADMIN_URL}/admin/`, { redirect: 'manual' });
            t.note(`no credentials -> ${anon.status}; WWW-Authenticate: ${anon.headers.get('www-authenticate')}`);
            expect(anon.status === 401, `an unauthenticated request got ${anon.status}`);
            expect((anon.headers.get('www-authenticate') ?? '').toLowerCase().includes('basic'), 'no Basic challenge');
            expect((anon.headers.get('cache-control') ?? '').includes('no-store'), 'the challenge is cacheable');
            // a few wrong passwords (kept well under the ten that would lock the
            // panel for ten minutes): each is refused the same bare way
            for (let n = 0; n < 3; n++) {
                const bad = `Basic ${Buffer.from(`admin:wrong-password-${n}`).toString('base64')}`;
                const res = await fetch(`${ADMIN_URL}/admin/`, { redirect: 'manual', headers: { Authorization: bad } });
                expect(res.status === 401, `a wrong password got ${res.status}, not 401`);
                expect(!(await res.text()).includes('<'), 'the failure page leaked panel markup');
            }
        });
    },
});
