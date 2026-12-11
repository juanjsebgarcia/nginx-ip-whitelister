import type { AppHandler } from '../lib/context.ts';

// The headers the proxy sets for each check must each arrive exactly once. A
// proxy that adds a line instead of replacing the visitor's own (HAProxy's
// `option forwardfor`, Caddy's `header_up +X-Forwarded-For`) passes on two,
// and the first may be the visitor's. Neither line can be trusted, so the
// request is refused rather than judged by either.
const SINGLE = { 'x-forwarded-for': 'X-Forwarded-For', 'x-original-uri': 'X-Original-URI' } as const;

// `Upgrade: h2c` asks the service to turn the connection into HTTP/2 over
// plain TCP. Every proxy passes an upgrade on once the request that asks for
// it has been checked, and from then on the connection is a tunnel that the
// proxy no longer looks into: requests through it are never checked again, so
// they go on reaching the service after a kick or a timeout. No browser asks
// for h2c. nginx drops `Upgrade` from the check but keeps `HTTP2-Settings`,
// which every h2c upgrade must carry (RFC 7540 3.2); Caddy keeps `Upgrade`.
const asksForH2c = (headers: NodeJS.Dict<string[]>): boolean =>
    headers['http2-settings'] !== undefined ||
    (headers['upgrade'] ?? []).some((line) =>
        line.split(',').some((token) => token.trim().toLowerCase().startsWith('h2c')),
    );

export const verifyProxyHeaders: AppHandler = (req, res) => {
    const { logger } = res.locals;
    for (const [name, shown] of Object.entries(SINGLE)) {
        const lines = req.headersDistinct[name]?.length ?? 0;
        if (lines > 1) {
            res.statusCode = 403;
            logger.error(
                `${shown} arrived as ${lines} header lines; it must be exactly one. Check the proxy config. Rejected.`,
            );
            res.end();
            return;
        }
    }
    if (asksForH2c(req.headersDistinct)) {
        res.statusCode = 403;
        logger.warn('h2c upgrade refused. Rejected.');
        res.end();
    }
};
