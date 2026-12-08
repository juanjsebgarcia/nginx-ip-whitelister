// Shared by the orchestrator and the tests: how to talk to the compose stack.
import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

export const PROJECT = 'pinhole-e2e';
export const COMPOSE_FILE = path.join(import.meta.dirname, 'compose.yaml');
export const COMPOSE_ARGS = ['compose', '-p', PROJECT, '-f', COMPOSE_FILE];
export const PUBLISHED_PORT = 39470;

const execFileAsync = promisify(execFile);

export interface Executed {
    code: number;
    stdout: string;
    stderr: string;
}

// Runs a command and reports its exit code instead of throwing on non-zero.
export const run = async (command: string, args: string[]): Promise<Executed> => {
    try {
        const { stdout, stderr } = await execFileAsync(command, args, { maxBuffer: 64 * 1024 * 1024 });
        return { code: 0, stdout, stderr };
    } catch (error) {
        const failure = error as { code?: unknown; stdout?: unknown; stderr?: unknown };
        return {
            code: typeof failure.code === 'number' ? failure.code : 1,
            stdout: typeof failure.stdout === 'string' ? failure.stdout : '',
            stderr: typeof failure.stderr === 'string' ? failure.stderr : String(error),
        };
    }
};

export const compose = (...args: string[]): Promise<Executed> => run('docker', [...COMPOSE_ARGS, ...args]);

// Container name of a service (compose names them <project>-<service>-1).
export const containerOf = (service: string): string => `${PROJECT}-${service}-1`;

// Runs a command inside the visitor container.
export const inVisitor = (args: string[], user?: string): Promise<Executed> =>
    run('docker', ['exec', ...(user ? ['--user', user] : []), containerOf('visitor'), ...args]);
