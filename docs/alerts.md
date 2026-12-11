# Alerts

Pinhole can tell you when keys are used, so you can spot misuse and see whose key was lost or leaked. Alerts go to [ntfy](https://ntfy.sh), a webhook, or both.

Alerts are off unless `ALERT_NTFY_URL` or `ALERT_WEBHOOK_URL` is set. Set one or both.

## Setting up phone notifications with ntfy

[ntfy](https://ntfy.sh) delivers push notifications to a phone from a plain HTTP request. The public server at ntfy.sh needs no account.

### 1. Install the app

Install the ntfy app for [Android or iOS](https://docs.ntfy.sh/subscribe/phone/), or use the [web app](https://ntfy.sh/app) in a browser.

### 2. Choose a long random topic name

A topic is the channel notifications are sent to. On ntfy.sh anyone who knows a topic's name can read it and write to it. ntfy's documentation puts it this way: "the topic is essentially a password". So do not call it `pinhole`. Generate a name nobody can guess:

```
openssl rand -hex 16
```

That gives something like `3f9c1b7a5d2e4860a1c9e7b3d5f20418`. Treat it as a secret.

### 3. Subscribe on the phone

In the app, choose **Subscribe to topic** and enter that name, on the default server.

### 4. Tell Pinhole

Set `ALERT_NTFY_URL` to the server address followed by the topic. In Compose:

```yaml
    environment:
      - ALERT_NTFY_URL=https://ntfy.sh/3f9c1b7a5d2e4860a1c9e7b3d5f20418
```

On Unraid, edit the container, show the advanced settings, and fill in **Alerts: ntfy topic URL**.

### 5. Restart Pinhole

Environment variables are read at start. A malformed URL stops the start, with the reason in the log.

### 6. Send a test

Open the admin panel, go to **Status**, find **Alerts** and press **Send test alert**. The phone should show a notification titled `Nginx Pinhole: test alert` within a few seconds, and the page says "delivered". If it failed, the page says why: the HTTP status, a timeout, a DNS or TLS failure.

<!-- screenshot: Status page, Alerts section after a successful test -->

### What a real one looks like

A login reads:

```
Nginx Pinhole: login
Mum logged in on jellyfin from 81.2.69.160 (GB)
Access ends 2h after login, or after 5m without use.
```

A login from a network or country the key has not been used from arrives with high priority, as do lockouts and a forwarded invite link.

<!-- screenshot: a login notification on a phone lock screen -->

## More private: a protected topic or your own ntfy server

On the public server the topic name is the only protection, and the server's operator can see your notifications: visitor IP addresses, countries, service names and key labels. Two ways to tighten that:

- **A protected topic.** With an ntfy account, or on your own server with access control, a topic can require a login to read or write.
- **Your own ntfy server.** ntfy is open source and can be [self-hosted](https://docs.ntfy.sh/install/). Nothing then leaves your network except the push itself.

Either way Pinhole needs an access token to publish. Create one with the `ntfy token` command on your server, or in the ntfy web app's Account page ([ntfy: access tokens](https://docs.ntfy.sh/publish/#access-tokens)). Tokens start with `tk_`. Then:

```yaml
    environment:
      - ALERT_NTFY_URL=https://ntfy.example.com/pinhole
      - ALERT_NTFY_TOKEN=tk_replace_with_your_token
```

Pinhole sends the token as an `Authorization: Bearer tk_...` header, which is the form ntfy documents. The token must be allowed to write to the topic. The phone app must be signed in as a user allowed to read it.

`ALERT_NTFY_TOKEN` without `ALERT_NTFY_URL` stops the start.

## Webhook example: Home Assistant

A webhook receives every event as a [JSON document](#webhook-documents). Home Assistant can take that with a [webhook trigger](https://www.home-assistant.io/triggers/webhook/) and do anything with it. This example sends a notification. It is a sketch from the documentation of both sides, not a tested configuration.

In Home Assistant, as an automation in YAML:

```yaml
alias: Nginx Pinhole alert
triggers:
  - trigger: webhook
    webhook_id: "pinhole-3f9c1b7a5d2e4860a1c9e7b3d5f20418"
    allowed_methods:
      - POST
    local_only: true
actions:
  - action: notify.notify
    data:
      title: "Nginx Pinhole: {{ trigger.json.event }}"
      message: >-
        {{ trigger.json.label | default('someone', true) }}
        on {{ trigger.json.site | default('-', true) }}
        from {{ trigger.json.ip | default('-', true) }}
```

In Pinhole:

```yaml
    environment:
      - ALERT_WEBHOOK_URL=http://homeassistant.local:8123/api/webhook/pinhole-3f9c1b7a5d2e4860a1c9e7b3d5f20418
```

| Part | What to know |
|---|---|
| `webhook_id` | Home Assistant answers at `/api/webhook/<webhook_id>`. There is no other authentication, so the id is the secret: make it long and random. |
| `local_only: true` | The default. Home Assistant then accepts the request only from your local network. Pinhole calls it from your own server, so leave it on and give Pinhole a local address for Home Assistant. |
| A silent failure | Home Assistant answers `200 OK` even when it ignores a request that did not count as local. Pinhole's test then says "delivered" although nothing happened. If so, check that the URL is the local one, not Home Assistant's public address. |
| `http://` | Pinhole accepts plain `http://` for a name ending in `.local`, so `http://homeassistant.local:8123` works. A private IP address works too, such as `http://192.168.1.20:8123`. See [Rules for the URLs](#rules-for-the-urls). |
| `trigger.json` | The parsed document. `event` is always there. Other fields depend on the event, hence the defaults in the template. |
| `notify.notify` | Replace with the notify action of your phone, such as the one the Home Assistant companion app creates. |

## Rules for the URLs

- They must start with `https://`. `http://` is accepted only where the traffic stays on your own network: loopback and private addresses, names without dots (such as a Docker service name), and names ending in `.local`, `.lan`, `.home.arpa` or `.internal` (for example `http://homeassistant.local:8123/...`). Pinhole goes by the name and does not look it up, so make sure such a name really points inside your network: over `http://`, alerts and the visitor addresses in them travel unencrypted.
- A malformed URL stops Pinhole from starting.
- The URLs are secrets. An ntfy topic name is the password of an open topic. Pinhole logs only their host.

## Events

| Event | When | ntfy priority |
|---|---|---|
| `login` | An IP address was admitted with a key. It says so when the key is used from a new network or a new country. | default; high for a new network or country |
| `failures` | One address made 10 wrong key, code or invite attempts in 10 minutes and is now [locked out](how-it-works.md#guessing-is-limited). | high |
| `admin_lockout` | One address gave 10 wrong admin passwords in 10 minutes; further wrong ones from it are answered slowly. | high |
| `logout` | A visitor used `?LOGOUT`. | low |
| `invite_created` | An [invite](invites.md) was made. | low |
| `invite_redeemed` | An invite was opened for the first time. | default |
| `invite_reuse` | A redeemed invite was opened from another address. Once per invite and address per 10 minutes. | high |

- A "network" is a /24 for IPv4 and a /64 for IPv6.
- The memory of known networks lives in the process and starts empty after a restart. The first login of a key after a start is not called a new network.
- Requests from addresses already admitted, `/healthz`, `/approve` and `/reject` never alert.

## Delivery

- Sending never delays the answer to the proxy. It happens in the background, with a 5 second timeout and no redirects.
- A failed delivery is logged as a warning, at most once a minute per destination, and otherwise ignored.
- `login`, `invite_redeemed`, `invite_reuse` and `admin_lockout` are always sent, however many other events there are: a flood of failures cannot hide the one that got in.
- `failures` alerts have an allowance of their own: at most 10 a minute to each destination.
- Everything else (`logout`, `invite_created`) is limited to 30 a minute to each destination.
- Events held back by either limit are counted, and one `suppressed` notification follows when the minute is over.

## Testing a destination

The admin Status page has a **Send test alert** button for each destination. It sends one notification marked as a test, waits up to 5 seconds, and says whether it was delivered or why not: the HTTP status, a timeout, a DNS or TLS failure, a refused connection. At most one test per destination every 10 seconds.

## Webhook documents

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

| Event | Fields besides `version`, `event` and `time` |
|---|---|
| `login` | As above. `label` is `key #N` for a key without one. `country` is `null` when unknown. `keyExpiresAt` is left out for a key without an expiry. |
| `failures` | `site`, `ip`, `network`, `attempts` (10), `windowSeconds` (600) |
| `admin_lockout` | `ip`, `attempts`, `windowSeconds` |
| `logout` | `site`, `label` (`null` for a key without one), `ip` |
| `invite_created` | `site`, `label`, `redeemBy` |
| `invite_redeemed` | `site`, `label`, `ip`, `network`, `country`, `accessEndsAt` |
| `invite_reuse` | `site`, `label`, `boundIp`, `ip` (the one that tried), `country` |
| `suppressed` | `suppressed` (the number held back), `failures` (how many of them were `failures` alerts), `windowSeconds` |
| `test` | `message`. Sent only by the **Send test alert** button. |

`site` is `default` for the default service.

## Privacy

Alerts contain visitor IP addresses, countries, service names and key labels, so they go to whoever runs the receiving service. They never contain an access key, an invite token, the wrong keys or codes that visitors typed, or any password.
