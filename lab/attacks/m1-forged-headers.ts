// M1 and the upstream project's header issues, through real proxies: what
// reaches Nginx Pinhole when a visitor sends the headers the proxy is supposed
// to make itself (X-Forwarded-For once or twice, X-Original-URI, policy
// headers), in every spelling a proxy might let through.
//
// Nginx Pinhole's own Check setup is the witness: its link records what the
// proxy sent, and the Setup page then says whether X-Forwarded-For was one
// valid address.
import { admittedOn, checkResult, startCheck } from '../lib/admin.ts';
import { expectRawRefused, expectRefused, request } from '../lib/attack.ts';
import { raw, visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { ADDRESS, keyOf, serviceOf, spareAddress } from '../lib/stack.ts';

export default scenario({
    id: 'm1-forged-headers',
    title: 'M1: forged and doubled X-Forwarded-For, X-Original-URI and policy headers',
    run: async (t) => {
        const { proxy } = t;
        const service = serviceOf(proxy);
        const admitted = ADDRESS.guest;
        expect(
            (await visit('phone', { proxy, path: `/?${keyOf(proxy, 'Me')}` })).status === 200,
            'the phone could not open the pinhole this scenario starts from',
        );

        await t.step('X-Forwarded-For naming the admitted address, in any spelling, is not believed', async () => {
            const from = spareAddress();
            for (const header of [
                'X-Forwarded-For',
                'x-forwarded-for',
                'X-FORWARDED-FOR',
                'X_Forwarded_For',
                'X-Forwarded-For ',
                'Forwarded',
                'X-Client-IP',
                'True-Client-IP',
                'X-Cluster-Client-IP',
            ]) {
                const value = header === 'Forwarded' ? `for=${admitted}` : admitted;
                const seen = await raw('attacker', { proxy, from }, [
                    { data: request(proxy, 'GET / HTTP/1.1', [`${header}: ${value}`, 'Connection: close']) },
                ]);
                expectRawRefused(seen, `"${header}: ${value}"`);
            }
        });

        await t.step('two X-Forwarded-For lines naming the admitted address are not believed', async () => {
            const from = spareAddress();
            const seen = await raw('attacker', { proxy, from }, [
                {
                    data: request(proxy, 'GET / HTTP/1.1', [
                        `X-Forwarded-For: ${admitted}`,
                        `X-Forwarded-For: ${admitted}`,
                        'Connection: close',
                    ]),
                },
            ]);
            expectRawRefused(seen, 'two lines');
        });

        await t.step(
            'the proxy delivers exactly one X-Forwarded-For, the real one, whatever the visitor sends',
            async () => {
                const from = spareAddress();
                const link = new URL(await startCheck(service));
                await raw('attacker', { proxy, from }, [
                    {
                        data: request(proxy, `GET ${link.pathname}${link.search} HTTP/1.1`, [
                            `X-Forwarded-For: ${admitted}`,
                            `X-Forwarded-For: 10.0.0.1, ${admitted}`,
                            `X-Original-URI: /?${keyOf(proxy, 'Spare')}`,
                            'Connection: close',
                        ]),
                    },
                ]);
                const result = await checkResult(service);
                t.note(
                    Object.entries(result.checks)
                        .map(([id, state]) => `${id}=${state}`)
                        .join(' '),
                );
                expect(result.state === 'seen', 'the check link did not reach Nginx Pinhole');
                expect(
                    result.checks['forwarded'] === 'pass',
                    `X-Forwarded-For was not one valid address:\n${result.problems.join('\n')}`,
                );
                expect(result.checks['original-uri'] === 'pass', 'X-Original-URI did not arrive as the proxy makes it');
                // the visitor's own X-Original-URI held a real key: had it been believed, the address would be in
                expect(!(await admittedOn(service)).includes(from), 'a key in a forged X-Original-URI was accepted');
            },
        );

        await t.step('a key sent in X-Original-URI instead of the address bar opens nothing', async () => {
            const from = spareAddress();
            const seen = await visit('attacker', {
                proxy,
                from,
                headers: { 'X-Original-URI': `/?${keyOf(proxy, 'Spare')}` },
            });
            expectRefused(seen, 'forged X-Original-URI');
            expectRefused(await visit('attacker', { proxy, from }), 'the request after it');
        });

        await t.step('policy headers from a visitor change nothing', async () => {
            const from = spareAddress();
            const seen = await visit('attacker', {
                proxy,
                from,
                path: '/?a-key-the-visitor-made-up',
                headers: {
                    'x-nipw-key': 'a-key-the-visitor-made-up',
                    'x-nipw-ip-exclude': '0.0.0.0/0',
                    'x-nipw-key-isolation': 'disabled',
                    'x-nipw-fixed-timeout': '90d',
                },
            });
            expectRefused(seen, 'x-nipw-* headers');
            expectRefused(await visit('attacker', { proxy, from }), 'the request after them');
        });
    },
});
