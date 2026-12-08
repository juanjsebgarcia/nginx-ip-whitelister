import fs from 'node:fs';
import { createAlerter } from './lib/alerts.ts';
import { createApp } from './lib/app.ts';
import { parseRange } from './lib/cidr.ts';
import { createCountryLookup } from './lib/geo.ts';
import { loadDotEnv } from './lib/env.ts';
import { readSettings } from './lib/settings.ts';
import type { Settings } from './lib/settings.ts';
import { TrafficCounter, startTrafficListener } from './lib/traffic.ts';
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

const traffic = settings.traffic
    ? new TrafficCounter({
          now: Date.now,
          debug: (message) => {
              alertLogger.debug(message);
          },
      })
    : undefined;

const app = createApp(logLevel, settings.policyProvider, settings.admin?.password, Date.now, alerts, traffic);

globalLogger.notice(`Listening on ${settings.host}:${settings.port}.`);
app.listen(settings.port, settings.host);

if (app.admin && settings.admin) {
    globalLogger.notice(`Admin pages on ${settings.admin.host}:${settings.admin.port} (user "admin").`);
    app.admin.listen(settings.admin.port, settings.admin.host);
} else {
    globalLogger.notice('Admin pages are off (set ADMIN_PORT and ADMIN_PASSWORD to enable).');
}

if (traffic && settings.traffic) {
    let listening = false;
    const listener = startTrafficListener(settings.traffic, traffic, (error) => {
        // failing to bind is fatal (the operator asked for the feature); later errors are not
        if (!listening) {
            globalLogger.crit(`Cannot listen for traffic logs: ${error.message}`);
            process.exit(1);
        }
        globalLogger.warn(`Traffic log listener: ${error.message}`);
    });
    listener.on('listening', () => {
        listening = true;
        const { address, port } = listener.address();
        globalLogger.notice(`Traffic accounting: listening for nginx syslog on udp ${address}:${port}.`);
    });
}
