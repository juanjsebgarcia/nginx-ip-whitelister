# Traffic accounting

Pinhole only sees nginx's authentication requests, never the responses, so it cannot count bytes itself. Nginx can, and can send its access log to Pinhole over syslog (UDP). With that, the admin panel shows how much data each visitor and each key has received, and optionally sent.

It is optional, and off unless `TRAFFIC_SYSLOG_PORT` is set.

**These numbers are informational, not a security control.** UDP can be spoofed, so anyone who can send datagrams to the port from an allowed address can add to the counters. Pinhole never decides anything from them.

## Requirements

| Needs | Since nginx | Source |
|---|---|---|
| `access_log syslog:` | 1.7.1 | [Logging to syslog](https://nginx.org/en/docs/syslog.html) |
| `nohostname` | 1.9.7 | [Logging to syslog](https://nginx.org/en/docs/syslog.html) |
| `$realip_remote_addr` (the `realip` module) | 1.9.7 | [`ngx_http_realip_module`](https://nginx.org/en/docs/http/ngx_http_realip_module.html#variables) |
| `escape=json` in `log_format` | 1.11.8 | [`log_format`](https://nginx.org/en/docs/http/ngx_http_log_module.html#log_format) |

So nginx 1.11.8 or newer, released in 2016. Any current nginx qualifies.

Nginx Proxy Manager qualifies too. Its image is built on the project's own `nginxproxymanager/nginx-full` base, which compiles OpenResty (nginx with extra modules) from source. When this was written, that base's build file set OpenResty 1.31.9.1, which follows nginx 1.31. Check yours with `nginx -v` inside the container.

**The data is structured, not scraped.** nginx writes each log line as a JSON document, escaping every value itself (`escape=json`). Pinhole takes the syslog envelope apart (RFC 3164, as nginx sends it, or RFC 5424), parses the JSON with a real JSON parser, and checks every field: the service must be a valid service name, the address a valid IP address, and the byte counts non-negative whole numbers. A datagram that fails any check, or comes from an address outside `TRAFFIC_SYSLOG_ALLOW`, is dropped and counted as ignored.

## Turning it on

| Variable | Default | Meaning |
|---|---|---|
| `TRAFFIC_SYSLOG_PORT` | | UDP port to listen on. Pinhole refuses to start if it cannot bind it. |
| `TRAFFIC_SYSLOG_HOST` | same as `HOST` | Address to bind to. |
| `TRAFFIC_SYSLOG_ALLOW` | private and loopback ranges | Comma-separated IP addresses or CIDR ranges. Datagrams from anywhere else are ignored. |
| `TRAFFIC_UPLOAD` | `false` | `true` also counts the bytes visitors send. |

```yaml
    environment:
      - TRAFFIC_SYSLOG_PORT=5514
```

Keep the UDP port on the Docker network. Never publish it.

## The nginx side

The admin panel's Setup page shows these lines for each service, with the right port. Define the log format once at `http` level. Then, in each protected `server` or `location`, name the service and log to Pinhole:

```nginx
# http level, once
log_format pinhole_traffic escape=json '{"site":"$pinhole_site","ip":"$realip_remote_addr","bytes":$bytes_sent,"up":$request_length,"status":$status}';

# in each protected server or location: the name after /verify? (or default)
set $pinhole_site jellyfin;
access_log syslog:server=nginx-pinhole:5514,tag=pinhole,nohostname pinhole_traffic;
```

### The lines, one by one

| Line | Where it goes | What it does | Without it, or if changed |
|---|---|---|---|
| `log_format pinhole_traffic escape=json '{...}';` | The `http` block, once for all services | Defines a log line as a small JSON document. `pinhole_traffic` is just the format's name; the last word of the `access_log` line must match it. `escape=json` makes nginx escape the values so a hostile one cannot break the document. | nginx refuses to load: the `access_log` line names an unknown format. |
| `"site":"$pinhole_site"` | Inside the format | Which service the request belongs to. | Traffic is counted for `default`. |
| `"ip":"$realip_remote_addr"` | Inside the format | The visitor's address: the address of the connection, as in the `auth_request` snippet ([why](proxy-setup.md#use-realip_remote_addr)). Pinhole matches it to the admitted address, and through that to the key. | Traffic cannot be matched to a visitor and shows as "(unattributed)". |
| `"bytes":$bytes_sent` | Inside the format | Bytes nginx sent to the visitor, headers included: the "down" figure. | No data figures. |
| `"up":$request_length` | Inside the format | Bytes nginx read from the visitor: the "up" figure. Read only with `TRAFFIC_UPLOAD=true`. | No upload figures. Everything else works. |
| `"status":$status` | Inside the format | The HTTP status of the response. Carried in the line; Pinhole does not use it for the figures. | |
| `set $pinhole_site jellyfin;` | Each protected `server` or `location` | Gives the variable used in the format its value for this service: the same name as after `/verify?`. | That block's traffic is counted for `default`. If no block at all sets it, nginx refuses the `log_format`. |
| `access_log syslog:server=nginx-pinhole:5514,tag=pinhole,nohostname pinhole_traffic;` | Each protected `server` or `location` | Sends one line per request, in that format, by UDP to Pinhole. `server=` is Pinhole's address and `TRAFFIC_SYSLOG_PORT`. `tag` is free text. `nohostname` leaves the host name out. | Nothing is counted for this service. |

### Nginx Proxy Manager

- The `set` and `access_log` lines go in the proxy host's **Advanced** tab, with the `auth_request` lines.
- The `log_format` line must be at `http` level, which the Advanced tab is not. Put it in `/data/nginx/custom/http_top.conf` (create the file) and restart Nginx Proxy Manager. The Setup page says whether traffic messages have arrived since Pinhole started.

This follows Nginx Proxy Manager's [advanced configuration](https://nginxproxymanager.com/advanced-config/) documentation and its source. It has not been checked against a running Nginx Proxy Manager. If your version does not pick the file up, the proxy host will fail its configuration test because the format name is unknown.

### Notes

- `site` is the name after `/verify?`. For plain `/verify` write `default`. A block that forgets its `set` logs an empty name, which is counted for `default`.
- `ip` must be the same variable you pass in `X-Forwarded-For`: `$realip_remote_addr`, or `$remote_addr` once `real_ip` is set up for a CDN as in [Behind a CDN](proxy-setup.md#behind-a-cdn). With a log format from an earlier version that says `$remote_addr`, copy it again from the Setup page.
- An `access_log` here is added to any other the block already has.
- `"up":$request_length` is harmless with `TRAFFIC_UPLOAD` off. An older format without it keeps working and counts as download only.
- Nginx looks up the name in `server=` when it loads its configuration and refuses to start if it cannot find it. Use Pinhole's IP address if the name may not resolve at that moment.
- Pinhole reads the classic syslog layout nginx sends and RFC 5424. Anything else is ignored and counted.

## What is shown

- **Per visitor,** on a service's page: data and requests since the address was admitted. The numbers go when the entry ends.
- **By key,** on a service's page and the Keys page: each key's total, with a bar in the key's colour. A key's total survives its addresses coming and going.
- **Overview:** "Data today" and a 24-hour chart per service. On the network map, busier lines are wider.
- Traffic from an address with no entry (excluded ranges, refused requests) is counted as "(unattributed)" for the service.

Without traffic accounting, the charts and bars count the requests that `/verify` let through.

<!-- screenshot: By key bars and the 24-hour charts with down and up -->

## Down and up

With `TRAFFIC_UPLOAD=true`, every place shows two amounts: "down", what nginx sent to the visitor, and "up", what the visitor sent, such as `↓ 1.2 GB ↑ 34.0 MB`. The charts gain a third, "Data up".

"Up" is nginx's `$request_length`: the request line and headers as well as the body. So a visitor who uploads nothing still shows a few hundred bytes up per request. Stock nginx has no variable for the body alone that is fit for this. A body nginx never reads (a request refused early, or one over `client_max_body_size`) is not counted. If nginx terminates TLS, neither direction includes the TLS overhead.

## Persistence

The totals live in memory. With [`STATE_FILE`](database.md) the traffic is also written to the database once a minute, per service, key and visitor, and the totals are counted up again from it at start. Without it they start from zero after a restart.
