import { timeLeft } from './admin_format.ts';
import { PRODUCT_NAME, arrow } from './admin_html.ts';
import type { Snapshot } from './admin_model.ts';
import { DEVICE_TEXT } from './devices.ts';
import type { DeviceKind } from './devices.ts';
import { h } from './html.ts';
import type { Safe } from './html.ts';
import { ENDING_SOON_MS, GROUP_ID, MAP_VARIANTS, fit, layoutMap, lineWidth, mapModel } from './network_map.ts';
import type { LayoutRow, MapGeometry, MapGroup, MapModel, MapSite, MapVariant, MapVisitor } from './network_map.ts';
import { humanInterval } from './time.ts';
import { formatBytes } from './traffic.ts';

// The network map of the Overview as markup: sites on the left, visitors on
// the right, a line for every site a visitor is let in to. It is drawn here,
// on the server, as plain SVG with links, so it is whole without scripts; the
// script (static/admin.js) adds the highlight, the card and the glide when the
// Live view brings a new one. lib/network_map.ts decides what goes where.

export const siteHref = (name: string): string => `/admin/sites/${encodeURIComponent(name)}`;
export const visitorHref = (site: string, ip: string): string =>
    `/admin/visitor?site=${encodeURIComponent(site)}&ip=${encodeURIComponent(ip)}`;
// the Overview with the idle visitors drawn one by one
export const MAP_EXPANDED_HREF = '/admin/?map=all';
const MAP_FOLDED_HREF = '/admin/';

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
const formatRate = (rate: number): string => `${formatBytes(rate)}/s`;
// the largest unit only: "12m"
const span = (ms: number): string => humanInterval(Math.max(0, ms)).split(' ')[0] ?? '';
const seen = (visitor: { lastSeen: number }, now: number): string => {
    const age = now - visitor.lastSeen;
    return age < 5000 ? 'just now' : `${span(age)} ago`;
};
const rateOf = (visitor: MapVisitor): number => visitor.links.reduce((sum, link) => sum + link.down + link.up, 0);
const keyOfSite = (name: string): string => `s:${name}`;
const keyOfVisitor = (id: string): string => (id === GROUP_ID ? 'g:group' : `v:${id}`);
const px = (value: number): string => String(Math.round(value * 10) / 10);

// ---- text on the map ----

const siteLine = (site: MapSite, model: MapModel, short: boolean): string => {
    const n = site.visitors.length;
    const rate = site.down + site.up;
    if (n === 0) return short ? '' : 'no visitors';
    if (short) return model.trafficOn && rate > 0 ? formatRate(rate) : plural(n, 'visitor');
    return `${plural(n, 'visitor')}${model.trafficOn ? ` · ${rate > 0 ? formatRate(rate) : 'idle'}` : ''}`;
};

const visitorLine = (visitor: MapVisitor, model: MapModel, now: number, short: boolean): string => {
    if (visitor.endingSoon) return visitor.left <= 0 ? 'ending' : `${span(visitor.left)} left`;
    const rate = rateOf(visitor);
    if (model.trafficOn && rate > 0) return formatRate(rate);
    const when = seen(visitor, now);
    if (visitor.idle) return short ? `idle ${when.replace(' ago', '')}` : `idle · ${when}`;
    return short ? when : `seen ${when}`;
};

const stateOf = (visitor: MapVisitor): { text: string; cls: string } =>
    visitor.endingSoon
        ? { text: 'Ending soon', cls: 'warn' }
        : visitor.idle
          ? { text: 'Idle', cls: '' }
          : { text: 'Active', cls: 'on' };

const groupName = (group: MapGroup): string =>
    group.kind === 'idle' ? `${group.members.length} idle` : `${group.members.length} more`;

// ---- the pieces of the drawing ----
// A node is a link whose name is its <title>: the whole label, where it is let
// in and how it is doing. The words drawn on it are a shortened copy of that,
// so they are hidden from screen readers; the title is also what a pointer
// resting on the node shows.

const GLYPHS: Record<DeviceKind | 'unknown', Safe> = {
    tv: h`<rect x="-9" y="-7" width="18" height="12" rx="2"/><path d="M-4 8.5H4"/>`,
    phone: h`<rect x="-4.5" y="-8.5" width="9" height="17" rx="2"/><path d="M-1 5.5H1"/>`,
    tablet: h`<rect x="-8.5" y="-6.5" width="17" height="13" rx="2"/><path d="M5.5 -.6V.6"/>`,
    computer: h`<rect x="-7" y="-6.5" width="14" height="10" rx="1.5"/><path d="M-10 6.5H10"/>`,
    app: h`<rect x="-7.5" y="-7" width="15" height="14" rx="2.5"/><path d="M-7.5 -3H7.5"/>`,
    unknown: h`<circle r="4"/>`,
};

// which of five slow drifts a node has: the same address always gets the same one
const drift = (id: string): number => {
    let sum = 0;
    for (let i = 0; i < id.length; i++) sum = (sum * 31 + id.charCodeAt(i)) % 9973;
    return sum % 5;
};

const badge = (cls: string, x: number, y: number, text: string): Safe =>
    h`<g class="${cls}" aria-hidden="true" transform="translate(${px(x)},${px(y)})"><circle class="badge" r="7"/><text class="badge-t" aria-hidden="true" text-anchor="middle" y="3.4">${text}</text></g>`;

const siteNode = (site: MapSite, box: MapGeometry['sites'][number], model: MapModel, g: MapGeometry): Safe => {
    const narrow = g.variant === 'narrow';
    const quiet = site.visitors.length === 0;
    // on one line the name shares the box with a figure, when there is one
    const label = fit(site.name, box.twoLines || narrow || quiet ? g.siteChars : g.siteChars - 9);
    const sub = box.twoLines
        ? h`<text class="sub" aria-hidden="true" x="10" y="${px(box.height / 2 + 14)}">${siteLine(site, model, narrow)}</text>`
        : narrow
          ? ''
          : h`<text class="sub" aria-hidden="true" text-anchor="end" x="${g.siteWidth - 10}" y="${px(box.height / 2 + 4)}">${siteLine(site, model, true)}</text>`;
    return h`<a class="nm-node site dim${quiet ? ' quiet' : ''}" href="${siteHref(site.name)}" data-key="${keyOfSite(site.name)}" data-x="0" data-y="${box.y}" transform="translate(0,${box.y})"><title>${`Site ${site.name}, ${siteLine(site, model, false)}`}</title><rect class="fr" x="1" y="-2" width="${g.siteWidth - 2}" height="${px(box.height + 4)}" rx="9"/><rect class="body" x="0.75" y="0.75" width="${g.siteWidth - 1.5}" height="${px(box.height - 1.5)}" rx="8"/><text class="lbl" aria-hidden="true" x="10" y="${px(box.twoLines ? box.height / 2 - 2 : box.height / 2 + 4.5)}">${label}</text>${sub}</a>`;
};

// the rectangle that takes the pointer and shows the focus
const nodeFrame = (g: MapGeometry): Safe =>
    g.compact
        ? h`<rect class="fr" x="${-(g.nodeX - 2)}" y="${-(g.rowHeight / 2 - 1)}" width="${g.visitorWidth - 4}" height="${g.rowHeight - 2}" rx="7"/>`
        : h`<rect class="fr" x="${-(g.visitorWidth / 2 - 2)}" y="${-(g.radius + 7)}" width="${g.visitorWidth - 4}" height="${g.radius + 66}" rx="7"/>`;

// the label and the line under it: beside the node where rows are close, else under it
const nodeText = (g: MapGeometry, label: string, sub: string): Safe =>
    g.compact
        ? h`<text class="lbl" aria-hidden="true" x="22" y="-2">${label}</text><text class="sub" aria-hidden="true" x="22" y="12">${sub}</text>`
        : h`<text class="lbl" aria-hidden="true" text-anchor="middle" y="38">${label}</text><text class="sub" aria-hidden="true" text-anchor="middle" y="52">${sub}</text>`;

const visitorNode = (visitor: MapVisitor, y: number, model: MapModel, g: MapGeometry, now: number): Safe => {
    const r = g.radius;
    const sites = visitor.links.map((link) => link.site).join(' and ');
    const name = `${visitor.label}, ${visitor.id}, let in to ${sites}, ${visitorLine(visitor, model, now, false)}`;
    const kind = visitor.kinds[0] ?? 'unknown';
    const short = g.compact || g.variant === 'narrow';
    return h`<a class="nm-node vis dim ${visitor.idle ? 'idle' : 'active'}${visitor.endingSoon ? ' warn' : ''}" href="${visitorHref(visitor.links[0]?.site ?? '', visitor.id)}" data-key="${keyOfVisitor(visitor.id)}" data-x="${g.nodeX}" data-y="${y}" transform="translate(${g.nodeX},${y})"><title>${name}</title>${nodeFrame(g)}<g class="float f${drift(visitor.id)}"><circle class="body" r="${r}"/><g class="glyph" transform="scale(${px(r / 19)})">${GLYPHS[kind]}</g>${visitor.endingSoon ? badge('warnb', -r * 0.74, -r * 0.74, '!') : ''}${visitor.kinds.length > 1 ? badge('devb', r * 0.74, -r * 0.74, String(visitor.kinds.length)) : ''}</g>${nodeText(g, fit(visitor.label, g.visitorChars), visitorLine(visitor, model, now, short))}</a>`;
};

const groupNode = (group: MapGroup, y: number, g: MapGeometry): Safe => {
    const idle = group.kind === 'idle';
    const name = idle
        ? `${plural(group.members.length, 'idle visitor')}: show them on the map`
        : `${plural(group.members.length, 'more visitor')}, listed on the pages of the sites`;
    return h`<a class="nm-node vis dim idle group" href="${idle ? MAP_EXPANDED_HREF : '/admin/sites'}"${idle ? h` data-map-nav` : ''} data-key="${keyOfVisitor(GROUP_ID)}" data-x="${g.nodeX}" data-y="${y}" transform="translate(${g.nodeX},${y})"><title>${name}</title>${nodeFrame(g)}<g><circle class="body" r="${g.radius}"/><text class="gcount" aria-hidden="true" text-anchor="middle" y="4">${group.members.length}</text></g>${nodeText(g, groupName(group), idle ? 'show them' : 'see Sites')}</a>`;
};

// Every line is the same curve: level where it leaves the site and where it
// arrives, with one bend between. Across, it runs from 0 to 100 and is
// stretched to the space between the columns.
const linkPath = (from: number, to: number): string => `M0 ${from}C50 ${from} 62 ${to} 100 ${to}`;

const stage = (model: MapModel, variant: MapVariant, now: number): Safe => {
    const rows: LayoutRow[] = model.visitors.map((visitor) => ({
        id: visitor.id,
        sites: visitor.links.map((link) => link.site),
    }));
    if (model.group) rows.push({ id: GROUP_ID, sites: model.group.sites, last: true });
    const g = layoutMap(
        model.sites.map((site) => site.name),
        rows,
        variant,
    );
    const visitors = new Map(model.visitors.map((visitor) => [visitor.id, visitor]));
    const sites = new Map(model.sites.map((site) => [site.name, site]));

    const lines = g.links.map((line) => {
        const link = visitors.get(line.row)?.links.find((candidate) => candidate.site === line.site);
        const rate = link ? link.down + link.up : 0;
        const width = lineWidth(rate, model.trafficOn, g.scale);
        const d = linkPath(line.from, line.to);
        const state = rate > 0 ? ` active${link && link.up > link.down ? ' rev' : ''}` : ' idle';
        return h`<g class="nm-link dim${state}" data-from="${keyOfSite(line.site)}" data-to="${keyOfVisitor(line.row)}" data-a="${line.from}" data-b="${line.to}" data-w="${width}"><path class="base" d="${d}" stroke-width="${width}"/>${
            rate > 0 ? h`<path class="dots" d="${d}" stroke-width="${px(Math.max(2, width * 0.62))}"/>` : ''
        }</g>`;
    });

    return h`<div class="nm-stage nm-${variant}${g.compact ? ' nm-compact' : ''}">
<svg class="nm-links" viewBox="0 0 100 ${g.height}" height="${g.height}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${lines}</svg>
<svg class="nm-sites" viewBox="0 0 ${g.siteWidth} ${g.height}" width="${g.siteWidth}" height="${g.height}" role="group" aria-label="Sites">${g.sites.map(
        (box) => {
            const site = sites.get(box.name);
            return site ? siteNode(site, box, model, g) : '';
        },
    )}</svg>
<svg class="nm-visitors" viewBox="0 0 ${g.visitorWidth} ${g.height}" width="${g.visitorWidth}" height="${g.height}" role="group" aria-label="Visitors">${g.rows.map(
        (row) => {
            const visitor = visitors.get(row.id);
            if (visitor) return visitorNode(visitor, row.y, model, g, now);
            return model.group ? groupNode(model.group, row.y, g) : '';
        },
    )}</svg>
</div>`;
};

// ---- the cards: what the script shows next to a node ----

const CARD_ROWS = 8;
const GROUP_ROWS = 12;

const visitorCard = (visitor: MapVisitor, model: MapModel, now: number): Safe => {
    const state = stateOf(visitor);
    const down = visitor.links.reduce((sum, link) => sum + link.down, 0);
    const up = visitor.links.reduce((sum, link) => sum + link.up, 0);
    const lately = !model.trafficOn
        ? ''
        : model.uploadOn
          ? h`<dt>Lately</dt><dd>${arrow('down')}${formatRate(down)} ${arrow('up')}${formatRate(up)}</dd>`
          : h`<dt>Lately</dt><dd>${formatRate(down)}</dd>`;
    const amount = (value: number | undefined) => (value === undefined ? '-' : formatBytes(value));
    const head = model.uploadOn
        ? h`<th scope="col">${arrow('down')}Down</th><th scope="col">${arrow('up')}Up</th>`
        : model.trafficOn
          ? h`<th scope="col">Data</th>`
          : '';
    return h`<div class="nm-card" data-card="${keyOfVisitor(visitor.id)}" hidden>
<div class="nm-card-head"><strong>${visitor.label}</strong><span class="nm-chip ${state.cls}">${state.text}</span></div>
<div class="nm-card-ip">${visitor.id}${visitor.country ? ` · ${visitor.country}` : ''}</div>
<dl><dt>Last seen</dt><dd>${seen(visitor, now)}</dd>${lately}${
        visitor.kinds.length > 0
            ? h`<dt>Seen from</dt><dd>${visitor.kinds.map((kind) => DEVICE_TEXT[kind]).join(', ')}</dd>`
            : ''
    }</dl>
<table><thead><tr><th scope="col">Site</th><th scope="col">Time left</th>${head}</tr></thead>
<tbody>${visitor.links.map(
        (link) =>
            h`<tr><th scope="row"><a href="${visitorHref(link.site, visitor.id)}">${link.site}</a></th><td${link.left < ENDING_SOON_MS ? h` class="nm-warn"` : ''}>${timeLeft(link.left)}</td>${
                model.uploadOn
                    ? h`<td>${amount(link.bytes)}</td><td>${amount(link.upBytes)}</td>`
                    : model.trafficOn
                      ? h`<td>${amount(link.bytes)}</td>`
                      : ''
            }</tr>`,
    )}</tbody></table>
</div>`;
};

const siteCard = (site: MapSite, model: MapModel, now: number): Safe => {
    const n = site.visitors.length;
    const rates = !model.trafficOn
        ? ''
        : model.uploadOn
          ? h`<dl><dt>To visitors</dt><dd>${arrow('down')}${formatRate(site.down)}</dd><dt>From visitors</dt><dd>${arrow('up')}${formatRate(site.up)}</dd></dl>`
          : h`<dl><dt>To visitors</dt><dd>${formatRate(site.down)}</dd></dl>`;
    const busiest = site.visitors
        .map((visitor) => {
            const link = visitor.links.find((candidate) => candidate.site === site.name);
            return { visitor, rate: link ? link.down + link.up : 0 };
        })
        .sort((a, b) => b.rate - a.rate || b.visitor.lastSeen - a.visitor.lastSeen);
    return h`<div class="nm-card" data-card="${keyOfSite(site.name)}" hidden>
<div class="nm-card-head"><strong><a href="${siteHref(site.name)}">${site.name}</a></strong><span class="nm-chip ${n > 0 ? 'on' : ''}">${n > 0 ? plural(n, 'visitor') : 'Quiet'}</span></div>
${rates}${
        n === 0
            ? h`<p>Nobody is let in to this site right now.</p>`
            : h`<table><tbody>${busiest
                  .slice(0, CARD_ROWS)
                  .map(
                      ({ visitor, rate }) =>
                          h`<tr><th scope="row">${fit(visitor.label, 22)}</th><td>${model.trafficOn && rate > 0 ? formatRate(rate) : seen(visitor, now)}</td></tr>`,
                  )}${n > CARD_ROWS ? h`<tr><th scope="row">and ${n - CARD_ROWS} more</th><td></td></tr>` : ''}</tbody></table>`
    }
</div>`;
};

const groupCard = (group: MapGroup, now: number): Safe => {
    const n = group.members.length;
    const idle = group.kind === 'idle';
    return h`<div class="nm-card" data-card="${keyOfVisitor(GROUP_ID)}" hidden>
<div class="nm-card-head"><strong>${plural(n, idle ? 'idle visitor' : 'more visitor')}</strong><span class="nm-chip">${idle ? 'Idle' : 'Not drawn'}</span></div>
<table><thead><tr><th scope="col">Visitor</th><th scope="col">Site</th><th scope="col">Last seen</th></tr></thead>
<tbody>${group.members
        .slice(0, GROUP_ROWS)
        .map(
            (visitor) =>
                h`<tr><th scope="row">${fit(visitor.label, 16)}</th><td>${fit(visitor.links.map((link) => link.site).join(', '), 18)}</td><td>${seen(visitor, now)}</td></tr>`,
        )}${n > GROUP_ROWS ? h`<tr><th scope="row">and ${n - GROUP_ROWS} more</th><td></td><td></td></tr>` : ''}</tbody></table>
<p>${idle ? 'Select it to show them on the map.' : 'The map is full; they are listed on the pages of their sites.'}</p>
</div>`;
};

// ---- the same in words, for people who do not see the drawing ----

const wordList = (model: MapModel, now: number): Safe =>
    h`<div class="visually-hidden"><h3>Sites and the visitors let in to each</h3><ul>${model.sites.map(
        (site) =>
            h`<li>${site.name}: ${site.visitors.length === 0 ? 'no visitors' : plural(site.visitors.length, 'visitor')}${
                site.visitors.length === 0
                    ? ''
                    : h`<ul>${site.visitors.map((visitor) => {
                          const link = visitor.links.find((candidate) => candidate.site === site.name);
                          return h`<li>${link?.who ?? visitor.label}, ${visitor.id}${visitor.country ? `, ${visitor.country}` : ''}, ${timeLeft(link?.left ?? visitor.left)} left, last seen ${seen(visitor, now)}</li>`;
                      })}</ul>`
            }</li>`,
    )}</ul></div>`;

// ---- the whole map ----

// The section that goes above the site cards of the Overview. `expanded` is
// what "?map=all" asks for: the idle visitors one by one.
export const networkMap = (snapshot: Snapshot, expanded: boolean): Safe => {
    const model = mapModel(snapshot, expanded);
    if (model.sites.length === 0) return h``;
    if (model.total === 0) {
        return h`<p class="note card nm-empty">Nobody is let in right now. When someone logs in, they are drawn here with a line to each site they can reach.</p>`;
    }
    const { now } = snapshot;
    const legend = model.trafficOn
        ? ' A wider line is carrying more data, the dots drift the way most of it is going, and a dashed line is idle.'
        : '';
    return h`<section class="card netmap${model.trafficOn ? ' t-on' : ''}" data-map aria-labelledby="map-title">
<h2 id="map-title" class="visually-hidden">Network map</h2>
<div class="nm-head" aria-hidden="true"><span>Sites</span><span><span class="nm-wide-only">let in through ${PRODUCT_NAME} · ${model.total} now</span><span class="nm-narrow-only">via ${PRODUCT_NAME}</span></span><span>Visitors</span></div>
${MAP_VARIANTS.map((variant) => stage(model, variant, now))}
${model.sites.map((site) => siteCard(site, model, now))}
${model.visitors.map((visitor) => visitorCard(visitor, model, now))}
${model.group ? groupCard(model.group, now) : ''}
<p class="note nm-legend">Each line is one visitor let in to one site.${legend}${
        model.expanded && model.total > 10
            ? h` <a href="${MAP_FOLDED_HREF}" data-map-nav>Fold the idle visitors away</a>.`
            : ''
    }${model.hiddenSites > 0 ? ` ${plural(model.hiddenSites, 'more site')} did not fit on the map; all are on the Sites page.` : ''}</p>
${wordList(model, now)}
</section>`;
};
