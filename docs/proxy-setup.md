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
  proxy_set_header X-Forwarded-For $remote_addr;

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
| `proxy_set_header X-Forwarded-For $remote_addr;` | Passes on the address of the connection: the visitor's public IP. This is the address Pinhole admits or refuses. See [Use `$remote_addr`](#use-remote_addr). | Missing: every request is refused. With `$proxy_add_x_forwarded_for`: visitors who send the header themselves are refused. |
| `proxy_connect_timeout 5s;` | Gives up connecting to Pinhole after 5 seconds. | nginx waits its default of 60 seconds before refusing when Pinhole is down. |
| `proxy_read_timeout 10s;` | Gives up waiting for Pinhole's answer after 10 seconds. | The same, when Pinhole is up but stuck. |
| `proxy_pass http://nginx-pinhole:3000/verify?jellyfin;` | Sends the check to Pinhole. `nginx-pinhole:3000` is Pinhole's address as the proxy sees it, and `PORT`. `/verify` is the endpoint. The word after `?` is the **service name**: it selects the entry of that name under `"services"` in the policy file, with its keys, timeouts and its own list of admitted addresses. | A wrong address: everything is refused. A service name that is not in the policy file: everything is refused. No `?name`: the service called `default` is used. |

Points that follow from this:

- **Fail closed.** If Pinhole cannot be reached, or answers anything but 200, nginx refuses the request. Nothing is ever let through by accident.
- **Where it goes.** All of it belongs in the `server` block of the protected service. `auth_request` can also go in a single `location` to protect only part of a service.
- **One service name per proxy host.** The service name is case-sensitive and must match the policy file exactly.
- **The address.** On a shared Docker network use the container name. Otherwise use the IP address and published port of the machine Pinhole runs on, and never one reachable from the internet.

## Plain nginx

Nginx needs the [`auth_request` module](https://nginx.org/en/docs/http/ngx_http_auth_request_module.html). Check with:

```
nginx -V
```

Put the same snippet in the `server` block of the protected service.

### Use `$remote_addr`

Use `$remote_addr`, not `$proxy_add_x_forwarded_for`. When a visitor sends an `X-Forwarded-For` of their own, nginx appends to it, Pinhole sees a list and refuses the request. So that variable works for most visitors and fails for some.

If nginx itself sits behind another proxy or a CDN, configure [`real_ip`](https://nginx.org/en/docs/http/ngx_http_realip_module.html) first so that `$remote_addr` is the real visitor. Otherwise everyone shares the CDN's address and one login admits them all.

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

If Caddy sits behind another proxy, `{http.request.remote.host}` is that proxy's address, not the visitor's. The same caution applies as for nginx.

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
| `X-Forwarded-For` was one valid address | Missing, not an IP address, or a list: "use `$remote_addr`, not `$proxy_add_x_forwarded_for`". |
| The address was a visitor's, and public | "X-Forwarded-For was 172.18.0.5, which is your proxy's own address". A private address is a warning: the link was opened from the home network, or something in front of the proxy hides visitors' addresses. |
| `x-nipw-*` headers | With a config file none should arrive. If some did, the proxy passes a visitor's headers through: harmless with a config file, dangerous with `LEGACY_HEADERS`. |

It also shows the browser family that opened the link and the answer Pinhole gave.

One thing the check cannot see: a phone sends no `X-Forwarded-For` of its own, and then `$proxy_add_x_forwarded_for` gives the same single address as `$remote_addr`. A pass does not prove which of the two the proxy uses. Compare the proxy host with the snippet.

The Setup page and the Services page also say when the proxy **last asked** about each service in ordinary traffic. A service the proxy has never asked about ("Never") stands out.

### How the check is kept safe

- A check can only be started from the admin panel. The token is 32 random bytes, works once, for 10 minutes. One can be waiting per service, at most 20 in all.
- The request carrying the link is judged as a visit without a key. A stranger gets the usual 403. It is not counted as a wrong key.
- An unknown or expired token is a wrong key like any other, counted and [limited](how-it-works.md#guessing-is-limited) as such.
- The token and the results live in memory only. They are never written to logs, the database, alerts or the activity feed.
- Nothing new is served on the `/verify` port.

## Test endpoints

Two endpoints exist for testing a proxy: `/approve` always answers 200 and `/reject` always answers 403.
