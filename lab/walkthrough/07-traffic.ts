// docs/traffic.md: nginx sends its access log to Nginx Pinhole and the admin
// panel shows data per visitor and per key, down and up. For Nginx Proxy
// Manager this is the part the documentation says "has not been checked
// against a running Nginx Proxy Manager": the log_format in
// /data/nginx/custom/http_top.conf.
import { adminGet, keyTraffic, setupStates, visitorTraffic } from '../lib/admin.ts';
import { visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { ADDRESS, keyOf, serviceOf, waitFor } from '../lib/stack.ts';

const DOWNLOAD = 102_400;
const FETCHES = 3;
const UPLOAD = 200_000;

export default scenario({
    id: '07-traffic',
    title: 'traffic accounting: data per visitor and key, down and up',
    run: async (t) => {
        const { proxy } = t;
        const service = serviceOf(proxy);
        if (proxy === 'caddy') {
            t.skip(
                'traffic figures appear in the admin panel',
                'not applicable: traffic accounting reads nginx’s syslog access log, and the Setup page says so for Caddy',
            );
            return;
        }

        await t.step('the phone opens the pinhole, downloads 3 x 102.4 kB and uploads 200 kB', async () => {
            expect(
                (await visit('phone', { proxy, path: `/?${keyOf(proxy, 'Mum')}` })).status === 200,
                'the key did not work',
            );
            for (let n = 0; n < FETCHES; n++) {
                const seen = await visit('phone', { proxy, path: `/blob?bytes=${DOWNLOAD}` });
                expect(
                    seen.status === 200 && seen.bytes === DOWNLOAD,
                    `download ${n + 1}: ${seen.status}, ${seen.bytes} bytes`,
                );
            }
            const posted = await visit('phone', {
                proxy,
                path: '/upload',
                method: 'POST',
                headers: { 'Content-Type': 'application/octet-stream' },
                bodyBytes: UPLOAD,
            });
            expect(posted.status === 200, `the upload was answered ${posted.status}: ${posted.body.slice(0, 200)}`);
            expect(posted.body.includes(`"bodyBytes":${UPLOAD}`), 'the service did not receive the whole upload');
        });

        await t.step('the service’s page shows at least that much for the visitor, down and up', async () => {
            let shown = { down: 0, up: 0 };
            await waitFor(async () => {
                shown = await visitorTraffic(service, ADDRESS.guest);
                return shown.down >= DOWNLOAD * FETCHES * 0.99 && shown.up >= UPLOAD * 0.99;
            }, 15);
            t.note(`${ADDRESS.guest}: ${shown.down} bytes down, ${shown.up} bytes up`);
            expect(shown.down >= DOWNLOAD * FETCHES * 0.99, `down is ${shown.down}`);
            expect(shown.up >= UPLOAD * 0.99 && shown.up < UPLOAD + 30_000, `up is ${shown.up}`);
        });

        await t.step('and for the key, under its label', async () => {
            const shown = await keyTraffic(service, 'Mum');
            t.note(`Mum: ${shown.down} bytes down, ${shown.up} bytes up`);
            expect(shown.down >= DOWNLOAD * FETCHES * 0.99, `down is ${shown.down}`);
            expect(shown.up >= UPLOAD * 0.99, `up is ${shown.up}`);
        });

        await t.step('the Setup page says traffic messages arrive, for the service and overall', async () => {
            const states = await setupStates(service);
            expect(states.includes('traffic-ok'), `the service shows ${states.join(', ')}`);
            const page = (await adminGet('/admin/setup')).body;
            expect(page.includes('data-global="ok"'), 'the global traffic setup does not say OK');
        });
    },
});
