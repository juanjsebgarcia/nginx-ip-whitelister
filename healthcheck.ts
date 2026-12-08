// Entry point of the container health check: `node healthcheck.ts`. A separate
// file from index.ts so that it cannot start the server or read the policy.
import { loadDotEnv } from './lib/env.ts';
import { checkHealth } from './lib/healthcheck.ts';

loadDotEnv();
const problem = await checkHealth(process.env);
if (problem !== null) {
    console.error(problem);
    process.exit(1);
}
