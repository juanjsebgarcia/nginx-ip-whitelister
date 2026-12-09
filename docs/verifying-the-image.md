# Verifying the image

Every published image comes with a software bill of materials (SBOM), is signed, and is scanned for known vulnerabilities. You can check all three yourself. Examples use version `1.2.3`; put in the tag you run.

| What | How it is provided |
|---|---|
| SBOM | Made by [Syft](https://github.com/anchore/syft), one per platform, as SPDX JSON and CycloneDX JSON |
| Signature | [GitHub artifact attestations](https://docs.github.com/en/actions/concepts/security/artifact-attestations) of the build, and of each SPDX SBOM |
| Vulnerability scan | [Grype](https://github.com/anchore/grype), on every build and weekly on `latest` |
| Base images | Pinned by digest in the `Dockerfile` |

## Check who built the image

This confirms that an image was built by this repository's workflow, from the commit it claims. It needs the [GitHub CLI](https://cli.github.com).

```
gh attestation verify oci://ghcr.io/juanjsebgarcia/nginx-pinhole:1.2.3 --owner juanjsebgarcia
```

## Get the SBOM

The files are named `nginx-pinhole-<version>-<arch>.spdx.json` and `.cdx.json`.

| Image | Where its SBOMs are |
|---|---|
| A release (`1.2.3`) | Assets of the GitHub release |
| A build of `master` (`latest`, `sha-<commit>`) | Artifacts of the "Test and publish image" workflow run. The version in the file name is the `sha-<commit>` tag. |

To download a release's SBOM:

```
gh release download v1.2.3 -R juanjsebgarcia/nginx-pinhole --pattern '*-amd64.spdx.json'
```

Images published before SBOMs were introduced have neither files nor attestations.

## Check the SBOM's signature

The SPDX SBOM is attested too. An SBOM describes one platform's image, so it is attached to that image's own digest, not to the tag, which names both platforms. Find the digest, then verify:

```
image=ghcr.io/juanjsebgarcia/nginx-pinhole
digest=$(docker buildx imagetools inspect $image:1.2.3 \
  --format '{{range .Manifest.Manifests}}{{if eq .Platform.Architecture "amd64"}}{{.Digest}}{{end}}{{end}}')
gh attestation verify oci://$image@$digest --owner juanjsebgarcia \
  --predicate-type https://spdx.dev/Document/v2.3
```

To print the verified SBOM itself, add:

```
--format json --jq '.[0].verificationResult.statement.predicate'
```

## Scan it yourself

Grype lists the known vulnerabilities of an image, or of a downloaded SBOM. Syft lists what is in an image.

```
grype ghcr.io/juanjsebgarcia/nginx-pinhole:1.2.3
grype sbom:nginx-pinhole-1.2.3-amd64.spdx.json
syft ghcr.io/juanjsebgarcia/nginx-pinhole:1.2.3
```

A scan is only as current as the day it ran. Scan the image yourself for today's answer.

## How CI scans

| When | What is scanned |
|---|---|
| Every pull request | The SBOM of the image built from it |
| Every build of `master`, every release | The SBOM of each published platform image |
| Every Monday | The published `latest` image, both platforms, with that day's vulnerability database |

- A run fails on a vulnerability of **critical** severity that **has a fix**. Vulnerabilities with no fix yet are left out, because nothing can be done about them.
- Findings are listed under the repository's Security tab, in Code scanning.
- On `master` and on a release, the image is already published when the scan runs. A red run there is a call to fix, not a gate. The pull request is the gate.

## Base images

The `Dockerfile` pins both base images by digest, so a build of the same commit always starts from the same base. Dependabot checks them daily and opens a pull request with the new digests when a base image is rebuilt. That is how the base images' security fixes reach this image.
