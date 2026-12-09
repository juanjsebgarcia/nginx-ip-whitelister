// The lab's only door to the host. Every network of the lab is internal (no
// route out of Docker), and Docker publishes no ports for a container that is
// only on internal networks. So this one container also sits on a network
// that can publish, and passes a fixed list of TCP ports on to the lab:
//
//   node /lab/gate.ts 443=npm:443 81=npm:81 ...
//
// It forwards bytes and nothing else: it routes no packets, and nothing in the
// lab can use it to get out. What it passes on arrives from its own address on
// the backend network, a private one, as a request through a published port
// does on a home server that runs Docker's userland proxy.
import net from 'node:net';

// more than the lab ever opens through it at once; the rest wait their turn
const MOST_AT_ONCE = 200;

for (const word of process.argv.slice(2)) {
    const [listen, to] = word.split('=');
    const [host, port] = (to ?? '').split(':');
    if (listen === undefined || host === undefined || port === undefined) throw new Error(`cannot read ${word}`);
    const server = net.createServer((client) => {
        const upstream = net.connect({ host, port: Number(port) });
        const end = (): void => {
            client.destroy();
            upstream.destroy();
        };
        client.on('error', end);
        upstream.on('error', end);
        client.on('close', end);
        upstream.on('close', end);
        client.pipe(upstream);
        upstream.pipe(client);
    });
    server.maxConnections = MOST_AT_ONCE;
    server.listen(Number(listen), '0.0.0.0');
}
