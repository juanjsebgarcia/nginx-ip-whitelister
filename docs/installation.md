# Installation

Nginx Pinhole is one container. It needs a policy file, and a reverse proxy that can reach it. The simplest networking is to put Pinhole and the proxy on the same Docker network and publish none of Pinhole's `/verify` port.

After installing, continue with [Proxy setup](proxy-setup.md).

## Before you start

Pinhole sits beside a reverse proxy that already works. Have these in place first.

| You need | Why, and what to check |
|---|---|
| A public IP address on your home connection | The link has to reach your network from outside. Behind carrier-grade NAT, with no public address of your own, this setup cannot work as described. |
| Port 443 forwarded on your router to the reverse proxy | So that `https://` requests for the service arrive at the proxy. |
| A DNS name pointing at your public IP address | Fixed or dynamic. See [The host name in the link](how-it-works.md#the-host-name-in-the-link) for the options and why a bare IP address will not do. |
| A proxy host for the service, with a valid certificate and HTTPS forced | The pinhole link must use HTTPS: it is the service's address with the key added. In Nginx Proxy Manager, request a Let's Encrypt certificate for the name and turn on Force SSL. |
| The service working through the proxy | If `https://media.example.com` does not show the service now, fix that before adding Pinhole. Pinhole is not a login: anything sensitive must have its own. |
| The proxy on a custom Docker network | Containers on a custom network reach each other by name, so the proxy can use `http://nginx-pinhole:3000` and Pinhole's port need not be published. Unraid's default `bridge` network has no names. |

## Unraid

[`unraid/nginx-pinhole.xml`](../unraid/nginx-pinhole.xml) is a template for Unraid's Docker tab. It is not listed in Community Applications yet. Until it is, add it from the Unraid terminal:

```
wget -O /boot/config/plugins/dockerMan/templates-user/my-nginx-pinhole.xml \
  https://raw.githubusercontent.com/juanjsebgarcia/nginx-pinhole/master/unraid/nginx-pinhole.xml
```

Go to **Docker**, **Add Container**, and choose `nginx-pinhole` under **Template**. Before you press **Apply**:

1. Create the policy file as `/mnt/user/appdata/nginx-pinhole/config/pinhole.json` (see [`pinhole.example.json`](../pinhole.example.json)). The container refuses to start without it.
2. Set **Network Type** to the custom Docker network your Nginx Proxy Manager is on.
3. Set an admin password of at least 12 characters.

To make a custom network if you have none:

```
docker network create proxynet
```

Set "Preserve user defined networks" to Yes in Unraid's Docker settings so that it survives a restart. Put Nginx Proxy Manager on the same network.

What the template does:

| Setting | Value | Why |
|---|---|---|
| Admin panel | Port 3001 of the server | For your own network. Do not forward it on your router. |
| `/verify` port | Not published | The proxy reaches it as `http://nginx-pinhole:3000` over the shared network. |
| `PROXY_UPSTREAM` | `http://nginx-pinhole:3000` | So the Setup page shows the right address. |
| Config folder | `/mnt/user/appdata/nginx-pinhole/config`, read-only | Holds `pinhole.json`. |
| State folder | `/mnt/user/appdata/nginx-pinhole/state` | Holds the [state database](database.md). |
| User | `99:100` (`nobody:users`) | Owns the appdata folders Unraid creates. |
| Hardening | Read-only filesystem, no capabilities, no new privileges | As in the Compose example. |

Things to know:

- Unraid's default `bridge` network has no container names. There you must add a port mapping for 3000 and set `PROXY_UPSTREAM` to `http://<server address>:3000`.
- `pinhole.json` holds secrets. Keep it readable by `nobody:users` only.
- The image has no shell, so the **Console** button does nothing.
- The time zone comes from Unraid.

## Docker Compose

[`docker-compose.yaml`](../docker-compose.yaml) is a hardened example: read-only filesystem, no capabilities, no new privileges, a named volume for the state database.

1. Copy `docker-compose.yaml` and [`pinhole.example.json`](../pinhole.example.json) into a folder. Rename the second to `pinhole.json` and put in your own services and keys.
2. In the compose file, set `user:` to a UID:GID that can read `pinhole.json`.
3. Uncomment `ADMIN_PORT` and `ADMIN_PASSWORD` and set a password of at least 12 characters.
4. Put the service on the Docker network your reverse proxy uses. For a network called `proxynet` that already exists:

```yaml
services:
  nginx-pinhole:
    networks:
      - proxynet

networks:
  proxynet:
    external: true
```

5. Start it:

```
docker compose up -d
```

To reach the admin panel from the machine itself, uncomment the `127.0.0.1:3001:3001` port line. Never publish either port to the internet.

### State on a bind mount

The container's filesystem is read-only, so the database goes on a volume. The image has a `/state` directory that anyone can write to, and a named volume copies it, so the example works whatever `user:` you run as.

A bind mount (`./state:/state`) copies nothing from the image. Create the directory first and make it writable by the container's user:

```
mkdir state && chown 65532:65532 state
```

Use the UID:GID from your `user:` line instead of the image default `65532:65532` if you set one. Pinhole refuses to start when it cannot write there.

## Images

```
docker pull ghcr.io/juanjsebgarcia/nginx-pinhole:latest
```

| Tag | Follows |
|---|---|
| `latest` | The `master` branch |
| `sha-<commit>` | One exact build |
| `1.2.3`, `1.2`, `1` | Releases |
| `1.2.3-rc.1` | One pre-release (also `-beta.N`, `-alpha.N`); it never moves `1.2`, `1` or `latest` |

Images are built for `amd64` and `arm64` and run as an unprivileged user (65532). Each comes with SBOMs and signed attestations: see [Verifying the image](verifying-the-image.md).

The bundled GeoIP country database is refreshed from DB-IP on the 3rd of each month, and a new image is published. Pull again now and then to keep country matching accurate.

## Health check

The image has a built-in health check. Every 30 seconds Docker runs `node healthcheck.ts`, which asks `/healthz` on `PORT` and fails without an `OK` within 2 seconds. `docker ps` shows `healthy` or `unhealthy`.

`/healthz` answers 200 with the body `OK` and nothing else, so a monitor learns nothing about what is running. Hits are logged at `debug` level only.

You can run the same check outside Docker. It prints nothing and exits 0 when all is well, and prints one line and exits 1 otherwise:

```
node healthcheck.ts
```

## Without Docker

Needs Node.js 24.15 or newer. Pinhole is TypeScript that Node runs as it is, so there is nothing to build.

```
npm ci --omit=dev
cp .env.example .env   # then edit it
node index.ts
```

A missing `.env` file is fine. Variables already in the environment win over the file.

## Building the image yourself

```
docker build --build-arg PINHOLE_COMMIT=$(git rev-parse HEAD) --tag nginx-pinhole .
```

`PINHOLE_COMMIT` is optional. It is only shown on the admin Status page, which says "unknown" without it.
