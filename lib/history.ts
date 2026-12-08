import type { Clock } from './time.ts';

// What the charts on the admin pages are drawn from: requests and bytes per
// site and per key, in fixed 5-minute buckets for the last 24 hours, and the
// totals of each. It is the copy in memory that the pages read: the state
// database holds the same counts (lib/store.ts) and fills this in again after
// a restart.
//
// Memory is bounded twice: a series is two arrays of 288 numbers (three when
// upload traffic is counted), and there are at most `maxSites` + `maxKeys` series (the least recently updated is
// dropped first), so spoofed or misconfigured senders cannot grow it.

export const BUCKET_MS = 5 * 60 * 1000;
export const BUCKET_COUNT = 288;
export const MAX_SITE_SERIES = 100;
export const MAX_KEY_SERIES = 400;

export interface SeriesView {
    // oldest first; the last bucket is the one `now` falls in
    requests: number[];
    bytes: number[];
    // what visitors sent; only there when upload traffic is counted
    up?: number[];
    // the start of the first bucket (epoch ms)
    start: number;
    // since the traffic history began, whatever has left the 24 hour window
    totalRequests: number;
    totalBytes: number;
    totalUp: number;
}

class Series {
    readonly requests = new Float64Array(BUCKET_COUNT);
    readonly bytes = new Float64Array(BUCKET_COUNT);
    readonly up: Float64Array | undefined;
    // the number of the newest bucket that has been written or read
    head = -Infinity;
    totalRequests = 0;
    totalBytes = 0;
    totalUp = 0;

    constructor(upload: boolean) {
        this.up = upload ? new Float64Array(BUCKET_COUNT) : undefined;
    }

    // Moves the window forward to `bucket`, emptying the slots that it reuses.
    advance(bucket: number): void {
        if (bucket <= this.head) return;
        const gap = Math.min(bucket - this.head, BUCKET_COUNT);
        for (let i = 1; i <= gap; i++) {
            const slot = (bucket - gap + i) % BUCKET_COUNT;
            this.requests[slot] = 0;
            this.bytes[slot] = 0;
            if (this.up) this.up[slot] = 0;
        }
        this.head = bucket;
    }

    view(bucket: number): SeriesView {
        this.advance(bucket);
        const requests: number[] = [];
        const bytes: number[] = [];
        const up: number[] | undefined = this.up && [];
        for (let b = bucket - BUCKET_COUNT + 1; b <= bucket; b++) {
            const slot = ((b % BUCKET_COUNT) + BUCKET_COUNT) % BUCKET_COUNT;
            requests.push(this.requests[slot] ?? 0);
            bytes.push(this.bytes[slot] ?? 0);
            up?.push(this.up?.[slot] ?? 0);
        }
        return {
            requests,
            bytes,
            ...(up ? { up } : {}),
            start: (bucket - BUCKET_COUNT + 1) * BUCKET_MS,
            totalRequests: this.totalRequests,
            totalBytes: this.totalBytes,
            totalUp: this.totalUp,
        };
    }
}

// Sets the least recently updated entry aside when a map outgrows its bound.
const touch = (map: Map<string, Series>, key: string, series: Series, max: number): void => {
    map.delete(key);
    map.set(key, series);
    while (map.size > max) {
        const oldest = map.keys().next();
        if (oldest.done) break;
        map.delete(oldest.value);
    }
};

export class History {
    readonly #now: Clock;
    readonly #maxSites: number;
    readonly #maxKeys: number;
    readonly #upload: boolean;
    readonly #sites = new Map<string, Series>();
    readonly #keys = new Map<string, Series>();

    // `upload` makes every series keep the bytes visitors sent as well.
    constructor(now: Clock, { maxSites = MAX_SITE_SERIES, maxKeys = MAX_KEY_SERIES, upload = false } = {}) {
        this.#upload = upload;
        this.#now = now;
        this.#maxSites = maxSites;
        this.#maxKeys = maxKeys;
    }

    // Counts `requests` and `bytes` for a site and, when the key's label is
    // known, for that key as well. Site names are the display names ("default"
    // for the default whitelist). `up` is dropped unless upload is counted.
    add(site: string, label: string | undefined, requests: number, bytes: number, up = 0): void {
        const bucket = Math.floor(this.#now() / BUCKET_MS);
        const write = (map: Map<string, Series>, id: string, max: number) => {
            const series = map.get(id) ?? new Series(this.#upload);
            series.advance(bucket);
            const slot = bucket % BUCKET_COUNT;
            series.requests[slot] = (series.requests[slot] ?? 0) + requests;
            series.bytes[slot] = (series.bytes[slot] ?? 0) + bytes;
            series.totalRequests += requests;
            series.totalBytes += bytes;
            if (series.up) {
                series.up[slot] = (series.up[slot] ?? 0) + up;
                series.totalUp += up;
            }
            touch(map, id, series, max);
        };
        write(this.#sites, site, this.#maxSites);
        if (label !== undefined) write(this.#keys, `${site}\0${label}`, this.#maxKeys);
    }

    // Puts back what an earlier run counted: the buckets of the last 24 hours
    // (`at` is any moment inside a bucket; older ones are ignored) and the
    // totals, which include those buckets. Without a label it is the site's
    // own series.
    restore(
        site: string,
        label: string | undefined,
        points: readonly { at: number; requests: number; bytes: number; up: number }[],
        totals: { requests: number; bytes: number; up: number },
    ): void {
        const now = Math.floor(this.#now() / BUCKET_MS);
        const series = new Series(this.#upload);
        series.advance(now);
        for (const point of points) {
            const bucket = Math.floor(point.at / BUCKET_MS);
            if (bucket > now || bucket <= now - BUCKET_COUNT) continue;
            const slot = bucket % BUCKET_COUNT;
            series.requests[slot] = (series.requests[slot] ?? 0) + point.requests;
            series.bytes[slot] = (series.bytes[slot] ?? 0) + point.bytes;
            if (series.up) series.up[slot] = (series.up[slot] ?? 0) + point.up;
        }
        series.totalRequests = totals.requests;
        series.totalBytes = totals.bytes;
        series.totalUp = series.up ? totals.up : 0;
        if (label === undefined) touch(this.#sites, site, series, this.#maxSites);
        else touch(this.#keys, `${site}\0${label}`, series, this.#maxKeys);
    }

    // Forgets everything: the charts and the totals start again.
    clear(): void {
        this.#sites.clear();
        this.#keys.clear();
    }

    site(site: string): SeriesView | undefined {
        return this.#sites.get(site)?.view(Math.floor(this.#now() / BUCKET_MS));
    }

    key(site: string, label: string): SeriesView | undefined {
        return this.#keys.get(`${site}\0${label}`)?.view(Math.floor(this.#now() / BUCKET_MS));
    }

    // the labels that have a series for a site
    labelsOf(site: string): string[] {
        const prefix = `${site}\0`;
        return [...this.#keys.keys()].filter((id) => id.startsWith(prefix)).map((id) => id.slice(prefix.length));
    }

    get size(): { sites: number; keys: number } {
        return { sites: this.#sites.size, keys: this.#keys.size };
    }
}

// The sum of the buckets that start at or after `since` (epoch ms).
export const sumSince = (
    view: SeriesView | undefined,
    since: number,
): { requests: number; bytes: number; up: number } => {
    let requests = 0;
    let bytes = 0;
    let up = 0;
    if (!view) return { requests, bytes, up };
    for (let i = 0; i < view.requests.length; i++) {
        if (view.start + (i + 1) * BUCKET_MS <= since) continue;
        requests += view.requests[i] ?? 0;
        bytes += view.bytes[i] ?? 0;
        up += view.up?.[i] ?? 0;
    }
    return { requests, bytes, up };
};

// Adds up groups of `size` buckets, so that a chart of 288 buckets can be
// drawn with 96 points (15 minutes each).
export const condense = (values: readonly number[], size: number): number[] => {
    const out: number[] = [];
    for (let i = 0; i < values.length; i += size) {
        out.push(values.slice(i, i + size).reduce((a, b) => a + b, 0));
    }
    return out;
};
