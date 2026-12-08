// `npm run test:e2e`: builds and starts the stack, runs the tests, always
// tears the stack down, and exits non-zero if anything failed.
import { spawn } from 'node:child_process';
import { COMPOSE_ARGS, compose, inVisitor } from './stack.ts';

const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
        setTimeout(resolve, ms);
    });

const inherit = (command: string, args: string[]): Promise<number> =>
    new Promise((resolve) => {
        const child = spawn(command, args, { stdio: 'inherit' });
        child.on('error', () => {
            resolve(1);
        });
        child.on('close', (code) => {
            resolve(code ?? 1);
        });
    });

const printLogs = () => inherit('docker', [...COMPOSE_ARGS, 'logs', '--no-color']);

// The image may or may not have a healthcheck, so ask Nginx Pinhole directly.
const waitForPinhole = async (): Promise<boolean> => {
    for (let attempt = 0; attempt < 60; attempt++) {
        const answer = await inVisitor([
            'curl',
            '-s',
            '-o',
            '/dev/null',
            '-w',
            '%{http_code}',
            'http://nginx-pinhole:3000/approve',
        ]);
        if (answer.stdout === '200') return true;
        await sleep(1000);
    }
    return false;
};

let exitCode = 1;
try {
    // leftovers from an interrupted earlier run
    await compose('down', '-v');

    if ((await inherit('docker', [...COMPOSE_ARGS, 'up', '-d', '--build', '--wait'])) !== 0) {
        throw new Error('docker compose up failed');
    }
    if (!(await waitForPinhole())) throw new Error('Nginx Pinhole did not start answering');

    exitCode = await inherit('node', ['--test', '--test-concurrency=1', 'e2e/*.e2e.ts']);
    if (exitCode !== 0) {
        console.error('\n--- compose logs ---');
        await printLogs();
    }
} catch (error) {
    console.error(error);
    await printLogs();
} finally {
    await compose('down', '-v');
}
process.exit(exitCode);
