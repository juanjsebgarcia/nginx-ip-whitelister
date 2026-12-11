<p align="center"><img src="static/logo.svg" alt="Nginx Pinhole" width="360"></p>

# Nginx Pinhole

Nginx Pinhole is a small self-hosted forward-auth service for nginx (`auth_request`), Nginx Proxy Manager and Caddy. Open a secret link on your phone and it adds that network's public IP address to a temporary allowlist, so a smart TV or streaming stick that cannot run a VPN can reach your Jellyfin-style media server or photo library for a few hours. It runs anywhere Docker does and has an Unraid template.

<!-- screenshot: admin overview with the network map -->

> [!WARNING]
> **A pinhole is a view through your firewall. It is not a login.**
>
> Nginx Pinhole decides which networks can *reach* a service. It does not decide who may *use* it. **Anything sensitive behind it must have its own login.**

> [!NOTE]
> **Not affiliated with nginx.** Nginx Pinhole is an independent open-source project. It is not made, endorsed, supported or certified by F5, Inc., the nginx project or the Nginx Proxy Manager project, and has no official status of any kind. "nginx" and "NGINX" are trademarks of F5, Inc.; the name is used here only to say what Nginx Pinhole works with. For help, use this repository's issues, never nginx's or Nginx Proxy Manager's support channels.

## Read this first

- **You MUST use HTTPS for the pinhole link.** The link is your service's own address with the key added, so that service must be served over HTTPS. Over plain HTTP the key crosses the network in clear text, and anyone on the path (the rental's Wi-Fi, a hotspot, the ISP) can read it and replay it.
- **Sensitive services need their own login.** Pinhole only narrows who can reach a service: from the whole internet to one network, for a short time. Anything private behind it must still ask for a password.
- **Admitting an address admits everyone behind it.** On a rental's or a guest Wi-Fi that is every guest; on mobile data and some broadband (carrier-grade NAT) one address can be shared by many strangers. That is usually acceptable: they would still need your service's address and its own login, and the entry closes itself when its timeout runs out.
- **Keep timeouts short on shared networks, and close the pinhole when you leave** (`?LOGOUT`, or **Kick** in the admin panel). Be more careful on networks you have a reason to distrust.
- **A VPN is stronger for regular, long-term access.** WireGuard or Tailscale on your own devices is the better tool for everyday use. Pinhole is for the situations where issuing and managing long-lived VPN keys is not worthwhile: an evening at a friend's, a weekend in a holiday let, a guest's TV, and devices that cannot run a VPN at all.
- **Keep Pinhole's own ports off the internet.** Only the reverse proxy should reach them.

## How it works

1. Your reverse proxy asks Pinhole about every request to the protected service (`auth_request`).
2. Pinhole answers 200 if the visitor's IP address is on that service's list, and 403 otherwise.
3. Opening `https://media.example.com/?KEY`, or a one-time invite link, puts the visitor's public IP address on the list.
4. The entry ends after a fixed time, after a period without requests, or when you remove it.

Every device behind that public IP address can then reach the service: you open the link on your phone, and the TV on the same Wi-Fi can connect.

The link is the service's ordinary public `https://` address with the key after `/?`. Which host name to use, and why it should be a DNS name and not a bare IP address, is explained in [The host name in the link](docs/how-it-works.md#the-host-name-in-the-link).

## Set it up: Unraid and Nginx Proxy Manager

This is the main path. For Docker Compose, plain nginx, Caddy or running without Docker, see [Installation](docs/installation.md) for steps 1 and 2; steps 3 to 6 are the same. The Community Applications listing is pending, so for now you add the template by hand.

### Before you start

- A public IP address on your home connection, with port 443 forwarded to the reverse proxy.
- A DNS name, fixed or dynamic, pointing at that address.
- A proxy host for the service in Nginx Proxy Manager, with a valid certificate and HTTPS forced.
- The service already working through the proxy, with its own login if it holds anything private.
- Nginx Proxy Manager on a custom Docker network, not Unraid's default `bridge`.

Each of these is explained in [Before you start](docs/installation.md#before-you-start).

### 1. Write the policy file

Create `/mnt/user/appdata/nginx-pinhole/config/pinhole.json`. The container refuses to start without it.

```json
{
  "services": {
    "jellyfin": {
      "keys": [{ "label": "Me", "key": "paste-a-long-random-key-here" }],
      "publicUrl": "https://media.example.com",
      "fixedTimeout": "3h",
      "slidingTimeout": "30m"
    }
  }
}
```

`jellyfin` is a service name you choose; `publicUrl` is the service's public address. Make a long random key with `openssl rand -hex 32`, one per person. What every line means: [a complete policy file, explained](docs/configuration.md#a-complete-policy-file-explained).

### 2. Install the container

In the Unraid terminal:

```
wget -O /boot/config/plugins/dockerMan/templates-user/my-nginx-pinhole.xml \
  https://raw.githubusercontent.com/juanjsebgarcia/nginx-pinhole/master/unraid/nginx-pinhole.xml
```

Go to **Docker**, **Add Container**, and choose `nginx-pinhole` under **Template**. Set **Network Type** to the custom Docker network Nginx Proxy Manager is on, and an **Admin password** of at least 12 characters. Then **Apply**. Detail: [Installation](docs/installation.md#unraid).

### 3. Paste the snippet from the Setup page

Open the admin panel at `http://<unraid address>:3001/` and sign in as `admin`. Go to **Setup** and copy the Nginx Proxy Manager text for your service. In Nginx Proxy Manager, edit the proxy host, open the **Advanced** tab and paste it.

<!-- screenshot: Setup page with the Nginx Proxy Manager snippet and the Check setup button -->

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

If the service is reached through a CDN such as Cloudflare, read [Behind a CDN](docs/proxy-setup.md#behind-a-cdn) first. From this moment the service answers 403 to everyone who is not on the list. What each line does, and what breaks without it: [the nginx snippet, line by line](docs/proxy-setup.md#the-nginx-snippet-line-by-line).

### 4. Press Check setup

On the Setup page, press **Check setup** for the service. Open the link it gives you on a phone using mobile data, with Wi-Fi off. Expect "403 Forbidden": the link lets nobody in. Press **Refresh** on the Setup page for a checklist that says what, if anything, to change. Detail: [Checking the setup](docs/proxy-setup.md#checking-the-setup).

### 5. Open a pinhole

On the phone, joined to the Wi-Fi the TV is on, open the service's public address with the key after `/?`:

```
https://media.example.com/?paste-a-long-random-key-here
```

The pinhole link must be `https://`: over plain HTTP the key could be read on the way and replayed. The service appears (its own login page, if it has one), and the TV on that network can now connect. In the TV's app, enter the plain address without the key. For a guest, make an [invite](docs/invites.md) instead: a single-use link, or a QR code to scan from your screen.

### 6. Close it

Open `https://media.example.com/?LOGOUT` from that network, or press **Kick** in the admin panel. Otherwise the entry ends by itself when its timeout runs out.

## What you get

- **Policy the visitor cannot touch:** a config file, or proxy headers under a secret prefix.
- **Keys per service,** with labels, expiry dates, one-time codes (TOTP), country rules and always-admitted IP ranges.
- **Single-use invites** with QR codes, bound to the first network that opens them.
- **Lockout of guessing** after 10 wrong keys, codes or links in 10 minutes.
- **Alerts** to ntfy or a webhook for logins, lockouts and invite use.
- **Admin panel:** network map, services, keys, invites, activity, setup and status; a Live view; light, dark, high-contrast and five silly themes; 20 languages.
- **Traffic accounting** per visitor and key, down and up, from nginx's syslog access log.
- **Optional SQLite database,** so admitted devices, invites and history survive restarts and can be queried.
- **Fails closed:** a doubtful configuration stops the start, and a request it cannot judge is refused.
- **Hardened, verifiable image:** unprivileged, read-only, no shell, health check, `amd64` and `arm64`, with Syft SBOMs, signed attestations and Grype scans.
- **Tested through real nginx** in Docker on every pull request.

<!-- screenshot: invite page with link and QR code -->

## Configuration and state

Pinhole keeps two things apart.

| | Policy file (`CONFIG_FILE`) | State database (`STATE_FILE`) |
|---|---|---|
| Holds | Services, keys, timeouts, rules | Admitted devices, invites, activity, traffic history |
| Written by | You | Pinhole |
| Mounted | Read-only | Read-write |
| Needed | Yes (or a header mode) | No |
| Changes apply | At the next restart | Straight away |

Without `STATE_FILE` Pinhole is stateless: everything is in memory and a restart empties it. With it, admitted devices, invites, activity and traffic history survive restarts and image updates. The database never holds a key, only a salted hash, but it does list visitors' IP addresses. See [The state database](docs/database.md).

Every environment variable and every policy-file setting is listed in one place, with defaults, complete examples and the validation rules, in [Configuration](docs/configuration.md).

## Documentation

| Page | What is in it |
|---|---|
| [Installation](docs/installation.md) | Unraid, Docker Compose, without Docker, image tags, health check |
| [Verifying the image](docs/verifying-the-image.md) | SBOMs, signed attestations, vulnerability scans |
| [Proxy setup](docs/proxy-setup.md) | Nginx Proxy Manager, plain nginx, Caddy, every line explained, the Setup page, Check setup |
| [Configuration](docs/configuration.md) | Every environment variable and every policy setting |
| [How requests are judged](docs/how-it-works.md) | The link and its host name, logout, lockout, the order of the rules, logs, what to do if you suspect trouble |
| [Invites](docs/invites.md) | Single-use links and QR codes for guests |
| [Admin panel](docs/admin-panel.md) | Pages, themes, languages, Live view, the Status page |
| [Alerts](docs/alerts.md) | ntfy and webhook notifications |
| [Traffic accounting](docs/traffic.md) | Data per visitor and key from nginx's access log |
| [The state database](docs/database.md) | What is stored, the schema, example queries |
| [Migrating](docs/migrating.md) | From the original project, and from this project's old name |
| [Development](docs/development.md) | Tests, checks, releasing |

## Licence and credits

Nginx Pinhole is a hardened fork of [zuavra/nginx-ip-whitelister](https://github.com/zuavra/nginx-ip-whitelister) by zuavra, who had the idea and wrote the original. Until it was renamed, the fork was called nginx-ip-whitelister (NIW) too. It is a separate project: the original author is not involved in it and has not endorsed it.

The main changes from the original:

- Policy comes from a config file (or from headers under a secret prefix), not from plain headers that a visitor could send too.
- The admin pages are off by default, on their own port, behind a password, with setup snippets, invites, alerts, activity, charts and a status page.
- Everything fails closed: the app refuses to start on a doubtful configuration, and a request it cannot judge is refused.
- Keys are redacted from the logs, wrong keys and codes are rate-limited, and state can be kept across restarts.
- The image runs unprivileged on a read-only filesystem, with a health check.

It is not a drop-in replacement for the original. See [Migrating](docs/migrating.md).

Licensed under the [European Union Public Licence 1.2](LICENSE), as the original project's `LICENSE` file states. The licence and the copyright notices of the original are kept as they are.

Country data is [IP Geolocation by DB-IP](https://db-ip.com), licensed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
