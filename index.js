process.on('unhandledRejection', (reason, P) => {
    console.error(reason, 'Unhandled promise:', P);
});
process.on('uncaughtException', e => {
    console.error('Uncaught exception:', e);
    process.exit(1);
});

import appMaker from './lib/app.js';
import factories from './lib/factories.js';
import readSettings from './lib/settings.js';
import * as timeLib from './lib/time.js';
import fs from 'node:fs';

import PJSON from './package.json' with {type: 'json'};
const VERSION = PJSON?.version;

// Optional .env file. Variables already in the environment keep priority over
// the file. No file is the normal case (Docker), so that is not an error.
try {
    process.loadEnvFile();
}
catch (e) {
    if (e.code !== 'ENOENT') console.error('Could not read the .env file:', e.message);
}
const LOG_LEVEL = String(process.env.LOG_LEVEL).toLowerCase();
const ALLOWED_LOG_LEVELS = ['debug', 'info', 'notice', 'warn', 'error', 'crit'];

const globalLogger = factories.structLoggerFactory(LOG_LEVEL, ALLOWED_LOG_LEVELS);
globalLogger.notice(`App version ${VERSION} is starting.`);
globalLogger.notice(`Log level is '${globalLogger.getLogLevel()}'.`);

let settings;
try {
    settings = readSettings(process.env, fs.readFileSync, timeLib.parseInterval, factories.netmaskFactory);
}
catch (e) {
    // refuse to run with a missing or unsafe configuration
    globalLogger.crit(`Configuration error: ${e.message}`);
    process.exit(1);
}
settings.warnings.forEach(warning => globalLogger.warn(warning));
globalLogger.notice(`Policy comes from ${settings.policySource}.`);

const app = appMaker(LOG_LEVEL, ALLOWED_LOG_LEVELS, settings.policyProvider, settings.admin?.password);

globalLogger.notice(`Listening on ${settings.host}:${settings.port}.`);
app.listen(settings.port, settings.host);

if (app.admin) {
    globalLogger.notice(`Admin pages on ${settings.admin.host}:${settings.admin.port} (user "admin").`);
    app.admin.listen(settings.admin.port, settings.admin.host);
}
else {
    globalLogger.notice('Admin pages are off (set ADMIN_PORT and ADMIN_PASSWORD to enable).');
}
