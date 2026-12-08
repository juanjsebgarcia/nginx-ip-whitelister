import type { AppHandler } from '../lib/context.ts';
import { policyOf } from '../lib/context.ts';

// Picks the whitelist this request belongs to, creating it on first use.
export const verifySelectWhitelist: AppHandler = (_req, res) => {
    if (policyOf(res).accessKeys.length === 0) return;

    const { whitelistStore, storeName } = res.locals;
    let whitelist = whitelistStore.get(storeName);
    if (!whitelist) {
        whitelist = new Map();
        whitelistStore.set(storeName, whitelist);
    }
    res.locals.whitelist = whitelist;
};
