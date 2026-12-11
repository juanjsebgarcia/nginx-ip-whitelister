// The text a reverse proxy needs, per site: what the admin pages offer to copy
// and what the README, docs/proxy-setup.md and docs/traffic.md show. All come
// from here (test/snippets.test.ts checks that those pages hold exactly what
// these functions return), so they cannot drift apart.
//
// Nothing in a snippet is a secret: a snippet holds a site name, Nginx Pinhole's address
// as the proxy reaches it, ports and timeouts. Policy headers (the header
// modes) carry keys, so they are never generated here.

// What Nginx Pinhole knows about how the proxy reaches it.
export interface ProxyFacts {
    // PROXY_UPSTREAM: an origin such as "http://nginx-pinhole:3000". null when unset,
    // and then the snippets fall back to the compose example's name.
    upstream: string | null;
    // PORT, for that fallback
    port: number;
    // TRAFFIC_SYSLOG_PORT; null when traffic accounting is off
    trafficPort: number | null;
}

export const DEFAULT_PROXY_FACTS: ProxyFacts = { upstream: null, port: 3000, trafficPort: null };

// The name Nginx Pinhole has on the Docker network in docker-compose.yaml (`hostname: nginx-pinhole`).
export const DEFAULT_UPSTREAM_HOST = 'nginx-pinhole';

// Where Nginx Proxy Manager reads http-level configuration from. Its
// documentation lists `/data/nginx/custom/http_top.conf` as "Included at the
// top of the main http block" and says "Every file is optional"
// (https://nginxproxymanager.com/advanced-config/, "Custom Nginx
// Configurations"). Its own nginx.conf agrees: the `http` block has
// `include /data/nginx/custom/http_top[.]conf;` before the includes of the
// generated proxy hosts, and the proxy host template puts the "Advanced" tab's
// text at `server` level (docker/rootfs/etc/nginx/nginx.conf and
// backend/templates/proxy_host.conf in NginxProxyManager/nginx-proxy-manager).
export const NPM_HTTP_TOP_FILE = '/data/nginx/custom/http_top.conf';

const SITE_NAME = /^[a-zA-Z0-9]+$/;
// (Docker service names may hold underscores)
const HOST_NAME = /^[a-z0-9]([a-z0-9._-]*[a-z0-9])?$/i;
const BRACKETED_IPV6 = /^\[[0-9a-f:.]+\]$/i;

// PROXY_UPSTREAM: where the proxy finds Nginx Pinhole, as an origin. It is pasted into
// proxy configuration, so beyond being a URL it may hold nothing that means
// something there: a plain host name or IP address, and an optional port.
export const parseProxyUpstream = (value: string): string => {
    const bad = () =>
        new Error(
            'PROXY_UPSTREAM must be the address the proxy reaches Nginx Pinhole at, such as http://nginx-pinhole:3000: http or https, a host name or IP address, an optional port, and nothing after it.',
        );
    const text = value.trim();
    if (/[\s?#@\\]/.test(text)) throw bad();
    let url: URL;
    try {
        url = new URL(text);
    } catch {
        throw bad();
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw bad();
    if (url.username !== '' || url.password !== '' || url.search !== '' || url.hash !== '') throw bad();
    if (url.pathname !== '/' || !/^https?:\/\/[^/]+\/?$/i.test(text)) throw bad();
    if (!HOST_NAME.test(url.hostname) && !BRACKETED_IPV6.test(url.hostname)) throw bad();
    return url.origin;
};

export const upstreamOf = (facts: ProxyFacts): string =>
    facts.upstream ?? `http://${DEFAULT_UPSTREAM_HOST}:${facts.port}`;

const checked = (site: string): string => {
    if (!SITE_NAME.test(site)) throw new Error('a service name may only contain letters and digits');
    return site;
};

// The visitor's address is `$realip_remote_addr`, the address of the TCP
// connection, never `$remote_addr`: the real_ip module replaces $remote_addr
// with what a request header says whenever the connection comes from an
// address listed in `set_real_ip_from`. Nginx Proxy Manager's own nginx.conf
// lists every private range and the Cloudflare and CloudFront ranges, with
// `real_ip_header X-Real-IP`, so there a LAN device, anything that reaches
// nginx through Docker's port forwarding, or anything sent through one of
// those CDNs could name any address it liked. $realip_remote_addr is the
// address before real_ip (nginx 1.9.7 and later; without the module it is
// unknown and nginx refuses the configuration). Behind a CDN, see "Behind a
// CDN" in docs/proxy-setup.md. $remote_addr is passed as well only so that
// Check setup can say when the two differ (lib/probes.ts); nothing else reads it.
export const PEER_ADDRESS_HEADER = 'x-pinhole-remote-addr';

// The lines for one nginx `server` block (in Nginx Proxy Manager: the proxy
// host's "Advanced" tab). `explicit` says that the address is the operator's
// own (PROXY_UPSTREAM) rather than the compose example's, so there is nothing
// to tell them to replace. `verifyPath` is only different from the default for
// the unnamed whitelist of the header modes.
export const nginxAuthSnippet = (
    site: string,
    upstream: string,
    explicit = false,
    verifyPath = `/verify?${checked(site)}`,
): string => {
    const host = new URL(upstream).host;
    return `auth_request /__auth;
location = /__auth {
  internal;
  proxy_pass_request_body off;
  proxy_set_header Content-Length "";
  proxy_set_header X-Original-URI $request_uri;
  # the address of the connection itself, whatever real_ip settings say
  proxy_set_header X-Forwarded-For $realip_remote_addr;
  # only read by Check setup, to warn when real_ip changes the address
  proxy_set_header X-Pinhole-Remote-Addr $remote_addr;

  # if Nginx Pinhole is down or stuck, refuse after seconds, not after nginx's 60
  proxy_connect_timeout 5s;
  proxy_read_timeout 10s;

  # "${checked(site)}" selects the service${explicit ? '' : `; replace ${host} with Nginx Pinhole's address`}
  proxy_pass ${upstream}${verifyPath};
}`;
};

// Traffic accounting, once for the whole of nginx: `http` level only. "up" is
// only read with TRAFFIC_UPLOAD and is harmless without it, so it is always there.
export const NGINX_LOG_FORMAT = `log_format pinhole_traffic escape=json '{"site":"$pinhole_site","ip":"$realip_remote_addr","bytes":$bytes_sent,"up":$request_length,"status":$status}';`;

// Traffic accounting, per protected `server` block (or proxy host).
export const nginxTrafficLines = (site: string, upstream: string, trafficPort: number): string =>
    `set $pinhole_site ${checked(site)};
access_log syslog:server=${new URL(upstream).hostname}:${trafficPort},tag=pinhole,nohostname pinhole_traffic;`;

export const caddySnippet = (site: string, upstream: string, verifyPath = `/verify?${checked(site)}`): string =>
    `forward_auth ${upstream} {
  uri ${verifyPath}
  method GET
  header_up X-Forwarded-For {http.request.remote.host}
  header_up X-Original-URI {http.request.uri}
  header_up Content-Length ""

  # if Nginx Pinhole is stuck, refuse after seconds (Caddy already gives up connecting after 3s)
  transport http {
    response_header_timeout 10s
  }
}`;

export interface SiteSnippets {
    upstream: string;
    // false: the address is a guess (PROXY_UPSTREAM is unset)
    explicit: boolean;
    // Nginx Proxy Manager: the proxy host's "Advanced" tab
    npmAdvanced: string;
    // Nginx Proxy Manager: the content of NPM_HTTP_TOP_FILE; only with traffic accounting
    npmHttpTop: string | null;
    // plain nginx, with comments saying which block each part belongs in
    nginx: string;
    caddy: string;
}

// Everything the admin page shows for one site. `plainDefault` is for the
// header modes, where the site shown as "default" is the unnamed whitelist
// that plain `/verify` selects.
export const snippetsFor = (site: string, facts: ProxyFacts, plainDefault = false): SiteSnippets => {
    const upstream = upstreamOf(facts);
    const explicit = facts.upstream !== null;
    const verifyPath = plainDefault && site === 'default' ? '/verify' : `/verify?${checked(site)}`;
    const auth = nginxAuthSnippet(site, upstream, explicit, verifyPath);
    const traffic = facts.trafficPort === null ? null : nginxTrafficLines(site, upstream, facts.trafficPort);
    const perServer = traffic === null ? auth : `${traffic}\n\n${auth}`;
    return {
        upstream,
        explicit,
        npmAdvanced: perServer,
        npmHttpTop: traffic === null ? null : NGINX_LOG_FORMAT,
        nginx:
            (traffic === null ? '' : `# in the http block, once for all services\n${NGINX_LOG_FORMAT}\n\n`) +
            `# in the server block of this service\n${perServer}`,
        caddy: caddySnippet(site, upstream, verifyPath),
    };
};
