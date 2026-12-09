# Configuration

Pinhole is configured in two places: environment variables for the service itself, and a policy that says which services exist and who may open them. The policy normally lives in a JSON file.

Pinhole refuses to start on any mistake in either, with one `crit` log line that says what is wrong, so that a bad configuration cannot quietly weaken it.

## At a glance

Everything Pinhole can be told, in three tables.

### Environment variables

Set these on the container. Pinhole refuses to start on an invalid value.

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port of the `/verify` endpoint the proxy calls. |
| `HOST` | all interfaces | Address `/verify` listens on. |
| `LOG_LEVEL` | `info` | `debug`, `info`, `notice`, `warn`, `error` or `crit`. `debug` logs every request. |
| `TZ` | | Time zone for log timestamps and whole-day key expiry, such as `Europe/London`. |
| `CONFIG_FILE` | | Path of the policy file. Recommended. Exactly one of this and the next two must be set. |
| `HEADER_SECRET` | | Instead of a file: take policy from proxy headers named `x-nipw-<secret>-*`. 16 to 64 lowercase letters and digits. |
| `LEGACY_HEADERS` | | `true`: take policy from plain `x-nipw-*` headers, as the original project did. Unsafe unless the proxy clears them all. |
| `STATE_FILE` | | Path of the SQLite state database. Unset: memory only. |
| `ADMIN_PORT` | | Port of the admin panel. Must differ from `PORT`. The panel is off unless this and the password are both set. |
| `ADMIN_PASSWORD` | | Password for the user `admin`. At least 12 characters. |
| `ADMIN_HOST` | same as `HOST` | Address the admin panel listens on. |
| `ADMIN_THEME` | `auto` | Default theme: `auto`, `light`, `dark`, `contrast`, `rain`, `hackerman`, `router`, `console` or `teletext`. |
| `ADMIN_LANGUAGE` | `en-GB` | Language for browsers that ask for none of the 20 available. |
| `PROXY_UPSTREAM` | `http://nginx-pinhole:<PORT>` | The address the proxy reaches Pinhole at. Only changes the snippets on the Setup page. |
| `ALERT_NTFY_URL` | | Send alerts to this ntfy topic URL. |
| `ALERT_NTFY_TOKEN` | | Access token for a protected ntfy topic. Needs `ALERT_NTFY_URL`. |
| `ALERT_WEBHOOK_URL` | | Send one JSON document per alert to this URL. |
| `TRAFFIC_SYSLOG_PORT` | | UDP port on which nginx's access log arrives. Unset: traffic accounting is off. |
| `TRAFFIC_SYSLOG_HOST` | same as `HOST` | Address that listener binds to. Needs the port. |
| `TRAFFIC_SYSLOG_ALLOW` | private and loopback ranges | IPs or CIDR ranges allowed to send logs, comma-separated. Needs the port. |
| `TRAFFIC_UPLOAD` | `false` | `true` also counts what visitors send. Needs the port. |

Rules and detail: [environment variables in detail](#environment-variables-in-detail). To copy: [a complete environment block](#a-complete-environment-block).

### Policy file: service settings

One block per service under `"services"` (`"sites"`, the older name of the same object, is still accepted; a file with both is refused). Only the service name is mandatory, plus at least one rule (`keys`, `totp`, `geoAllow`, `geoDeny` or `ipExclude`).

| Setting | Type | Default | Meaning |
|---|---|---|---|
| `keys` | list of strings or key objects | none | The secrets that open the pinhole. With none, anyone who passes the other rules is let in. |
| `fixedTimeout` | `30s`, `15m`, `2h`, `1d` | `2h` | An entry ends this long after it was created, whatever happens. |
| `slidingTimeout` | same format | `5m` | An entry ends after this long without a request. |
| `publicUrl` | `https://` URL | none | The service's public address. Used to show complete invite and Check setup links, and QR codes. |
| `keyIsolation` | `true` / `false` | `true` | A key can be in use by only one IP address at a time. |
| `totp` | list of base32 secrets | none | Require a one-time code as well as the key when logging in. |
| `geoAllow` | list of country codes | none | Only these countries may connect. Unknown countries are refused. |
| `geoDeny` | list of country codes | none | These countries may not connect. Ignored when `geoAllow` is set. |
| `ipExclude` | list of IPs or CIDR ranges | none | These addresses skip every other check. |

### Policy file: key objects

An item of `keys` is a plain string (just the secret) or an object with these fields.

| Field | Required | Meaning |
|---|---|---|
| `key` | yes | The secret. No `:` in it, and not the word `logout`. |
| `label` | yes | Who the key is for. Shown in place of the key everywhere. 1 to 64 characters, unique within the service. |
| `expires` | no | When the key stops working: `2027-01-05` (the whole of that day) or a date-time with an offset or `Z`. |
| `colour` | no | The key's colour in the admin panel: `teal`, `blue`, `purple`, `pink`, `red`, `orange`, `amber`, `green`, `slate` or `brown`. |

Rules and detail: [the policy file](#the-policy-file). To copy: [a complete policy file, explained](#a-complete-policy-file-explained).

## A complete policy file, explained

This file uses every service setting and every key field. JSON has no comments, so the explanation follows it. Copy it, then delete what you do not need: only `services`, a service name and one rule are mandatory.

```json
{
  "services": {
    "jellyfin": {
      "publicUrl": "https://media.example.com",
      "keys": [
        { "label": "Me", "key": "9f2c7a1e5b8d4c3fa6e0d1b2c3d4e5f60718293a4b5c6d7e8f9012a3b4c5d6e7" },
        {
          "label": "Dave's TV",
          "key": "4a8e1c6f2b9d7e3a5c0f8b1d6e2a9c4f7b3e0d5a8c1f6b2e9d4a7c3f0b8e5d1a",
          "expires": "2027-01-05",
          "colour": "orange"
        },
        "c3d1f8a6e4b2097d5f3a1c8e6b4d2f0a9c7e5b3d1f8a6c4e2b0d9f7a5c3e1b8d"
      ],
      "keyIsolation": true,
      "fixedTimeout": "3h",
      "slidingTimeout": "30m",
      "geoAllow": ["GB", "IE"],
      "ipExclude": ["192.168.0.0/16", "fd00::/8"]
    },
    "photos": {
      "publicUrl": "https://photos.example.com",
      "keys": [{ "label": "Family", "key": "e7b5d3f1a9c8e6b4d2f0a8c6e4b2d0f9a7c5e3b1d9f7a5c3e1b9d7f5a3c1e8b6" }],
      "totp": ["JBSWY3DPEHPK3PXP"],
      "keyIsolation": false,
      "fixedTimeout": "1d",
      "slidingTimeout": "2h",
      "geoDeny": ["RU", "CN"]
    },
    "default": {
      "keys": ["0b9d8f7a6c5e4b3d2f1a0c9e8b7d6f5a4c3e2b1d0f9a8c7e6b5d4f3a2c1e0b9d"]
    }
  }
}
```

| Line | What it means |
|---|---|
| `"services": {` | The only top-level setting. Everything is per service. `"sites"` is its older name and still works; use one or the other, never both. |
| `"jellyfin": {` | A **service name**, which you choose. Letters and digits only, case-sensitive. The proxy selects it with `/verify?jellyfin`. Give each protected proxy host its own service: each service has its own keys and its own list of admitted addresses. |
| `"publicUrl": "https://media.example.com"` | The address visitors use for this service. Only used to show complete invite and Check setup links, and QR codes. |
| `"keys": [` | The secrets that open this service. Opening `https://media.example.com/?<key>` admits the visitor's IP address. |
| `{ "label": "Me", "key": "9f2c..." }` | A key object. `key` is the secret: make it with `openssl rand -hex 32`. `label` says whose it is, and is what the admin panel, logs and alerts show in place of the key. |
| `"expires": "2027-01-05"` | This key stops working at the end of that day, in the server's time zone. An address admitted with it loses access at the same moment. Good for a guest. |
| `"colour": "orange"` | The colour of this key's chip, bars and chart lines in the admin panel. |
| `"c3d1..."` | A plain-string key: just the secret, with no label, expiry or colour. The admin panel shows it as "key #2" with its first and last three characters. |
| `"keyIsolation": true` | One key, one network at a time: while an address is admitted with a key, the same key is refused from any other address. The default. It limits the damage of a shared or leaked key. |
| `"fixedTimeout": "3h"` | Access ends three hours after it was opened, whatever happens. The visitor opens the link again to continue. |
| `"slidingTimeout": "30m"` | Access ends sooner if no request arrives for 30 minutes. Each request restarts this clock, but never beyond the fixed timeout. |
| `"geoAllow": ["GB", "IE"]` | Only addresses in these countries can open or use the service. An address whose country is unknown is refused. |
| `"ipExclude": ["192.168.0.0/16", "fd00::/8"]` | These addresses skip every check and are always let in, with no key. Here: the home network, so devices at home never need a link. Only useful if requests from home reach the proxy with their private addresses. |
| `"photos": {` | A second service, for another proxy host, selected with `/verify?photos`. |
| `"totp": ["JBSWY3DPEHPK3PXP"]` | Logging in also needs a six-digit code from an authenticator app set up with this base32 secret: `https://photos.example.com/?<key>:123456`. Asked for at login only. Invites skip it. |
| `"keyIsolation": false` | Here the one "Family" key may be in use from several networks at once. |
| `"fixedTimeout": "1d"`, `"slidingTimeout": "2h"` | Longer access for this service. Units are `s`, `m`, `h` and `d`. |
| `"geoDeny": ["RU", "CN"]` | Addresses in these countries are refused. Use either `geoAllow` or `geoDeny` on a service: `geoDeny` is ignored when `geoAllow` is set. |
| `"default": {` | The service used when the proxy asks plain `/verify`, with no name. Optional. |
| `"keys": ["0b9d..."]` | The smallest useful service: one key, and the defaults for everything else (`2h` fixed, `5m` sliding, key isolation on). |

## A complete environment block

Every variable, in Compose form, commented out and showing its default or an example. Uncomment what you need. Exactly one of the three policy sources must be set, and nothing else is required.

```yaml
    environment:
      # --- the service ---
      #- PORT=3000                      # port of /verify, which the proxy calls
      #- HOST=                          # address /verify listens on; empty: all interfaces
      #- LOG_LEVEL=info                 # debug, info, notice, warn, error or crit
      #- TZ=Europe/London               # time zone for logs and whole-day key expiry; unset: the container's, normally UTC

      # --- where the policy comes from: set exactly one ---
      #- CONFIG_FILE=/config/pinhole.json   # recommended: the policy file
      #- HEADER_SECRET=                 # or: policy in x-nipw-<secret>-* headers; 16 to 64 of a-z and 0-9
      #- LEGACY_HEADERS=true            # or: policy in plain x-nipw-* headers; unsafe, for migration only

      # --- state ---
      #- STATE_FILE=/state/state.db     # SQLite database; unset: memory only, emptied by a restart

      # --- admin panel: off unless the first two are both set ---
      #- ADMIN_PORT=3001                # must differ from PORT
      #- ADMIN_PASSWORD=                # for the user "admin"; at least 12 characters
      #- ADMIN_HOST=                    # address it listens on; default: same as HOST
      #- ADMIN_THEME=auto               # auto, light, dark, contrast, rain, hackerman, router, console, teletext
      #- ADMIN_LANGUAGE=en-GB           # for browsers that ask for none of the 20 languages
      #- PROXY_UPSTREAM=http://nginx-pinhole:3000   # how the proxy reaches Pinhole; only changes the Setup page snippets

      # --- alerts: off unless a URL is set ---
      #- ALERT_NTFY_URL=https://ntfy.sh/a-long-random-topic
      #- ALERT_NTFY_TOKEN=              # only for a protected ntfy topic
      #- ALERT_WEBHOOK_URL=https://hooks.example.com/pinhole

      # --- traffic accounting: off unless the port is set ---
      #- TRAFFIC_SYSLOG_PORT=5514       # UDP port for nginx's access log; never publish it
      #- TRAFFIC_SYSLOG_HOST=           # address it binds to; default: same as HOST
      #- TRAFFIC_SYSLOG_ALLOW=          # who may send logs; default: private and loopback ranges
      #- TRAFFIC_UPLOAD=false           # true: also count what visitors send
```

Outside Docker the same names go in a `.env` file, one `NAME=value` per line. See `.env.example`.

## Environment variables in detail

What the tables above leave out: the rules each value must meet. Breaking one stops the start.

| Variable | Rules |
|---|---|
| `PORT` | A value that is not a number is treated as unset, so `3000` is used. |
| `HOST`, `ADMIN_HOST` | An address of the machine or container. In Docker leave `HOST` unset or `0.0.0.0` and control exposure with the port mapping. |
| `CONFIG_FILE`, `HEADER_SECRET`, `LEGACY_HEADERS` | Exactly one. None, or more than one, stops the start. `LEGACY_HEADERS` is on for `true`, `yes`, `1` or `on`. |
| `CONFIG_FILE` | The file must be readable and valid: see [the policy file](#the-policy-file). |
| `HEADER_SECRET` | 16 to 64 characters, lowercase letters and digits only. |
| `ADMIN_PORT`, `ADMIN_PASSWORD` | Both or neither. The port must be 1 to 65535 and differ from `PORT`. The password must be at least 12 characters. |
| `ADMIN_THEME` | One of the nine names. Capitals do not matter. |
| `ADMIN_LANGUAGE` | One of the [20 language tags](admin-panel.md#languages). `no` is accepted for `nb`. |
| `PROXY_UPSTREAM` | `http` or `https`, a host name or IP address, an optional port, and nothing after it: no path, query or user name. |
| `ALERT_NTFY_URL`, `ALERT_WEBHOOK_URL` | `https://`. Plain `http://` only for private or loopback IP addresses, host names without a dot, and names ending in `.local`, `.lan`, `.home.arpa` or `.internal`. No user name or password in the URL. See [Alerts](alerts.md#rules-for-the-urls). |
| `ALERT_NTFY_TOKEN` | Needs `ALERT_NTFY_URL`. Printable ASCII characters without spaces. |
| `TRAFFIC_SYSLOG_PORT` | 1 to 65535. Pinhole must be able to bind it. |
| `TRAFFIC_SYSLOG_HOST`, `TRAFFIC_SYSLOG_ALLOW`, `TRAFFIC_UPLOAD` | Each needs `TRAFFIC_SYSLOG_PORT` (`TRAFFIC_UPLOAD` only when it is on). `TRAFFIC_UPLOAD` is on for `true`, `yes`, `1` or `on`, and off for `false`, `no`, `0`, `off` or empty; anything else stops the start. |

One more variable exists but is not for you to set: `PINHOLE_COMMIT` is baked into the image when it is built, and is shown on the admin Status page.

## The policy file

Set `CONFIG_FILE` to a JSON file with one entry per service, as in [the complete example](#a-complete-policy-file-explained). The repository also has [`pinhole.example.json`](../pinhole.example.json).

- The services are listed under `"services"`. A file written before services had that name says `"sites"`, which is still accepted and means the same. A file with both is refused at start.
- Service names may contain only letters and digits, and are case-sensitive.
- The proxy chooses the service with the name after `/verify?`. Plain `/verify` and `/verify?default` are the same service, `default`. A service that is not in the file is refused.
- Each service has its own list of admitted addresses.
- The file is read once at start. Restart Pinhole after editing it.
- The file holds secrets. Keep it readable only by the user Pinhole runs as, and mount it read-only.
- An unknown setting anywhere in the file stops the start. So does a service with no rules at all: give each at least one of `keys`, `totp`, `geoAllow`, `geoDeny` or `ipExclude`.

### Service settings

The table is in [At a glance](#policy-file-service-settings). The rules:

| Setting | Rules |
|---|---|
| `keys` | A list. Each item is a non-empty string or a [key object](#key-objects). With no keys, anyone who passes the service's other rules is let in. |
| `fixedTimeout`, `slidingTimeout` | A number and a unit: `30s`, `15m`, `2h`, `1d`. |
| `publicUrl` | An absolute `https://` URL with no query, fragment or user name. See [`publicUrl`](how-it-works.md#publicurl). |
| `keyIsolation` | `true` or `false`, not a string. |
| `totp` | Base32 secrets. Several can be listed; a code from any of them is accepted. |
| `geoAllow`, `geoDeny` | [Two-letter ISO 3166-1 codes](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2), not case-sensitive. Private addresses always pass the country rules. GeoIP data is approximate; expect the occasional wrong answer. |
| `ipExclude` | Single addresses or CIDR ranges, IPv4 or IPv6. |

### Key objects

The table is in [At a glance](#policy-file-key-objects). The rules:

| Field | Rules |
|---|---|
| `key` | Required. Cannot contain `:` (it separates the key from a one-time code) and cannot be the word `logout`. |
| `label` | Required in an object. 1 to 64 printable characters, no control characters. Unique within the service, ignoring capitals. It may not be the same as one of the service's keys. |
| `expires` | A date (`2027-01-05`) means the whole of that day in the server's time zone (`TZ`). A date-time must carry an offset or `Z`: `2027-01-05T18:00:00Z` or `2027-01-05T18:00:00+01:00`. |
| `colour` | One of the ten names, capitals ignored. Without it a colour is chosen from the label, and no two keys of a service share one while colours are left. |

No other field is allowed in a key object.

### Key expiry

- An expired key never matches. The visitor gets the normal refusal, and the `warn` log line names the key's label.
- An address that logged in with an expiring key loses access at the moment the key expires.
- At start Pinhole warns, by label, about every key that has expired or expires within 7 days.
- A service whose keys have all expired still starts. It just refuses every login.

## Policy in secret-prefixed headers

If you would rather keep the policy in the proxy configuration, set `HEADER_SECRET` to a random string:

```
openssl rand -hex 16
```

Pinhole then reads policy only from headers whose names contain that secret, which a visitor cannot guess:

```nginx
proxy_set_header x-nipw-0f3a9c2b7d5e4a61-key "a-long-random-key";
proxy_set_header x-nipw-0f3a9c2b7d5e4a61-sliding-timeout "30m";
```

| Header (after `x-nipw-<secret>-`) | Repeatable | Same as |
|---|---|---|
| `key` | yes | `keys` |
| `key-isolation` (`enabled` / `disabled`) | no | `keyIsolation` |
| `totp` | yes | `totp` |
| `geoip-allow` | yes | `geoAllow` |
| `geoip-deny` | yes | `geoDeny` |
| `ip-exclude` | yes | `ipExclude` |
| `fixed-timeout` | no | `fixedTimeout` |
| `sliding-timeout` | no | `slidingTimeout` |

What you give up compared with the config file:

- Keys are plain strings. No labels, no expiry.
- No [invites](invites.md), and the admin panel's Keys page lists nothing.
- The secret is a single point of failure. Anyone who learns it can send policy headers of their own.

A request that arrives with no policy headers at all is refused, so a proxy host that was not configured fails closed.

In Caddy, write `header_up name value` to set a single value. `header_up +name value` appends to whatever the visitor sent.

The `x-nipw-` at the start of these names is kept from the original project. Proxies are configured with these names, and renaming them would silently break those setups.

## Legacy headers

`LEGACY_HEADERS=true` reads plain `x-nipw-key`, `x-nipw-ip-exclude` and so on, as the original project does. It exists to ease migration. Prefer either of the other two.

Reverse proxies pass a visitor's own request headers on unless the configuration overrides each one by name. So a visitor can send `x-nipw-ip-exclude: 0.0.0.0/0` and walk in. This mode is only safe if the proxy clears every `x-nipw-*` header it does not set:

```nginx
proxy_set_header x-nipw-ip-exclude "";
proxy_set_header x-nipw-key-isolation "";
proxy_set_header x-nipw-fixed-timeout "";
proxy_set_header x-nipw-sliding-timeout "";
proxy_set_header x-nipw-geoip-allow "";
proxy_set_header x-nipw-geoip-deny "";
proxy_set_header x-nipw-totp "";
```
