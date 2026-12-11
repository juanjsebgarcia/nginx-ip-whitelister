# Admin panel

The admin panel shows who is admitted on each service, how much they use it, which keys exist and what has happened lately. It lets you kick an address, manage invites and check the proxy setup. It works on a phone as well as a laptop.

<!-- screenshot: overview with network map and service cards -->

## Turning it on

It is off unless both `ADMIN_PORT` and `ADMIN_PASSWORD` are set. It is served on its own port, never on the `/verify` port.

```yaml
    environment:
      - ADMIN_PORT=3001
      - ADMIN_PASSWORD=replace-with-a-long-password
```

Browse to `http://<host>:<ADMIN_PORT>/` and sign in as user `admin`. The right password always works. After 10 wrong passwords in 10 minutes from one address, each further wrong one from it is answered only after a delay: 1 second, doubling each time up to 30 seconds. After 100 wrong passwords from all addresses together, every wrong one waits at least 5 seconds. The tenth raises the [`admin_lockout` alert](alerts.md).

The password is sent with HTTP Basic authentication, which is only as private as the connection. Reach the admin port on your own network, over a VPN or an SSH tunnel, or put it behind your reverse proxy with TLS. Never forward it on your router.

## Pages

| Page | Path | What it shows |
|---|---|---|
| Overview | `/admin/` | A network map, then a card per service. |
| Services | `/admin/services` | A table of the services: visitors now, keys, pending invites, the latest login and the proxy's latest request. Each service's own page, `/admin/services/<name>`, lists its visitors, with **Kick** and **Kick everyone**. |
| Keys | `/admin/keys` | Every key of the config file, by label. |
| Invites | `/admin/invites` | The [invites](invites.md) of every service, and **Create invite**. |
| Setup | `/admin/setup` | The [proxy snippets](proxy-setup.md#the-setup-page) and **Check setup**. |
| Activity | `/admin/activity` | The latest security events, newest first. |
| Status | `/admin/status` | How this instance is set up and whether its parts work. |

The Invites, Setup and Status pages show each service as a section that folds away under its name. A section is open when it is the only one or when the address names it (`?service=name`); the closed ones show the little that matters: pending and in-use invites, whether the proxy asks and traffic arrives, the number of keys.

### The padlock

Every page has a padlock in the header, beside the theme and language buttons. It shows the state of the [security checklist](#status) and links to it.

- Closed and quiet: no line of the checklist is at Check. Its tooltip says "Security checklist: no known problems". It does not say that anything is secure, only that the checklist found nothing.
- Open, in the warning colours, with a number: that many lines are at Check.

### Overview

The network map has the services on the left and the visitors admitted right now on the right, with a line for each service a visitor can reach.

- A solid ring is a visitor seen in the last five minutes. A dashed ring is an idle one. A "!" marks access that ends within five minutes.
- With [traffic accounting](traffic.md), a line is wider the more data it has carried lately, and dots drift along it in the direction most data is going.
- Point at, focus or tap a node for its details. Each node links to the service's or visitor's page.
- The picture on a visitor (television, phone, tablet, computer, app) is a guess from the `User-Agent` headers the proxy passes on. Pinhole keeps only which kinds an address has shown, never the header.
- Above ten visitors the idle ones fold into one "N idle" node. The map draws at most 30 services and 30 visitors.
- Screen readers get the same information as a list. Without scripts the map is a still picture with working links.

Each service card shows the visitors now, the data or requests today, pending invites, the latest login, and a chart of the last 24 hours.

### Services and visitors

A service's page lists its visitors with address (a long IPv6 address is shortened to its network and its last group; the whole address is its title, and the small button after it copies it), country, who (the key's label), sign-in time, fixed and idle time left, when last seen, and with traffic accounting, requests and data. Below that: a bar per key, the service's invites, and when the proxy last asked about the service.

In the visitors table, the name under "Who" links to that key's row on the Keys page, or to the invite's row among the service's invites.

An address links to its visitor page: how it was let in, its country, when its access ends, and the latest events about it.

<!-- screenshot: a service page with visitors and the By key bars -->

### Keys

Keys are listed by label, each with its colour, expiry ("Expires soon" within 7 days, "Expired"), when last used, the addresses on them now and their totals. With [traffic accounting](traffic.md) off there is no data column, only requests; without upload counting the data is one amount. A key without a label shows as "key #N" with its first and last three characters, or `(hidden)` when it is shorter than 16 characters. A key is never shown in full.

Keys are only listed when the policy is in a config file.

### Activity

Logins, logouts, kicks, invites made, opened, refused and revoked, wrong keys or codes, lockouts, wrong admin passwords and test alerts. It is fed by the same calls that raise the [alerts](alerts.md), so the two agree. Repeats of the same failure within a minute count as one line.

### Status

Read-only, apart from the **Send test alert** and **Reset traffic data** buttons. It shows no secret, and of an alert URL only the scheme and host.

| Section | What it shows |
|---|---|
| Version | Pinhole's version, the git commit of the image, the Node.js version, start time, and the month of the GeoIP database. |
| Security checklist | Each line is OK, Check (with what to do) or Note. |
| Policy | Where it comes from and, with a config file, a plain-words summary per service. |
| State file | Path or "in memory", schema version, last write, size, row counts, oldest traffic data, and the remembered theme, language and Live switch. |
| Alerts | Per destination: on or off, host, how the latest delivery and test went. |
| Traffic accounting | On or off, listening address, upload counting, packets accepted and ignored. |
| Admin pages | Listening address and port, default theme and language. |

The security checklist covers:

- The admin password has at least 12 characters.
- The admin panel listens on a loopback or private address. Inside a container it listens on every interface, and Pinhole cannot see how the port is published, so there this line is a Note: it is fine as long as the port is not published to the internet. Outside a container, listening on every interface is a Check.
- The policy does not come from `LEGACY_HEADERS`.
- The state database has permissions `0600`.
- Every alert destination uses HTTPS. Any plain `http://` destination, local names included, shows Check as a reminder that those alerts are unencrypted.
- The lockout numbers (fixed: 10 wrong guesses in 10 minutes).

<!-- screenshot: Status page with the security checklist -->

## Live view

Each page has a toolbar beside its title. **Refresh** reloads the page. With scripts, the toolbar also has a **Live** switch, off by default. With `STATE_FILE` the switch is remembered in the [state database](database.md), the same in every browser; without it, each browser remembers its own.

- With Live off, the page checks the server every 15 seconds and the dot beside the switch turns green when there is new activity since the page loaded. Press the dot, or **Refresh**, to see it.
- With Live on, the content is replaced every 5 seconds without a reload, keeping the scroll position.
- Nothing is replaced while you are using a form or a dialog, selecting text or looking at an invite link. Nothing is fetched while the tab is hidden.
- On the map, visitors glide to their new places rather than jumping.

## Themes

The brush button in the header opens a menu with Automatic (follows the device), Light, Dark and High contrast, and five that are not meant seriously. The value in brackets is the one for `ADMIN_THEME`.

With `STATE_FILE` the chosen theme is remembered in the state database, the same in every browser. Without it, it is kept in a cookie, per browser. `ADMIN_THEME` is the theme until one is chosen.

With `STATE_FILE` the database is the only place the theme and the language are read from. A theme or language cookie left by a version that kept them only in the browser is taken over once, by the first signed-in request that brings one, and cookies are ignored from then on.

| Theme | Looks like |
|---|---|
| Digital rain (`rain`) | Green monospace on black, with faint glyphs falling behind the content. |
| Hackerman (`hackerman`) | Purple, magenta and cyan, a grid running to the horizon. With Live on, a new login is announced with "I'm in.". |
| Router, 2004 (`router`) | The set-up page of a home router of the time, drawn from scratch: a purple band, black tabs, the page in three columns (section names on black, content, help on purple), small type, grey bevelled controls and windows, and a lamp per service. |
| Console grey (`console`) | The grey plastic of a mid-1990s games console. |
| Teletext (`teletext`) | Primary colours on black, a double-height title, a page number and a clock. |

All themes show the same pages and data, use only the device's fonts, and keep text readable (WCAG AA contrast). Whatever moves stands still when the device asks for reduced motion.

<!-- screenshot: the same page in two or three of the silly themes -->

## Languages

The admin panel comes in 20 languages:

| | | | |
|---|---|---|---|
| English (UK) `en-GB` | English (US) `en-US` | German `de` | French `fr` |
| Spanish `es` | Italian `it` | Dutch `nl` | Polish `pl` |
| Portuguese (Portugal) `pt-PT` | Portuguese (Brazil) `pt-BR` | Danish `da` | Swedish `sv` |
| Norwegian Bokmål `nb` | Finnish `fi` | Russian `ru` | Turkish `tr` |
| Japanese `ja` | Korean `ko` | Chinese (Simplified) `zh-Hans` | Chinese (Traditional) `zh-Hant` |

A page is in the language the browser asks for. `ADMIN_LANGUAGE` sets the language for browsers that ask for none of these; `no` is accepted for `nb`.

The globe button in the header opens a menu of all 20, each under its own name, and a choice made there overrides the browser. With `STATE_FILE` the choice is remembered in the state database, the same in every browser; without it, it is kept in a cookie, per browser.

**Automatic**, the first entry of that menu, takes the choice away again: the stored language and the cookie are deleted, and the page follows the browser, then `ADMIN_LANGUAGE`. It is the entry ticked while no language is chosen. With `STATE_FILE` that holds for every browser at once. Without it, a browser that still holds a language cookie from an earlier choice keeps that language until Automatic is chosen there too.

Numbers, dates and durations follow the language, always with the 24-hour clock and decimal units. Only the admin panel is translated. Log lines, alerts, start-up errors and proxy snippets stay in English.

British English is the source text. **The other languages are machine translations that no native speaker has reviewed.** Corrections are welcome: each language is one file, `lib/i18n/<language>.ts`, with one line per message. Edit the line and open a pull request. `npm test` checks that no message goes missing.

## What is kept, and where

The charts and activity feed are drawn from memory: 24 hours of 5-minute buckets, and the latest 500 events. With [`STATE_FILE`](database.md) both are also written to the database and read back at start. Without it they start empty, and the pages say so.

## Security

- All pages are server-rendered with every value escaped.
- A strict Content-Security-Policy (`default-src 'none'`, a per-response nonce, no inline styles or handlers).
- No external assets. Fonts, charts and icons are system fonts and inline SVG.
- Everything that changes something is a POST with a per-process token in the form body: kick, theme, language, the Live switch, invites, setup checks, test alerts, traffic reset.
- Theme and language are kept in cookies for the admin paths only (`SameSite=Strict`, `HttpOnly`, `Secure` over HTTPS), so they work without scripts. With `STATE_FILE` they are also kept in the state database, which is then the only place they are read from.
