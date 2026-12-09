// docs/admin-panel.md: the padlock in the header counts the lines of the
// Status page's security checklist that want attention. And the container is
// still healthy after everything the walk-through did to it.
import { padlock, statusPage } from '../lib/admin.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { containerOf, docker, inContainer, waitFor } from '../lib/stack.ts';

export default scenario({
    id: '10-status',
    title: 'the padlock, the security checklist and the health check',
    proxies: 'once',
    run: async (t) => {
        await t.step('the padlock shows as many warnings as the security checklist has', async () => {
            const page = await statusPage();
            const list = /<section class="card" id="security".*?<\/section>/s.exec(page)?.[0] ?? '';
            const lines = [...list.matchAll(/<li class="check-(\w+)">(.*?)<\/li>/gs)].map((line) => ({
                outcome: line[1] ?? '',
                text: (line[2] ?? '')
                    .replace(/<[^>]+>/g, ' ')
                    .replace(/\s+/g, ' ')
                    .trim(),
            }));
            expect(lines.length > 0, 'the Status page has no security checklist');
            for (const line of lines) t.note(`${line.outcome}: ${line.text}`);
            const warnings = lines.filter((line) => line.outcome === 'warn').length;
            const shown = await padlock();
            t.note(`padlock: ${shown}`);
            expect(shown === warnings, `the padlock says ${shown}, the checklist has ${warnings} warnings`);
        });

        await t.step('the container is healthy, and the health check script agrees', async () => {
            const health = async (): Promise<string> =>
                (
                    await docker('inspect', '--format', '{{.State.Health.Status}}', containerOf('nginx-pinhole'))
                ).stdout.trim();
            expect(
                await waitFor(async () => (await health()) === 'healthy', 75, 2000),
                `docker reports "${await health()}"`,
            );
            const byHand = await inContainer('nginx-pinhole', ['/nodejs/bin/node', 'healthcheck.ts']);
            expect(byHand.code === 0, `node healthcheck.ts exited with ${byHand.code}: ${byHand.stderr}`);
        });
    },
});
