export default
(dateFactory) =>
(_, res) => {
    if (res.local.accessKeys.length === 0) {
        res.local.logger.queue(`No keys defined.`);
        return;
    }
    if (res.local.visitorKey) {
        const locatedKey = res.local.accessKeys.indexOf(res.local.visitorKey);
        if (locatedKey !== -1) {
            // Entries are otherwise only removed when their own IP comes back,
            // so drop the expired ones here: they must not keep a key locked
            // (key isolation) and must not pile up in memory.
            const now = dateFactory().getTime();
            const fixedTimeout = res.local.fixedTimeout || 72e5;
            const slidingTimeout = res.local.slidingTimeout || 3e5;
            for (const [ip, entry] of res.local.whitelist) {
                if (now - entry.createdAt >= fixedTimeout || now - entry.lastModifiedAt >= slidingTimeout) {
                    res.local.whitelist.delete(ip);
                }
            }
            if (res.local.keyIsolation) {
                for (const [ip, entry] of res.local.whitelist) {
                    if (res.local.visitorKey === entry.usedKey) {
                        res.statusCode = 403;
                        res.local.logger.warn(`Key is being used by IP ${ip}. Rejected.`);
                        return res.end();
                    }
                }
            }
            res.local.logger.elevate('notice');
            res.local.logger.queue(`Matched key #${locatedKey}.`);
            return;
        }
    }
    res.statusCode = 403;
    res.local.logger.warn('No keys matched. Rejected.');
    return res.end();
};
