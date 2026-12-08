FROM node:26 AS build
WORKDIR /opt/niw
COPY LICENSE index.ts healthcheck.ts dbip-country-lite.mmdb dbip-country-lite.version package.json package-lock.json ./
COPY lib ./lib
COPY middleware ./middleware
COPY static ./static
RUN npm ci --omit=dev
# the directory for STATE_FILE: it is made here because the final image has no shell
RUN mkdir /state

FROM gcr.io/distroless/nodejs26-debian13
COPY --from=build /opt/niw /opt/niw
# World-writable, so that a named volume mounted here (it copies this
# directory's owner and mode) is writable whatever `user:` the container runs
# as. A bind mount does not copy it: see the README.
COPY --from=build --chown=65532:65532 --chmod=777 /state /state
WORKDIR /opt/niw
# The commit the image is built from, for the admin Status page:
# `docker build --build-arg NIW_COMMIT=$(git rev-parse HEAD) .`. Left empty,
# the page says "unknown". Set this late, so that a new commit does not
# rebuild the layers above.
ARG NIW_COMMIT=""
ENV NIW_COMMIT=${NIW_COMMIT}
# distroless ships an unprivileged "nonroot" user (65532); never run as root
USER 65532:65532
# The image has no shell, curl or wget, so the check is a small Node script.
# Its entrypoint is /nodejs/bin/node, which exec form has to spell out.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["/nodejs/bin/node", "healthcheck.ts"]
CMD ["index.ts"]
