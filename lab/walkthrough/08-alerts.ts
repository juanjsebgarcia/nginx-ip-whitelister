// docs/alerts.md against a live receiver: a login and a logout arrive at the
// webhook and at ntfy, with the key's label and never the key.
import { adminPost, alerts, forgetAlerts } from '../lib/admin.ts';
import { visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { ADDRESS, NTFY_TOKEN, NTFY_TOPIC, keyOf, serviceOf, sleep, waitFor } from '../lib/stack.ts';

export default scenario({
    id: '08-alerts',
    title: 'alerts arrive at the webhook and at ntfy',
    run: async (t) => {
        const { proxy } = t;
        const service = serviceOf(proxy);
        const key = keyOf(proxy, 'Me');
        await forgetAlerts();

        await t.step('a login sends one webhook with the label and the address', async () => {
            expect((await visit('phone', { proxy, path: `/?${key}` })).status === 200, 'the key did not work');
            const logins = (all: Awaited<ReturnType<typeof alerts>>) =>
                all.webhook.filter((alert) => alert['event'] === 'login' && alert['site'] === service);
            await waitFor(async () => logins(await alerts()).length > 0, 10);
            const found = logins(await alerts());
            expect(found.length === 1, `expected one login webhook, got ${found.length}`);
            t.note(JSON.stringify(found[0]));
            expect(found[0]?.['label'] === 'Me' && found[0]['ip'] === ADDRESS.guest, 'label or address is wrong');
        });

        await t.step('the same login reaches ntfy on the topic, with the access token', async () => {
            const all = await alerts();
            const push = all.ntfy.find(
                (message) => message.body.includes(service) || (message.title ?? '').includes(service),
            );
            expect(push !== undefined, `no ntfy message names ${service}: ${JSON.stringify(all.ntfy)}`);
            t.note(`${push?.title ?? ''} / ${push?.body ?? ''} / priority ${push?.priority ?? ''}`);
            expect(push?.topic === NTFY_TOPIC, `published to "${push?.topic ?? ''}"`);
            expect(push?.authorization === `Bearer ${NTFY_TOKEN}`, 'the Authorization header is not "Bearer <token>"');
            expect((push?.title ?? '').startsWith('Nginx Pinhole'), 'the title does not start with Nginx Pinhole');
        });

        await t.step('?LOGOUT sends a logout alert', async () => {
            await visit('phone', { proxy, path: '/?LOGOUT' });
            const found = async (): Promise<boolean> =>
                (await alerts()).webhook.some((alert) => alert['event'] === 'logout' && alert['site'] === service);
            expect(await waitFor(found, 10), 'no logout webhook');
        });

        await t.step('"Send test alert" on the Status page delivers a test event to each destination', async () => {
            for (const destination of ['webhook', 'ntfy']) {
                // one test per destination per 10 seconds: a second press says so and sends nothing
                let sent = await adminPost('/admin/status/test-alert', { destination });
                if (sent.location?.includes('limited=')) {
                    await sleep(10_500);
                    sent = await adminPost('/admin/status/test-alert', { destination });
                }
                expect(sent.status === 303, `the ${destination} button answered ${sent.status}: ${sent.body}`);
                expect(sent.location?.includes(`tested=${destination}`) === true, `it led to ${sent.location ?? ''}`);
            }
            const found = async (): Promise<boolean> => {
                const all = await alerts();
                return (
                    all.webhook.some((alert) => alert['event'] === 'test') &&
                    all.ntfy.some((message) => /test/i.test(message.title ?? ''))
                );
            };
            expect(await waitFor(found, 10), `no test alert at both: ${JSON.stringify(await alerts())}`);
        });

        await t.step('no alert holds a key', async () => {
            expect(!JSON.stringify(await alerts()).includes(key), 'the key is in an alert');
        });
    },
});
