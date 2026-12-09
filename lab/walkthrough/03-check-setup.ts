// README step 4: "Check setup". The link is opened from outside the home
// network, the visitor gets a 403, and the Setup page then shows a checklist
// that passes.
import { checkResult, startCheck } from '../lib/admin.ts';
import { leaked, visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { hostOf, serviceOf } from '../lib/stack.ts';

export default scenario({
    id: '03-check-setup',
    title: 'Check setup, opened from outside',
    run: async (t) => {
        const service = serviceOf(t.proxy);
        for (const device of ['outsider', 'phone'] as const) {
            let link = '';
            await t.step(`Check setup shows a complete https link (to open on the ${device})`, async () => {
                link = await startCheck(service);
                expect(
                    link.startsWith(`https://${hostOf(t.proxy)}/?pinhole-probe=`),
                    `the link is not on the service's public address: ${link.slice(0, 60)}`,
                );
                expect((await checkResult(service)).state === 'waiting', 'the check is not waiting for the link');
            });
            await t.step(`the ${device} opens the link and gets 403: the link lets nobody in`, async () => {
                const seen = await visit(device, {
                    proxy: t.proxy,
                    path: new URL(link).pathname + new URL(link).search,
                });
                expect(seen.status === 403, `expected 403, got ${seen.status} ${seen.error ?? ''}`);
                expect(!leaked(seen), 'the service answered the check link');
            });
            await t.step(`the checklist passes for the request from the ${device}`, async () => {
                const result = await checkResult(service);
                t.note(
                    Object.entries(result.checks)
                        .map(([id, state]) => `${id}=${state}`)
                        .join(' '),
                );
                expect(result.state === 'seen', `the check is "${result.state}", not seen`);
                expect(result.problems.length === 0, `not passed:\n${result.problems.join('\n')}`);
            });
        }
    },
});
