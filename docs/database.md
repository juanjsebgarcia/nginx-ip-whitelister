# The state database

Pinhole's configuration is input. Its state is optional.

| | Without `STATE_FILE` | With `STATE_FILE` |
|---|---|---|
| Where state lives | Memory only | One SQLite file, plus memory |
| After a restart or image update | Every device must be let in again | Admitted devices keep their access |
| Invites | Lost on restart | Kept |
| Activity feed and charts | Start empty | Carry on where they stopped |
| Traffic history | 24 hours, in memory | Kept for good at daily resolution, queryable |
| Admin's theme, language and Live switch | Per browser (cookies, browser storage) | Kept, the same in every browser |
| Volumes needed | None | One writable folder |

Set it with:

```yaml
    volumes:
      - pinhole-state:/state
    environment:
      - STATE_FILE=/state/state.db
```

The Unraid template and the Compose example both turn it on. The database uses Node's built-in `node:sqlite`, so there is nothing to install.

## What is and is not stored

- **Keys are never written.** An entry stores `scrypt(key, salt)`, with a random salt made when the database is created. A leaked file does not give up a short key cheaply.
- **Invite links are not stored,** only the SHA-256 of their token.
- **Labels are written,** in the traffic history and the activity feed. A key without a label is named by its first and last three characters (`dav..210`), or `(hidden)` when shorter than 16 characters.
- **The file is still sensitive.** It lists your visitors' IP addresses, when they logged in and how much they transferred. Pinhole creates it, and SQLite's `-wal` and `-shm` files, with mode `0600`.

Hashing a key takes about 40 ms and 32 MiB. Pinhole hashes every key of the config file once at start, so start-up takes that long per key. With a config file it never hashes on the request path. In the header modes the keys only arrive with the requests, so the first login with each key takes that time on the request path, and the hash is then remembered.

## Behaviour

**On start.** The database is opened, or created if missing. Expired entries are ignored. With `CONFIG_FILE`, entries of services or keys that are no longer in the file, or of expired keys, are dropped with a notice. Labels and key expiry are looked up afresh from the config file.

**When it is written.** What takes access away (a kick, Kick all, a revoke, a new link for an invite, a logout) and an invite being opened are written before Pinhole answers, and synced to the disk. If that write fails, the change still takes effect at once, but a restart would undo it: the admin page says so ("Not saved") and the log has an `error` line. An invite that cannot be recorded as used is refused instead (the proxy shows an error) and stays usable. A login, expiry, invite or activity event, or a change of the admin's theme, language or Live switch, is written within a second. What moves with every request (last-seen times and traffic counters) is written once every 60 seconds. After a crash at most the last minute of traffic is missing. On `SIGTERM` or `SIGINT` Pinhole writes what is waiting and closes the database cleanly, and says in the log whether that worked.

**A file it cannot understand** stops the start, with one `crit` line, rather than being replaced by an empty one. The line names the file and says what is wrong: damaged, from a newer version, locked by another process, or not writable. Move a damaged file aside to start afresh (or put a backup back). Pinhole also refuses to start if it cannot write the file, including when the disk is full: at start it writes, and takes back, 128 kB more than it needs. Below 16 MB of free space it logs a warning.

**Versions.** A newer Pinhole migrates an older database forward by itself. An older Pinhole refuses a database written by a newer one.

**Coming from a JSON state file.** If `STATE_FILE` names a JSON state file from an earlier version, Pinhole imports it once into a database next to it, with `.db` in place of `.json`. The JSON file is renamed to `<name>.imported-<date>`, never deleted, and a `notice` line asks you to point `STATE_FILE` at the new path. If both a database and a JSON file are there, Pinhole refuses to start until one is moved aside.

**Settings.** Write-ahead logging, `synchronous=NORMAL` (`FULL` for the writes made before an answer). Pinhole is the only writer. If another process holds a write lock (an `sqlite3` shell left inside a transaction, a backup tool), the writes made every second wait 20 ms for it and are tried again a second later, so requests are not held up; a write made before an answer waits a quarter of a second; the start waits 5 seconds and then refuses. Reading while it runs is safe:

```
sqlite3 -readonly /path/state.db
```

## Schema

Every time is in milliseconds since 1970 (UTC), every duration in milliseconds, every size in bytes.

| Table | One row per | Columns |
|---|---|---|
| `schema_version` | migration applied | `version`, `applied_at` |
| `meta` | setting of the database | `name` (`salt`, `created_at`), `value` |
| `whitelist_entries` | address admitted to a service | `site`, `ip`, `created_at`, `last_seen_at`, `key_hash` (for an entry made by an invite, the invite's `token_hash`), `country`, `fixed_timeout_ms`, `sliding_timeout_ms`, `invite_id`, `devices`, `requests`, `bytes_down`, `bytes_up`, `traffic_first_at`, `traffic_last_at` |
| `invites` | invite | `id`, `token_hash`, `site`, `label`, `created_at`, `redeem_by`, `access_ms`, `idle_ms` (NULL: the service's; 0: none), `redeemed_at`, `bound_ip`, `access_ends_at`, `revoked_at` |
| `traffic_5min`, `traffic_hour`, `traffic_day` | time bucket, service, key and visitor | `bucket` (its start), `site`, `key_label`, `ip`, `requests`, `bytes_down`, `bytes_up` |
| `activity` | event of the activity feed | `id`, `at`, `kind`, `severity`, `site`, `ip`, `label`, `country`, `count` |
| `admin_preferences` | choice the admin made for the admin panel | `name` (`theme`, `language` or `live`), `value` (a theme name, a language tag, or `on` / `off`), `updated_at` |

In the traffic tables, `key_label` is the key's label, or the invite's with " (invite)" after it. `key_label` and `ip` are both empty for requests from addresses that were not admitted, which are counted per service only. `bytes_up` stays 0 without `TRAFFIC_UPLOAD`. Both byte columns stay 0 without [traffic accounting](traffic.md).

`admin_preferences` has no row for a choice that was never made: the panel then uses `ADMIN_THEME`, the browser's language or `ADMIN_LANGUAGE`, and Live off. Choosing **Automatic** in the language menu deletes the `language` row again. A name or value that this version does not know is ignored. The `meta` row `preferences_adopted` records that the theme and language cookies of an earlier version have been taken over, which happens once (or that a theme or language was chosen before any such cookie was seen); from then on cookies are not read. The table came with schema version 2; a database of version 1 gains it at the next start and keeps everything else.

### Retention

The three traffic tables hold the same traffic at three resolutions. These numbers are fixed.

| Table | Bucket | Kept for |
|---|---|---|
| `traffic_5min` | 5 minutes | 7 days |
| `traffic_hour` | 1 hour | 90 days |
| `traffic_day` | 1 day, from midnight in Pinhole's time zone (`TZ`) | for good |
| `activity` | | 90 days, at most 50 000 events (the oldest are trimmed as new ones are written) |

### Size

A simulated year of 5 services, 20 keys and 50 visitors, each using two services for four hours a day, made a database of 7.6 MB. After the first 90 days only the daily table grows, by roughly 2 MB a year in that example.

## Example queries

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

The busiest hours of one service in the last week:

```sql
SELECT strftime('%Y-%m-%d %H:00', bucket / 1000, 'unixepoch', 'localtime') AS hour, SUM(bytes_down) AS bytes_down
  FROM traffic_hour
 WHERE site = 'default' AND bucket >= (unixepoch('now', '-7 days') * 1000)
 GROUP BY hour
 ORDER BY bytes_down DESC
 LIMIT 10;
```

## Resetting traffic data

The admin Status page has a **Reset traffic data** button. It asks once more, then deletes the three traffic tables and the totals. Who is admitted, the invites and the admin's remembered theme, language and Live switch are kept. The reset is logged and appears in the activity feed.
