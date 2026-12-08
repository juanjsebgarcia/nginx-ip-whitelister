import fs from 'node:fs';
import { createApp } from './lib/app.ts';
import { parseRange } from './lib/cidr.ts';
import { readSettings } from './lib/settings.ts';
import type { Settings } from './lib/settings.ts';
import { StructLogger } from './lib/structLogger.ts';
import { formatTimestamp, parseInterval } from './lib/time.ts';
import packageJson from './package.json' with { type: 'json' };

process.on('unhandledRejection', (reason, promise) => {
    console.error(reason, 'Unhandled promise:', promise);
});
process.on('uncaughtException', (e) => {
    console.error('Uncaught exception:', e);
    process.exit(1);
});

// Optional .env file. Variables already in the environment keep priority over
// the file. No file is the normal case (Docker), so that is not an error.
try {
    process.loadEnvFile();
} catch (e) {
    if (!(e instanceof Error && 'code' in e && e.code === 'ENOENT')) {
        console.error('Could not read the .env file:', e instanceof Error ? e.message : e);
    }
}
const logLevel = (process.env['LOG_LEVEL'] ?? '').toLowerCase();

const globalLogger = new StructLogger(logLevel, () => formatTimestamp(Date.now()));
globalLogger.notice(`App version ${packageJson.version} is starting.`);
globalLogger.notice(`Log level is '${globalLogger.getLogLevel()}'.`);

let settings: Settings;
try {
    settings = readSettings(process.env, (path) => fs.readFileSync(path, 'utf8'), parseInterval, parseRange);
} catch (e) {
    // refuse to run with a missing or unsafe configuration
    globalLogger.crit(`Configuration error: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
}
settings.warnings.forEach((warning) => {
    globalLogger.warn(warning);
});
globalLogger.notice(`Policy comes from ${settings.policySource}.`);

const app = createApp(logLevel, settings.policyProvider, settings.admin?.password);

globalLogger.notice(`Listening on ${settings.host}:${settings.port}.`);
app.listen(settings.port, settings.host);

if (app.admin && settings.admin) {
    globalLogger.notice(`Admin pages on ${settings.admin.host}:${settings.admin.port} (user "admin").`);
    app.admin.listen(settings.admin.port, settings.admin.host);
} else {
    globalLogger.notice('Admin pages are off (set ADMIN_PORT and ADMIN_PASSWORD to enable).');
}
