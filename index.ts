import fs from 'node:fs';
import { createAlerter } from './lib/alerts.ts';
import { createApp } from './lib/app.ts';
import type { App } from './lib/app.ts';
import { parseRange } from './lib/cidr.ts';
import { createCountryLookup } from './lib/geo.ts';
import { loadDotEnv } from './lib/env.ts';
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

loadDotEnv();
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

const alertLogger = new StructLogger(logLevel, () => formatTimestamp(Date.now()), settings.policyProvider.secrets);
const alerts = createAlerter(settings.alerts, {
    now: Date.now,
    countryOf: createCountryLookup(fs.readFileSync('./dbip-country-lite.mmdb')),
    warn: (message) => {
        alertLogger.warn(message);
    },
});
if (settings.alerts) {
    // only the host: the path of an ntfy topic or a webhook is a secret
    const origins = [settings.alerts.webhookUrl, settings.alerts.ntfyUrl].flatMap((url) =>
        url ? [new URL(url).origin] : [],
    );
    globalLogger.notice(`Alerts are sent to ${origins.join(' and ')}.`);
}

let app: App;
try {
    app = createApp(
        logLevel,
        settings.policyProvider,
        settings.admin?.password,
        Date.now,
        alerts,
        settings.stateFile ?? undefined,
    );
    // writes the file once, so a directory that cannot be written stops the start
    app.persistence?.start();
} catch (e) {
    // a state file that cannot be used must not be replaced by an empty one
    globalLogger.crit(e instanceof Error ? e.message : String(e));
    process.exit(1);
}

const persistence = app.persistence;
if (persistence) {
    globalLogger.notice(`Whitelists are kept in ${settings.stateFile ?? ''}.`);
    // save what changed since the last write, then leave at once: Docker gives
    // 10 seconds before it kills the process
    for (const signal of ['SIGTERM', 'SIGINT'] as const) {
        process.once(signal, () => {
            persistence.flush();
            globalLogger.notice(`Received ${signal}: whitelists saved, exiting.`);
            process.exit(0);
        });
    }
}

globalLogger.notice(`Listening on ${settings.host}:${settings.port}.`);
app.listen(settings.port, settings.host);

if (app.admin && settings.admin) {
    globalLogger.notice(`Admin pages on ${settings.admin.host}:${settings.admin.port} (user "admin").`);
    app.admin.listen(settings.admin.port, settings.admin.host);
} else {
    globalLogger.notice('Admin pages are off (set ADMIN_PORT and ADMIN_PASSWORD to enable).');
}
