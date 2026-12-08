import http from 'node:http';

const TIMEOUT_MS = 2000;
const ALL_INTERFACES = ['', '0.0.0.0', '::'];

type Env = Readonly<Record<string, string | undefined>>;

// Asks the running app's /healthz whether it is alive, the way the container
// health check does (the image has no shell, curl or wget). Resolves to null
// when the answer is 200 "OK", or to a short reason when it is not. Reads only
// PORT and HOST: it never touches the policy settings.
export const checkHealth = (env: Env): Promise<string | null> => {
    const port = parseInt(env['PORT'] ?? '') || 3000;
    const configured = env['HOST'] ?? '';
    // a wildcard address cannot be connected to; the loopback address reaches it
    const host = ALL_INTERFACES.includes(configured) ? '127.0.0.1' : configured;
    return new Promise((resolve) => {
        const req = http.get({ host, port, path: '/healthz', agent: false, timeout: TIMEOUT_MS }, (res) => {
            const chunks: Buffer[] = [];
            res.on('data', (chunk: Buffer) => chunks.push(chunk));
            res.on('end', () => {
                const body = Buffer.concat(chunks).toString('utf8');
                resolve(res.statusCode === 200 && body === 'OK' ? null : `unexpected answer (${res.statusCode ?? 0})`);
            });
            res.on('error', (e) => {
                resolve(`health check failed: ${e.message}`);
            });
        });
        req.on('timeout', () => {
            req.destroy();
            resolve('health check timed out');
        });
        req.on('error', (e) => {
            resolve(`health check failed: ${e.message}`);
        });
    });
};
