import type { Snapshot } from './admin_model.ts';
import { devicesOf } from './devices.ts';
import type { DeviceKind } from './devices.ts';

// The network map of the Overview: who is let in to what. This file works out
// what the map shows (one node per site and per address, one line per address
// and site) and where everything goes; lib/admin_map.ts turns that into SVG.
// Nothing here knows about markup, so the geometry can be tested on its own.

// ---- what the map shows ----

// an address with no request for this long, and no data moving, is idle
export const IDLE_AFTER_MS = 5 * 60 * 1000;
// an address whose access ends within this time is marked
export const ENDING_SOON_MS = 5 * 60 * 1000;
// above this many addresses the idle ones are folded into one node
export const FOLD_ABOVE = 10;
// The map is drawn for up to 20 sites and 20 addresses; these are the hard
// limits that keep the work and the page bounded however long the lists are.
export const MAX_MAP_SITES = 30;
export const MAX_MAP_NODES = 30;

export interface MapLink {
    site: string;
    // the key label or invite that let the address in to this site
    who: string;
    // bytes a second lately; both 0 without traffic accounting
    down: number;
    up: number;
    // totals since the entry was made; undefined before any traffic was counted
    bytes: number | undefined;
    upBytes: number | undefined;
    // until the entry ends whatever the visitor does (its fixed time or its key's expiry)
    left: number;
    lastSeen: number;
}

export interface MapVisitor {
    // the address: what makes a node the same node from one page to the next
    id: string;
    label: string;
    country: string;
    kinds: DeviceKind[];
    // in the order of the sites
    links: MapLink[];
    lastSeen: number;
    left: number;
    idle: boolean;
    endingSoon: boolean;
}

export interface MapSite {
    name: string;
    // every address let in to it, drawn or folded
    visitors: MapVisitor[];
    down: number;
    up: number;
}

// The node that stands for the addresses that are not drawn one by one.
export interface MapGroup {
    // 'idle': folded because the map is busy, and can be unfolded;
    // 'more': some are there only because the map is full
    kind: 'idle' | 'more';
    members: MapVisitor[];
    sites: string[];
}

export interface MapModel {
    sites: MapSite[];
    // the addresses drawn one by one
    visitors: MapVisitor[];
    group: MapGroup | undefined;
    // every address on the map, folded or not
    total: number;
    // sites that are not drawn because there are too many
    hiddenSites: number;
    trafficOn: boolean;
    uploadOn: boolean;
    expanded: boolean;
}

// Builds the map from the snapshot of a page. An address that is let in to
// several sites is one visitor with a line to each. With `expanded` the idle
// addresses are drawn one by one however many there are.
export const mapModel = (snapshot: Snapshot, expanded = false): MapModel => {
    const shown = snapshot.sites.slice(0, MAX_MAP_SITES);
    const byAddress = new Map<string, MapVisitor>();
    const devices = new Map<string, number>();
    const sites: MapSite[] = [];
    for (const site of shown) {
        const mapSite: MapSite = { name: site.name, visitors: [], down: 0, up: 0 };
        sites.push(mapSite);
        for (const view of site.visitors) {
            const left = Math.min(view.fixedLeft, view.keyLeft ?? Infinity);
            const link: MapLink = {
                site: site.name,
                who: view.who,
                down: view.rate?.down ?? 0,
                up: snapshot.uploadOn ? (view.rate?.up ?? 0) : 0,
                bytes: view.bytes,
                upBytes: view.up,
                left,
                lastSeen: view.lastSeen,
            };
            let visitor = byAddress.get(view.ip);
            if (!visitor) {
                visitor = {
                    id: view.ip,
                    label: view.who,
                    country: view.country,
                    kinds: [],
                    links: [],
                    lastSeen: 0,
                    left: Infinity,
                    idle: false,
                    endingSoon: false,
                };
                byAddress.set(view.ip, visitor);
            }
            visitor.links.push(link);
            devices.set(view.ip, (devices.get(view.ip) ?? 0) | (view.entry.devices ?? 0));
            visitor.lastSeen = Math.max(visitor.lastSeen, view.lastSeen);
            visitor.left = Math.min(visitor.left, left);
            mapSite.visitors.push(visitor);
            mapSite.down += link.down;
            mapSite.up += link.up;
        }
    }
    // a fixed order to start from, so that the same people give the same map
    const byId = (a: MapVisitor, b: MapVisitor): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    const everyone = [...byAddress.values()].sort(byId);
    for (const site of sites) site.visitors.sort(byId);
    for (const visitor of everyone) {
        visitor.kinds = devicesOf(devices.get(visitor.id));
        const moving = visitor.links.some((link) => link.down + link.up > 0);
        visitor.idle = !moving && snapshot.now - visitor.lastSeen > IDLE_AFTER_MS;
        visitor.endingSoon = visitor.left < ENDING_SOON_MS;
    }

    let drawn = everyone;
    let folded: MapVisitor[] = [];
    let kind: MapGroup['kind'] = 'idle';
    if (!expanded && everyone.length > FOLD_ABOVE) {
        const idle = everyone.filter((visitor) => visitor.idle && !visitor.endingSoon);
        if (idle.length >= 2) {
            folded = idle;
            drawn = everyone.filter((visitor) => !idle.includes(visitor));
        }
    }
    // a full map: the ones seen longest ago give way (the group takes one place)
    if (drawn.length + (folded.length > 0 ? 1 : 0) > MAX_MAP_NODES) {
        const keep = MAX_MAP_NODES - 1;
        const byRecency = [...drawn].sort((a, b) => b.lastSeen - a.lastSeen || (a.id < b.id ? -1 : 1));
        const surplus = new Set(byRecency.slice(keep));
        folded = [...folded, ...drawn.filter((visitor) => surplus.has(visitor))];
        drawn = drawn.filter((visitor) => !surplus.has(visitor));
        kind = 'more';
    }
    const order = new Map(sites.map((site, index) => [site.name, index]));
    const group: MapGroup | undefined =
        folded.length === 0
            ? undefined
            : {
                  kind,
                  members: folded,
                  sites: [...new Set(folded.flatMap((visitor) => visitor.links.map((link) => link.site)))].sort(
                      (a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0),
                  ),
              };
    return {
        sites,
        visitors: drawn,
        group,
        total: everyone.length,
        hiddenSites: snapshot.sites.length - shown.length,
        trafficOn: snapshot.trafficOn,
        uploadOn: snapshot.uploadOn,
        expanded,
    };
};

// ---- where everything goes ----

// The map is laid out twice, for a wide and for a narrow screen, and the style
// sheet shows one of them. The two columns have fixed widths in each; the
// lines are drawn in the space between, which stretches with the page.
export type MapVariant = 'wide' | 'narrow';
export const MAP_VARIANTS: readonly MapVariant[] = ['wide', 'narrow'];

// the row of the group node; no address can be this
export const GROUP_ID = 'group';

// The widths of the columns, and how far into the visitors' column a node's
// centre is. static/admin.css places the lines by the same numbers (a test
// keeps the two in step).
export const SITE_WIDTH: Record<MapVariant, number> = { wide: 180, narrow: 104 };
export const VISITOR_WIDTH: Record<MapVariant, { roomy: number; compact: number }> = {
    wide: { roomy: 212, compact: 214 },
    narrow: { roomy: 96, compact: 126 },
};
const COMPACT_NODE_X = 20;
export const nodeXOf = (variant: MapVariant, compact: boolean): number =>
    compact ? COMPACT_NODE_X : VISITOR_WIDTH[variant].roomy / 2;

const PAD = 12;
const MIN_HEIGHT = 240;

export interface LayoutRow {
    id: string;
    // the names of the sites it has a line to
    sites: readonly string[];
    // the group node: kept last whatever it is joined to
    last?: boolean;
}

export interface MapGeometry {
    variant: MapVariant;
    // rows are close together, with the label beside the node instead of under it
    compact: boolean;
    height: number;
    siteWidth: number;
    visitorWidth: number;
    // the centre of every visitor node, from the left of the visitors' column
    nodeX: number;
    radius: number;
    rowHeight: number;
    // lines are drawn this much thinner where there is less room
    scale: number;
    // how many characters of a label fit
    visitorChars: number;
    siteChars: number;
    // in the order given; `y` is the top of the box
    sites: { name: string; y: number; height: number; twoLines: boolean }[];
    // from the top down; `y` is the centre of the node
    rows: { id: string; y: number }[];
    // `from` is where the line leaves the site, `to` the centre of the node
    links: { row: string; site: string; from: number; to: number }[];
}

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
const round = (value: number): number => Math.round(value * 10) / 10;

// Sites stay in the order given, so the left column never reshuffles. The rows
// are ordered by the average height of the sites they are joined to, which,
// with the sites fixed, takes away most crossings: whoever uses only the first
// site sits opposite it, whoever uses two sits between them. The lines of one
// site leave it as a bundle, sorted by where they go, so they never cross each
// other. The work is one pass over the lines and one sort of the rows.
export const layoutMap = (
    siteNames: readonly string[],
    rows: readonly LayoutRow[],
    variant: MapVariant,
): MapGeometry => {
    const narrow = variant === 'narrow';
    const count = rows.length;
    const siteCount = siteNames.length;
    const compact = count > FOLD_ABOVE || (narrow && count > 4);
    const rowHeight = compact ? 38 : count <= 4 ? 104 : 80;
    const siteWidth = SITE_WIDTH[variant];
    const visitorWidth = VISITOR_WIDTH[variant][compact ? 'compact' : 'roomy'];
    const minSite = siteCount > 10 ? 26 : 36;
    const gap = siteCount > 10 ? 6 : 12;

    const index = new Map(siteNames.map((name, i) => [name, i]));
    const linkCount = new Array<number>(siteCount).fill(0);
    for (const row of rows) {
        for (const name of row.sites) {
            const i = index.get(name);
            if (i !== undefined) linkCount[i] = (linkCount[i] ?? 0) + 1;
        }
    }

    // a site's box grows with the number of lines it has, within limits
    let height = Math.max(count * rowHeight, MIN_HEIGHT) + 2 * PAD;
    const weights = linkCount.map((links) => 2 + links);
    const weightSum = weights.reduce((a, b) => a + b, 0);
    const room = height - 2 * PAD - gap * Math.max(0, siteCount - 1);
    const heights = weights.map((weight) =>
        clamp((room * weight) / Math.max(1, weightSum), minSite, siteCount <= 3 ? 150 : 110),
    );
    const used = heights.reduce((a, b) => a + b, 0) + gap * Math.max(0, siteCount - 1);
    if (used > height - 2 * PAD) height = used + 2 * PAD;

    const sites: MapGeometry['sites'] = [];
    const centre: number[] = [];
    let y = PAD + (height - 2 * PAD - used) / 2;
    siteNames.forEach((name, i) => {
        const h = heights[i] ?? minSite;
        sites.push({ name, y: round(y), height: round(h), twoLines: h >= 44 });
        centre.push(y + h / 2);
        y += h + gap;
    });

    const middle = height / 2;
    const weightOf = (row: LayoutRow): number => {
        let sum = 0;
        let n = 0;
        for (const name of row.sites) {
            const i = index.get(name);
            if (i === undefined) continue;
            sum += centre[i] ?? middle;
            n++;
        }
        return n === 0 ? middle : sum / n;
    };
    const ordered = rows
        .map((row, i) => ({ row, weight: weightOf(row), i }))
        .sort((a, b) => Number(a.row.last ?? false) - Number(b.row.last ?? false) || a.weight - b.weight || a.i - b.i);

    // under a roomy node there is a label, so the node sits a little above the middle of its row
    const rowY = (i: number): number => PAD + ((height - 2 * PAD) * (i + 0.5)) / count - (compact ? 0 : 10);
    const placed: MapGeometry['rows'] = [];
    const bundles: { y: number; row: string }[][] = siteNames.map(() => []);
    ordered.forEach(({ row }, i) => {
        const at = round(rowY(i));
        placed.push({ id: row.id, y: at });
        for (const name of new Set(row.sites)) {
            const s = index.get(name);
            if (s !== undefined) bundles[s]?.push({ y: at, row: row.id });
        }
    });

    // the rows were walked from the top down, so every bundle is already sorted by where its lines go
    const links: MapGeometry['links'] = [];
    bundles.forEach((bundle, s) => {
        const h = heights[s] ?? minSite;
        const step = Math.min(compact ? 7 : 11, (h - 8) / Math.max(bundle.length, 1));
        bundle.forEach((end, j) => {
            links.push({
                row: end.row,
                site: siteNames[s] ?? '',
                from: round((centre[s] ?? middle) + (j - (bundle.length - 1) / 2) * step),
                to: end.y,
            });
        });
    });

    return {
        variant,
        compact,
        height: Math.ceil(height),
        siteWidth,
        visitorWidth,
        nodeX: nodeXOf(variant, compact),
        radius: compact ? 13 : 19,
        rowHeight,
        scale: compact || narrow ? 0.75 : 1,
        visitorChars: compact ? Math.floor((visitorWidth - 46) / 7.6) : narrow ? 12 : 24,
        siteChars: Math.floor((siteWidth - 20) / 7.7),
        sites,
        rows: placed,
        links,
    };
};

// ---- lines ----

// The width of a line for a rate in bytes a second: a log scale, so that a
// film and a page load can both be seen. Without traffic accounting every
// line is the same.
export const lineWidth = (rate: number, trafficOn: boolean, scale = 1): number => {
    if (!trafficOn) return 1.5;
    if (rate <= 0) return 1.2;
    const t = clamp(Math.log(rate / 2e4) / Math.log(4e6 / 2e4), 0, 1);
    // never thinner than a line that carries nothing
    return round(Math.max(1.6, (1.6 + 4.4 * t) * scale));
};

// A label cut to `max` characters, with an ellipsis when something was cut.
export const fit = (label: string, max: number): string => {
    const chars = Array.from(label);
    return chars.length > max
        ? `${chars
              .slice(0, Math.max(1, max - 1))
              .join('')
              .trimEnd()}…`
        : label;
};
