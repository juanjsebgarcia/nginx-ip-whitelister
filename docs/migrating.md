# Migrating

## From the original project

Coming from zuavra/nginx-ip-whitelister 1.7.0, these need action:

| Change | What to do |
|---|---|
| Policy no longer comes from plain `x-nipw-*` headers by default | Move each proxy host's settings into a [config file](configuration.md#the-policy-file) and remove the `x-nipw-*` lines from the proxy, or set `HEADER_SECRET` and rename the headers. `LEGACY_HEADERS=true` keeps the old behaviour while you migrate. |
| `X-Forwarded-For` must be exactly one valid IP | Use `$remote_addr`. |
| The admin pages are off by default, on their own port, behind a password | Set `ADMIN_PORT` and `ADMIN_PASSWORD`. Old `/admin/delete?...` links no longer work; use the buttons. |
| A site without any rules is refused | Give every site at least one rule. The original allowed everyone when no headers were sent. |
| `geoAllow` refuses IPs whose country is unknown | Add such addresses to `ipExclude` if you need them. |
| The image is `ghcr.io/juanjsebgarcia/nginx-pinhole` and runs as user 65532 | Update the image name. A compose file's `user:` still overrides the user. |

Fixed without needing action:

- Access keys are really redacted from the logs.
- The admin page escapes its output and sends a strict Content-Security-Policy.
- IPv4-mapped, 6to4, Teredo and NAT64 addresses no longer skip the country rules.
- One-time codes are asked for at login only, and wrong codes, keys and links are rate-limited. The original refused the first ordinary request after a successful login.
- Timed-out entries no longer keep their key locked under key isolation, and are removed instead of piling up.
- With a config file, `/verify` and `/verify?default` are one list, not two.
- A request with an unparsable URL gets a 400 instead of a connection that never answers.

## From nginx-ip-whitelister (NIW), this project's old name

This fork was called nginx-ip-whitelister (NIW) until it was renamed Nginx Pinhole. Nothing a running installation depends on has changed, so an existing setup keeps working once it pulls the new image.

| Change | What to do |
|---|---|
| The image is `ghcr.io/juanjsebgarcia/nginx-pinhole`, and the repository `juanjsebgarcia/nginx-pinhole` | Change the image name in your compose file or template. The old image name gets no new versions. |
| The examples call the policy file `pinhole.json` (it was `niw.json`) | Nothing. The app reads whatever `CONFIG_FILE` names. |
| The examples call the service, container and host name `nginx-pinhole` (it was `niw`), and the volume `pinhole-state` (it was `niw-state`) | Nothing, if you keep your own compose file. If you take the new names, change `proxy_pass http://niw:3000` in the proxy to match, and keep the old volume or move its contents, or everyone has to log in again. |
| Without `PROXY_UPSTREAM`, the Setup page snippets say `http://nginx-pinhole:<PORT>` (it was `http://niw:<PORT>`) | Set `PROXY_UPSTREAM` to the address your proxy uses, for example `http://niw:3000`, if you keep the old name. |
| The traffic snippets say `pinhole_traffic`, `$pinhole_site` and `tag=pinhole` (it was `niw_traffic`, `$niw_site`, `tag=niw`) | Nothing. Those names live only in your nginx configuration, and the old ones go on working. |
| A setup check link ends in `?pinhole-probe=...` (it was `?niw-probe=...`) | Nothing. A check that was waiting when you updated has to be started again. |
| The build argument for the commit is `PINHOLE_COMMIT` (it was `NIW_COMMIT`) | Only if you build the image yourself. |
| ntfy alerts are titled "Nginx Pinhole: ..." (it was "NIW: ..."), and alert requests have the User-Agent `nginx-pinhole` | Only if something of yours filters on them. |

Not renamed, because proxies are configured with them: the header names `x-nipw-*` and `x-nipw-<secret>-*`. The state database, its default path `/state/state.db`, the environment variables and the theme and language cookies are unchanged too.
