import fs from 'node:fs';
import { createAlerter } from './lib/alerts.ts';
import { createApp } from './lib/app.ts';
import type { App } from './lib/app.ts';
import { parseRange } from './lib/cidr.ts';
import { createCountryLookup } from './lib/geo.ts';
import { loadDotEnv } from './lib/env.ts';
import { readSettings } from './lib/settings.ts';
import { readCommit } from './lib/status.ts';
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
// set when the image is built (see the Dockerfile); not there when run from source
const commit = readCommit(process.env);
globalLogger.notice(
    `App version ${packageJson.version}${commit ? ` (commit ${commit.slice(0, 12)})` : ''} is starting.`,
);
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
          upload: settings.traffic.upload,
          debug: (message) => {
              alertLogger.debug(message);
          },
          ...(settings.policyProvider.canonicalName ? { canonicalSite: settings.policyProvider.canonicalName } : {}),
      })
    : undefined;

let app: App;
try {
    app = createApp(
        logLevel,
        settings.policyProvider,
        settings.admin?.password,
        Date.now,
        alerts,
        settings.stateFile ?? undefined,
        traffic,
        settings.admin?.theme,
        {
            policy: settings.policyOrigin,
            ...(commit === undefined ? {} : { commit }),
            ...(settings.admin ? { admin: { port: settings.admin.port, host: settings.admin.host } } : {}),
            ...(settings.traffic ? { traffic: { port: settings.traffic.port, host: settings.traffic.host } } : {}),
        },
        {
            upstream: settings.proxyUpstream,
            port: settings.port,
            trafficPort: settings.traffic?.port ?? null,
        },
        settings.admin?.language,
    );
    // writes to the database once, with room to spare, so that one that cannot
    // be written (locked, read-only, a full disk) stops the start
    app.persistence.start();
} catch (e) {
    // a state file that cannot be used must not be replaced by an empty one
    globalLogger.crit(e instanceof Error ? e.message : String(e));
    process.exit(1);
}

const persistence = app.persistence;
globalLogger.notice(
    persistence.file === undefined
        ? 'STATE_FILE is not set: whitelists, invites and traffic history are kept in memory only.'
        : `Whitelists, invites, traffic history and activity are kept in the database ${persistence.file}.`,
);
// write what is waiting, close the database, then leave at once: Docker gives
// 10 seconds before it kills the process
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => {
        const saved = persistence.shutdown();
        if (persistence.file === undefined) {
            globalLogger.notice(`Received ${signal}: exiting (STATE_FILE is not set, so there is nothing to save).`);
        } else if (saved) {
            globalLogger.notice(`Received ${signal}: state saved, exiting.`);
        } else {
            globalLogger.error(
                `Received ${signal}: the state could not be saved (see the line above). What changed since the last successful write is lost; exiting.`,
            );
        }
        process.exit(0);
    });
}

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
        globalLogger.notice(
            `Traffic accounting: listening for nginx syslog on udp ${address}:${port}${traffic.upload ? ', counting uploads too' : ''}.`,
        );
    });
}
