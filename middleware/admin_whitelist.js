export default
(dateFactory, geoIP, humanInterval, logTimestamp, htmlResources, escapeHTML, nonceFactory, csrfToken) =>
(req, res) => {
    res.local.logger.addMeta('ADMIN', 'STATUS');
    res.statusCode = 200;
    const now = dateFactory();
    const nonce = nonceFactory();
    const e = escapeHTML;
    const deleteForm = (name, ip, className, label, title) =>
        `<form method="post" action="/admin/delete?whitelist=${encodeURIComponent(name)}&amp;ip=${encodeURIComponent(ip)}&amp;token=${csrfToken}">`
        + `<button type="submit" class="${className}" title="${title}">${label}</button></form>`;
    const country = (ip) => {
        try { return geoIP.get(ip)?.country?.iso_code; } catch { return undefined; }
    };
    // never show enough of a key to help someone guess the rest
    const keyHint = (key) => key.length >= 16 ? `${key.slice(0, 3)}..${key.slice(-3)}` : '(hidden)';

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Security-Policy',
        `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');

    res.write('<!DOCTYPE html>');
    res.write('<html><head>');
    res.write('<meta charset="utf-8">');
    res.write('<title>Whitelist overview</title>');
    res.write(`<script nonce="${nonce}">`);
    res.write(htmlResources.js);
    res.write('</script>');
    res.write(`<style nonce="${nonce}">`);
    res.write(htmlResources.css);
    res.write('</style>');
    res.write('</head>');
    res.write('<body>');
    if (res.local.whitelistStore.size === 0) res.write(`<p>No whitelists have been accessed.</p>`);
    for (const [name, whitelist] of res.local.whitelistStore) {
        res.write('<table class="store-list">');
        res.write(`<caption>${name ? `Whitelist "${e(name)}"` : 'Default whitelist'}</caption>`);
        res.write('<thead><tr><th>IP<th>Key<th>Country<th>Created<th>(expires in)<th>Last accessed<th>(expires in)');
        if (whitelist.size === 0) res.write('<th>&nbsp;');
        else res.write(`<th>${deleteForm(name, 'all', 'kill', 'kill all', 'clear this whitelist')}`);
        res.write('<tbody>');
        for (const [ip, entry] of whitelist) {
            const fixedTimeout = entry.fixedTimeout || 72e5;
            const slidingTimeout = entry.slidingTimeout || 3e5;
            res.write(`<tr><td class="${ip === res.local.remoteIP ? 'you' : ''}">${e(ip)}`);
            res.write(`<td>${e(keyHint(entry.usedKey))}`);
            res.write(`<td>${e(country(ip) || '') || '&mdash;'}`);

            res.write(`<td>${logTimestamp(dateFactory, entry.createdAt)}`);
            res.write(`<td class="expiration">${humanInterval(entry.createdAt + fixedTimeout - now) || 'expired!'}`);

            res.write(`<td>${logTimestamp(dateFactory, entry.lastModifiedAt)}`);
            res.write(`<td class="expiration">${humanInterval(entry.lastModifiedAt + slidingTimeout - now) || 'expired!'}`);

            res.write(`<td>${deleteForm(name, ip, 'del', 'delete', 'kick out this IP')}`);
        }
        res.write('</table>');
    }
    res.write('</body></html>');

    res.local.logger.info('Viewed whitelist status.');
    res.end();
};
