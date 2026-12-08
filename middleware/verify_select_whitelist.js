export default
(whitelistStore, mapFactory) =>
(_, res) => {
    if (res.local.accessKeys.length === 0) {
        return;
    }

    const storeName = res.local.storeName;
    if (whitelistStore.has(storeName)) {
        res.local.whitelist = whitelistStore.get(storeName);
    }
    else {
        whitelistStore.set(storeName, res.local.whitelist = mapFactory());
    }
};
