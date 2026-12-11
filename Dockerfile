# Both base images are pinned by digest (of the multi-platform index, so the
# same line serves amd64 and arm64): a build of the same commit always starts
# from the same bytes. The tag is kept so that Dependabot knows which tag to
# follow when it proposes a newer digest.
FROM node:26@sha256:7cac8c49096be811e6fd4b965ace0998580f863837b09ad882cc236c461ac48a AS build
WORKDIR /opt/nginx-pinhole
COPY LICENSE index.ts healthcheck.ts dbip-country-lite.mmdb dbip-country-lite.version package.json package-lock.json ./
COPY lib ./lib
COPY middleware ./middleware
COPY static ./static
# No dependency needs an install script (none declares one in package-lock.json),
# so none is allowed to run.
RUN npm ci --omit=dev --ignore-scripts
# the directory for STATE_FILE: it is made here because the final image has no shell
RUN mkdir /state

FROM gcr.io/distroless/nodejs26-debian13:latest@sha256:f85ef9442fcc1358b379e2dd37e1514e08f02cf3df92bb3f87be946c05507b0b
COPY --from=build /opt/nginx-pinhole /opt/nginx-pinhole
# World-writable, so that a named volume mounted here (it copies this
# directory's owner and mode) is writable whatever `user:` the container runs
# as. A bind mount does not copy it: see docs/installation.md.
COPY --from=build --chown=65532:65532 --chmod=777 /state /state
WORKDIR /opt/nginx-pinhole
# The commit the image is built from, for the admin Status page:
# `docker build --build-arg PINHOLE_COMMIT=$(git rev-parse HEAD) .`. Left empty,
# the page says "unknown". Set this late, so that a new commit does not
# rebuild the layers above.
ARG PINHOLE_COMMIT=""
ENV PINHOLE_COMMIT=${PINHOLE_COMMIT}
# distroless ships an unprivileged "nonroot" user (65532); never run as root
USER 65532:65532
# The image has no shell, curl or wget, so the check is a small Node script.
# Its entrypoint is /nodejs/bin/node, which exec form has to spell out.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["/nodejs/bin/node", "healthcheck.ts"]
CMD ["index.ts"]
