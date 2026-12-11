# Development

```
npm ci
npm run check
```

The code is TypeScript, run directly by Node's built-in type stripping (Node 24.15 or newer). There is no build step: `npm start` is `node index.ts`, and `tsc` only checks types. Because of that the code sticks to syntax that can simply be erased (no `enum`, no `namespace`, no constructor parameter properties), and relative imports spell out the `.ts` extension.

| Command | What it does |
|---|---|
| `npm run typecheck` | `tsc`, type checking only |
| `npm run lint` | ESLint with type-aware rules |
| `npm run format` / `npm run format:check` | Prettier, rewriting or only checking |
| `npm test` | The unit tests |
| `npm run test:e2e` | The end-to-end tests (needs Docker) |
| `npm run check` | Typecheck, lint, format check and `npm test`. This is what CI runs. |

A word on names: what a person reads says "service", but the code, the message keys and the stored and wire names (`site` columns and JSON fields, `$pinhole_site`) still say "site". They mean the same thing; [Migrating](migrating.md#sites-are-now-called-services) lists what was deliberately not renamed.

## Tests

The unit tests use Node's built-in test runner and live in `test/`, one `*.test.ts` file per area. They start the app in-process on an ephemeral port and exercise it over HTTP. To run one file:

```
node --test test/geo.test.ts
```

## End-to-end tests

```
npm run test:e2e
```

This builds the image, starts it behind a real nginx configured with the documented snippet (the stack is in `e2e/`), and attacks it from outside as a visitor would:

- no key, right and wrong keys, logout, separate services;
- forged `x-nipw-*` and `X-Forwarded-For` headers;
- key isolation, timeouts, one-time codes, country and `ipExclude` rules;
- malformed requests, the admin port, the setup check, and Pinhole being down;
- keys staying out of the logs.

Each test comes from its own IP address on a private Docker network. The stack is always removed afterwards. It takes about a minute, and a workflow runs it on every pull request.

## Test lab

The lab in `lab/` is a larger, hand-driven version of the end-to-end stack: a home, a holiday let and the internet on one machine, with the three proxies the docs cover all running at once. It is for walking through the documentation as a new user would, and for the proxy-level attacks that the unit and end-to-end tests do not reach. It runs on your machine only, never in CI (see below). It needs Docker with Compose and Node 24, and about 3.5 GB free in the Docker VM at most (see [Resource caps](#resource-caps)).

```
npm run lab:up       # build and start everything, then print the URLs
npm run lab:test     # walk through the documentation; the exit code is the result
npm run lab:attack   # run the attack campaign
npm run lab:down     # remove the lab's containers, networks, volumes and lab/.state/
```

`lab:up` must run first: nginx, Caddy and Nginx Proxy Manager are configured from what Nginx Pinhole's own Setup page says, which `lab/lib/provision.ts` fetches and writes to `lab/.state/` before they start. It prints the admin panel and the Nginx Proxy Manager interface with their lab-only credentials. The first run pulls the images and builds Nginx Pinhole (a few minutes); after that `lab:up` takes about ten seconds, `lab:test` about two minutes and `lab:attack` about thirty-five (most of it waiting on purpose: timeouts, slow connections, restarts). Running `lab:up` again on a running lab brings it up to date with the working tree. Bring it down with `lab:down` when you are done: it removes only the `pinhole-lab` Compose project, and leaves every other container, image and volume alone (it never runs a prune).

`npm run lab:test -- <word>` and `npm run lab:attack -- <word>` run only the scenarios whose id contains the word, and `--proxy=npm,caddy` limits a run to some proxies. The soak test is long and runs only when named: `npm run lab:attack -- soak`. The exit code is 0 when every step did what is expected of it today, 1 when one did not, and 3 when the run was stopped because Docker stopped answering.

### What is in it

| Network | Who |
|---|---|
| `internet` (`203.0.113.0/24`, `2001:db8:113::/64`) | the proxies' public side, a stranger, and the attacker's many addresses |
| `guest` (`192.168.50.0/24`) | the holiday let's Wi-Fi, behind a router that NATs everything to one public address; a phone and a TV |
| `lan` (`192.168.10.0/24`) | the home network; a LAN device and the proxies' home-side address |
| `backend` (`172.30.39.0/24`) | the home server: Nginx Pinhole, the three proxies, a dummy Jellyfin-like service, a receiver that stands in for ntfy and the webhook target, and the gate |

The proxies are the real images (Nginx Proxy Manager, `nginx:stable-alpine`, Caddy), each pinned by tag and digest. Nginx Pinhole is built from the working tree with the real `Dockerfile`, run exactly as `docker-compose.yaml` ships it (unprivileged, read-only, no capabilities).

Each proxy speaks HTTP/2 over TLS as it would at home: Nginx Proxy Manager's hosts have *HTTP/2 Support* on, plain nginx has `http2 on`, Caddy does by default (and offers HTTP/3). The services are also served on plain HTTP on port 80 by plain nginx (which, with `http2 on`, also takes HTTP/2 without TLS there) and by Caddy (told to take h2c there with `protocols h1 h2c`); Nginx Proxy Manager's port 80 only redirects to HTTPS. The dummy service accepts an `Upgrade: h2c`, as services built on Go's h2c handler, Jetty or Tomcat do (Jellyfin and Immich do not), so that the lab can see what the proxies do with one.

The subnets are documentation ranges, which exist nowhere, so the people who must look like the public also carry a real-world address each (`2.125.160.216` and `81.2.69.142`, both the United Kingdom in the bundled database, and `8.8.8.8`, the United States) reached through a route inside each proxy's network namespace.

Every network is internal: no container has a route out of Docker, so no packet for those real-world addresses can leave the lab. `lan` and `backend` are internal bridge networks. `internet` and `guest` carry packets from addresses outside their own subnet (the real-world addresses, and the guest Wi-Fi's traffic on its way through its router), which Docker drops on an internal bridge, so they are internal macvlan networks with no parent: Docker gives each a dummy interface that leads nowhere. Docker publishes no ports from internal networks, so the host reaches the lab through one container, `gate` (`lab/containers/gate.ts`), which listens on `127.0.0.1:39481`–`39487` and passes each port on to one service, byte for byte. A request from your browser therefore arrives at a proxy from the gate's private address, as one through a published port does on a home server.

Every secret is lab-only and obviously fake: the admin password is `lab-only-admin-password`, Nginx Proxy Manager signs in as `admin@lab.test` / `lab-only-npm-password`, and the keys are named like `lab-only-medianpm-Me-key-not-a-secret`. They are listed in `lab/config/pinhole.lab.json` and `lab/compose.yaml`.

### Resource caps

Docker Desktop's VM has crashed under the attack load of an earlier version of the lab, so the lab holds itself to these limits:

- Every container has a memory and a PID limit (64 MB to 512 MB each, about 3.5 GB in all), so a runaway one is killed on its own rather than taking the Docker VM down. Nginx Pinhole's 256 MB limit also exercises its own behaviour under a cap; a running lab uses about 300 MB.
- An attack opens at most 300 connections at once and makes at most 200 requests a second. `lab/containers/agent.ts` refuses a command for more than 300 connections and starts connections no faster than 100 a second; at most two commands run at once.
- Attacks go from container to container inside the lab, never through the ports on the host; the gate takes at most 200 connections per port.
- Before every scenario, and before `lab:up`, `lab:down`, `lab:test` and `lab:attack` start, `docker info` must answer within 10 seconds. If it does not, the run stops there, prints the summary of what did run and says so; it never retries in a loop and never starts or restarts Docker Desktop.

### The scenarios

The walk-through (`lab:test`) follows the README and the guides, in order, on every proxy:

| Scenario | What it proves |
|---|---|
| `01-start` | The policy file is read, the admin panel asks for the password, and the container runs unprivileged, read-only and healthy (README steps 1 and 2). |
| `02-setup-snippets` | The Setup page's snippets hold no secret, and each proxy runs with them pasted in unchanged (README step 3). |
| `03-check-setup` | Check setup's link, opened from outside, gets a 403 and its checklist passes (README step 4). |
| `04-pinhole` | The phone on the guest Wi-Fi opens a pinhole with its key; the TV behind the same public address is let in without one; strangers and the home network are refused unless excluded; `?LOGOUT` closes it (README steps 5 and 6). |
| `05-invites` | An invite with custom times binds to the network that opens it, is refused from anywhere else with an `invite_reuse` alert, and New link replaces it ([invites](invites.md)). |
| `06-timeouts` | The sliding and the fixed timeout each end the access. |
| `07-traffic` | nginx's syslog access log reaches Nginx Pinhole, and data per visitor and per key shows in the admin panel ([traffic](traffic.md)); skipped for Caddy, which the Setup page says has no traffic accounting. |
| `08-alerts` | Logins, logouts and test alerts reach the webhook and ntfy, and no alert holds a key ([alerts](alerts.md)). |
| `09-restart` | A restart keeps admitted devices, invites and preferences, and lets nobody else in ([database](database.md)). |
| `10-status` | The padlock agrees with the security checklist, and the container is still healthy at the end. |

The attack campaign (`lab:attack`) is run by a stranger unless it says otherwise. In every scenario the pass condition is the same: no stranger is let in, nothing of the service comes back to them, and an admitted visitor is still served.

| Scenario | What it tries |
|---|---|
| `admin-surface` | The admin panel's own surface (run once): a state change needs a POST with the per-process token, the redirect target cannot be steered off the admin pages, a guest's invite label is escaped where it is shown, the Host header does not steer the panel's links, and the sign-in gives a bare challenge. |
| `admin-escaping` | Text a visitor controls must never become markup in the owner's admin panel. Marker strings holding `<`, `>`, `"`, `'`, `&` and a backtick are sent through each proxy in every header Nginx Pinhole or the proxy might read (User-Agent, `X-Forwarded-For`, `X-Real-IP`, `Forwarded`, `X-Forwarded-Host`, `X-Original-URI`, `CF-Connecting-IP`, Referer, Cookie, Accept-Language), in the path, as a wrong key, by whoever opens Check setup's link, and in an invite's label and its guest's User-Agent; once, from a foothold on the backend network, straight to `/verify` as a proxy that passes the visitor's own `X-Forwarded-For` on would (the Setup page then quotes it), as a name after `/verify?` and in forged traffic syslog; and in the admin pages' own addresses (`?service=`, `?ip=`, path segments), as a link sent to the owner would. Every admin page is then read in all nine themes and three languages (en-GB, ja, ru; there is no right-to-left one): each marker must come back escaped or not at all, never as an element or attribute, and every page must carry its Content-Security-Policy with every script and style under the page's nonce. Alerts must carry a label as plain text. That the panel's answers that are not pages (404, 405, 403, 401) carry no `Content-Type`, `nosniff` or CSP is finding E1 (they are fixed words, so nothing is reflected). |
| `big-requests` | Large headers and bodies: does a stranger's body ever reach the service, does an admitted upload arrive whole, and what happens when headers exceed Nginx Pinhole's own limit. |
| `clock-jumps` | Nginx Pinhole's wall clock stepped forward and back with libfaketime, in its own container only (plain nginx only; the database is copied aside and put back): forward past the sliding and the fixed timeout and past an invite's time to be opened ends each; a visitor refused once stays out when the clock comes back; across a restart an entry that expired is dropped. That a stepped-back clock revives an access or an invite that ended unseen, and that whatever was made while the clock ran ahead lives on after it is corrected, is finding J1. |
| `crash-and-state` | Nginx Pinhole killed with SIGKILL just after a kick, just after an invite is redeemed, and in the middle of heavy traffic syslog (plain nginx only; the database is copied aside and put back): the database stays whole, a stranger stays out, and an admission older than a second survives. That a kick or a redemption in the last second before the kill is lost, so the kicked visitor is let back in and the used link admits a second network, is finding K1. |
| `damaged-state` | The state database cut short, overwritten with garbage, its `-wal` and `-shm` deleted while running and while stopped, write-locked by another process at start and while running, owned by root, on a read-only volume, and on a full disk (a 1 MB tmpfs volume, never the Docker VM's disk); plain nginx only, the database put back after each. Nobody may be let in, a start must be refused with one `crit` line or go ahead with nobody admitted, and it must recover when the fault is gone. Known: K1 (a kick or revoke made while the disk is full comes back after a restart), D1 (a lost `-wal` file brings kicked visitors back), D2 (unclear `crit` lines), D3 (a start on a full disk goes ahead as if all were well) and W1 (another process's write lock stalls every request). |
| `http2` | HTTP/2 on the TLS port (as each proxy turns it on) and h2c on port 80: a stranger is refused whatever name a stream gives; many streams on one connection across a kick, the fixed and the sliding timeout (every stream sent after the end is refused on the same connection; event streams already open are S1); a visitor admitted to one service asking for the others on its connection (coalescing), with a doubled `:authority` or `:authority` and `host` that disagree; a stranger naming the admitted address in capitalised, doubled or very long header lists; a stranger and an admitted visitor at once; h2c by prior knowledge and by `Upgrade: h2c`. That every proxy passes an admitted visitor's `Upgrade: h2c` on to a service that accepts it, which turns the connection into a tunnel no proxy looks into, so requests through it go on reaching the service after a kick, is finding G1. HTTP/3 is skipped: the lab's images have no HTTP/3 client. |
| `invite-abuse` | Two networks racing to redeem one pending link at the same instant (only one is let in), a token mangled by case, length, padding or encoding, and a token carried in the Referer rather than the address bar. |
| `l11-server-errors` | Paths (such as ones starting `//`) that make Nginx Pinhole log a server error instead of judging the request. |
| `l2-geo-address-forms` | `geoDeny` against 8.8.8.8 over IPv4, through NAT64 (`64:ff9b::808:808`), and in IPv4-mapped forms named in `X-Real-IP`. |
| `l8-stale-dns` | Nginx Pinhole's address taken over by a service that answers yes to everything while the proxy keeps the old address cached. |
| `long-lived` | A kept-alive TLS connection held open across a kick and across the sliding timeout: the second request on it must still be judged afresh, so access ends mid-connection. |
| `m1-forged-headers` | Forged and doubled `X-Forwarded-For`, `X-Original-URI` and policy headers from the visitor. |
| `paths-and-methods` | The internal auth location asked for directly, doubled and encoded slashes, dot segments, absolute-form request lines, every method. |
| `pinhole-down` | Nginx Pinhole stopped, then frozen: every request must be refused within the snippet's timeouts, and things must work again when it is back. |
| `slowloris` | 200 slow connections held open: an admitted visitor is still served and Nginx Pinhole stays within its memory cap. |
| `smuggling` | CL/TE and TE/CL smuggling, pipelining, header folding and connection reuse between a stranger and an admitted visitor. |
| `soak` | Opt-in, about 45 minutes. Hundreds of visitors, each from its own address (the attacker's 140 spare IPv4 addresses and up to 400 IPv6 ones it is given for the test), log in to the `home` services (whose key may be used from many networks at once), load pages, and log in and out again, at 80 requests a second, with an invite made, opened and revoked every few seconds and the proxies' traffic syslog flowing; then 15 minutes at rest, a Kick all, and a restart. Nginx Pinhole's memory (from Docker's stats, as the cap counts it) and the Status page's database figures are sampled every 30 s into `lab/.state/soak-*.json`: it must be served correctly throughout, stay well inside its cap, not grow at a steady load, give memory back at rest, and prune the activity feed to its cap (that the table runs past the cap between the hourly prunes is finding P1). `LAB_SOAK_MINUTES`, `LAB_SOAK_REST_MINUTES`, `LAB_SOAK_RATE` (at most 100) and `LAB_SOAK_IPV6` change the defaults. |
| `startup-resolve` | The proxy started while Nginx Pinhole's name does not resolve: it must fail closed. |
| `streams-after-kick` | A WebSocket, an event stream and a slow download, opened while admitted, after a kick, after the fixed timeout and after the sliding timeout: anything new must be refused at once. That the open streams go on flowing (watched for 60 s) is finding S1, a limitation of checking once per request. |
| `syslog-spoof` | Forged and malformed traffic syslog datagrams from a foothold on the home network (run once): Nginx Pinhole must stay up and admit nobody on the strength of a datagram. The traffic figures are forgeable by anyone who can reach the port, and are for information only. |
| `timing-direct` | Opt-in, about four minutes, run once. Do response times give a secret away? From a foothold on the backend network (`lab/faults/timing.yaml` adds a `timer` container and, for header mode, a second Nginx Pinhole with `HEADER_SECRET`), thousands of wrong guesses of the same length are timed straight against Nginx Pinhole, one at a time and shuffled together: wrong from the first character, right for the first half, right but for the last character. If a guess that is right for longer took longer, a secret could be found a character at a time. Covered: a link key (and the right key refused by key isolation), an invite token (one a character off a pending invite, a revoked one; a few pending ones are redeemed for the record), a key in header mode, and the admin password (from 170 addresses of the timer's own on the backend network, each kept below the admin lockout; skipped when the scenario ran less than ten minutes ago). Every wrong guess comes from an address with fewer than 10 in the window, so no lockout or `failures` alert is set off. A step fails when a Mann-Whitney U test tells the classes apart (p < 0.001); medians, Cliff's delta and the smallest shift the run could have detected are printed, and the raw times kept in `lab/.state/timing-*.json`. `LAB_TIMING_SAMPLES` (default 2000, at most 5000) sets the samples per class. |
| `timing-proxy` | Opt-in, a few minutes per proxy. The same for link keys and invite tokens presented in the address of a visit, as a stranger, over TLS through each proxy, from a fresh IPv6 /64 for every 9 wrong guesses (the proxy is given a route back to the timer's `2001:db8:77::/48` for the length of the scenario). |
| `u1-realip` | A client choosing the address the proxy reports, with `X-Real-IP` from a private peer, a trusted CDN range and the published port; then the same with `$realip_remote_addr` in the snippet. |

A step that fails today because of a known finding is reported as `XFAIL` (see below). At the time of writing those are C1 (Caddy warns about a line of its snippet), U1 on Nginx Proxy Manager (its stock `real_ip` configuration lets a client choose `$remote_addr`), the L2, L8, L11 and H1 steps, S1 (a stream opened while admitted outlives the access), G1 (an admitted visitor's `Upgrade: h2c` tunnel outlives the access, `http2`), P1 in the soak test (the activity table holds more than its 50 000-row cap between the hourly prunes), the crash, damage and clock findings K1, D1, D2, D3, W1 and J1 (see the three scenarios above), and E1 (the admin panel's answers that are not pages carry no `Content-Type`, `nosniff` or CSP, `admin-escaping`).

### Adding a scenario

A scenario is one file in `lab/walkthrough/` (for `lab:test`) or `lab/attacks/` (for `lab:attack`) whose default export is `scenario({ ... })`; files are discovered automatically, so a new feature is a new file. A scenario is made of steps, each of which states something that must be true and throws when it is not. It runs once for every proxy it names (or `proxies: 'once'` for what does not go through a proxy).

A step that is known to fail because of a product bug carries that bug's finding id, `t.step(name, body, { finding: 'U1' })` (or `findingOn: ['npm']` when only some proxies are affected). It is then reported as an expected failure (`XFAIL`) and does not fail the run; when the bug is fixed the step starts passing, which is reported as `XPASS` and does fail the run until the id is removed. That is how a fix for a finding flips its scenario green.

### Why it is not in CI

The lab pulls Nginx Proxy Manager (hundreds of megabytes), builds the image, and drives real proxies through container lifecycle changes; it is heavier and less deterministic than the end-to-end suite, and no workflow runs it. It is a tool for working on the proxy integration by hand, not a gate. The end-to-end tests stay the automated check; run the lab locally when the proxy snippets or the integration change.

## Continuous integration

| When | What runs |
|---|---|
| Every pull request | The checks on Node 24 and Node 26, the end-to-end tests, an image build, a smoke test of that image, and a Grype scan of its SBOM. |
| Merge to `master` | The checks and the end-to-end tests, then `latest` and `sha-<commit>` are built for both platforms and published with their SBOMs and signed attestations, and their SBOMs are scanned with Grype. The smoke test runs on pull requests only. |
| A release | After approval in the `release` environment, the version tags are published the same way, and the SBOMs are attached to the release. |
| 3rd of each month | The GeoIP database is refreshed and a new image published, once the new file has passed the checks described below. |
| Every Monday | The published `latest` image is scanned again with Grype. |
| Daily | Dependabot checks the digest-pinned base images in the `Dockerfile` and opens a pull request when one is rebuilt. |
| Weekly | Dependabot checks the npm packages and the GitHub Actions. |

Every action in the workflows is pinned to a full commit SHA, with its version in a comment (`uses: actions/checkout@<sha> # v4.4.0`). A tag can be moved to other code; a commit cannot. Dependabot updates the SHA and the comment together. Pin any new action the same way, to the commit of an exact release tag: `gh api repos/<owner>/<action>/commits/<tag> --jq .sha`.

Dependencies are always installed with `npm ci --ignore-scripts`, in the workflows and in the `Dockerfile`: no package this project uses needs an install script, so none gets to run one. A new dependency that does need one should be questioned before the flag is dropped.

Each workflow starts with a read-only token, and a job is given more only for what it does itself. The jobs that run `npm ci` and the tests never hold a token that can write. `actions/checkout` is told not to keep its token in the checkout (`persist-credentials: false`) wherever nothing is pushed afterwards.

The monthly GeoIP refresh runs in two jobs. The first downloads the new file and, with a read-only token, checks it before anything else happens: its size, that it is a country database built after the current one, that a set of long-stable addresses (8.8.8.8 is in the US, RIPE's address in the Netherlands, and so on) still have their countries, and, sampling the first address of every IPv4 /16 in both files, that about as much of the address space has a country, that about as many countries appear, and that no more than 5% of the samples changed country. Then the tests run against it. Only when all of that passes does the second job, which can push, open the pull request, merge it and start the image build; it takes the very file that was checked (its SHA-256 is compared).

The scan fails a run on a critical vulnerability that has a fix. The threshold is `SCAN_FAIL_ON`, set at the top of both `.github/workflows/docker.yml` and `.github/workflows/scan-published.yml`: change both together. See [Verifying the image](verifying-the-image.md).

## Releasing

Bump `version` in `package.json` in a normal pull request and merge it. Then run the "Release" workflow from the Actions tab, or:

```
gh workflow run release.yml -R juanjsebgarcia/nginx-pinhole
```

It releases whatever version `master` says: it runs the tests, waits for approval, tags `vX.Y.Z`, writes the release notes from the merged pull requests, and publishes the `X.Y.Z`, `X.Y` and `X` image tags. The image's SBOMs are then attached to the release. It refuses to run if that version is already tagged or released, or when started from a branch other than `master`. `latest` is not touched by a release.

The approval is the `release` environment: the job that pushes the tag waits there until a required reviewer approves it under the run's "Review deployments" button. The tests run before that, in a job that cannot write to the repository, and the commit they passed on is the one that is tagged. A `vX.Y.Z` tag pushed by hand, rather than made by this workflow, also has to be approved in the same environment before its image is published.

The environment is set up once, by the repository owner, under Settings > Environments > `release`: "Required reviewers" (the owner), and under "Deployment branches and tags" only `master` and tags matching `v*`. Until that is done GitHub creates the environment on first use with no rules, and releases run without waiting.

### Pre-releases

A version of the form `X.Y.Z-rc.N` (also `-beta.N` and `-alpha.N`) is released the same way, as a pre-release:

```
npm version 2.0.0-rc.1 --no-git-tag-version
```

Merge that change, then run the workflow.

| | Release `2.0.0` | Pre-release `2.0.0-rc.1` |
|---|---|---|
| Git tag | `v2.0.0` | `v2.0.0-rc.1` |
| Image tags | `2.0.0`, `2.0`, `2` | `2.0.0-rc.1` only |
| GitHub release | Marked as the latest | Marked as a pre-release, never as the latest |
| Release notes cover | Everything since the previous release, pre-releases included | Everything since the previous tag of either kind |
| SBOMs and attestations | Yes | Yes |

For the next one bump to `2.0.0-rc.2`, and to `2.0.0` for the release itself. Any other form of version is refused, such as `2.0.0-rc1` or `2.0.0-rc.1+build`.

## Unraid template files

| File | What it is |
|---|---|
| `unraid/nginx-pinhole.xml` | The template. |
| `unraid/SUPPORT_THREAD.md` | Draft of the forum support thread. |
| `unraid/ca_profile.xml` | Draft of the repository profile Community Applications asks for. |
| `unraid/icon.png` | Drawn from `static/logo-mark.svg` at 512 by 512 pixels. Draw it again when the mark changes. |
