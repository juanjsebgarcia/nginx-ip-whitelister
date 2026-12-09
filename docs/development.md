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

## Continuous integration

| When | What runs |
|---|---|
| Every pull request | The checks, the end-to-end tests, an image build, a smoke test of that image, and a Grype scan of its SBOM. |
| Merge to `master` | The checks and the end-to-end tests, then `latest` and `sha-<commit>` are built for both platforms and published with their SBOMs and signed attestations, and their SBOMs are scanned with Grype. The smoke test runs on pull requests only. |
| A release | The version tags are published the same way, and the SBOMs are attached to the release. |
| 3rd of each month | The GeoIP database is refreshed and a new image published. |
| Every Monday | The published `latest` image is scanned again with Grype. |
| Daily | Dependabot checks the digest-pinned base images in the `Dockerfile` and opens a pull request when one is rebuilt. |

The scan fails a run on a critical vulnerability that has a fix. The threshold is `SCAN_FAIL_ON`, set at the top of both `.github/workflows/docker.yml` and `.github/workflows/scan-published.yml`: change both together. See [Verifying the image](verifying-the-image.md).

## Releasing

Bump `version` in `package.json` in a normal pull request and merge it. Then run the "Release" workflow from the Actions tab, or:

```
gh workflow run release.yml -R juanjsebgarcia/nginx-pinhole
```

It releases whatever version `master` says: it runs the tests, tags `vX.Y.Z`, writes the release notes from the merged pull requests, and publishes the `X.Y.Z`, `X.Y` and `X` image tags. The image's SBOMs are then attached to the release. It refuses to run if that version is already tagged or released. `latest` is not touched by a release.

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
