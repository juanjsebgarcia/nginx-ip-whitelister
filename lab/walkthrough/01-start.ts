// README steps 1 and 2: the policy file is written, the container is started
// as docker-compose.yaml says, and it comes up healthy.
import { adminGet, statusPage } from '../lib/admin.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { SERVICE_NAMES, containerOf, docker, waitFor } from '../lib/stack.ts';

export default scenario({
    id: '01-start',
    title: 'the policy file is read and the container runs as documented',
    proxies: 'once',
    run: async (t) => {
        await t.step('the admin panel answers and asks for the password', async () => {
            const anonymous = await fetch('http://127.0.0.1:39485/admin/', { redirect: 'manual' });
            expect(anonymous.status === 401, `without a password the admin panel answered ${anonymous.status}`);
            expect((await adminGet('/admin/')).status === 200, 'with the password the admin panel did not answer 200');
        });

        await t.step('every service of the policy file is listed', async () => {
            const page = (await adminGet('/admin/services')).body;
            const missing = SERVICE_NAMES.filter((name) => !page.includes(`/admin/services/${name}"`));
            expect(missing.length === 0, `not on the Services page: ${missing.join(', ')}`);
            expect(
                (await statusPage()).includes('/config/pinhole.json'),
                'the Status page does not name the policy file',
            );
        });

        await t.step('the container is unprivileged, read-only and without capabilities', async () => {
            const inspected = await docker(
                'inspect',
                '--format',
                '{{.Config.User}}|{{.HostConfig.ReadonlyRootfs}}|{{.HostConfig.CapDrop}}|{{.HostConfig.SecurityOpt}}',
                containerOf('nginx-pinhole'),
            );
            t.note(inspected.stdout.trim());
            expect(
                inspected.stdout.trim() === '1000:1000|true|[ALL]|[no-new-privileges]',
                'the container does not run as docker-compose.yaml says',
            );
        });

        await t.step('the built-in health check says healthy', async () => {
            const health = async (): Promise<string> =>
                (
                    await docker('inspect', '--format', '{{.State.Health.Status}}', containerOf('nginx-pinhole'))
                ).stdout.trim();
            // Docker runs the first check 30 seconds after the start
            const healthy = await waitFor(async () => (await health()) === 'healthy', 75, 2000);
            expect(healthy, `docker reports "${await health()}"`);
        });
    },
});
