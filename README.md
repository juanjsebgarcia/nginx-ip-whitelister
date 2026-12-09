<p align="center"><img src="static/logo.svg" alt="Nginx Pinhole" width="360"></p>

# Nginx Pinhole

Nginx Pinhole is a small forward-authentication service written in Node.js. A reverse proxy (Nginx, Nginx Proxy Manager, Caddy) asks it whether each request may pass. A visitor who opens a link containing a secret key gets their IP address whitelisted for a while; everyone else gets a 403.

It exists for one job: letting friends and family reach something like Jellyfin or Emby from apps and TVs that cannot log in through a VPN or a login page.

- [Should you use this?](#should-you-use-this)
- [How it works](#how-it-works)
- [Quick start](#quick-start)
- [Configuration](#configuration)
  - [Environment variables](#environment-variables)
  - [Policy in a config file](#policy-in-a-config-file)
  - [Policy in secret-prefixed headers](#policy-in-secret-prefixed-headers)
  - [Legacy headers](#legacy-headers)
- [Reverse proxy setup](#reverse-proxy-setup)
- [Using it](#using-it)
- [Admin pages](#admin-pages)
- [Invites](#invites)
- [How a request is judged](#how-a-request-is-judged)
- [Running and building](#running-and-building)
- [If you suspect trouble](#if-you-suspect-trouble)
- [Migrating from upstream](#migrating-from-upstream)
- [Migrating from nginx-ip-whitelister (NIW)](#migrating-from-nginx-ip-whitelister-niw)
- [Development](#development)
- [Licence and credits](#licence-and-credits)

## Should you use this?

IP whitelisting is weak authentication. It is better than leaving a service open to the whole internet, and worse than almost everything else.

- **Whitelisting an IP admits everyone behind it.** Never log in from public Wi-Fi, a hotel, a workplace or a mobile connection: you would be admitting the whole building or the whole cell.
- **The key travels in the URL.** It ends up in browser history and proxy access logs, and nothing stops it being passed from friend to friend.
- **Prefer something stronger where you can:** a VPN (WireGuard, Tailscale), mutual TLS with client certificates, or a login provider such as Authelia or Authentik. Use Nginx Pinhole only for the devices those cannot serve.

If you do use it:

- Serve the site over HTTPS only. Without TLS the key is readable by anyone on the path.
- Use long random keys, one per person, for example `openssl rand -hex 32`.
- Keep Nginx Pinhole's ports off the internet and off untrusted networks. Only the reverse proxy should be able to reach them.

## How it works

1. The reverse proxy sends a sub-request to Nginx Pinhole's `/verify` endpoint for every incoming request, passing the visitor's IP address and the original URL.
2. Nginx Pinhole looks up the policy for that site and answers 200 (let it through) or 403 (refuse).
3. When the URL carries a valid key (`https://your.domain/?KEY`), Nginx Pinhole adds the visitor's IP to that site's whitelist. Later requests from the same IP pass without a key until the entry times out.

By default everything is held in memory, and restarting Nginx Pinhole empties every whitelist. Set [`STATE_FILE`](#keeping-whitelists-across-restarts) to keep them, and the traffic history, in a database file across restarts.

## Quick start

1. Create `pinhole.json` next to your compose file (see [`pinhole.example.json`](pinhole.example.json)):

   ```json
   {
     "sites": {
       "jellyfin": {
         "keys": ["paste-a-long-random-key-here"],
         "fixedTimeout": "3h",
         "slidingTimeout": "30m"
       }
     }
   }
   ```

2. Start Nginx Pinhole with [`docker-compose.yaml`](docker-compose.yaml) on a Docker network shared with your reverse proxy:

   ```
   docker compose up -d
   ```

3. Add this to the proxy host that serves Jellyfin (in Nginx Proxy Manager: the host's "Advanced" tab):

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

     # "jellyfin" selects the site; replace nginx-pinhole:3000 with Nginx Pinhole's address
     proxy_pass http://nginx-pinhole:3000/verify?jellyfin;
   }
   ```

4. Open `https://your.domain/?paste-a-long-random-key-here`. Your IP is now whitelisted.

With the [admin pages](#admin-pages) on, the **Setup** page (`/admin/setup`, in the navigation) shows this text for every site with the site's own name filled in, ready to copy, and has a ["Check setup" button](#checking-the-setup) for each site that tells you whether the proxy is wired correctly.

## Configuration

### Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port for the `/verify` endpoint. |
| `HOST` | all interfaces | Address to listen on. |
| `LOG_LEVEL` | `info` | One of `debug`, `info`, `notice`, `warn`, `error`, `crit`. |
| `CONFIG_FILE` | | Path to the policy file. **Recommended.** |
| `HEADER_SECRET` | | Take policy from request headers named `x-nipw-<secret>-*` instead. 16 to 64 lowercase letters and digits. |
| `LEGACY_HEADERS` | | `true` to take policy from plain `x-nipw-*` headers as upstream does. Unsafe unless the proxy clears every such header. |
| `ADMIN_PORT` | | Port for the [admin pages](#admin-pages). Needs `ADMIN_PASSWORD` too. |
| `ADMIN_HOST` | same as `HOST` | Address the admin pages listen on. |
| `ADMIN_PASSWORD` | | Password for the admin pages, at least 12 characters. Needs `ADMIN_PORT` too. |
| `ADMIN_THEME` | `auto` | The theme of the [admin pages](#admin-pages) for visitors who have not chosen one: `auto` (follows the device), `light`, `dark`, `contrast`, or one of the silly ones: `rain`, `hackerman`, `router`, `console`, `teletext`. Any other value stops the start (`paper` and `bios` were removed). |
| `ADMIN_LANGUAGE` | `en-GB` | The [language of the admin pages](#languages) for browsers that ask for none of the languages they come in: `ja`, `en-US`, `fr`, `es`, `de`, `it`, `nl`, `pt-PT`, `ru`, `ko`, `zh-Hant`, `zh-Hans`, `fi`, `sv`, `da`, `nb` (`no` is accepted for it), `pl`, `pt-BR`, `en-GB` or `tr` (capitals do not matter). Any other value stops the start. |
| `STATE_FILE` | | Path of the SQLite database in which whitelists, invites, the traffic history and the activity feed are kept across restarts. See [Keeping whitelists across restarts](#keeping-whitelists-across-restarts). Memory only when unset. |
| `ALERT_WEBHOOK_URL` | | Send a JSON document per [alert](#alerts) to this URL. |
| `ALERT_NTFY_URL` | | Send alerts to this [ntfy](https://ntfy.sh) topic URL, for example `https://ntfy.sh/my-secret-topic`. |
| `ALERT_NTFY_TOKEN` | | Access token for a protected ntfy topic. Needs `ALERT_NTFY_URL`. |
| `TRAFFIC_SYSLOG_PORT` | | UDP port to receive nginx's access log on, for [traffic accounting](#traffic-accounting-optional). Unset: the feature is off. |
| `TRAFFIC_SYSLOG_HOST` | same as `HOST` | Address the traffic listener binds to. |
| `TRAFFIC_SYSLOG_ALLOW` | private and loopback ranges | Comma-separated IPs or CIDR ranges that may send traffic logs. |
| `TRAFFIC_UPLOAD` | `false` | `true` also counts what visitors send (uploads), shown as "up" next to "down". Needs `TRAFFIC_SYSLOG_PORT`. |
| `PROXY_UPSTREAM` | `http://nginx-pinhole:<PORT>` | The address the reverse proxy reaches Nginx Pinhole at, for example `http://nginx-pinhole:3000` or `http://192.168.1.10:3000`. Only used in the [snippets the admin pages show](#snippets-on-the-admin-pages); it changes nothing about how Nginx Pinhole listens. `http` or `https`, a host name or IP address and an optional port, with nothing after it. |
| `TZ` | | Time zone for log timestamps, for example `Europe/London`. |

Exactly one of `CONFIG_FILE`, `HEADER_SECRET` and `LEGACY_HEADERS` must be set. Nginx Pinhole refuses to start otherwise, and also on any mistake in the config file, so that a bad configuration cannot quietly weaken it.

When running outside Docker you can put these in a `.env` file in the directory you start Nginx Pinhole from (see [`.env.example`](.env.example)). A missing `.env` file is fine; variables already set in the environment win over the file.

### Policy in a config file

Set `CONFIG_FILE` to a JSON file with one entry per site. The proxy chooses the site with the name after `/verify?`; plain `/verify` uses the site called `default`, and `/verify?default` is that same site, with the same whitelist. A site that is not in the file is refused.

```json
{
  "sites": {
    "default": {
      "keys": ["a-long-random-key"]
    },
    "jellyfin": {
      "keys": [
        { "label": "Mum", "key": "one-key-per-person" },
        { "label": "Dave's TV", "key": "a-key-for-the-tv", "expires": "2027-01-05" },
        "another-key"
      ],
      "keyIsolation": true,
      "totp": ["JBSWY3DPEHPK3PXP"],
      "geoAllow": ["GB", "IE"],
      "ipExclude": ["192.168.0.0/16"],
      "fixedTimeout": "3h",
      "slidingTimeout": "30m"
    }
  }
}
```

| Setting | Type | Default | Meaning |
|---|---|---|---|
| `keys` | list of strings or objects | none | Access keys. With no keys, anyone who passes the site's other rules is let in. Keys cannot contain `:`. A key is either a plain string or an object `{"label": "Mum", "key": "the-secret"}`; both kinds can be mixed in one list. The label says who the key was given to: it is shown on the [admin page](#admin-pages) and in the logs, so you never need to show the key itself. A label is 1 to 64 printable characters, without control characters, and must be different from the other labels of the site (capitals do not count). Nothing else is allowed inside the object except `expires` and `colour`, described below. |
| `keys[].expires` | date or date-time | never | Only inside a key object. The key stops working at this time. A plain date such as `2027-01-05` means the whole of that day, in the server's time zone (`TZ`): the key works until midnight at its end. A date-time must carry an offset or `Z`, for example `2027-01-05T18:00:00Z` or `2027-01-05T18:00:00+01:00`; one without it is refused at start-up, like any other mistake. See [Key expiry](#key-expiry). |
| `keys[].colour` | colour name | from the label | Only inside a key object. The colour of the key's chip, bars and chart lines on the [admin pages](#admin-pages): one of `teal`, `blue`, `purple`, `pink`, `red`, `orange`, `amber`, `green`, `slate`, `brown` (capitals do not matter). Anything else is refused at start-up. Without it, a key gets a colour from its label (or its position, when it has none), and no two keys of a site share one while there are colours left. Each theme draws the names in shades that suit it. |
| `keyIsolation` | `true`/`false` | `true` | A key can be in use by only one IP at a time within the site. |
| `totp` | list of base32 secrets | none | Require a one-time code as well as the key when logging in. |
| `geoAllow` | list of country codes | none | Only these countries may connect. Unknown countries are refused. |
| `geoDeny` | list of country codes | none | These countries may not connect. Ignored when `geoAllow` is set. |
| `ipExclude` | list of IPs or CIDR ranges | none | These addresses skip every other check. IPv4 and IPv6. |
| `fixedTimeout` | `30s`, `15m`, `2h`, `1d` | `2h` | An entry is removed this long after it was created, whatever happens. |
| `slidingTimeout` | same format | `5m` | An entry is removed after this long without a request. |
| `publicUrl` | absolute `https://` URL | none | Where visitors reach the site, for example `https://media.example.com`. No query, no fragment, no user name. Only used to show a complete [invite](#invites) link. |

Notes:

- Site names may contain only letters and digits, and are case-sensitive.
- Each site has its own whitelist. Give each proxy host its own site, or an IP that logged in to one will be admitted to the other.
- Country codes are [two-letter ISO 3166-1 codes](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2) and are not case-sensitive. Private addresses always pass the country rules. GeoIP data is approximate; expect the occasional wrong answer.
- The file holds secrets. Keep it readable only by the user Nginx Pinhole runs as, and mount it read-only.
- The file is read once at start. Restart Nginx Pinhole after editing it (which also empties the whitelists).

#### Key expiry

An expired key never matches: the visitor gets the normal refusal, and the log line (at `warn`) carries the key's label and says the key expired. Plain-string keys have no expiry.

An IP that logged in with an expiring key does not outlive the key: its entry's fixed timeout is cut short at the key's expiry time, and the whitelist check enforces that on every request, so the address loses access at that moment. The [admin page](#admin-pages) shows "key ends in ..." under such an entry.

At start-up Nginx Pinhole warns, by label, about every key that has already expired and every key that expires within 7 days. A site whose keys have all expired still starts, so that a forgotten date does not take the whole service down; it just refuses every login.

### Keeping whitelists across restarts

With `STATE_FILE` set (the compose example uses `/state/state.db`), Nginx Pinhole keeps its state in one SQLite database at that path: the whitelists, the invites, the traffic history and the activity feed. An image update or a reboot then does not lock out a TV that was let in, and the charts carry on where they stopped. Without it the same code runs on a database in memory, and everything is gone when Nginx Pinhole stops.

The database is read and written with Node's built-in `node:sqlite`, so there is nothing to install.

- **On start**, the database is opened if it exists. A missing file (or an empty one) is a normal first run: the database is made there. Entries that have expired in the meantime are ignored, with a warning. With `CONFIG_FILE`, entries of sites that are no longer in the file, and entries whose key is no longer in the file or has expired, are dropped too, with a notice that names counts and labels. With the header modes the keys are not known in advance, so entries are restored as they are and checked when their visitor next comes.
- **Coming from the JSON state file.** If `STATE_FILE` names a JSON state file of an earlier Nginx Pinhole (it is recognised by what is in it, not by its name), Nginx Pinhole imports it once into a database next to it, with `.db` in place of `.json` (`pinhole-state.json` becomes `pinhole-state.db`; a name without `.json` gets `.db` added). The JSON file is renamed to `<name>.imported-<date>` and never deleted, and a `notice` log line says what was done and asks you to set `STATE_FILE` to the new path. Until you do, Nginx Pinhole finds the database by itself at every start. Both versions that the last JSON release accepted (2 and 3) are imported; nobody has to log in again. If the database already exists next to a JSON file, Nginx Pinhole cannot tell which one you mean and refuses to start until one is moved aside.
- **A file that cannot be understood** (neither a database nor a JSON state file, a damaged database, a JSON file with an unknown version or malformed entries) stops Nginx Pinhole from starting, with one `crit` log line, instead of being silently replaced by an empty one. Move it aside (for example to `state.db.bad`) to start with empty whitelists. Nginx Pinhole also refuses to start if it cannot write the file.
- **Keys are never written.** An entry stores `scrypt(key, salt)` (N=2^15, r=8, p=1, 32 bytes, hex), where the salt is 16 random bytes made when the database is first created and kept in it (`meta`, base64). A short or guessable key therefore cannot be recovered cheaply from a leaked file. Making one hash takes about 40 ms on a laptop (more on a small server) and 32 MiB of memory; Nginx Pinhole makes the hash of every key in the config file once at start-up, so start-up takes that long per key, and never hashes on the request path (in the header modes a key is hashed the first time it logs in, then cached). An entry does not store its label or the key's expiry: they are looked up again from the config file when the database is loaded, so editing either takes effect at the next restart. Invite links are not stored either, only the SHA-256 of their token.
- **Labels are written**, in the traffic history and the activity feed, because that is what the history is counted by. A key without a label is named there as on the admin pages: its first and last three characters (`dav..210`), or `(hidden)` when it is shorter than 16 characters.
- **The file is still sensitive**: it lists the IP addresses of your visitors, when they logged in and how much they transferred. Nginx Pinhole creates the database, and the `-wal` and `-shm` files SQLite keeps next to it while it is open, with mode `0600`, and sets that mode again after writing. Do not put it anywhere other users can read.
- **When it is written:** a login, logout, delete, expiry, invite or activity event is written within a second, each batch in one transaction. What moves with every request (the "last accessed" time and the traffic counters) is added up in memory and written in one transaction every 60 seconds, never per request: after a crash at most the last minute of traffic is missing, and a visitor may lose that much of a sliding timeout. On `SIGTERM` or `SIGINT` (`docker stop`, Ctrl-C) Nginx Pinhole writes what is waiting, folds the write-ahead log into the database, closes it and exits.
- **Settings:** write-ahead logging, `synchronous=NORMAL`, a busy timeout of 5 seconds and foreign keys on. Nginx Pinhole is the only writer. Reading while it runs is safe: `sqlite3 -readonly /path/state.db`.
- **Versions:** the database records its schema version (`schema_version`). A newer Nginx Pinhole migrates an older database forward by itself when it starts. An older Nginx Pinhole refuses a database written by a newer one, with a `crit` line that says so; update Nginx Pinhole, or move the file aside.

#### What is in the database

Every time is in milliseconds since 1970 (UTC), every length of time in milliseconds, every size in bytes.

| Table | One row per | Columns |
| --- | --- | --- |
| `schema_version` | migration that was applied | `version`, `applied_at` |
| `meta` | setting of the database itself | `name` (`salt`, `created_at`), `value` |
| `whitelist_entries` | address that is let in to a site | `site`, `ip`, `created_at`, `last_seen_at`, `key_hash` (scrypt, hex; empty for an invite), `country`, `fixed_timeout_ms`, `sliding_timeout_ms`, `invite_id`, `devices` (the kinds of device seen, one bit each), `requests`, `bytes_down`, `bytes_up`, `traffic_first_at`, `traffic_last_at` |
| `invites` | invite | `id`, `token_hash` (SHA-256, hex), `site`, `label`, `created_at`, `redeem_by`, `access_ms`, `idle_ms` (NULL: the site's; 0: none), `redeemed_at`, `bound_ip`, `access_ends_at`, `revoked_at` |
| `traffic_5min`, `traffic_hour`, `traffic_day` | time bucket, site, key and visitor | `bucket` (the start of the bucket), `site`, `key_label`, `ip`, `requests`, `bytes_down`, `bytes_up` |
| `activity` | event of the activity feed | `id`, `at`, `kind`, `severity`, `site`, `ip`, `label`, `country`, `count` (how often it happened in a row) |

The default whitelist is the site `default`. In the traffic tables `key_label` is the label of the key (or of the invite, with " (invite)" after it), and `key_label` and `ip` are both empty for requests of addresses that were not let in, which are counted per site only. `bytes_up` stays 0 without `TRAFFIC_UPLOAD`, and both byte columns stay 0 without [traffic accounting](#traffic-accounting-optional), when only the requests that `/verify` let through are counted.

The three traffic tables hold the same traffic at three resolutions; every flush adds to all three, so a sum over any of them is complete for the time it still covers:

| Table | Bucket | Kept for |
| --- | --- | --- |
| `traffic_5min` | 5 minutes | 7 days |
| `traffic_hour` | 1 hour | 90 days |
| `traffic_day` | 1 day, from midnight in Nginx Pinhole's time zone (`TZ`) | for good |

The activity feed is kept for 90 days (and at most 50 000 events). Older rows are deleted once an hour. These numbers are fixed.

Traffic per key per day, for the last 30 days:

```sql
SELECT date(bucket / 1000, 'unixepoch', 'localtime') AS day, site, key_label,
       SUM(requests) AS requests, SUM(bytes_down) AS bytes_down, SUM(bytes_up) AS bytes_up
  FROM traffic_day
 WHERE bucket >= (unixepoch('now', '-30 days') * 1000) AND key_label <> ''
 GROUP BY day, site, key_label
 ORDER BY day, bytes_down DESC;
```

The visitors that transferred most this month:

```sql
SELECT ip, key_label, SUM(bytes_down + bytes_up) AS bytes, SUM(requests) AS requests
  FROM traffic_day
 WHERE bucket >= (unixepoch('now', 'localtime', 'start of month', 'utc') * 1000) AND ip <> ''
 GROUP BY ip, key_label
 ORDER BY bytes DESC
 LIMIT 10;
```

The busiest hours of one site in the last week:

```sql
SELECT strftime('%Y-%m-%d %H:00', bucket / 1000, 'unixepoch', 'localtime') AS hour, SUM(bytes_down) AS bytes_down
  FROM traffic_hour
 WHERE site = 'default' AND bucket >= (unixepoch('now', '-7 days') * 1000)
 GROUP BY hour
 ORDER BY bytes_down DESC
 LIMIT 10;
```

**How big it gets.** A simulated year of 5 sites, 20 keys and 50 visitors, each using two sites for four hours every day, made a database of 7.6 MB (about 129 000 traffic rows of some 60 bytes). The two finer tables stop growing after 7 and 90 days, so from then on it is the daily table that grows, by roughly 2 MB a year in that example. Writing a minute of that traffic took 0.2 ms.

The Status page has a "Reset traffic data" button, which deletes the three traffic tables and the totals after asking once more. Who is let in and the invites are kept.

In Docker the container's filesystem is read-only, so the file goes on a volume. The image has a `/state` directory that anyone can write to, which a named volume copies, so this works whatever `user:` you run as:

```yaml
    volumes:
      - pinhole-state:/state
    environment:
      - STATE_FILE=/state/state.db
volumes:
  pinhole-state:
```

A bind mount (`./state:/state`) does not copy anything from the image: create the directory on the host first and make it writable by the user the container runs as (`mkdir state && chown 65532:65532 state` for the image's default user, or the UID:GID from your compose file's `user:`). Nginx Pinhole refuses to start when it cannot write there.

### Policy in secret-prefixed headers

If you would rather keep the policy in the proxy configuration, set `HEADER_SECRET` to a random string, for example `openssl rand -hex 16`. Nginx Pinhole then reads policy only from headers whose names contain that secret, which a visitor cannot guess:

```nginx
proxy_set_header x-nipw-0f3a9c2b7d5e4a61-key "a-long-random-key";
proxy_set_header x-nipw-0f3a9c2b7d5e4a61-sliding-timeout "30m";
```

The `x-nipw-` at the start of these names is kept from the original project (nginx-ip-whitelister), here and in the [legacy headers](#legacy-headers): proxies are configured with these names, and renaming them would break those setups without a word.

| Header (after `x-nipw-<secret>-`) | Repeatable | Same as config file setting |
|---|---|---|
| `key` | yes | `keys` |
| `key-isolation` (`enabled`/`disabled`) | no | `keyIsolation` |
| `totp` | yes | `totp` |
| `geoip-allow` | yes | `geoAllow` |
| `geoip-deny` | yes | `geoDeny` |
| `ip-exclude` | yes | `ipExclude` |
| `fixed-timeout` | no | `fixedTimeout` |
| `sliding-timeout` | no | `slidingTimeout` |

Keys given in headers are plain strings: there is no way to label them or give them an expiry date. Use the config file if you want either.

A request that arrives with no policy headers at all is refused, so a proxy host that was not configured fails closed.

Treat the secret like a key: anyone who learns it can send policy headers of their own. The config file does not have this weakness, which is why it is recommended.

In Caddy, write `header_up name value` to set a single value. `header_up +name value` appends to whatever the visitor sent, which is only safe here because the visitor does not know the header name.

### Legacy headers

`LEGACY_HEADERS=true` reads plain `x-nipw-key`, `x-nipw-ip-exclude` and so on, as upstream does. Reverse proxies pass a visitor's own request headers to Nginx Pinhole unless the proxy configuration overrides each one by name, so a visitor can send `x-nipw-ip-exclude: 0.0.0.0/0` and walk in. This mode is only safe if the proxy clears every `x-nipw-*` header it does not set:

```nginx
proxy_set_header x-nipw-ip-exclude "";
proxy_set_header x-nipw-key-isolation "";
proxy_set_header x-nipw-fixed-timeout "";
proxy_set_header x-nipw-sliding-timeout "";
proxy_set_header x-nipw-geoip-allow "";
proxy_set_header x-nipw-geoip-deny "";
proxy_set_header x-nipw-totp "";
```

It exists to ease migration. Prefer either of the other two.

## Reverse proxy setup

The proxy must send Nginx Pinhole two headers of its own making, and must not let the visitor choose them:

- `X-Forwarded-For`: the visitor's IP address, exactly one. Requests without a valid one are refused.
- `X-Original-URI`: the URL the visitor asked for, which is where Nginx Pinhole looks for the key.

### Nginx and Nginx Proxy Manager

Nginx needs the [`auth_request` module](https://nginx.org/en/docs/http/ngx_http_auth_request_module.html); check `nginx -V`. In Nginx Proxy Manager, paste this into the proxy host's "Advanced" tab.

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

  # "jellyfin" selects the site; replace nginx-pinhole:3000 with Nginx Pinhole's address
  proxy_pass http://nginx-pinhole:3000/verify?jellyfin;
}
```

Use `$remote_addr`, not `$proxy_add_x_forwarded_for`. When the visitor sends no `X-Forwarded-For` of their own, Nginx passes on just their address and Nginx Pinhole accepts it; when they do send one, Nginx appends to it, Nginx Pinhole sees a comma-separated list and refuses the request. So that setting works for most visitors and fails for some. If Nginx itself sits behind another proxy or a CDN, configure [`real_ip`](https://nginx.org/en/docs/http/ngx_http_realip_module.html) first so that `$remote_addr` is the real visitor; otherwise everyone shares the CDN's address and one login admits them all.

### Snippets on the admin pages

With the [admin pages](#admin-pages) on, the Setup page (`/admin/setup`, "Setup" in the navigation) lists every site with the text above made for that site, each with a copy button (the text can also be selected and copied without scripts). A site's own page has a short "Proxy setup" section that says when the proxy last asked about the site and links to the site's part of the Setup page. For each site:

- **Nginx Proxy Manager:** what to paste into the proxy host's "Advanced" tab. With [traffic accounting](#traffic-accounting-optional) on it includes the site's `set $pinhole_site` and `access_log` lines with the right port, and the page shows the one `log_format` line that goes in `/data/nginx/custom/http_top.conf` once, at the top, above the sites.
- **Plain nginx:** the same lines, with comments saying which block each part belongs in.
- **Caddy:** the block below, marked untested.

Nginx Pinhole cannot know the address the proxy reaches it at. The snippets say `http://nginx-pinhole:<PORT>`, where `nginx-pinhole` is the name of Nginx Pinhole's container on the Docker network it shares with the proxy (`hostname: nginx-pinhole` in [`docker-compose.yaml`](docker-compose.yaml)), and the page says so. If your proxy uses another name or address, set `PROXY_UPSTREAM` (for example `PROXY_UPSTREAM=http://192.168.1.10:3000`) and the snippets use that.

The snippets hold only site names, Nginx Pinhole's address, ports and timeouts: never a key, a TOTP secret, a token or the admin password. In the header modes the `proxy_set_header x-nipw-...` lines hold keys, so the page reminds you of them and does not show them.

### Checking the setup

On the Setup page every site has a **Check setup** button, which proves whether the proxy is wired correctly instead of leaving you to guess:

1. Press "Check setup" for the site on the Setup page. The page shows a link, `<publicUrl>/?pinhole-probe=<token>` (or `/?pinhole-probe=<token>` to put after the site's address when the site has no [`publicUrl`](#policy-in-a-config-file)).
2. Open the link on a phone that is using mobile data, with Wi-Fi off, so that the request comes from outside your home network. The phone will most likely show "403 Forbidden", which is expected: **the link lets nobody in**. It only lets Nginx Pinhole see what the proxy sends.
3. Press Refresh on the Setup page (or switch Live on). It shows a checklist, and for everything that is wrong, what to change:

| Check | What a problem looks like |
|---|---|
| The request reached Nginx Pinhole | Nothing arrived within 10 minutes: the snippet is not on that proxy host, or the address after `proxy_pass` is wrong. |
| `X-Original-URI` arrived | "No X-Original-URI: add `proxy_set_header X-Original-URI $request_uri;`". Nginx Pinhole notices this from the site's other requests, as it cannot see the link without that header. |
| The proxy asked for this site | "Request reached Nginx Pinhole as /verify?default but this is the jellyfin site". |
| `X-Forwarded-For` was one valid address | Missing, not an IP address, or a list of several: "use `$remote_addr`, not `$proxy_add_x_forwarded_for`". |
| The address was a visitor's, and public | "X-Forwarded-For was 172.18.0.5, which is your proxy's own address: use `$remote_addr`". A private address is a warning: the link was opened from the home network, or something in front of the proxy hides the visitors' addresses. |
| `x-nipw-*` headers | With a config file none should arrive. If some did, the proxy passes a visitor's headers through: harmless with a config file, dangerous with `LEGACY_HEADERS`. |

It also shows the browser family that opened the link (such as "Chrome on Android") and the answer Nginx Pinhole gave.

What the check cannot see: a phone sends no `X-Forwarded-For` of its own, and then `$proxy_add_x_forwarded_for` produces the same single address as `$remote_addr`. So a pass does not prove which of the two the proxy uses; compare the proxy host with the snippet.

The section also says when the proxy **last asked Nginx Pinhole about the site** in ordinary traffic and whether that request looked right, and the Sites page has the same in a column, so a site that the proxy has never asked about ("Never") stands out.

How it is kept safe:

- A check can only be started from the admin pages (a POST with the per-process token). The token in the link is 32 random bytes; it works once, for 10 minutes, and at most 20 can be waiting at a time (one per site).
- The request that carries the link is judged as a visit **without a key**: Nginx Pinhole takes the query off before any other step sees it and answers exactly as it would for that visitor otherwise (403 for a stranger). It is not counted as a wrong key, so it cannot lock you out.
- A link with an unknown or expired token is not special in any way: it is a wrong key like any other, counted and [limited](#using-it) as such. Guessing a live token means guessing 256 bits.
- The token and the results live in memory only. They are never written to the logs, the state database, the alerts or the activity feed, and they are gone when Nginx Pinhole restarts.
- Nothing new is served on the `/verify` port: the checker only writes down what the proxy sent, and only when the admin pages are on.

### Caddy

Adapted from upstream's example and not yet tested against this fork.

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

## Using it

- **Log in:** open `https://your.domain/?KEY`. Every device behind the same public IP now has access, which is what makes casting to a TV work.
- **Log in with a one-time code:** `https://your.domain/?KEY:123456`. The code is needed only when logging in.
- **Log out:** `https://your.domain/?LOGOUT` removes your current IP.

**Guessing is limited.** Every wrong secret put in the URL counts against the address it came from: a wrong key, a wrong one-time code, a link that is unknown, expired, revoked or already used by another address. After 10 of them in 10 minutes (one count for all kinds together, IPv6 addresses counted by /64) Nginx Pinhole refuses every login attempt from that address, with 403, for the rest of those 10 minutes. The right key is refused too during that time, and the lockout is logged once, at `warn`, and raises the [`failures` alert](#alerts). Requests that put no key or code in the URL are never counted and never refused for this reason, and neither are devices that are already admitted: a TV that is whitelisted keeps working while someone else on the same network guesses. The one catch is a shared network. At a hotel or holiday let, another guest who guesses wrongly 10 times locks that address out for 10 minutes for everyone who is trying to log in from there; people already admitted are not affected, and logging in works again when the 10 minutes are over.

## Admin pages

The admin pages show who is whitelisted on each site, how much they use it, which keys exist and what has happened lately, and let you kick an address or manage invites. They are made for a phone as much as for a laptop. They are off unless both `ADMIN_PORT` and `ADMIN_PASSWORD` are set. They are served on their own port, never on the `/verify` port, so they can be bound or published separately.

Browse to `http://<host>:<ADMIN_PORT>/` and sign in as user `admin` with the password. After 10 failed sign-ins in 10 minutes from one address, that address is refused for the rest of those 10 minutes.

The password is sent with HTTP Basic authentication, which is only as private as the connection. Reach the admin port over the local machine, a VPN or an SSH tunnel, or put it behind your reverse proxy with TLS.

![Admin overview](admin_overview.png)

**Pages.** The header has the product name and the navigation; on a narrow screen tables turn into stacked cards and the navigation takes two lines.

- **Overview** (`/admin/`): a network map, then one card per site (below). The map has the sites on the left, in their configured order, and the visitors (the addresses let in right now) on the right, with one line for every site a visitor is let in to; a visitor let in to two sites has two lines. Visitors are placed opposite the sites they use, so that few lines cross. A solid ring is a visitor seen in the last five minutes, a dashed ring an idle one, and a "!" marks access that ends within five minutes. With traffic accounting a line is wider the more data it has carried in the last few minutes (the rate comes from the 5-minute totals per key, so two addresses sharing one key share its rate), small dots drift along it in the direction most of the data is going (towards the site only with `TRAFFIC_UPLOAD`, when more is going up than coming down), and an idle line is dashed; without it every line is plain. Pointing at a site or a visitor, moving the keyboard focus to it or tapping it picks out its lines and shows a card with the details: label, address, country, time left per site and the data. Each node is a link to the site's or the visitor's page (on a touch screen the first tap shows the card and the second follows the link). Above ten visitors the idle ones are folded into one "N idle" node; selecting it draws them all (`/admin/?map=all`). The map draws at most 30 sites and 30 visitors. The picture on a node (television, phone, tablet, computer, app) and the small count beside it are a guess from the `User-Agent` headers the proxy passes on with each check: Nginx Pinhole keeps only which of those five kinds an address has shown, in memory, never the header. Screen readers get the same information as a list. Without scripts the map is a still picture with working links. Under it, one card per site with the visitors now, the data today (or the requests today, without [traffic accounting](#traffic-accounting-optional)), the pending invites and the latest login, and a small chart of the requests over the last 24 hours (and of the bytes, with traffic accounting). With `TRAFFIC_UPLOAD`, data is shown everywhere as two amounts, ↓ down and ↑ up, and the upload has a chart of its own.
- **Sites** (`/admin/sites`, and one page per site): the site's visitors with address, country, who (the key's label with its colour chip), when they signed in, the fixed and the idle time left, when they were last seen, and (with traffic accounting) requests and data, each with a Kick button, and "Kick everyone". Under it a "By key" section with a bar per key, in the key's colour, of data (or requests), the site's [invites](#invites), and a short "Proxy setup" section that says when the proxy last asked about the site and links to the Setup page. An address links to its **visitor page**: how it was let in (which key or invite), its country, when its access ends, the latest events about it, and Kick.
- **Keys** (`/admin/keys`): every key of the config file, by label, or "key #N" with its first and last characters when it has none (never the whole key), with its colour, its expiry (flagged "Expires soon" within 7 days, and "Expired"), when it was last used, the addresses on it now and its totals since Nginx Pinhole started. Keys are only listed when the policy is in a config file.
- **Invites** (`/admin/invites`): the [invites](#invites) of every site. Next to each form the page says that the link and its QR code are shown once after the invite is made, and, for a site without a `publicUrl`, that setting one gives a full link and a QR code.
- **Setup** (`/admin/setup`): for every site, the [text to paste into the reverse proxy](#snippets-on-the-admin-pages), the ["Check setup" button](#checking-the-setup) with its results, and when the proxy last asked about the site. With traffic accounting the one line for `http_top.conf` is shown once at the top.
- **Activity** (`/admin/activity`): the latest security events, newest first: logins, logouts, kicks, invites made, opened, refused from another network and revoked, wrong keys or codes, lockouts, wrong admin passwords, and test alerts. It is fed by the same calls that raise the [alerts](#alerts), so the two always agree. Repeats of the same failure within a minute count as one line.
- **Status** (`/admin/status`): how this instance is set up and whether its parts work. See [Status page](#status-page).

The "Who" column shows the label of the key an address logged in with. A key without a label shows its first and last three characters, or `(hidden)` when it is shorter than 16 characters; a key is never shown in full, and an invite's link is shown once, on the page that makes it. When the key has an expiry date, the column also says how long is left ("key ends in 2d 3h"), and the time left never shows more than that.

**Themes.** The switcher in the header offers Automatic (follows the device's light or dark setting), Light, Dark and High contrast, and five that are not meant seriously:

- **Digital rain** (`rain`): green monospace on black, with faint glyphs falling behind the content.
- **Hackerman** (`hackerman`): purple, magenta and cyan, a grid running to the horizon behind the header and faint scanlines. With Live on, a new login is announced with "I'm in.".
- **Router, 2004** (`router`): pale blue and grey, tabs, small type and bevelled buttons. The header has a lamp per site that the page shows: lit while the site has visitors, blinking when its counters have just moved.
- **Console grey** (`console`): the grey plastic of a mid-1990s games console: a dark bar with a green power lamp and a stripe of blue, teal, yellow and red under it, and rounded grey panels and buttons.
- **Teletext** (`teletext`): primary colours on black, a double-height title, a page number and a clock.

They show the same pages and the same data as the others, use only the fonts of the device, and keep their text readable (WCAG AA contrast). What moves in them (the rain, the blinking lamps, the ticking clock, the way the announcement arrives) stands still when the device asks for reduced motion. The value in brackets is the one for `ADMIN_THEME`. The "Paper" and "BIOS setup" themes have been removed: a browser that had chosen one of them gets the default theme, and `ADMIN_THEME=paper` or `ADMIN_THEME=bios` is refused at start-up like any other unknown name.

Light and dark use the mint green `#81d4b8` as their accent. The choice is a form that posts to the server, which keeps it in a cookie (`admin_theme`, for the admin paths only, `SameSite=Strict`, `HttpOnly`, and `Secure` when the request came over HTTPS); so it works without scripts and a page is already in its theme when it is first drawn. `ADMIN_THEME` sets the theme for visitors who have not chosen one.

<a id="languages"></a>**Languages.** The admin pages come in 20 languages: Japanese, English (US), French, Spanish, German, Italian, Dutch, Portuguese (Portugal), Russian, Korean, Chinese (Traditional), Chinese (Simplified), Finnish, Swedish, Danish, Norwegian Bokmål, Polish, Portuguese (Brazil), English (UK) and Turkish. A page is in the language the browser asks for (`Accept-Language`, by its preferences: plain `pt` is the Portuguese of Portugal unless Brazil is named, `zh-TW` and `zh-HK` are Traditional Chinese and other Chinese is Simplified, `no` and `nn` are Bokmål, plain `en` is British unless `en-US` is named). The selector next to the theme in the header overrides that, with each language listed under its own name. Like the theme, the choice is a form that posts to the server and is kept in a cookie (`admin_lang`, for the admin paths only, `SameSite=Strict`, `HttpOnly`, and `Secure` over HTTPS), so it works without scripts. `ADMIN_LANGUAGE` sets the language for browsers that ask for none of these; without it that is British English.

Numbers, dates and lengths of time follow the language (`1,2 MB` in German), always with the 24-hour clock and decimal units. Only the admin pages are translated: log lines, alerts, start-up errors and the text to paste into the proxy stay in English, and so do the names of settings and headers.

British English is the source text. **The other languages are machine translations that no native speaker has reviewed**, so expect the odd stiff or wrong phrase; corrections are very welcome. Each language is one file, `lib/i18n/<language>.ts`, with a short glossary at the top and one line per message under the same key as in `lib/i18n/en-GB.ts`: edit the line and open a pull request. `npm test` checks that every language has every message, the same placeholders (`{name}`) as the source, and the plural forms its grammar needs, so a correction cannot leave a gap.

**Live view.** Without scripts, "Refresh" reloads the page. With scripts, the toolbar also has a "Live" switch (off by default, remembered in the browser) and an activity dot. The page checks itself against the server every 15 seconds; with Live off the dot turns green and pulses when there is something new (press it to refresh in place), and with Live on the page content is replaced every 5 seconds without a reload, keeping the scroll position. Nothing is replaced while a form control is being used or has been edited, while text is selected or while an invite link is on show, and nothing is fetched while the tab is hidden. The script only takes content from the same server, from the page it is on. The network map is not swapped abruptly: visitors that are still there glide to their new places and their lines follow, new ones fade in and those that left fade out. Animation stops when the device asks for reduced motion: the map then has no drifting dots and changes in one step.

**What is kept, and where.** The pages draw the charts and the activity feed from memory: requests and bytes per site and per key in 5-minute buckets for 24 hours (288 buckets of two numbers, or three with `TRAFFIC_UPLOAD`, at most 100 site series and 400 key series), and the latest 500 events. With [`STATE_FILE`](#keeping-whitelists-across-restarts) both are also written to the state database and read back from it at start, so they survive a restart; without it they start empty (the pages say which). The requests in the charts are the ones nginx logs with [traffic accounting](#traffic-accounting-optional), or without it the requests that `/verify` let through.

**Security.** All pages are server-rendered with every value escaped, and are sent with a strict Content-Security-Policy (`default-src 'none'`, a per-response nonce for the one style sheet and one script, no inline styles or handlers, no external assets: fonts, charts and icons are system fonts and inline SVG). Everything that changes something is a POST with the per-process token in the form body, never in a link: kick, theme, language, invite create and revoke, starting a setup check, and the test alert.

### Status page

The Status page (`/admin/status`) is read-only, apart from its "Send test alert" buttons and the "Reset traffic data" button. It shows no secret: no key, one-time code secret, password, token or `HEADER_SECRET`, and of an alert URL only the scheme and host. It has:

- **Version:** the version of Nginx Pinhole, the git commit the image was built from (the published images carry it; it says "unknown" when Nginx Pinhole runs from source or the image was built without `--build-arg PINHOLE_COMMIT=...`), the Node.js version, when Nginx Pinhole started, and the month of the bundled GeoIP country database (for example `2026-12`; it is refreshed every month).
- **Security checklist:** each line says OK, Check (with what to do) or Note (does not apply, or cannot be told):
  - the admin password has at least 12 characters;
  - the admin pages listen on a loopback or private address. It says Check when they listen on every interface (`ADMIN_HOST` and `HOST` unset, or `0.0.0.0`) or on a public address. Inside a container listening on every interface is usual, and is fine as long as the admin port is not published, or is published on a loopback or private address only (`127.0.0.1:3001:3001`); Nginx Pinhole cannot see how the port is published, so the line stays on Check;
  - the policy does not come from `LEGACY_HEADERS`;
  - the state database has permissions `0600`;
  - every alert destination uses HTTPS;
  - the lockout numbers (10 wrong guesses in 10 minutes, for logins and for the admin sign-in; they are fixed).
- **Policy:** where it comes from (the config file's path, secret-prefixed headers, or legacy headers with their warning) and, with a config file, one card per site, headed by the site's name and `publicUrl`, with a few labelled lines in plain words: "Keys" (for example "5 keys: 4 labelled, 1 unlabelled; 1 expires within 7 days"), "One-time codes" (on or off), "Countries" (those allowed and denied, or "any"), "Always let in" (the `ipExclude` ranges, or "none"), "Access lasts" (the fixed timeout, such as "2 hours"), "Ends after idle" (the sliding timeout, such as "5 minutes") and "Live invites".
- **State file** (the [state database](#keeping-whitelists-across-restarts)): its path (or "in memory"), its schema version, the time of the last successful write and of the last traffic flush, its size, how many whitelist entries and invites there are, the number of rows in each table and the day of the oldest traffic data. Under it is the "Reset traffic data" button: it leads to a page that asks once more ("This deletes all traffic history and totals. Who is let in and invites are kept."), and only the button there deletes the traffic tables and the totals. Both steps are POSTs with the token, the reset is logged and appears in the activity feed, and nothing depends on scripts.
- **Alerts:** for the webhook and for ntfy, whether it is on, the scheme and host it goes to, how the latest delivery and the latest test went and when, and the "Send test alert" button (see [Alerts](#alerts)).
- **Traffic accounting:** whether it is on, the UDP address it listens on, whether upload counting (`TRAFFIC_UPLOAD`) is on, and how many packets were accepted and ignored since Nginx Pinhole started.
- **Admin pages:** the address and port they listen on, the default theme and the default language.

## Invites

An invite is a link for a one-off guest, such as a TV in a holiday let or a friend's flat. A long-lived key is the wrong tool for that. You make the invite on the admin page (from your phone, say) and send the link. The first network that opens it gets access for the time you chose; the link is then bound to that network, and is worthless if forwarded.

Invites need `CONFIG_FILE`. With the header modes the admin page says they are unavailable and the invite routes refuse. A site without keys has none either, as it lets everyone in already.

**Making one.** In the site's "Invites" section give a label (the same rules as a key label: 1 to 64 printable characters; it is shown on the admin page, in the logs and in alerts), then choose:

| Setting | Choices | Default |
|---|---|---|
| Link works for | how long the link can be opened for the first time: 1h, 24h, 48h, 7d | 48h |
| Access lasts | how long access lasts once it is open, whatever the guest does: 4h, 24h, 3d, 7d, 14d | 24h |
| Idle timeout | the sliding timeout of that access: the site's own, 1h, 12h, or none | site default |

The next page shows the link once, with a copy button. Nginx Pinhole does not keep the token (32 random bytes, 43 characters, with no prefix so that the service is hard to recognise), only its SHA-256, so the link cannot be shown again; make another invite if you lose it. The link is `<publicUrl>/?<token>` when the site has a [`publicUrl`](#policy-in-a-config-file); without it the page shows `/?<token>` and you add the site's address in front. With a `publicUrl` the page also shows a QR code of the link, so that a guest's phone or tablet on the right network can scan it from your screen. The code is drawn by Nginx Pinhole itself into that one page (no external service sees the link) and, like the link, is shown only once. A link longer than 213 bytes gets no QR code and the page says so; that takes a `publicUrl` of more than 168 characters. The form and the Revoke buttons carry the same per-process token as the delete buttons, in the request body.

**Opening it.** In [the order a request is judged](#how-a-request-is-judged), an invite link is looked at after the whitelist check and before the TOTP and key checks:

- A visitor who opens a pending link is let in: the address is whitelisted as `<label> (invite)` with the invite's access duration as its fixed timeout and its idle timeout as its sliding one (no sliding timeout at all for "none"; "site default" is the site's value at that moment). The invite is now bound to that address.
- **Not checked:** the one-time code (`totp`), because a guest has no authenticator app and the invite is itself the one-time secret; and key isolation, because an invite is not a key. **Still checked:** the geo rules and `ipExclude`, as for everyone. A refusal for the country does not use the invite up.
- The same address opening the link again while its access lasts is simply already whitelisted. A different address opening it while the access lasts is refused (403), counted as a failed key attempt for that address, and raises the high priority `invite_reuse` alert: the link was forwarded or intercepted.
- A link that was not opened in time, was revoked, or whose access has ended is refused like a key that does not exist. This includes access that ended early because the guest was idle for longer than the idle timeout, or was removed with "delete" on the overview: the link is spent, make a new one. An address that is already whitelisted by other means is let in as usual and never reaches the invite.

**Managing them.** Each site lists its invites with the label, a status (`pending until <time>`, `redeemed by <ip> at <time>, access ends <time>`, expired, revoked), the creation time and a Revoke button. Revoking a redeemed invite also removes the whitelist entry it made. Expired and revoked invites stay in the list for 7 days, then are purged. A site can have at most 50 live (pending or in use) invites; creating more is refused.

**Alerts.** With [alerts](#alerts) on: `invite_created` (low), `invite_redeemed` (default) and `invite_reuse` (high). None of them contains the token. `invite_reuse` is sent once per invite and address (IPv6 by /64) per 10 minutes, however often the link is tried.

**Persistence.** With [`STATE_FILE`](#keeping-whitelists-across-restarts) set, invites (token hash, label, site, times, status, bound address, settings) are kept in the state database and survive a restart, together with the whitelist entries they made. Invites of a site that is no longer in the config file are dropped at start, with a notice. Without `STATE_FILE` they live in memory only, and the admin page says that they will be lost on restart.

## Alerts

Nginx Pinhole can tell you when keys are used, so you can spot misuse and see whose key was lost or leaked. Alerts are off unless `ALERT_WEBHOOK_URL` or `ALERT_NTFY_URL` is set; set one or both. Sending never delays the answer to the proxy: it happens after the decision, in the background, with a 5 second timeout and no redirects. A failed delivery is logged as a warning, at most once a minute per destination, and otherwise ignored.

| Event | When | ntfy priority |
|---|---|---|
| `login` | An IP was added to a whitelist with a key. It says so when the key was used from a network it has not been used from since Nginx Pinhole started (a /24 for IPv4, a /64 for IPv6) or from a new country. | default; high for a new network or country |
| `failures` | One IP (IPv6 by /64) made 10 wrong key, TOTP or invite attempts within 10 minutes, and is now [locked out](#using-it) for the rest of the window. One alert per IP per window. A visit without a key is not an attempt. | high |
| `admin_lockout` | The admin sign-in locked an address out. | high |
| `logout` | A visitor used `?LOGOUT` and was removed. | low |
| `invite_created` | An [invite](#invites) was made on the admin page. | low |
| `invite_redeemed` | An invite link was opened for the first time and its address was let in. | default |
| `invite_reuse` | A redeemed invite link was opened from another address. One alert per invite and address per 10 minutes. | high |

Requests that are already whitelisted, `/healthz`, `/approve` and `/reject` never alert. The first login of a key after Nginx Pinhole starts has nothing to be compared with, so it is not called a new network (the webhook says `firstUseSinceStart`). The memory of known networks lives in the process: it is bounded and starts empty after a restart.

At most 30 notifications per minute are sent to each destination. Events beyond that are counted, and one extra notification (`suppressed`, "N further events were not sent") goes out when the minute is over.

**Testing a destination.** The admin [Status page](#status-page) has a "Send test alert" button for each destination that is set. It sends one notification that is marked as a test (the event `test`; for ntfy the title `Nginx Pinhole: test alert`, the text `This is a test from the admin panel at <time>.` and low priority) the same way as every other alert, but waits for the answer, up to the usual 5 seconds, and then says whether it was delivered or why not: the HTTP status the destination answered with, a timeout, a DNS or TLS failure, a refused connection. The reason never repeats the path or token of the destination. At most one test per destination is sent every 10 seconds; tests do not count towards the 30 per minute. Each test is listed in the Activity feed as "Test alert sent to `<host>`: OK" or "failed".

URLs must start with `https://`. `http://` is accepted only for loopback and private addresses and for names without dots (such as a Docker service name), where the traffic stays on your own network; a public `http://` URL would send visitor addresses and labels in the clear. A malformed URL stops Nginx Pinhole from starting. The URLs are secrets (an ntfy topic name is the password of an open topic, and a webhook URL often holds a token): Nginx Pinhole logs only their host, never the path, query string or token.

Example for ntfy, with a protected topic on your own server:

```yaml
    environment:
      - ALERT_NTFY_URL=https://ntfy.example.com/pinhole
      - ALERT_NTFY_TOKEN=tk_replace_with_your_token
```

A lock-screen message reads `Mum logged in on jellyfin from 81.2.69.160 (GB)`, with the title `Nginx Pinhole: login`.

### Webhook documents

Each event is one `POST` with `Content-Type: application/json`. Every document has `version` (currently `1`), `event` and `time` (ISO 8601, UTC). New fields may be added within a version; existing ones keep their meaning.

```json
{
  "version": 1,
  "event": "login",
  "time": "2030-01-01T10:15:00.000Z",
  "site": "jellyfin",
  "label": "Mum",
  "keyIndex": 0,
  "ip": "81.2.69.160",
  "network": "81.2.69.0/24",
  "country": "GB",
  "newNetwork": false,
  "newCountry": false,
  "firstUseSinceStart": true,
  "fixedExpiresAt": "2030-01-01T12:15:00.000Z",
  "slidingExpiresAt": "2030-01-01T10:20:00.000Z",
  "keyExpiresAt": "2030-01-05T00:00:00.000Z"
}
```

- `login`: as above. `site` is `default` for the default whitelist. `label` is the key's label, or `key #N` for a key without one, where N counts from 0 in the site's `keys` list, as the log lines do. `country` is `null` when unknown. `fixedExpiresAt` is when the entry ends whatever happens (never later than the key's expiry); `keyExpiresAt` is when the key stops working, and is left out for a key without an `expires` date (the ntfy text mentions it only when it is within 7 days); `slidingExpiresAt` is when it ends if the visitor stops (it moves on while they keep using it).
- `failures`: `site`, `ip`, `network`, `attempts` (10) and `windowSeconds` (600).
- `admin_lockout`: `ip`, `attempts` and `windowSeconds`.
- `logout`: `site`, `label` (`null` for a key without one) and `ip`.
- `invite_created`: `site`, `label` and `redeemBy` (the last moment the link can be opened for the first time).
- `invite_redeemed`: `site`, `label` (the invite's, without " (invite)"), `ip`, `network`, `country` and `accessEndsAt`.
- `invite_reuse`: `site`, `label`, `boundIp` (the address the invite is bound to), `ip` (the one that tried) and `country`.
- `suppressed`: `suppressed` (the number of events held back) and `windowSeconds`.
- `test`: `message` (`This is a test from the admin panel at <time>.`, in the server's time zone). Sent only by the "Send test alert" button of the admin Status page; a receiver can ignore it or use it to check its own set-up.

Privacy: alerts contain visitor IP addresses, countries, site names and key labels, so they go to whoever runs the receiving service. They never contain an access key, the wrong keys or codes that visitors typed, or any password.

## Traffic accounting (optional)

Nginx Pinhole only sees nginx's authentication requests, never the responses, so it cannot count bytes itself. Nginx can, and can send its access log to Nginx Pinhole over syslog (UDP). With that, the admin page shows how much data each whitelisted visitor, and each key, has received and, if you ask for it with `TRAFFIC_UPLOAD`, has sent (for example photos backed up into a photo library). It is off unless `TRAFFIC_SYSLOG_PORT` is set.

| Variable | Default | Meaning |
|---|---|---|
| `TRAFFIC_SYSLOG_PORT` | | UDP port to listen on. Nginx Pinhole refuses to start if it cannot bind it. |
| `TRAFFIC_SYSLOG_HOST` | same as `HOST` | Address to bind to. |
| `TRAFFIC_SYSLOG_ALLOW` | private and loopback ranges | Comma-separated IP addresses or CIDR ranges. Datagrams from any other source address are ignored. |
| `TRAFFIC_UPLOAD` | `false` | `true` also counts the bytes visitors send, from the `up` field of the log format below. When it is off the field is ignored and nothing about uploads is shown. Nginx Pinhole refuses to start if it is set without `TRAFFIC_SYSLOG_PORT`, or to anything but `true` or `false`. |

Keep the UDP port on the Docker network (see the commented lines in [`docker-compose.yaml`](docker-compose.yaml)); never publish it.

On the nginx side, define the log format once at `http` level. Then, in each protected `server` (or `location`), say which site it is with `set` and log to Nginx Pinhole:

```nginx
# http level, once
log_format pinhole_traffic escape=json '{"site":"$pinhole_site","ip":"$remote_addr","bytes":$bytes_sent,"up":$request_length,"status":$status}';

# in each protected server or location: the name after /verify? (or default)
set $pinhole_site jellyfin;
access_log syslog:server=nginx-pinhole:5514,tag=pinhole,nohostname pinhole_traffic;
```

- `site` is the name you pass Nginx Pinhole after `/verify?`. For the default whitelist (plain `/verify`) write `default`; an empty `site` also means the default whitelist. This matters because a server block that forgets its `set` logs an empty string (checked with nginx 1.30), so its traffic is counted for the default whitelist, usually as "(unattributed)", rather than lost. If no block sets `$pinhole_site` at all, nginx refuses the `log_format` ("unknown variable"). Site names are letters and digits only.
- `log_format` is only allowed at `http` level, and `set` is allowed in `server` and `location`, so one format serves every site. `access_log` with a `syslog:` target is allowed wherever `access_log` is (`http`, `server`, `location`); an `access_log` here is added to any other `access_log` the block already has.
- `escape=json` (nginx 1.11.8 and later) makes nginx escape the variables as JSON, so a hostile value cannot break the document. `$bytes_sent` is the number of bytes sent to the client, headers included. `$request_length` is the number of bytes of the request that nginx read from the client: the request line, the headers and the body (see "up" below). `ip` must be `$remote_addr`, the same address you pass Nginx Pinhole in `X-Forwarded-For`. If nginx is behind another proxy, use the same `real_ip` setup as for the authentication request.
- `tag` is free text and `nohostname` (nginx 1.9.7 and later) leaves the hostname out; Nginx Pinhole reads both forms. Over UDP nginx sends one datagram per request, such as `<190>Dec  8 19:45:42 pinhole: {"site":"jellyfin",...}` (priority, time, optional hostname, tag, message). Nginx Pinhole also reads the RFC 5424 layout. Anything else is ignored; ignored datagrams are counted and logged at debug level at most once a minute.
- `up` is optional. A `log_format` from before it existed, without `"up":$request_length`, keeps working: its lines count as download only. With `TRAFFIC_UPLOAD` off Nginx Pinhole does not look at the field at all, so the format above is safe to use either way.
- Nginx looks up the name in `server=` when it loads its configuration, and refuses to start if it cannot find it. If Nginx Pinhole may be unreachable by name at that moment, use its IP address.

**Nginx Proxy Manager.** The `set` and `access_log` lines go in the proxy host's "Advanced" tab, like the `auth_request` lines. The `log_format` line must be at `http` level, which the Advanced tab is not. NPM's documentation says that files under `/data/nginx/custom` are included in its generated configuration, and that `http_top.conf` there is "included at the top of the main http block" ([advanced configuration](https://nginxproxymanager.com/advanced-config/)). So put the `log_format` line in `/data/nginx/custom/http_top.conf` (the file is optional and you create it) and restart NPM. NPM's own `nginx.conf` agrees: its `http` block has `include /data/nginx/custom/http_top[.]conf;` before it includes the proxy hosts, and the "Advanced" tab's text is put at `server` level of the proxy host. This was checked against the documentation and NPM's source, not against a running NPM; if your version does not pick the file up, the proxy host will fail its configuration test because the format name is unknown. The [admin pages show both pieces](#snippets-on-the-admin-pages) for each site, with the right port.

What is shown, on the [admin pages](#admin-pages):

- On a site's page, per visitor: "Data" (bytes sent to that address since it was whitelisted, such as `1.2 GB`) and "Requests". When an entry is removed or expires, its numbers go with it; a visitor who logs in again starts from zero.
- On a site's page, a "By key" section: each key label's total data and requests since Nginx Pinhole started, with a bar relative to the biggest in the key's colour, and how many IPs are on that key now. A key's total survives its addresses coming and going. A key without a label is listed by the same short hint as in the "Who" column. Traffic from an address that has no entry (excluded ranges, refused requests) is counted as "(unattributed)" for the site.
- The Overview shows "Data today" and a chart of the bytes over 24 hours, and the Keys page the totals per key.
- With the feature off these are left out; the charts and bars then count requests.

**Down and up.** With `TRAFFIC_UPLOAD=true`, every place above shows two amounts: "↓ down", what nginx sent to the visitor, and "↑ up", what the visitor sent. The visitor rows, the visitor page, the Keys page and "Data today" on the Overview show the pair, such as `↓ 1.2 GB ↑ 34.0 MB`. "By key" draws two bars per key, down above and a paler up bar below, both on one scale so they can be compared (rows are ordered by the sum). The charts gain a third one, "Data up", with a dashed line. Screen readers hear the words "down" and "up" instead of the arrows.

What "up" counts is nginx's `$request_length`: the whole request as nginx read it, which is the request line and the request headers as well as the body. Stock nginx has no variable for the body alone that is fit for this: `$content_length` is only what the client claims in a header and is empty for chunked uploads, and `$upstream_bytes_sent` is a list when several upstreams are tried and includes the headers nginx adds. So a visitor who uploads nothing still shows a few hundred bytes "up" per request (more with large cookies), and an upload shows its size plus that. A body that nginx never reads (a request refused before its body arrived, or one over `client_max_body_size`) is not counted. If nginx itself terminates TLS, neither direction includes the TLS overhead.

The totals live in memory, where they are bounded (the oldest labels and sites are dropped first). With [`STATE_FILE`](#keeping-whitelists-across-restarts) the traffic is also written to the state database once a minute, per site, key and visitor, and the totals are counted up again from it at start; without it they start from zero when Nginx Pinhole restarts.

**These numbers are informational, not a security control.** UDP can be spoofed, so anyone who can send datagrams to the port from an allowed address can add to the counters. That is why the default allows only private and loopback addresses. Nginx Pinhole never decides anything from these numbers.

## How a request is judged

In this order; the first rule that applies decides.

1. No valid `X-Forwarded-For`, a malformed site name, or no policy for the site: **refused**.
2. The IP is in `ipExclude`: **allowed**.
3. `geoAllow` is set and the IP is public and not from one of those countries (or its country is unknown): **refused**.
4. `geoDeny` is set and the IP is public and from one of those countries: **refused**.
5. The site has no keys: **allowed**, unless `totp` is set and the code in the URL is wrong.
6. The key in the URL is `LOGOUT`: the IP is removed from the whitelist and **refused**.
7. The IP is in the whitelist, has not timed out and the key it logged in with has not expired: **allowed**.
   - The key in the URL is a pending [invite](#invites) of the site: the IP is added to the whitelist and **allowed**, with no TOTP and no key isolation. A redeemed invite opened from another IP is **refused**.
8. The URL carries a key or code and the IP has already made 10 wrong attempts (of any kind) in the last 10 minutes: **refused**, even when what it carries is right. This comes before the invite and key checks, and after the whitelist check, so it never affects an IP that is already let in.
9. `totp` is set and the code in the URL is wrong or missing: **refused**.
10. The key in the URL is not one of the site's keys, or is a key that has expired: **refused**.
11. `keyIsolation` is on and another IP is currently using that key: **refused**.
12. Otherwise the IP is added to the whitelist and **allowed**.

If Nginx Pinhole is down, or answers anything other than 200, the proxy refuses the request.

Two more endpoints exist for testing a proxy setup: `/approve` always answers 200 and `/reject` always answers 403.

`/healthz` answers 200 with the body `OK`, and nothing else (no version, no name), so that something can check Nginx Pinhole is alive without learning what it is. Like every other path it only answers GET. Hits are logged at `debug` level only, so polling does not fill the log.

## Running and building

### Docker

Images are published to the GitHub Container Registry:

```
docker pull ghcr.io/juanjsebgarcia/nginx-pinhole:latest
```

- `latest` follows the `master` branch; `sha-<commit>` pins an exact build.
- Releases are also tagged `1.2.3`, `1.2` and `1`.
- Images are built for `amd64` and `arm64`, and run as an unprivileged user.

[`docker-compose.yaml`](docker-compose.yaml) is a hardened example: read-only filesystem, no capabilities, no new privileges. The simplest networking is to put Nginx Pinhole and the reverse proxy on the same Docker network and not publish Nginx Pinhole's port at all.

The image has a built-in health check: every 30 seconds Docker runs `node healthcheck.ts`, which asks `/healthz` on `PORT` (on `HOST` instead of `127.0.0.1` when `HOST` names one specific interface) and fails if it does not get `OK` within 2 seconds. `docker ps` shows the result as `healthy` or `unhealthy`. You can run the same check yourself, outside Docker too, with `node healthcheck.ts`: it prints nothing and exits 0 when all is well, and prints one line and exits 1 otherwise.

To build the image yourself:

```
docker build --build-arg PINHOLE_COMMIT=$(git rev-parse HEAD) --tag nginx-pinhole .
```

`PINHOLE_COMMIT` is optional: it is only shown on the admin [Status page](#status-page), which says "unknown" without it. The published images are built with the commit they come from.

### Verifying the image

Every image comes with a software bill of materials (SBOM) made by [Syft](https://github.com/anchore/syft), one for each platform, as SPDX JSON and as CycloneDX JSON. The files are named `nginx-pinhole-<version>-<arch>.spdx.json` and `.cdx.json`.

- **Releases** carry them as release assets:

  ```
  gh release download v1.2.3 -R juanjsebgarcia/nginx-pinhole --pattern '*-amd64.spdx.json'
  ```

- **Builds of `master`** keep them as artifacts of the "Test and publish image" workflow run, where the version is the image's `sha-<commit>` tag.

The image is also signed, with [GitHub artifact attestations](https://docs.github.com/en/actions/concepts/security/artifact-attestations). To check that an image was built by this repository's workflow, from the commit it claims:

```
gh attestation verify oci://ghcr.io/juanjsebgarcia/nginx-pinhole:1.2.3 --owner juanjsebgarcia
```

The SPDX SBOM is attested as well. An SBOM describes one platform's image, so it is attached to that image's own digest, not to the tag (which names both platforms):

```
image=ghcr.io/juanjsebgarcia/nginx-pinhole
digest=$(docker buildx imagetools inspect $image:1.2.3 \
  --format '{{range .Manifest.Manifests}}{{if eq .Platform.Architecture "amd64"}}{{.Digest}}{{end}}{{end}}')
gh attestation verify oci://$image@$digest --owner juanjsebgarcia \
  --predicate-type https://spdx.dev/Document/v2.3
```

Add `--format json --jq '.[0].verificationResult.statement.predicate'` to print the verified SBOM itself. Images published before SBOMs were introduced have neither files nor attestations.

To look for yourself, [Grype](https://github.com/anchore/grype) lists the known vulnerabilities of an image (or of a downloaded SBOM), and Syft lists what is in it:

```
grype ghcr.io/juanjsebgarcia/nginx-pinhole:1.2.3
grype sbom:nginx-pinhole-1.2.3-amd64.spdx.json
syft ghcr.io/juanjsebgarcia/nginx-pinhole:1.2.3
```

**How CI scans.** Every pull request builds the image, and Grype scans its SBOM; every build of `master` and every release scans the SBOM of each published platform image. The run fails on a vulnerability of critical severity that has a fix (the threshold is `SCAN_FAIL_ON` at the top of [`docker.yml`](.github/workflows/docker.yml)); vulnerabilities without a fix yet are left out, because nothing can be done about them. Findings are listed under the repository's Security tab, in Code scanning. Two limits to know: on `master` and on a release the image is already published when the scan runs, so a red run there is a call to fix, not a gate (the pull request is the gate); and a build is only scanned when it is made, so a vulnerability found later is caught by the weekly scan below. Scan the image yourself as above for today's answer.

**Base images and the weekly scan.** The `Dockerfile` pins both base images by digest, so a build of the same commit always starts from the same base. Dependabot checks them daily and opens a pull request with the new digests when a base image is rebuilt, which is how its security fixes reach the image. The published `latest` image is also scanned again every Monday, for both platforms, by [`scan-published.yml`](.github/workflows/scan-published.yml), with the same rule as above (it has its own `SCAN_FAIL_ON`); a failed run means there is a fix to pick up.

### Unraid

[`unraid/nginx-pinhole.xml`](unraid/nginx-pinhole.xml) is a template for Unraid's Docker tab. It is not listed in Community Applications yet (the listing is pending). Until it is listed, add it by hand from the Unraid terminal:

```
wget -O /boot/config/plugins/dockerMan/templates-user/my-nginx-pinhole.xml \
  https://raw.githubusercontent.com/juanjsebgarcia/nginx-pinhole/master/unraid/nginx-pinhole.xml
```

Then go to Docker, "Add Container", and choose `nginx-pinhole` under "Template". Before you press Apply:

- Create the policy file as `/mnt/user/appdata/nginx-pinhole/config/pinhole.json` (see [`pinhole.example.json`](pinhole.example.json)). The container refuses to start without it.
- Set "Network Type" to the custom Docker network your Nginx Proxy Manager is on (`docker network create proxynet` makes one; set "Preserve user defined networks" to Yes in Unraid's Docker settings so that it survives a restart). The proxy then reaches the container as `http://nginx-pinhole:3000`, which is what the template sets `PROXY_UPSTREAM` to, and port 3000 is not published on the server at all. Unraid's default `bridge` network has no container names: there you would have to add a port mapping for 3000 and set `PROXY_UPSTREAM` to `http://<server address>:3000`.
- Set an admin password. The admin pages are published on port 3001 of the server, for your own network; do not forward that port on your router.

The template runs the container as Unraid's `nobody:users` (`--user 99:100` in "Extra Parameters") instead of the image's user 65532, because that is who owns the appdata folders Unraid creates: the state folder has to be writable and `pinhole.json` readable by that user. It keeps the hardening of the compose file (read-only filesystem, no capabilities, no new privileges). The time zone is set by Unraid, and the image has no shell, so the "Console" button does nothing. After the first start, open the admin pages and copy the text on the [Setup page](#snippets-on-the-admin-pages) into the proxy host's "Advanced" tab.

[`unraid/SUPPORT_THREAD.md`](unraid/SUPPORT_THREAD.md) is the draft of the forum support thread, and [`unraid/ca_profile.xml`](unraid/ca_profile.xml) the draft of the repository profile that Community Applications asks for. `unraid/icon.png` is drawn from [`static/logo-mark.svg`](static/logo-mark.svg) at 512 by 512 pixels and has to be drawn again when the mark changes.

### Without Docker

Needs Node.js 24.15 or newer. Nginx Pinhole is written in TypeScript and Node runs the `.ts` files as they are, so there is nothing to build.

```
npm ci --omit=dev
cp .env.example .env   # then edit it
node index.ts
```

### GeoIP database

The bundled country database is refreshed from DB-IP on the 3rd of each month by a scheduled job, which also publishes a new image. Pull the image again now and then to keep country matching accurate.

## If you suspect trouble

1. **Stop Nginx Pinhole.** The proxy refuses everything while it cannot reach Nginx Pinhole.
2. **Change the keys**, then start Nginx Pinhole again. Restarting empties every whitelist, unless you use `STATE_FILE`: then entries of keys you removed are dropped when the database is loaded, but move the database aside (or reset the whitelists on the admin page) if you want everyone out.
3. **Read the logs.** Each decision is one JSON line with the visitor's IP, the site and the reason. Keys and TOTP secrets are redacted, and the query string of the visited URL (where keys and codes travel) is not logged at all: a line carries `orig_path` and `has_query` instead. With `CONFIG_FILE` every key of every site is redacted everywhere, so a key tried on the wrong site is not logged either. In the header modes Nginx Pinhole only learns a site's keys from the request itself, so it cannot redact other sites' keys; they stay out of the logs because the query string does, but a key typed into the URL path (not the query) would show up there. When the key has a label, the line carries it as `key_label`; otherwise it says which key (`#0`, `#1`, ...) matched.

## Migrating from upstream

Coming from zuavra/nginx-ip-whitelister 1.7.0, these need action:

| Change | What to do |
|---|---|
| Policy no longer comes from plain `x-nipw-*` headers by default | Move each proxy host's settings into a [config file](#policy-in-a-config-file) and remove the `x-nipw-*` lines from the proxy, or set `HEADER_SECRET` and rename the headers. `LEGACY_HEADERS=true` keeps the old behaviour while you migrate. |
| `X-Forwarded-For` must be exactly one valid IP | Use `$remote_addr`. |
| The admin pages are off by default, on their own port, behind a password | Set `ADMIN_PORT` and `ADMIN_PASSWORD`. Deleting needs the buttons on the page; old `/admin/delete?...` links no longer work. |
| A site without any rules is refused | Give every site at least one rule. Upstream allowed everyone when no headers were sent. |
| `geoAllow` refuses IPs whose country is unknown | Add such addresses to `ipExclude` if you need them. |
| The image is `ghcr.io/juanjsebgarcia/nginx-pinhole` and runs as user 65532 | Update the image name. The compose file's `user:` still overrides the user. |

Fixed without needing action:

- Access keys are really redacted from the logs.
- The admin page escapes its output and sends a strict Content-Security-Policy; it never shows part of a key shorter than 16 characters.
- IPv4-mapped, 6to4, Teredo and NAT64 addresses no longer skip the country rules.
- One-time codes are asked for at login only, and wrong codes are rate-limited (and since then so are wrong keys and links, together). Upstream refused the first ordinary request after a successful login.
- Timed-out entries no longer keep their key locked under key isolation, and are removed instead of piling up.
- With a config file, `/verify` and `/verify?default` are one whitelist (the one called `default`), not two.
- A request with an unparsable URL gets a 400 instead of a connection that never answers.

## Migrating from nginx-ip-whitelister (NIW)

This fork was called nginx-ip-whitelister (NIW) until it was renamed Nginx Pinhole. Nothing that a running installation depends on has changed, so an existing setup keeps working once it pulls the new image:

| Change | What to do |
|---|---|
| The image is `ghcr.io/juanjsebgarcia/nginx-pinhole`, and the repository `juanjsebgarcia/nginx-pinhole` | Change the image name in your compose file or template. The old image name gets no new versions. |
| The examples call the policy file `pinhole.json` (it was `niw.json`), and the example is [`pinhole.example.json`](pinhole.example.json) | Nothing. The app reads whatever `CONFIG_FILE` names, so your `niw.json` works as it is. |
| The examples call the service, the container and its host name `nginx-pinhole` (it was `niw`), and the volume `pinhole-state` (it was `niw-state`) | Nothing, if you keep your own compose file. If you take the new names, change `proxy_pass http://niw:3000` in the proxy to match, and keep the old volume name or move its contents, or everyone has to log in again. |
| Without `PROXY_UPSTREAM`, the snippets on the Setup page say `http://nginx-pinhole:<PORT>` (it was `http://niw:<PORT>`) | Set `PROXY_UPSTREAM` to the address your proxy uses, for example `http://niw:3000`, if you keep the old name. |
| The traffic snippets say `pinhole_traffic`, `$pinhole_site` and `tag=pinhole` (it was `niw_traffic`, `$niw_site`, `tag=niw`) | Nothing. Those names live only in your nginx configuration, and the old ones go on working. |
| The link of a [setup check](#checking-the-setup) ends in `?pinhole-probe=...` (it was `?niw-probe=...`) | Nothing. A check that was waiting when you updated has to be started again. |
| The build argument for the commit is `PINHOLE_COMMIT` (it was `NIW_COMMIT`) | Only if you build the image yourself. |
| Alerts sent to ntfy are titled "Nginx Pinhole: ..." (it was "NIW: ..."), and alert requests have the User-Agent `nginx-pinhole` | Only if something of yours filters on them. |

Not renamed, because proxies are configured with them: the header names `x-nipw-*` and `x-nipw-<secret>-*`. The state database, its default path `/state/state.db`, the environment variables and the theme and language cookies are unchanged too.

## Development

```
npm ci
npm run check
```

The code is TypeScript, run directly by Node's built-in type stripping (Node 24.15 or newer, the first in which the built-in SQLite module is a release candidate rather than experimental), so there is no build step: `npm start` is `node index.ts`. `tsc` is only used to check types. Because of that, the code sticks to syntax that can simply be erased (no `enum`, no `namespace`, no constructor parameter properties), and relative imports spell out the `.ts` extension.

| Command | What it does |
|---|---|
| `npm run typecheck` | `tsc`, type checking only |
| `npm run lint` | ESLint with type-aware rules (`eslint.config.js`) |
| `npm run format` / `npm run format:check` | Prettier, rewriting or only checking |
| `npm test` | the test suite |
| `npm run test:e2e` | the end-to-end tests (needs Docker), described below |
| `npm run check` | typecheck, lint, format check and `npm test`, which is what CI runs |

The tests use Node's built-in test runner (`node --test`) and live in `test/`, one `*.test.ts` file per area. They start the app in-process on an ephemeral port and exercise it over HTTP. To run a single file: `node --test test/geo.test.ts`. `npm run test:e2e` needs Docker. It builds Nginx Pinhole's image, starts it behind a real nginx configured as in [Reverse proxy setup](#reverse-proxy-setup) (stack in `e2e/`), and attacks it from outside like a visitor would: no key, right and wrong keys, logout, separate sites, forged `x-nipw-*` and `X-Forwarded-For` headers, key isolation and timeouts, one-time codes, country and `ipExclude` rules, malformed requests, the admin port, the setup check (against a correct and two deliberately wrong server blocks), and Nginx Pinhole being down. It also checks that keys stay out of Nginx Pinhole's logs. The visitors are extra addresses on a private Docker network, so each test can come from its own IP address. The stack is always removed afterwards; it takes about a minute, and a separate workflow runs it on every pull request. Every pull request runs the checks and builds the image, starts that image to check that it answers, and scans it for known vulnerabilities; merging to `master` publishes it with its SBOMs and attestations (see [Verifying the image](#verifying-the-image)).

### Releasing

To cut a release, bump `version` in `package.json` in a normal pull request and merge it. Then run the "Release" workflow from the Actions tab, or:

```
gh workflow run release.yml -R juanjsebgarcia/nginx-pinhole
```

It releases whatever version `master` says: it runs the tests, tags `vX.Y.Z`, writes the release notes from the merged pull requests, and publishes the `X.Y.Z`, `X.Y` and `X` image tags. The image's SBOMs are then attached to the release. It refuses to run if that version is already tagged or released. `latest` is not touched by a release; it follows `master`.

## Licence and credits

Nginx Pinhole is a hardened fork of [zuavra/nginx-ip-whitelister](https://github.com/zuavra/nginx-ip-whitelister) by zuavra, who had the idea and wrote the original. Until it was renamed, the fork was called nginx-ip-whitelister (NIW) too. It is a separate project: the original author is not involved in it and has not endorsed it.

The main changes from the original:

- Policy comes from a config file (or from headers under a secret prefix), not from plain headers that a visitor could send too.
- The admin pages are off by default, on their own port, behind a password, with setup snippets, invites, alerts, activity, charts and a status page.
- Everything fails closed: the app refuses to start on a doubtful configuration, and a request it cannot judge is refused.
- Keys are redacted from the logs, wrong keys and codes are rate-limited, and whitelists can be kept across restarts.
- The image runs unprivileged on a read-only filesystem, with a health check.

It is not a drop-in replacement for the original: see [Migrating from upstream](#migrating-from-upstream). If you ran this fork under its old name, see [Migrating from nginx-ip-whitelister (NIW)](#migrating-from-nginx-ip-whitelister-niw).

Licensed under the [European Union Public Licence 1.2](LICENSE), as the original project's `LICENSE` file states. The licence and the copyright notices of the original are kept as they are.

Country data is [IP Geolocation by DB-IP](https://db-ip.com), licensed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
