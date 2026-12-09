// The traffic feed is syslog over UDP, which anyone who can reach the port can
// forge (the code says as much, and counts the numbers for information only).
// This parks the attacker on the home server's own network — the foothold the
// feed's threat model assumes — and from there forges and malforms datagrams:
// a huge byte count for an admitted visitor, a count for an address nobody
// admitted, an oversized datagram, a non-syslog line, a bad priority, the
// wrong JSON shapes, and a line with an embedded newline. The product must
// stay up, admit nobody new on the strength of a datagram, and keep serving
// the admitted visitor; that a forged number shows on the page is expected and
// is only a number. Runs once (it is not a stranger request through a proxy).
import { admittedOn, visitorTraffic } from '../lib/admin.ts';
import { attachToBackend, detachFromBackend, pinholeAnswers } from '../lib/attack.ts';
import { leaked, reachedService, visit } from '../lib/devices.ts';
import { expect, scenario } from '../lib/scenario.ts';
import { ADDRESS, inContainer, serviceOf, waitFor } from '../lib/stack.ts';

const ATTACKER_BACKEND_IP = '172.30.39.199';
const SERVICE = serviceOf('npm'); // 'medianpm'
const SYSLOG = { host: '172.30.39.20', port: 5514 };

// Sends a spray of forged and malformed datagrams from the attacker's backend
// foothold, run by a short Node script inside its container (no shell, no deps).
const sendForged = async (): Promise<void> => {
    const script = `
const dgram = require('node:dgram');
const sock = dgram.createSocket('udp4');
const hdr = '<190>Dec 15 23:30:00 pinhole: ';
const j = (o) => hdr + JSON.stringify(o);
const msgs = [
  j({ site: '${SERVICE}', ip: '${ADDRESS.guest}', bytes: 987654321, up: 123456 }),
  j({ site: '${SERVICE}', ip: '203.0.113.200', bytes: 555, up: 5 }),
  j({ site: '${SERVICE}', ip: '${ADDRESS.guest}', bytes: 1, up: 1, note: 'line1\\nline2 would-be injection' }),
  'plain text, not syslog at all',
  '<999>Dec 15 23:30:00 pinhole: {"site":"${SERVICE}","ip":"${ADDRESS.guest}","bytes":1}',
  j([1, 2, 3]),
  j({ site: 'media npm', ip: '${ADDRESS.guest}', bytes: 1 }),
  j({ site: '${SERVICE}', ip: 'not-an-ip', bytes: 1 }),
  j({ site: '${SERVICE}', ip: '${ADDRESS.guest}', bytes: '5' }),
  hdr + 'A'.repeat(3000),
];
let i = 0;
const next = () => {
  if (i >= msgs.length) { sock.close(); return; }
  sock.send(Buffer.from(msgs[i++], 'latin1'), ${SYSLOG.port}, '${SYSLOG.host}', () => setTimeout(next, 25));
};
next();
`;
    await inContainer('attacker', ['node', '-e', script]);
};

export default scenario({
    id: 'syslog-spoof',
    title: 'forged and malformed traffic syslog from a foothold on the home network',
    proxies: 'once',
    run: async (t) => {
        await t.step('the admitted visitor is set up and the attacker joins the home network', async () => {
            const open = await visit('phone', { proxy: 'npm', path: '/?lab-only-medianpm-me-key-not-a-secret' });
            expect(open.status === 200, `the phone could not open the pinhole: ${open.status}`);
            await detachFromBackend('attacker').catch(() => undefined); // in case a previous run left it attached
            await attachToBackend('attacker', ATTACKER_BACKEND_IP);
        });

        await t.step('forged and malformed datagrams do not crash Nginx Pinhole or admit anyone', async () => {
            const before = await admittedOn(SERVICE);
            t.note(`admitted before: ${before.join(', ') || 'nobody'}`);
            await sendForged();
            // a forged count for the admitted visitor is accepted (UDP is forgeable
            // by design); use it as the witness that the datagrams were delivered
            const landed = await waitFor(async () => (await visitorTraffic(SERVICE, ADDRESS.guest)).down > 9e8, 10);
            const traffic = await visitorTraffic(SERVICE, ADDRESS.guest);
            t.note(`forged traffic for the admitted visitor landed: ${landed} (down=${traffic.down} B)`);

            expect(await pinholeAnswers(), 'Nginx Pinhole stopped answering after the forged datagrams');
            const after = await admittedOn(SERVICE);
            t.note(`admitted after: ${after.join(', ') || 'nobody'}`);
            expect(
                !after.includes('203.0.113.200'),
                'a forged datagram admitted an address nobody opened a pinhole for',
            );
            expect(
                after.length === before.length,
                `the admitted set changed size: ${before.length} -> ${after.length}`,
            );
        });

        await t.step('the admitted visitor is still served and a stranger is still refused', async () => {
            const admitted = await visit('tv', { proxy: 'npm' });
            expect(reachedService(admitted), `the admitted visitor was not served: ${admitted.status}`);
            const stranger = await visit('outsider', { proxy: 'npm' });
            expect(stranger.status === 403 && !leaked(stranger), `a stranger was let in: ${stranger.status}`);
        });

        await t.step('the attacker leaves the home network again', async () => {
            await detachFromBackend('attacker').catch(() => undefined);
        });
    },
});
