// README step 3: the Setup page's text goes into the proxy. `npm run lab:up`
// has already put it there; this checks that the page still offers the same
// text, that it holds no secret, and that each proxy really runs with it.
import { adminGet, httpTopSnippet, snippetsOf } from '../lib/admin.ts';
import { npmHosts, npmToken } from '../lib/provision.ts';
import { expect, scenario } from '../lib/scenario.ts';
import {
    ADMIN_PASSWORD,
    ALL_KEYS,
    KINDS,
    NTFY_TOKEN,
    NTFY_TOPIC,
    hostOf,
    inContainer,
    logsOf,
    serviceOf,
} from '../lib/stack.ts';

// the line of each snippet that names the service
const verifyLine = (service: string): string => `/verify?${service}`;

export default scenario({
    id: '02-setup-snippets',
    title: 'the Setup page’s snippets, pasted into the proxy',
    run: async (t) => {
        const { proxy } = t;

        await t.step('the Setup page offers a snippet for every service, with no secret in it', async () => {
            const page = (await adminGet('/admin/setup')).body;
            for (const secret of [...ALL_KEYS, ADMIN_PASSWORD, NTFY_TOKEN, NTFY_TOPIC, 'lab-only-webhook-token']) {
                expect(!page.includes(secret), `the Setup page shows a secret (${secret.slice(0, 12)}...)`);
            }
            for (const kind of KINDS) {
                const snippet = (await snippetsOf(serviceOf(proxy, kind)))[proxy];
                expect(
                    snippet.includes(verifyLine(serviceOf(proxy, kind))),
                    `no ${verifyLine(serviceOf(proxy, kind))}`,
                );
            }
        });

        if (proxy === 'npm') {
            await t.step('every proxy host holds the snippet in its Advanced tab and is online', async () => {
                const hosts = await npmHosts(await npmToken());
                for (const kind of KINDS) {
                    const host = hosts.find((candidate) => candidate.domain_names.includes(hostOf(proxy, kind)));
                    expect(host !== undefined, `no proxy host for ${hostOf(proxy, kind)}`);
                    expect(
                        host?.advanced_config === (await snippetsOf(serviceOf(proxy, kind))).npm,
                        `the Advanced tab of ${hostOf(proxy, kind)} is not the Setup page's text`,
                    );
                    expect(host?.meta.nginx_online === true, `offline: ${host?.meta.nginx_err ?? ''}`);
                }
            });
            await t.step('http_top.conf is picked up: nginx knows the pinhole_traffic log format', async () => {
                const loaded = await inContainer('npm', ['nginx', '-T']);
                expect(loaded.code === 0, `nginx -T failed: ${loaded.stderr.slice(-300)}`);
                expect(
                    loaded.stdout.includes(await httpTopSnippet()),
                    'the log_format line is not in the loaded configuration',
                );
                expect(
                    loaded.stdout.includes('# configuration file /data/nginx/custom/http_top.conf'),
                    'nginx did not read /data/nginx/custom/http_top.conf',
                );
            });
        } else if (proxy === 'nginx') {
            await t.step('nginx accepts the configuration and runs with the snippet', async () => {
                const tested = await inContainer('nginx', ['nginx', '-c', '/etc/nginx/lab/nginx.conf', '-T']);
                expect(tested.code === 0, `nginx -T failed: ${tested.stderr.slice(-300)}`);
                for (const kind of KINDS) {
                    const { nginx } = await snippetsOf(serviceOf(proxy, kind));
                    const serverPart = nginx.slice(nginx.indexOf('auth_request'));
                    for (const line of serverPart.split('\n').filter((text) => text.trim() !== '')) {
                        expect(tested.stdout.includes(line.trim()), `not in the running configuration: ${line.trim()}`);
                    }
                }
            });
        } else {
            await t.step('Caddy accepts the Caddyfile with the snippet', async () => {
                const tested = await inContainer('caddy', ['caddy', 'validate', '--config', '/etc/caddy/Caddyfile']);
                expect(tested.code === 0, `caddy validate failed: ${tested.stderr.slice(-400)}`);
                const file = (await inContainer('caddy', ['cat', '/etc/caddy/Caddyfile'])).stdout;
                for (const kind of KINDS) {
                    const first = (await snippetsOf(serviceOf(proxy, kind))).caddy.split('\n')[1] ?? '';
                    expect(file.includes(first.trim()), `not in the Caddyfile: ${first.trim()}`);
                }
            });
            await t.step(
                'Caddy has nothing to say against the snippet',
                async () => {
                    const warnings = (await logsOf('caddy'))
                        .split('\n')
                        .filter((line) => line.includes('"level":"warn"') && line.includes('header_up'));
                    const first = /"msg":"([^"]*)"/.exec(warnings[0] ?? '')?.[1];
                    if (first !== undefined) t.note(`Caddy warns, once per site: ${first}`);
                    expect(warnings.length === 0, 'Caddy warns about a line of the documented block');
                },
                { finding: 'C1' },
            );
        }
    },
});
