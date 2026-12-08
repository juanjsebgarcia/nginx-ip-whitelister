const USERNAME = 'admin';

export default
(isValidPassword, throttle, normaliseIP) =>
(req, res) => {
    // failures are counted per connecting address (the proxy's, when proxied)
    const client = normaliseIP(req.socket.remoteAddress) || '0.0.0.0';
    const challenge = (status, message) => {
        res.statusCode = status;
        res.setHeader('WWW-Authenticate', 'Basic realm="NIW admin", charset="UTF-8"');
        res.setHeader('Cache-Control', 'no-store');
        return res.end(message);
    };

    if (throttle.isBlocked(client)) {
        res.local.logger.warn('Too many failed admin logins. Rejected.');
        res.statusCode = 429;
        return res.end('TOO MANY ATTEMPTS');
    }

    const header = String(req.headers.authorization || '');
    const match = header.match(/^Basic\s+([A-Za-z0-9+/=]+)$/i);
    if (!match) return challenge(401, 'AUTHENTICATION REQUIRED');

    const decoded = Buffer.from(match[1], 'base64').toString('utf8');
    const separator = decoded.indexOf(':');
    const username = separator === -1 ? '' : decoded.slice(0, separator);
    const password = separator === -1 ? '' : decoded.slice(separator + 1);
    // evaluate both so the answer takes the same time either way
    const passwordOK = isValidPassword(password);
    if (username !== USERNAME || !passwordOK) {
        throttle.fail(client);
        res.local.logger.warn('Failed admin login.');
        return challenge(401, 'AUTHENTICATION FAILED');
    }
};
