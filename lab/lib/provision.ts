// `npm run lab:up` and `npm run lab:down`: builds the lab the way the
// documentation tells a new user to set Nginx Pinhole up.
//
//   1. the policy file is lab/config/pinhole.lab.json (README step 1);
//   2. Nginx Pinhole starts from the working tree's Dockerfile (step 2);
//   3. the proxy configuration is taken from Nginx Pinhole's own Setup page,
//      text for text (step 3): into the server blocks of a plain nginx, into a
//      Caddyfile, and through Nginx Proxy Manager's API into the Advanced tab
//      of its proxy hosts and into /data/nginx/custom/http_top.conf.
//
// Whatever the Setup page says is what the proxies run, so the lab tests the
// snippets people are told to paste, not a copy of them.
import fs from 'node:fs';
import path from 'node:path';
import { adminGet, httpTopSnippet, snippetsOf } from './admin.ts';
import {
    ADMIN_PASSWORD,
    ADMIN_URL,
    HOST_PORTS,
    KINDS,
    LAB_DIR,
    NPM_ADMIN_URL,
    NPM_EMAIL,
    NPM_PASSWORD,
    PROXIES,
    PROXY_NAMES,
    STATE_DIR,
    compose,
    composeOrThrow,
    hostOf,
    localhostOf,
    run,
    COMPOSE_ARGS,
    serviceOf,
    sleep,
    waitFor,
    type Proxy,
} from './stack.ts';

const UPSTREAM_HOST = 'jellyfin';
const UPSTREAM_PORT = 8096;
// exists once Nginx Proxy Manager's proxy hosts have been made (see provisionNpm)
const HOSTS_MADE = path.join(STATE_DIR, 'npm-hosts-made');

const say = (text: string): void => {
    console.log(text);
};

const write = (file: string, text: string): void => {
    const full = path.join(STATE_DIR, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, text);
};

const indent = (text: string, by: string): string =>
    text
        .split('\n')
        .map((line) => (line === '' ? '' : by + line))
        .join('\n');

// ---- certificates ----

// One certificate for every proxy host, signed by an authority made for this
// lab and thrown away with it.
const makeCertificates = async (): Promise<void> => {
    if (fs.existsSync(path.join(STATE_DIR, 'certs', 'lab.crt'))) return;
    fs.mkdirSync(path.join(STATE_DIR, 'certs'), { recursive: true });
    const names = PROXIES.flatMap((proxy) => KINDS.flatMap((kind) => [hostOf(proxy, kind), localhostOf(proxy, kind)]));
    const sans = [...names.map((name) => `DNS:${name}`), 'DNS:localhost', 'IP:127.0.0.1'].join(',');
    const made = await run('docker', [...COMPOSE_ARGS, '--profile', 'setup', 'run', '--rm', 'certs'], {
        LAB_SANS: sans,
    });
    if (made.code !== 0) throw new Error(`making the lab's certificates failed:\n${made.stderr}`);
};

// ---- plain nginx ----

// The Setup page's text for plain nginx says which part goes where with two
// comment lines; this takes them at their word.
const HTTP_PART = '# in the http block, once for all services\n';
const SERVER_PART = '# in the server block of this service\n';

const splitNginxSnippet = (snippet: string): { http: string; server: string } => {
    const at = snippet.indexOf(SERVER_PART);
    if (at < 0) throw new Error('the plain nginx snippet does not say which part goes in the server block');
    const before = snippet.slice(0, at);
    return {
        http: before.startsWith(HTTP_PART) ? before.slice(HTTP_PART.length).trim() : '',
        server: snippet.slice(at + SERVER_PART.length).trim(),
    };
};

const nginxConf = async (): Promise<string> => {
    const servers: string[] = [];
    let http = '';
    for (const kind of KINDS) {
        const parts = splitNginxSnippet((await snippetsOf(serviceOf('nginx', kind))).nginx);
        http = parts.http;
        servers.push(`  server {
    listen 443 ssl;
    listen [::]:443 ssl;
    # the same service on plain HTTP too, as a home that also serves it
    # unencrypted (on the home network, say) has it; with \`http2 on\` in the
    # http block, this port also takes HTTP/2 without TLS (h2c)
    listen 80;
    listen [::]:80;
    server_name ${hostOf('nginx', kind)} ${localhostOf('nginx', kind)};
    ssl_certificate /certs/lab.crt;
    ssl_certificate_key /certs/lab.key;

    # ---- from Nginx Pinhole's Setup page, "Plain nginx", unchanged ----
${indent(parts.server, '    ')}
    # ---- end ----

    # as Jellyfin's own guide for nginx has it: WebSockets passed on, and
    # streams not held back in nginx's buffers
    location / {
      proxy_set_header Host $host;
      proxy_http_version 1.1;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection $connection_upgrade;
      proxy_buffering off;
      proxy_pass http://${UPSTREAM_HOST}:${UPSTREAM_PORT};
    }
  }`);
    }
    return `# Written by \`npm run lab:up\` from Nginx Pinhole's Setup page. Do not edit: edit
# lab/lib/provision.ts.
worker_processes 1;
error_log /dev/stderr info;

events {}

http {
  access_log /dev/stdout;

  # HTTP/2 on every server, as a guide that turns it on has it: over TLS it is
  # offered by ALPN, and on a plain port nginx takes it with prior knowledge
  http2 on;

  # ---- from Nginx Pinhole's Setup page, "Plain nginx", the http block part ----
${indent(http, '  ')}
  # ---- end ----

  # "Connection: upgrade" only for a request that asks for an upgrade
  map $http_upgrade $connection_upgrade {
    default upgrade;
    '' close;
  }

  # any other name gets nothing
  server {
    listen 443 ssl default_server;
    listen [::]:443 ssl default_server;
    listen 80 default_server;
    listen [::]:80 default_server;
    ssl_certificate /certs/lab.crt;
    ssl_certificate_key /certs/lab.key;
    return 421;
  }

${servers.join('\n\n')}
}
`;
};

// ---- Caddy ----

const caddyfile = async (): Promise<string> => {
    const sites: string[] = [];
    for (const kind of KINDS) {
        const snippet = (await snippetsOf(serviceOf('caddy', kind))).caddy;
        sites.push(`${hostOf('caddy', kind)}, ${localhostOf('caddy', kind)} {
	tls /certs/lab.crt /certs/lab.key

	# ---- from Nginx Pinhole's Setup page, "Caddy", unchanged ----
${indent(snippet, '\t')}
	# ---- end ----

	# passes WebSockets on and flushes event streams by itself
	reverse_proxy ${UPSTREAM_HOST}:${UPSTREAM_PORT}
}

# the same service on plain HTTP too, as a home that also serves it
# unencrypted has it
http://${hostOf('caddy', kind)} {
${indent(snippet, '\t')}

	reverse_proxy ${UPSTREAM_HOST}:${UPSTREAM_PORT}
}`);
    }
    return `# Written by \`npm run lab:up\` from Nginx Pinhole's Setup page. Do not edit: edit
# lab/lib/provision.ts.
{
	admin off
	auto_https disable_redirects
	skip_install_trust
	# Over TLS Caddy offers HTTP/2 and HTTP/3 by default. HTTP/2 without TLS
	# (h2c) it takes only when told to, as here for the plain HTTP sites, so
	# that the lab can check the forward authentication holds on it too.
	servers :80 {
		protocols h1 h2c
	}
}

${sites.join('\n\n')}
`;
};

// ---- Nginx Proxy Manager ----

interface NpmHost {
    id: number;
    domain_names: string[];
    advanced_config: string;
    meta: { nginx_online?: boolean; nginx_err?: string | null };
}

const npmApi = async <T>(token: string | null, method: string, route: string, body?: unknown): Promise<T> => {
    const ask = (): Promise<Response> =>
        fetch(`${NPM_ADMIN_URL}/api${route}`, {
            method,
            headers: {
                ...(token === null ? {} : { Authorization: `Bearer ${token}` }),
                ...(body === undefined || body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
            },
            ...(body === undefined ? {} : { body: body instanceof FormData ? body : JSON.stringify(body) }),
        });
    // Its interface is served by the nginx it keeps reloading, and a reload
    // now and then drops a connection before it is answered: ask again.
    let response: Response | undefined;
    for (let attempt = 0; response === undefined; attempt++) {
        try {
            response = await ask();
        } catch (error) {
            if (attempt === 4) throw error;
            await sleep(1000);
        }
    }
    const text = await response.text();
    if (!response.ok) throw new Error(`Nginx Proxy Manager: ${method} ${route} answered ${response.status}: ${text}`);
    return (text === '' ? undefined : JSON.parse(text)) as T;
};

export const npmToken = async (): Promise<string> =>
    (await npmApi<{ token: string }>(null, 'POST', '/tokens', { identity: NPM_EMAIL, secret: NPM_PASSWORD })).token;

export const npmHosts = async (token: string): Promise<NpmHost[]> =>
    npmApi<NpmHost[]>(token, 'GET', '/nginx/proxy-hosts');

// The proxy host of one service; `advanced` replaces what its Advanced tab holds.
export const setNpmAdvanced = async (token: string, host: string, advanced: string): Promise<NpmHost> => {
    const found = (await npmHosts(token)).find((candidate) => candidate.domain_names.includes(host));
    if (!found) throw new Error(`Nginx Proxy Manager has no proxy host for ${host}`);
    return npmApi<NpmHost>(token, 'PUT', `/nginx/proxy-hosts/${found.id}`, { advanced_config: advanced });
};

// What a person does in Nginx Proxy Manager's interface: upload a custom
// certificate, then add one proxy host per service with the Setup page's text
// in its Advanced tab.
const provisionNpm = async (): Promise<void> => {
    const token = await npmToken();

    interface Certificate {
        id: number;
        nice_name: string;
    }
    let certificate = (await npmApi<Certificate[]>(token, 'GET', '/nginx/certificates')).find(
        (candidate) => candidate.nice_name === 'pinhole-lab',
    );
    if (!certificate) {
        certificate = await npmApi<Certificate>(token, 'POST', '/nginx/certificates', {
            provider: 'other',
            nice_name: 'pinhole-lab',
        });
        const files = new FormData();
        const file = (name: string): Blob => new Blob([fs.readFileSync(path.join(STATE_DIR, 'certs', name))]);
        files.set('certificate', file('lab.crt'), 'lab.crt');
        files.set('certificate_key', file('lab.key'), 'lab.key');
        files.set('intermediate_certificate', file('ca.crt'), 'ca.crt');
        await npmApi(token, 'POST', `/nginx/certificates/${certificate.id}/upload`, files);
    }

    // Twice, because of finding T1: the Setup page's text logs in the
    // pinhole_traffic format, which http_top.conf defines from a variable that
    // only the proxy hosts set. Neither can be loaded before the other, and
    // Nginx Proxy Manager tests nginx's configuration before every change. So
    // the hosts are first saved without their access_log line, then the file
    // is written, and then they get the whole text.
    const certificateId = certificate.id;
    const save = async (complete: boolean): Promise<void> => {
        const existing = await npmHosts(token);
        for (const kind of KINDS) {
            const host = hostOf('npm', kind);
            const whole = (await snippetsOf(serviceOf('npm', kind))).npm;
            const advanced = complete
                ? whole
                : whole
                      .split('\n')
                      .filter((line) => !line.startsWith('access_log '))
                      .join('\n');
            const current = existing.find((candidate) => candidate.domain_names.includes(host));
            const saved = current
                ? await npmApi<NpmHost>(token, 'PUT', `/nginx/proxy-hosts/${current.id}`, { advanced_config: advanced })
                : await npmApi<NpmHost>(token, 'POST', '/nginx/proxy-hosts', {
                      domain_names: [host, localhostOf('npm', kind)],
                      forward_scheme: 'http',
                      forward_host: UPSTREAM_HOST,
                      forward_port: UPSTREAM_PORT,
                      certificate_id: certificateId,
                      ssl_forced: true,
                      http2_support: true,
                      block_exploits: false,
                      // "Websockets Support" in its interface, as a Jellyfin proxy host needs
                      allow_websocket_upgrade: true,
                      advanced_config: advanced,
                  });
            if (saved.meta.nginx_online === false) {
                throw new Error(
                    `Nginx Proxy Manager could not load the proxy host for ${host} with the Setup page's text:\n${saved.meta.nginx_err ?? ''}`,
                );
            }
        }
    };
    if (!fs.existsSync(HOSTS_MADE)) {
        await save(false);
        // from here on the hosts set the variable, so the file may stay
        fs.writeFileSync(HOSTS_MADE, '');
    }
    write('npm-custom/http_top.conf', `${await httpTopSnippet()}\n`);
    await save(true);
};

// ---- up and down ----

const tlsAnswers = async (proxy: Proxy): Promise<boolean> => {
    // any HTTP answer will do, by the name a browser on this machine would use
    const name = localhostOf(proxy);
    const port = HOST_PORTS[proxy];
    const answer = await run('curl', [
        '-s',
        '--cacert',
        path.join(STATE_DIR, 'certs', 'ca.crt'),
        '--resolve',
        `${name}:${port}:127.0.0.1`,
        '-o',
        '/dev/null',
        '-m',
        '3',
        '-w',
        '%{http_code}',
        `https://${name}:${port}/`,
    ]);
    return /^[1-5]\d\d$/.test(answer.stdout);
};

export const printAddresses = (): void => {
    say(`
The lab is up. Everything below is on this machine only; every secret is fake.

  Nginx Pinhole admin panel   ${ADMIN_URL}/admin/        user admin, password ${ADMIN_PASSWORD}
  Nginx Proxy Manager         ${NPM_ADMIN_URL}/               ${NPM_EMAIL}, password ${NPM_PASSWORD}

  The dummy media server, behind each proxy (your browser will warn about the
  lab's own certificate authority; its certificate is lab/.state/certs/ca.crt):
`);
    for (const proxy of PROXIES) {
        say(`  ${PROXY_NAMES[proxy].padEnd(20)}  https://${localhostOf(proxy)}:${HOST_PORTS[proxy]}/`);
    }
    say(`
  From your browser you arrive through the lab's gate, a private address, so
  expect "403 Forbidden" until you open the address with a key after "/?".
  The keys are in lab/config/pinhole.lab.json.

  Inside the lab the same hosts are https://media-<proxy>.lab.test (also home-,
  short- and geo-). To look around from the attacker's seat:
    docker exec -it pinhole-lab-toolbox-1 curl --cacert /certs/ca.crt \\
      --resolve media-npm.lab.test:443:203.0.113.10 https://media-npm.lab.test/

  npm run lab:test     the walk-through of the documentation
  npm run lab:attack   the attack campaign
  npm run lab:down     remove everything
`);
};

export const up = async (): Promise<void> => {
    say('Making the certificates ...');
    await makeCertificates();
    // the proxies' configuration folders must exist before Docker mounts them
    for (const folder of ['nginx', 'caddy', 'npm-custom']) {
        fs.mkdirSync(path.join(STATE_DIR, folder), { recursive: true });
    }

    say('Building and starting Nginx Pinhole from the working tree ...');
    await composeOrThrow('up', '-d', '--build', 'nginx-pinhole', 'jellyfin', 'receiver', 'gate');
    if (!(await waitFor(async () => (await adminGet('/admin/setup')).status === 200, 60))) {
        const logs = await compose('logs', '--no-color', 'nginx-pinhole');
        throw new Error(`Nginx Pinhole's admin panel did not come up:\n${logs.stdout}${logs.stderr}`);
    }

    say('Copying the proxy configuration from its Setup page ...');
    write('nginx/nginx.conf', await nginxConf());
    write('caddy/Caddyfile', await caddyfile());
    // Nginx Proxy Manager's http_top.conf comes later, once its proxy hosts
    // exist: with the file alone, its nginx refuses to start (finding T1).
    if (!fs.existsSync(HOSTS_MADE)) fs.rmSync(path.join(STATE_DIR, 'npm-custom', 'http_top.conf'), { force: true });
    // (kept when it is already there: a file mounted by name must stay the same file)
    if (!fs.existsSync(path.join(STATE_DIR, 'npm-include', 'ip_ranges.conf'))) {
        write('npm-include/ip_ranges.conf', fs.readFileSync(path.join(LAB_DIR, 'config', 'ip_ranges.conf'), 'utf8'));
    }

    say('Starting the proxies and the devices ...');
    await composeOrThrow('up', '-d');
    // a configuration that changed since the last `lab:up` is only read at a (re)start
    await composeOrThrow('restart', 'nginx', 'caddy');
    for (const proxy of ['nginx', 'caddy'] as const) {
        if (!(await waitFor(() => tlsAnswers(proxy), 60))) {
            const logs = await compose('logs', '--no-color', '--tail', '40', proxy);
            throw new Error(`${PROXY_NAMES[proxy]} did not start with the Setup page's text:\n${logs.stdout}`);
        }
    }

    say('Waiting for Nginx Proxy Manager, then adding its proxy hosts through its API ...');
    const npmUp = async (): Promise<boolean> => (await fetch(`${NPM_ADMIN_URL}/api/`)).ok;
    if (!(await waitFor(npmUp, 180, 1000))) {
        const logs = await compose('logs', '--no-color', '--tail', '20', 'npm');
        throw new Error(`Nginx Proxy Manager did not start:\n${logs.stdout}`);
    }
    if (!(await waitFor(async () => (await npmToken()) !== '', 60, 1000))) {
        throw new Error('Nginx Proxy Manager did not accept the lab user');
    }
    await provisionNpm();
    if (!(await waitFor(() => tlsAnswers('npm'), 60))) throw new Error('Nginx Proxy Manager does not answer on 443');

    printAddresses();
};

export const down = async (): Promise<void> => {
    await composeOrThrow('--profile', 'setup', 'down', '-v', '--remove-orphans');
    fs.rmSync(STATE_DIR, { recursive: true, force: true });
    say('The lab is gone.');
};

// True when the lab is running (enough of it to test against).
export const isUp = async (): Promise<boolean> => {
    try {
        return (await adminGet('/admin/setup')).status === 200 && (await tlsAnswers('npm'));
    } catch {
        return false;
    }
};
