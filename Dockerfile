FROM node:26 AS build
WORKDIR /opt/niw
COPY LICENSE index.ts healthcheck.ts dbip-country-lite.mmdb package.json package-lock.json ./
COPY lib ./lib
COPY middleware ./middleware
COPY static ./static
RUN npm ci --omit=dev

FROM gcr.io/distroless/nodejs26-debian13
COPY --from=build /opt/niw /opt/niw
WORKDIR /opt/niw
# distroless ships an unprivileged "nonroot" user (65532); never run as root
USER 65532:65532
# The image has no shell, curl or wget, so the check is a small Node script.
# Its entrypoint is /nodejs/bin/node, which exec form has to spell out.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["/nodejs/bin/node", "healthcheck.ts"]
CMD ["index.ts"]
