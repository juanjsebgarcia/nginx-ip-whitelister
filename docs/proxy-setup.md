# Proxy setup

The reverse proxy asks Pinhole about every request. It must send two headers of its own making, and must not let the visitor choose them:

| Header | Value | Why |
|---|---|---|
| `X-Forwarded-For` | The visitor's IP address, exactly one | Requests without one valid address are refused. |
| `X-Original-URI` | The URL the visitor asked for | This is where Pinhole looks for the key. |

The proxy picks the service with the name after `/verify?`. Plain `/verify` means the service called `default`.

## The Setup page

With the [admin panel](admin-panel.md) on, **Setup** (`/admin/setup`) is the quickest way to get this right. For every service it shows:

- **Nginx Proxy Manager:** what to paste into the proxy host's **Advanced** tab.
- **Plain nginx:** the same lines, with comments saying which block each part belongs in.
- **Caddy:** the block below, marked untested.
- A **Check setup** button, and when the proxy last asked about the service.

Each service is a section that folds away under its name. Closed, it says whether the proxy has asked about the service and, with [traffic accounting](traffic.md), whether its traffic messages arrive.

With traffic accounting on, the page starts with **Mandatory global traffic setup**: the one line Nginx Proxy Manager needs for all proxy hosts. It shows OK once Pinhole has accepted traffic messages, and "Not seen yet" with what to check until then.

<!-- screenshot: Setup page for one service, snippets and a passed check -->

Each snippet has a copy button, and can be selected and copied without scripts. With [traffic accounting](traffic.md) on, the snippets include the traffic lines with the right port.

The snippets hold only service names, Pinhole's address, ports and timeouts. They never hold a key, a TOTP secret, a token or the admin password.

### The address in the snippets

Pinhole cannot know the address the proxy reaches it at. The snippets say `http://nginx-pinhole:<PORT>`, the container's name on a shared Docker network (`hostname: nginx-pinhole` in the Compose example). If your proxy uses another name or address, set `PROXY_UPSTREAM`:

```yaml
    environment:
      - PROXY_UPSTREAM=http://192.168.1.10:3000
```

It changes the snippets only, not how Pinhole listens.

## Nginx Proxy Manager

Edit the proxy host, open the **Advanced** tab, and paste the snippet from the Setup page. For a service called `jellyfin`:

```nginx
auth_request /__auth;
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

  # "jellyfin" selects the service; replace nginx-pinhole:3000 with Nginx Pinhole's address
  proxy_pass http://nginx-pinhole:3000/verify?jellyfin;
}
```

Give each proxy host its own service. Two hosts that share a service share one list of admitted addresses.

The Advanced tab's text is placed inside the proxy host's `server` block, which is where these lines belong.

## The nginx snippet, line by line

For those who write their own configuration, or want to know what they pasted.

| Line | What it does | Without it, or if changed |
|---|---|---|
| `auth_request /__auth;` | Before serving any request of this `server`, nginx makes an internal sub-request to `/__auth`. A 2xx answer lets the request through; 401 or 403 refuses it. | Nothing is protected. The service is open to everyone. |
| `location = /__auth {` | Defines the location the sub-request goes to. The name is arbitrary, but must match the line above and must not be a path the protected service uses. | nginx refuses the configuration, or the check goes to the service itself. |
| `internal;` | Only nginx itself can use this location. A visitor asking for `/__auth` gets a 404. | Visitors can call the check directly and see its answers. |
| `proxy_pass_request_body off;` | Sends the check without the visitor's request body. Pinhole judges by address and URL only. | Every upload is sent to Pinhole as well as to the service. |
| `proxy_set_header Content-Length "";` | Removes the length header that announced that body. | Pinhole is told to expect a body that never comes, and checks of uploads and form posts can stall until the timeout. |
| `proxy_set_header X-Original-URI $request_uri;` | Passes on the URL the visitor asked for, query string included. This is the only place Pinhole looks for a key, a code, an invite token or `LOGOUT`. | Nobody can log in or out. Addresses already admitted keep working, so the fault is easy to miss. |
| `proxy_set_header X-Forwarded-For $realip_remote_addr;` | Passes on the address of the connection: the visitor's public IP. This is the address Pinhole admits or refuses. See [Use `$realip_remote_addr`](#use-realip_remote_addr). | Missing: every request is refused. With `$remote_addr`: wherever nginx has `real_ip` settings, a client they trust can name any address in a header. With `$proxy_add_x_forwarded_for`: visitors who send the header themselves are refused. |
| `proxy_set_header X-Pinhole-Remote-Addr $remote_addr;` | Passes on the address nginx's `real_ip` settings make of the connection. Only **Check setup** reads it, to warn when the two differ; it never decides anything. | Check setup cannot warn about `real_ip` settings. Nothing else changes. |
| `proxy_connect_timeout 5s;` | Gives up connecting to Pinhole after 5 seconds. | nginx waits its default of 60 seconds before refusing when Pinhole is down. |
| `proxy_read_timeout 10s;` | Gives up waiting for Pinhole's answer after 10 seconds. | The same, when Pinhole is up but stuck. |
| `proxy_pass http://nginx-pinhole:3000/verify?jellyfin;` | Sends the check to Pinhole. `nginx-pinhole:3000` is Pinhole's address as the proxy sees it, and `PORT`. `/verify` is the endpoint. The word after `?` is the **service name**: it selects the entry of that name under `"services"` in the policy file, with its keys, timeouts and its own list of admitted addresses. | A wrong address: everything is refused. A service name that is not in the policy file: everything is refused. No `?name`: the service called `default` is used. |

Points that follow from this:

- **Fail closed.** If Pinhole cannot be reached, or answers anything but 200, nginx refuses the request. Nothing is ever let through by accident.
- **Where it goes.** All of it belongs in the `server` block of the protected service. `auth_request` can also go in a single `location` to protect only part of a service.
- **One service name per proxy host.** The service name is case-sensitive and must match the policy file exactly.
- **The address.** On a shared Docker network use the container name. Otherwise use the IP address and published port of the machine Pinhole runs on, and never one reachable from the internet.

## Plain nginx

Nginx needs the [`auth_request` module](https://nginx.org/en/docs/http/ngx_http_auth_request_module.html) and the [`realip` module](https://nginx.org/en/docs/http/ngx_http_realip_module.html), whose `$realip_remote_addr` the snippet uses (nginx 1.9.7 or newer, from 2015). The packages from nginx.org, the official Docker image, the Debian and Ubuntu packages and Nginx Proxy Manager all have both. Check with:

```
nginx -V
```

and look for `--with-http_auth_request_module` and `--with-http_realip_module`. Without the second, `nginx -t` refuses the snippet with "unknown variable".

Put the same snippet in the `server` block of the protected service.

### Use `$realip_remote_addr`

`$realip_remote_addr` is always the address the TCP connection came from. `$remote_addr` is too, until a `real_ip` setting applies: then, for a connection from any address listed in `set_real_ip_from`, nginx replaces `$remote_addr` with whatever the request's `real_ip_header` says. That header is sent by the client.

Nginx Proxy Manager has such settings in its own `nginx.conf`, for every host: it trusts `X-Real-IP` from all private ranges (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16) and from the Cloudflare and CloudFront ranges. A device on your home network, anything that reaches nginx through Docker's port forwarding (where the connection appears to come from the Docker gateway), or anyone sending requests through Cloudflare or CloudFront could then name any address in `X-Real-IP`: one already admitted, one inside an `ipExclude` range, or a new one for every guess so that the lockout never catches up. With `$realip_remote_addr` none of that changes what Pinhole sees.

Do not use `$proxy_add_x_forwarded_for` either. When a visitor sends an `X-Forwarded-For` of their own, nginx appends to it, Pinhole sees a list and refuses the request. So that variable works for most visitors and fails for some.

The traffic log has the same reason to use `$realip_remote_addr` (see [Traffic](traffic.md)).

If a snippet from an earlier version is pasted in a proxy host, copy it again from the Setup page.

### Behind a CDN

If visitors reach nginx through a CDN such as Cloudflare, every connection comes from one of the CDN's addresses, and `$realip_remote_addr` is that address. All visitors would share a handful of addresses, and one login would admit everyone using the same CDN servers. Pinhole must then be given the visitor's address as the CDN reports it, and only the CDN may report it.

Set this up for the CDN alone:

- **Trust only the CDN's published ranges.** Never a private range, and never `0.0.0.0/0`: anything inside a trusted range can name any address.
- **Use the CDN's own header**, which the CDN always sets and overwrites: `CF-Connecting-IP` for Cloudflare, `CloudFront-Viewer-Address` for CloudFront (which carries a port; see AWS's documentation). Never `X-Real-IP` or `X-Forwarded-For`: Cloudflare passes a client's `X-Real-IP` on unchanged, and adds to a client's `X-Forwarded-For` instead of replacing it, so either one lets the client choose.
- **Then pass `$remote_addr`**, which these settings have made the visitor's address, in place of `$realip_remote_addr`, in the snippet and in the traffic log format.

For Cloudflare, in the `server` block of the service (in Nginx Proxy Manager, at the top of the Advanced tab, above the snippet):

```nginx
# Cloudflare's ranges, from https://www.cloudflare.com/ips/ (check them there: they change rarely, but they do)
set_real_ip_from 173.245.48.0/20;
set_real_ip_from 103.21.244.0/22;
set_real_ip_from 103.22.200.0/22;
set_real_ip_from 103.31.4.0/22;
set_real_ip_from 141.101.64.0/18;
set_real_ip_from 108.162.192.0/18;
set_real_ip_from 190.93.240.0/20;
set_real_ip_from 188.114.96.0/20;
set_real_ip_from 197.234.240.0/22;
set_real_ip_from 198.41.128.0/17;
set_real_ip_from 162.158.0.0/15;
set_real_ip_from 104.16.0.0/13;
set_real_ip_from 104.24.0.0/14;
set_real_ip_from 172.64.0.0/13;
set_real_ip_from 131.0.72.0/22;
set_real_ip_from 2400:cb00::/32;
set_real_ip_from 2606:4700::/32;
set_real_ip_from 2803:f800::/32;
set_real_ip_from 2405:b500::/32;
set_real_ip_from 2405:8100::/32;
set_real_ip_from 2a06:98c0::/29;
set_real_ip_from 2c0f:f248::/32;
real_ip_header CF-Connecting-IP;
real_ip_recursive off;
```

and in the snippet below it:

```nginx
  proxy_set_header X-Forwarded-For $remote_addr;
```

`set_real_ip_from` in a `server` block replaces the list inherited from the `http` block for that server, so in Nginx Proxy Manager this also stops the stock private and CloudFront ranges from being trusted on that host.

Also make sure the service cannot be reached around the CDN. Anyone who connects to nginx directly from one of the CDN's ranges, or from an address you added, can still name an address; a firewall that lets only the CDN's ranges reach ports 80 and 443, or a tunnel such as Cloudflare Tunnel, closes that.

After the change, run **Check setup** from a phone on mobile data: the address it shows must be the phone's, not one of the CDN's.

## Caddy

Adapted from the original project's example and **not yet tested** against Pinhole. It goes inside the site block of the protected service, before `reverse_proxy`.

```
forward_auth http://nginx-pinhole:3000 {
  uri /verify?jellyfin
  method GET
  header_up X-Forwarded-For {http.request.remote.host}
  header_up X-Original-URI {http.request.uri}
  header_up Content-Length ""

  # if Nginx Pinhole is stuck, refuse after seconds (Caddy already gives up connecting after 3s)
  transport http {
    response_header_timeout 10s
  }
}
```

| Line | What it does |
|---|---|
| `forward_auth http://nginx-pinhole:3000 {` | Asks Pinhole before handling each request. A 2xx answer lets it through; anything else is sent back to the visitor. |
| `uri /verify?jellyfin` | The endpoint, and after the `?` the service name from the policy file. |
| `method GET` | Pinhole only answers GET, whatever the visitor's own request was. |
| `header_up X-Forwarded-For {http.request.remote.host}` | The visitor's IP address, exactly one. It replaces anything the visitor sent. |
| `header_up X-Original-URI {http.request.uri}` | The URL the visitor asked for, where Pinhole finds the key. |
| `header_up Content-Length ""` | The check carries no body, so it must not announce one. |
| `response_header_timeout 10s` | Refuse after 10 seconds if Pinhole is stuck. |

`{http.request.remote.host}` is always the address of the connection, whatever Caddy's `trusted_proxies` setting says. If Caddy sits behind another proxy or a CDN, that is the proxy's address, not the visitor's; the same caution applies as for nginx ([Behind a CDN](#behind-a-cdn)): trust only the CDN's ranges with `trusted_proxies` and `client_ip_headers CF-Connecting-IP`, and pass `{http.request.client_ip}` instead.

## Checking the setup

**Check setup** proves whether the proxy is wired correctly.

1. Press **Check setup** for the service. The page shows a link, `<publicUrl>/?pinhole-probe=<token>`. Without a [`publicUrl`](configuration.md#service-settings) it shows `/?pinhole-probe=<token>` to put after the service's public `https://` address.
2. Open the link on a phone using mobile data, with Wi-Fi off, so the request comes from outside your network. The phone will most likely show "403 Forbidden". That is expected: **the link lets nobody in**.
3. Press **Refresh** on the Setup page, or switch **Live** on.

The page shows a checklist, and for everything that is wrong, what to change:

| Check | What a problem looks like |
|---|---|
| The request reached Pinhole | Nothing arrived within 10 minutes: the snippet is not on that proxy host, or the address after `proxy_pass` is wrong. |
| `X-Original-URI` arrived | "No X-Original-URI: add `proxy_set_header X-Original-URI $request_uri;`". |
| The proxy asked for this service | "Request reached Nginx Pinhole as /verify?default but this is the jellyfin service". |
| `X-Forwarded-For` was one valid address | Missing, not an IP address, or a list: "use `$realip_remote_addr`, not `$proxy_add_x_forwarded_for`". |
| The address was a visitor's, and public | "X-Forwarded-For was 172.18.0.5, which is your proxy's own address". A private address is a warning: the link was opened from the home network, or something in front of the proxy hides visitors' addresses. |
| `real_ip` changes the visitor's address | A warning when nginx's `real_ip` settings turn the connection's address into another one, read from a request header (the snippet passes both). Pinhole uses the connection's address, so nobody can choose theirs; but behind a CDN every visitor would share the CDN's addresses: see [Behind a CDN](#behind-a-cdn). |
| `x-nipw-*` headers | With a config file none should arrive. If some did, the proxy passes a visitor's headers through: harmless with a config file, dangerous with `LEGACY_HEADERS`. |

It also shows the browser family that opened the link and the answer Pinhole gave.

One thing the check cannot see: a phone sends no `X-Forwarded-For` of its own, and then `$proxy_add_x_forwarded_for` gives the same single address as `$realip_remote_addr`. A pass does not prove which of the two the proxy uses. Compare the proxy host with the snippet.

The Setup page and the Services page also say when the proxy **last asked** about each service in ordinary traffic. A service the proxy has never asked about ("Never") stands out.

### How the check is kept safe

- A check can only be started from the admin panel. The token is 32 random bytes, works once, for 10 minutes. One can be waiting per service, at most 20 in all.
- The request carrying the link is judged as a visit without a key. A stranger gets the usual 403. It is not counted as a wrong key.
- An unknown or expired token is a wrong key like any other, counted and [limited](how-it-works.md#guessing-is-limited) as such.
- The token and the results live in memory only. They are never written to logs, the database, alerts or the activity feed.
- Nothing new is served on the `/verify` port.

## Test endpoints

Two endpoints exist for testing a proxy: `/approve` always answers 200 and `/reject` always answers 403.
