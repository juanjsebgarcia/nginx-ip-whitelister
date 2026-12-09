// Small enhancements for the admin pages. Everything works without this
// script; it adds confirmations, copy buttons, the manners of the header's menus, chart
// tooltips, the highlight and cards of the network map, and the Live view.
const root = document.documentElement;
root.classList.add('js');

// ---- words ----
// This script holds no words of its own. The page hands them over in its own
// language (lib/i18n.ts, scriptMessages) and says which language that is, so
// that numbers and times are written its way too.
const words = (() => {
    try {
        return JSON.parse(document.body.getAttribute('data-words') ?? '{}');
    } catch {
        return {};
    }
})();
const say = (name) => (typeof words[name] === 'string' ? words[name] : '');
const language = (() => {
    try {
        return Intl.getCanonicalLocales(root.lang)[0] ?? 'en-GB';
    } catch {
        return 'en-GB';
    }
})();
const wholeNumbers = new Intl.NumberFormat(language);
const oneDecimal = new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pluralRules = new Intl.PluralRules(language);
// the 24-hour clock, like every time on these pages
const clockFormat = new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
// A counted message: the form the language asks for, with the number put in.
const counted = (name, count) => {
    const forms = words[name] ?? {};
    return String(forms[pluralRules.select(count)] ?? forms.other ?? '{count}').replace(
        '{count}',
        wholeNumbers.format(count),
    );
};

// ---- theme hooks ----
// A theme may run a little code for decorative effects. Add one under the
// theme's name (see THEMES in lib/admin_html.ts). It runs when the page loads
// in that theme and may return:
//   stop()               takes away everything the hook added (elements,
//                        timers, listeners); called when the theme changes
//   page(doc, swapped)   called with every copy of this page that the Live
//                        view fetches, and whether it replaced the content
// When `reducedMotion` is true a hook must move nothing: no canvas, no ticking,
// no blinking. Words and lamps that stand still are fine.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// The keys of what a page says about logins: the visitor rows, the "Latest
// login" times and the login lines of a feed. A key that was not there before
// is a new login.
const loginMarks = (doc) => {
    const marks = new Set();
    for (const row of doc.querySelectorAll('#main tr[data-ip]')) marks.add(`row ${row.getAttribute('data-ip')}`);
    for (const time of doc.querySelectorAll('#main time[data-login]')) {
        marks.add(`latest ${time.getAttribute('datetime')}`);
    }
    for (const item of doc.querySelectorAll('#main li[data-kind="login"], #main li[data-kind="invite_redeemed"]')) {
        const when = item.querySelector('time')?.getAttribute('datetime');
        marks.add(`event ${when} ${item.querySelector('.what')?.textContent}`);
    }
    return marks;
};

// What a page says about each site it shows: whether anybody is let in, and
// the counters that move when the site has traffic. The ids are those of
// liveId in lib/admin_model.ts: kind|site|...|field.
const TRAFFIC_FIELDS = ['requests', 'requests-today', 'data', 'data-today', 'data-up', 'up-today'];
const siteSigns = (doc) => {
    const sites = new Map();
    const signsOf = (name) => {
        let signs = sites.get(name);
        if (!signs) {
            signs = { up: false, counters: new Map() };
            sites.set(name, signs);
        }
        return signs;
    };
    for (const element of doc.querySelectorAll('#main [data-live]')) {
        const id = element.getAttribute('data-live') ?? '';
        const parts = id.split('|');
        if (parts.length < 3) continue;
        const signs = signsOf(parts[1]);
        const field = parts.at(-1);
        const value = element.textContent ?? '';
        if (parts[0] === 'v') signs.up = true;
        if ((field === 'visitors' || field === 'active') && Number(value) > 0) signs.up = true;
        if (TRAFFIC_FIELDS.includes(field)) signs.counters.set(id, value);
    }
    for (const chart of doc.querySelectorAll('#main svg[data-chart]')) {
        const id = chart.getAttribute('data-chart') ?? '';
        const parts = id.split('|');
        if (parts.length < 3) continue;
        // the newest bar of a chart, named with the chart's start so that it is
        // not compared with another quarter of an hour
        const values = chart.getAttribute('data-values') ?? '';
        signsOf(parts[1]).counters.set(
            `${id}@${chart.getAttribute('data-start')}`,
            values.slice(values.lastIndexOf(',') + 1),
        );
    }
    return sites;
};

const themeHooks = {
    // Digital rain: glyphs fall down a canvas behind the content. A few frames
    // a second, none while the tab is hidden, and no canvas at all when motion
    // is not wanted.
    rain: ({ reducedMotion }) => {
        if (reducedMotion) return undefined;
        const GLYPHS =
            'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン0123456789';
        const CELL = 18;
        const FRAME_MS = 100;
        const canvas = document.createElement('canvas');
        canvas.className = 'rain';
        canvas.setAttribute('aria-hidden', 'true');
        const context = canvas.getContext('2d');
        if (!context) return undefined;
        document.body.prepend(canvas);
        const colour = getComputedStyle(root).getPropertyValue('--rain').trim() || '#00ff66';
        let drops = [];
        let frame = 0;
        let last = 0;
        const resize = () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            // one column in two is used, and each starts some way above the top
            drops = Array.from({ length: Math.ceil(canvas.width / (CELL * 2)) }, () => Math.floor(Math.random() * -50));
        };
        const draw = (now) => {
            frame = requestAnimationFrame(draw);
            if (now - last < FRAME_MS) return;
            last = now;
            // a thin black wash over the last frame makes the tails fade
            context.fillStyle = 'rgb(0 0 0 / 12%)';
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.fillStyle = colour;
            context.font = `${CELL}px monospace`;
            for (let i = 0; i < drops.length; i++) {
                const row = drops[i];
                if (row >= 0) {
                    const glyph = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
                    context.fillText(glyph, i * CELL * 2, row * CELL);
                }
                drops[i] =
                    row * CELL > canvas.height && Math.random() > 0.9 ? Math.floor(Math.random() * -20) : row + 1;
            }
        };
        const onVisibility = () => {
            cancelAnimationFrame(frame);
            if (document.visibilityState === 'visible') frame = requestAnimationFrame(draw);
        };
        resize();
        onVisibility();
        window.addEventListener('resize', resize);
        document.addEventListener('visibilitychange', onVisibility);
        return {
            stop() {
                cancelAnimationFrame(frame);
                window.removeEventListener('resize', resize);
                document.removeEventListener('visibilitychange', onVisibility);
                canvas.remove();
            },
        };
    },

    // Hackerman: when the Live view brings in a login that the page did not
    // show before, a status line says so for a few seconds. The words are for
    // everyone; the way they arrive is only for those who want motion.
    hackerman: ({ reducedMotion }) => {
        const toast = document.createElement('div');
        toast.className = reducedMotion ? 'toast' : 'toast animated';
        toast.setAttribute('role', 'status');
        document.body.append(toast);
        let seen = loginMarks(document);
        let timer = 0;
        return {
            page(doc, swapped) {
                if (!swapped) return;
                const marks = loginMarks(doc);
                const fresh = [...marks].some((mark) => !seen.has(mark));
                seen = marks;
                if (!fresh) return;
                toast.textContent = say('imIn');
                clearTimeout(timer);
                timer = setTimeout(() => {
                    toast.textContent = '';
                }, 4000);
            },
            stop() {
                clearTimeout(timer);
                toast.remove();
            },
        };
    },

    // Router, 2004: a lamp for the power and one for each site the page shows,
    // lit while the site has visitors. A lamp blinks for a few seconds when the
    // site's counters have moved since the page was last fetched; with reduced
    // motion the lamps only show who is in.
    router: ({ reducedMotion }) => {
        const slot = document.querySelector('.deco-head');
        if (!slot) return undefined;
        const MAX_LAMPS = 6;
        const BLINK_MS = 4000;
        const lamps = [];
        let known = siteSigns(document);
        let timer = 0;
        const paint = (sites, busy) => {
            for (const lamp of lamps.splice(0)) lamp.remove();
            const rows = [[say('power'), 'on']];
            for (const [name, signs] of [...sites].slice(0, MAX_LAMPS)) {
                rows.push([name, busy.has(name) ? 'traffic' : signs.up ? 'on' : 'off']);
            }
            for (const [name, state] of rows) {
                const lamp = document.createElement('span');
                lamp.className = 'led-item';
                const led = document.createElement('span');
                led.className = 'led';
                led.setAttribute('data-state', state);
                const label = document.createElement('span');
                label.className = 'led-name';
                label.textContent = name;
                lamp.append(led, label);
                slot.append(lamp);
                lamps.push(lamp);
            }
        };
        paint(known, new Set());
        return {
            page(doc) {
                const sites = siteSigns(doc);
                const busy = new Set();
                if (!reducedMotion) {
                    for (const [name, signs] of sites) {
                        const before = known.get(name)?.counters;
                        for (const [id, value] of signs.counters) {
                            if (before?.has(id) && before.get(id) !== value) busy.add(name);
                        }
                    }
                }
                known = sites;
                paint(sites, busy);
                clearTimeout(timer);
                if (busy.size > 0) {
                    timer = setTimeout(() => {
                        paint(known, new Set());
                    }, BLINK_MS);
                }
            },
            stop() {
                clearTimeout(timer);
                for (const lamp of lamps.splice(0)) lamp.remove();
            },
        };
    },

    // Teletext: the clock in the header starts at the time the page was made
    // (the server's) and counts on from there. With reduced motion it stays put.
    teletext: ({ reducedMotion }) => {
        const face = document.querySelector('[data-clock]');
        const shown = face?.textContent ?? '';
        const [hours, minutes, seconds] = shown.split(':').map(Number);
        if (reducedMotion || !face || !Number.isFinite(hours + minutes + seconds)) return undefined;
        const two = (n) => String(n).padStart(2, '0');
        const base = hours * 3600 + minutes * 60 + seconds;
        const started = Date.now();
        const timer = setInterval(() => {
            const t = (base + Math.floor((Date.now() - started) / 1000)) % 86400;
            face.textContent = `${two(Math.floor(t / 3600))}:${two(Math.floor(t / 60) % 60)}:${two(t % 60)}`;
        }, 1000);
        return {
            stop() {
                clearInterval(timer);
                face.textContent = shown;
            },
        };
    },
};

// One hook at a time: the one of the theme the page is in. Should the theme
// change while the page is open, the old hook is stopped before the new one starts.
let themeHook;
const startThemeHook = () => {
    themeHook?.stop?.();
    themeHook = themeHooks[root.getAttribute('data-theme') ?? 'auto']?.({ reducedMotion });
};
startThemeHook();
new MutationObserver(startThemeHook).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

const main = document.getElementById('main');

// ---- confirmations, copy buttons and chart tooltips: delegated, so that they
// keep working when the Live view replaces the content ----
document.addEventListener(
    'click',
    (event) => {
        const target = event.target instanceof Element ? event.target : null;
        const confirming = target?.closest('[data-confirm]');
        if (confirming && !confirm(confirming.getAttribute('data-confirm') ?? say('confirm'))) {
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        const copying = target?.closest('[data-copy]');
        if (copying) {
            const source = document.getElementById(copying.getAttribute('data-copy') ?? '');
            if (source) void copy(copying, source.textContent ?? '', source);
        }
        const copyingText = target?.closest('[data-copy-text]');
        if (copyingText) void copy(copyingText, copyingText.getAttribute('data-copy-text') ?? '', null);
    },
    true,
);

// What a copy button that has no room for words says: it is read out from a
// live region, and shown beside the button for a moment.
let copyStatus = null;
const announceCopy = (button, words) => {
    if (!copyStatus) {
        copyStatus = document.createElement('div');
        copyStatus.className = 'visually-hidden';
        copyStatus.setAttribute('role', 'status');
        copyStatus.setAttribute('aria-live', 'polite');
        document.body.append(copyStatus);
    }
    // emptied first, so that the same words are read out again for the next address
    copyStatus.textContent = '';
    setTimeout(() => {
        if (copyStatus) copyStatus.textContent = words;
    }, 50);
    button.setAttribute('data-said', words);
    setTimeout(() => {
        if (button.getAttribute('data-said') === words) button.removeAttribute('data-said');
    }, 1600);
};

// The admin pages are often opened over plain http on the home network, where
// a browser gives no navigator.clipboard; the older way still works there.
const copyTheOldWay = (text) => {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.className = 'visually-hidden';
    document.body.append(area);
    area.select();
    try {
        return document.execCommand('copy');
    } catch {
        return false;
    } finally {
        area.remove();
    }
};

const copy = async (button, text, source) => {
    if (button.hasAttribute('data-copy-quiet')) {
        const copied = await navigator.clipboard.writeText(text).then(
            () => true,
            () => copyTheOldWay(text),
        );
        button.toggleAttribute('data-failed', !copied);
        announceCopy(button, say(copied ? 'copied' : 'copyManual'));
        button.focus();
        return;
    }
    try {
        await navigator.clipboard.writeText(text);
        button.textContent = say('copied');
    } catch {
        if (source) {
            const range = document.createRange();
            range.selectNodeContents(source);
            getSelection().removeAllRanges();
            getSelection().addRange(range);
        }
        button.textContent = say('copyManual');
    }
};

// ---- dialogs ----
// A link marked data-dialog leads to a page with a form; beside it is a
// <dialog> with the same form, which only this script can open. A plain click
// opens the dialog instead of following the link. The browser keeps the
// keyboard inside it, closes it on Escape and hands the focus back to the
// link. "Cancel" in it is a link as well, for the page of the form: here it
// closes the dialog, and so does a click outside the box.
document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    const opener = target?.closest('a[data-dialog]');
    if (opener) {
        const dialog = document.getElementById(opener.getAttribute('data-dialog') ?? '');
        if (dialog instanceof HTMLDialogElement && typeof dialog.showModal === 'function') {
            event.preventDefault();
            dialog.showModal();
        }
        return;
    }
    const open = target?.closest('dialog[open]');
    if (!(open instanceof HTMLDialogElement)) return;
    if (target?.closest('[data-dialog-close]')) {
        event.preventDefault();
        open.close();
        return;
    }
    if (target === open) {
        const box = open.getBoundingClientRect();
        const inside =
            event.clientX >= box.left &&
            event.clientX <= box.right &&
            event.clientY >= box.top &&
            event.clientY <= box.bottom;
        if (!inside) open.close();
    }
});

// ---- custom times in the form that makes an invite ----
// Each of the three times can be "Custom…": a number and a unit, in a row
// under the choice. Without this script the row is always there. Here it is
// shown only while "Custom…" is chosen, and its fields are switched off
// otherwise, so that a number left in a hidden row cannot hold the form back.
// The limits follow the unit; the server checks all of it again.
const showCustomTime = (select) => {
    const row = select.form?.querySelector(`[data-custom-for="${select.name}"]`);
    if (!row) return;
    const on = select.value === 'custom';
    row.hidden = !on;
    const amount = row.querySelector('input');
    const unit = row.querySelector('select');
    if (!(amount instanceof HTMLInputElement) || !(unit instanceof HTMLSelectElement)) return;
    amount.disabled = !on;
    unit.disabled = !on;
    amount.required = on;
    const unitMs = { m: 60000, h: 3600000, d: 86400000 }[unit.value] ?? 60000;
    amount.min = String(Math.max(1, Math.ceil(Number(amount.dataset.minMs) / unitMs)));
    amount.max = String(Math.floor(Number(amount.dataset.maxMs) / unitMs));
};

const customTimes = (root) => {
    for (const select of root.querySelectorAll('select[data-custom-time]')) showCustomTime(select);
};

document.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement)) return;
    if (target.matches('[data-custom-time]')) {
        showCustomTime(target);
        if (target.value === 'custom') target.form?.querySelector(`[name="${target.name}_amount"]`)?.focus();
        return;
    }
    const row = target.closest('[data-custom-for]');
    const chooser = row && target.form?.querySelector(`select[name="${row.getAttribute('data-custom-for')}"]`);
    if (chooser instanceof HTMLSelectElement) showCustomTime(chooser);
});

customTimes(document);

// The form in a dialog first asks the server whether it is in order ("check"
// makes nothing). If it is not, the answer is the page of the form with what
// is wrong said in it: that form takes this one's place, in the dialog. In
// every other case the form is posted the usual way and the server's answer
// is the next page.
document.addEventListener('submit', (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.matches('dialog .invite-form')) return;
    event.preventDefault();
    const body = new URLSearchParams(new FormData(form));
    body.set('check', '1');
    fetch(form.getAttribute('action') ?? '', { method: 'POST', body, credentials: 'same-origin' })
        .then(async (response) => {
            const again =
                response.status === 400
                    ? new DOMParser()
                          .parseFromString(await response.text(), 'text/html')
                          .querySelector('form.invite-form')
                    : null;
            if (!again) {
                form.submit();
                return;
            }
            const fresh = document.importNode(again, true);
            form.replaceWith(fresh);
            customTimes(fresh);
            const error = fresh.querySelector('.form-error');
            if (error instanceof HTMLElement) {
                error.tabIndex = -1;
                error.focus();
            }
        })
        .catch(() => {
            form.submit();
        });
});

// ---- the folded sections of a page (fold in lib/admin_html.ts) ----
// A link may point at a section, or at something inside one (an invite's row):
// that section is opened, so that the link leads somewhere to be seen.
const openTarget = () => {
    let target = null;
    try {
        target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    } catch {
        // a fragment that cannot be read points at nothing
    }
    const box = target?.closest('details.fold');
    if (!box || box.open) return;
    box.open = true;
    target.scrollIntoView();
};
openTarget();
window.addEventListener('hashchange', openTarget);

// ---- the menus of the header (theme, language) ----
// Each is a <details> that opens and posts without this script. The script
// keeps one open at a time, closes it on Escape (the keyboard goes back to its
// button), on a click elsewhere and when the keyboard leaves it, and lets the
// arrow keys walk its choices.
const menus = Array.from(document.querySelectorAll('details[data-menu]'));
for (const menu of menus) {
    menu.addEventListener('toggle', () => {
        if (!menu.open) return;
        for (const other of menus) {
            if (other !== menu) other.open = false;
        }
    });
    menu.addEventListener('keydown', (event) => {
        if (!menu.open) return;
        if (event.key === 'Escape') {
            menu.open = false;
            menu.querySelector('summary')?.focus();
            event.preventDefault();
            return;
        }
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        const items = Array.from(menu.querySelectorAll('.menu-item'));
        const at = items.indexOf(document.activeElement);
        const last = items.length - 1;
        const to =
            event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? last
                  : event.key === 'ArrowDown'
                    ? Math.min(last, at + 1)
                    : at <= 0
                      ? last
                      : at - 1;
        items[to]?.focus();
        event.preventDefault();
    });
    menu.addEventListener('focusout', (event) => {
        if (event.relatedTarget instanceof Node && !menu.contains(event.relatedTarget)) menu.open = false;
    });
}
document.addEventListener('click', (event) => {
    for (const menu of menus) {
        if (menu.open && !(event.target instanceof Node && menu.contains(event.target))) menu.open = false;
    }
});

const clock = (ms) => clockFormat.format(ms);
const formatBytes = (bytes) => {
    const units = ['B', 'kB', 'MB', 'GB', 'TB'];
    let value = bytes;
    let unit = 0;
    while (value >= 999.95 && unit < units.length - 1) {
        value /= 1000;
        unit++;
    }
    return unit === 0 ? `${Math.round(value)} B` : `${oneDecimal.format(value)} ${units[unit]}`;
};

let tip = null;
const hideTip = () => {
    tip?.remove();
    tip = null;
};
const showTip = (svg, event) => {
    const values = (svg.getAttribute('data-values') ?? '').split(',').map(Number);
    const start = Number(svg.getAttribute('data-start'));
    const step = Number(svg.getAttribute('data-step'));
    const box = svg.getBoundingClientRect();
    if (values.length === 0 || box.width === 0) return;
    const x = Math.min(Math.max(event.clientX - box.left, 0), box.width);
    const i = Math.min(values.length - 1, Math.floor((x / box.width) * values.length));
    const value = values[i];
    const label = svg.classList.contains('bytes') ? formatBytes(value) : counted('requests', value);
    if (!tip) {
        tip = document.createElement('div');
        tip.className = 'tip';
        tip.setAttribute('aria-hidden', 'true');
    }
    tip.textContent = `${clock(start + i * step)}-${clock(start + (i + 1) * step)}: ${label}`;
    svg.parentElement.append(tip);
    tip.style.left = `${box.left + x - svg.parentElement.getBoundingClientRect().left}px`;
};
const onPointer = (event) => {
    const svg = event.target instanceof Element ? event.target.closest('svg[data-chart]') : null;
    if (svg) showTip(svg, event);
    else hideTip();
};
document.addEventListener('pointermove', onPointer);
document.addEventListener('pointerdown', onPointer);

// ---- the network map of the Overview ----
// The map is whole as the server draws it (lib/admin_map.ts). Here: pointing
// at a node, or moving the focus to it, picks out its lines and shows its
// card; a tap pins that (a second tap follows the link). When the Live view
// replaces the content, the new map glides in from the old one: see
// mapBefore and mapArrived, which swap() calls on either side of the change.
const MAP_GLIDE_MS = 520;
const MAP_ENTER_MS = 1000;
const MAP_LEAVE_MS = 600;
const MAP_LIFT = 2.3;
const narrowScreen = matchMedia('(max-width: 720px)');
const mapOf = () => main?.querySelector('[data-map]') ?? null;
const keyOf = (node) => node?.getAttribute('data-key') ?? null;
let mapHover = null;
let mapFocus = null;
let mapPinned = null;
let mapFrame = 0;
let lastPointer = 'mouse';

// the animations of the map all run on the page's clock, so that dots do not
// jump when a line is drawn again
const syncMap = () => {
    const now = document.timeline.currentTime;
    const map = mapOf();
    if (reducedMotion || !map || now === null) return;
    for (const element of map.querySelectorAll('.dots, .float')) {
        for (const animation of element.getAnimations()) animation.currentTime = now;
    }
};

const placeCard = (map, card, key) => {
    // on a narrow screen the style sheet docks the card at the bottom
    if (narrowScreen.matches) return;
    const node = Array.from(map.querySelectorAll('.nm-node')).find(
        (candidate) => keyOf(candidate) === key && candidate.getClientRects().length > 0,
    );
    const frame = node?.querySelector('.fr');
    if (!frame) return;
    const at = frame.getBoundingClientRect();
    const within = map.getBoundingClientRect();
    const x = Math.min(
        Math.max(at.left - within.left + at.width / 2 - card.offsetWidth / 2, 6),
        Math.max(6, within.width - card.offsetWidth - 6),
    );
    let y = at.bottom - within.top + 8;
    const above = at.top - within.top - card.offsetHeight - 8;
    if (y + card.offsetHeight > within.height - 4 && above > 0) y = above;
    card.style.left = `${Math.round(x)}px`;
    card.style.top = `${Math.round(y)}px`;
};

// Shows the map as its state says: one node picked out, with its lines and the
// nodes at their other ends, and its card; or nothing picked out.
const paintMap = () => {
    const map = mapOf();
    if (!map) return;
    const nodes = Array.from(map.querySelectorAll('.nm-node'));
    const known = (key) => key !== null && nodes.some((node) => keyOf(node) === key);
    if (!known(mapPinned)) mapPinned = null;
    const key = [mapHover, mapFocus, mapPinned].find(known) ?? null;
    const lit = new Set(key === null ? [] : [key]);
    let raised = false;
    for (const link of map.querySelectorAll('.nm-link')) {
        const from = link.getAttribute('data-from');
        const to = link.getAttribute('data-to');
        const on = key !== null && (from === key || to === key);
        if (on) lit.add(from).add(to);
        if (on === link.classList.contains('hl')) continue;
        link.classList.toggle('hl', on);
        const width = Number(link.getAttribute('data-w')) + (on ? MAP_LIFT : 0);
        link.querySelector('.base')?.setAttribute('stroke-width', String(width));
        if (on) {
            // drawn last, so that it lies over the others
            link.parentNode?.append(link);
            raised = true;
        }
    }
    for (const node of nodes) node.classList.toggle('hl', lit.has(keyOf(node)));
    map.classList.toggle('has-hl', key !== null);
    for (const card of map.querySelectorAll('.nm-card')) {
        const show = card.getAttribute('data-card') === key;
        card.hidden = !show;
        card.classList.toggle('pinned', show && mapPinned === key);
        if (show) placeCard(map, card, key);
    }
    if (raised) syncMap();
};

const mapNodeOf = (event) => (event.target instanceof Element ? event.target.closest('.nm-node') : null);

document.addEventListener('pointerdown', (event) => {
    lastPointer = event.pointerType;
});
document.addEventListener('pointerover', (event) => {
    if (event.pointerType === 'touch') return;
    const key = keyOf(mapNodeOf(event));
    if (key === mapHover) return;
    mapHover = key;
    paintMap();
});
document.addEventListener('focusin', (event) => {
    const node = mapNodeOf(event);
    const key = node?.matches(':focus-visible') ? keyOf(node) : null;
    if (key === mapFocus) return;
    mapFocus = key;
    paintMap();
});
document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || (mapPinned === null && mapFocus === null && mapHover === null)) return;
    mapPinned = null;
    mapFocus = null;
    mapHover = null;
    paintMap();
});

// Folding and unfolding the idle visitors is a link to another address of the
// Overview. With scripts the page moves to it without a reload, so that the
// map glides from one shape to the other.
const mapNavigate = async (href) => {
    try {
        history.replaceState(null, '', href);
        const doc = await fetchPage();
        if (!doc || !swap(doc)) throw new Error('no page');
        // the forms of the header come back to the address the page is on now
        const freshNext = doc.querySelector('form.menu-panel input[name="next"]');
        for (const next of document.querySelectorAll('form.menu-panel input[name="next"]')) {
            if (freshNext) next.value = freshNext.value;
        }
        themeHook?.page?.(doc, true);
    } catch {
        location.assign(href);
    }
};

document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target?.closest('[data-map]')) {
        if (mapPinned !== null) {
            mapPinned = null;
            paintMap();
        }
        return;
    }
    const node = target.closest('.nm-node');
    // a finger cannot point without pressing: the first tap shows the card, the second follows the link
    if (lastPointer === 'touch' && !target.closest('.nm-card')) {
        const key = keyOf(node);
        if (key !== mapPinned) {
            if (key !== null) event.preventDefault();
            mapPinned = key;
            paintMap();
            if (key !== null) return;
        }
    }
    const nav = target.closest('a[data-map-nav]');
    if (nav && !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey && event.button === 0) {
        event.preventDefault();
        void mapNavigate(nav.getAttribute('href') ?? location.href);
    }
});

const stagesOf = (map) =>
    new Map(
        Array.from(map.querySelectorAll('.nm-stage'), (stage) => [
            stage.classList.contains('nm-narrow') ? 'narrow' : 'wide',
            {
                stage,
                nodes: new Map(Array.from(stage.querySelectorAll('.nm-node'), (node) => [keyOf(node), node])),
                links: new Map(
                    Array.from(stage.querySelectorAll('.nm-link'), (link) => [
                        `${link.getAttribute('data-from')} ${link.getAttribute('data-to')}`,
                        link,
                    ]),
                ),
            },
        ]),
    );

// What swap() remembers of the map it is about to replace: which node had the
// focus, and where everything was.
const mapBefore = () => {
    const map = mapOf();
    if (!map) return null;
    const focused = document.activeElement instanceof Element ? document.activeElement.closest('.nm-node') : null;
    return { focus: map.contains(focused) ? keyOf(focused) : null, stages: reducedMotion ? null : stagesOf(map) };
};

const numbersOf = (element, names) => names.map((name) => Number(element.getAttribute(name)));

// Called when the content has been replaced. Every node and line is the same
// one as before when it has the same key: those glide from where they were,
// new ones fade in, and the ones that are gone are kept a moment to fade out.
// With reduced motion nothing moves: the new map is simply there.
const mapArrived = (before) => {
    cancelAnimationFrame(mapFrame);
    const map = mapOf();
    if (!map) return;
    paintMap();
    if (before?.focus) {
        Array.from(map.querySelectorAll('.nm-node'))
            .find((node) => keyOf(node) === before.focus && node.getClientRects().length > 0)
            ?.focus({ preventScroll: true });
    }
    if (!before?.stages) return;
    const moves = [];
    const entered = [];
    for (const [name, now] of stagesOf(map)) {
        const was = before.stages.get(name);
        if (!was) continue;
        for (const [key, node] of now.nodes) {
            const old = was.nodes.get(key);
            if (!old) {
                node.classList.add('enter');
                entered.push(node);
                continue;
            }
            const from = numbersOf(old, ['data-x', 'data-y']);
            const to = numbersOf(node, ['data-x', 'data-y']);
            if (from[0] !== to[0] || from[1] !== to[1]) moves.push({ node, from, to });
        }
        for (const [key, link] of now.links) {
            const old = was.links.get(key);
            if (!old) {
                link.classList.add('enter');
                entered.push(link);
                continue;
            }
            const from = numbersOf(old, ['data-a', 'data-b', 'data-w']);
            const to = numbersOf(link, ['data-a', 'data-b', 'data-w']);
            if (from.some((value, i) => value !== to[i])) moves.push({ link, from, to });
        }
        // the ones that left: the old elements, put back where they were, fading
        const ghosts = [];
        for (const [key, old] of [...was.nodes, ...was.links]) {
            if (now.nodes.has(key) || now.links.has(key)) continue;
            const layer = now.stage.querySelector(
                old.classList.contains('nm-link')
                    ? '.nm-links'
                    : old.classList.contains('site')
                      ? '.nm-sites'
                      : '.nm-visitors',
            );
            if (!layer) continue;
            old.classList.remove('hl', 'enter');
            old.classList.add('leaving');
            old.removeAttribute('href');
            old.removeAttribute('data-key');
            old.setAttribute('aria-hidden', 'true');
            layer.prepend(old);
            ghosts.push(old);
        }
        if (ghosts.length > 0) {
            setTimeout(() => {
                for (const ghost of ghosts) ghost.remove();
            }, MAP_LEAVE_MS);
        }
    }
    // the mark comes off again, so that nothing can make the fade play twice
    if (entered.length > 0) {
        setTimeout(() => {
            for (const element of entered) element.classList.remove('enter');
        }, MAP_ENTER_MS);
    }
    const started = performance.now();
    const mix = (from, to, t) => Math.round((from + (to - from) * t) * 10) / 10;
    const draw = (time) => {
        const linear = Math.min(1, (time - started) / MAP_GLIDE_MS);
        const t = 1 - (1 - linear) ** 3;
        for (const { node, link, from, to } of moves) {
            if (node) {
                node.setAttribute('transform', `translate(${mix(from[0], to[0], t)},${mix(from[1], to[1], t)})`);
                continue;
            }
            const a = mix(from[0], to[0], t);
            const b = mix(from[1], to[1], t);
            for (const path of link.querySelectorAll('path'))
                path.setAttribute('d', `M0 ${a}C50 ${a} 62 ${b} 100 ${b}`);
            const lift = link.classList.contains('hl') ? MAP_LIFT : 0;
            link.querySelector('.base')?.setAttribute('stroke-width', String(mix(from[2], to[2], t) + lift));
        }
        if (linear < 1) mapFrame = requestAnimationFrame(draw);
    };
    if (moves.length > 0) draw(started);
    syncMap();
};

// ---- the Live view ----
// The toolbar is in the head of the page from the start, with its switch and
// its dot hidden; showing them is what switches the feature on. Every few seconds the script fetches the page it is
// on, from this server only, and compares what it holds (data-rev). With Live
// on, the content area (<main>) is replaced by the fetched one; with Live off
// the activity dot only says that there is something new.
const LIVE_KEY = 'admin-live';
const LIVE_MS = 5000;
const IDLE_MS = 15000;
const toggle = document.querySelector('[data-live-toggle]');
const dot = document.querySelector('[data-live-dot]');

// Where the switch is remembered. With a state database the page names the
// address to post a change to and says how the switch stands (data-live-stored:
// "on", "off", or nothing when it was never chosen), and it is the same in
// every browser. Without one, this browser remembers it.
const liveRoute = toggle?.getAttribute('data-live-route') ?? null;
const liveStored = toggle?.getAttribute('data-live-stored') ?? '';
const storedHere = (() => {
    try {
        return localStorage.getItem(LIVE_KEY) === '1';
    } catch {
        return false;
    }
})();
const remember = (on) => {
    if (liveRoute === null) {
        try {
            localStorage.setItem(LIVE_KEY, on ? '1' : '0');
        } catch {
            // the choice is just not remembered
        }
        return;
    }
    // a POST with the token of the forms, to this server; the page is not reloaded
    void fetch(liveRoute, {
        method: 'POST',
        credentials: 'same-origin',
        body: new URLSearchParams({ token: toggle?.getAttribute('data-token') ?? '', live: on ? 'on' : 'off' }),
    }).catch(() => {
        // offline or signed out: the switch works for this page all the same
    });
};
let live = liveRoute !== null && liveStored !== '' ? liveStored === 'on' : storedHere;
let timer = 0;
let dotTimer = 0;

const setDot = (state) => {
    if (!dot) return;
    dot.setAttribute('data-state', state);
    const text = state === 'idle' ? say('noNew') : say('newData');
    dot.title = state === 'new' ? say('newClick') : text;
    const label = dot.querySelector('[data-dot-text]');
    if (label) label.textContent = dot.title;
};
const blink = () => {
    setDot('blink');
    clearTimeout(dotTimer);
    dotTimer = setTimeout(() => {
        setDot('idle');
    }, 1200);
};

// Fetches this page again. Only a same-origin, non-redirected HTML answer is
// used, and it is parsed to an inert document (DOMParser runs no script).
const fetchPage = async () => {
    const response = await fetch(location.href, {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'text/html' },
    });
    const sameOrigin = new URL(response.url).origin === location.origin;
    if (!response.ok || response.redirected || !sameOrigin) return null;
    if (!(response.headers.get('content-type') ?? '').startsWith('text/html')) return null;
    return new DOMParser().parseFromString(await response.text(), 'text/html');
};

const isControl = (element) =>
    element instanceof Element && element.matches('input, select, textarea, [contenteditable]');

// The head of the page (pageHeader in lib/admin_html.ts) is inside <main> but
// is not part of what the Live view replaces: its switch and its dot stay.
const inHead = (element) => element.closest('[data-page-head]') !== null;

// Whether replacing the content now would get in the way of the person using it
const busy = () => {
    if (!main) return true;
    const active = document.activeElement;
    if (isControl(active) && main.contains(active) && !inHead(active)) return true;
    for (const control of main.querySelectorAll('input, select, textarea')) {
        if (inHead(control)) continue;
        if (control instanceof HTMLSelectElement) {
            if (Array.from(control.options).some((option) => option.selected !== option.defaultSelected)) return true;
        } else if (control instanceof HTMLInputElement && (control.type === 'checkbox' || control.type === 'radio')) {
            if (control.checked !== control.defaultChecked) return true;
        } else if (control.value !== control.defaultValue) {
            return true;
        }
    }
    const selection = getSelection();
    if (selection && !selection.isCollapsed && selection.anchorNode && main.contains(selection.anchorNode)) return true;
    // a dialog is open: its form goes with the content it is in
    if (main.querySelector('dialog[open]')) return true;
    // a link that is shown only once must stay where it is
    return main.querySelector('#invite-link') !== null;
};

const swap = (doc) => {
    const fresh = doc.getElementById('main');
    if (!main || !fresh) return false;
    // nothing in the content is a script; make sure none can get in
    for (const script of fresh.querySelectorAll('script')) script.remove();
    const { scrollX, scrollY } = window;
    // a section the reader has opened or closed stays that way
    const opened = new Map(Array.from(main.querySelectorAll('details[id]'), (box) => [box.id, box.open]));
    // the network map is not swapped abruptly: it moves from the old one to the new
    const oldMap = mapBefore();
    const arrived = document.importNode(fresh, true);
    const head = main.querySelector(':scope > [data-page-head]');
    const freshHead = arrived.querySelector(':scope > [data-page-head]');
    if (head && freshHead) {
        // The head stays in the page, so that the Live switch keeps its
        // listener and the keyboard its place; what is before and after it is
        // replaced, and its title takes the new words.
        const nodes = Array.from(arrived.childNodes);
        const at = nodes.indexOf(freshHead);
        for (const child of Array.from(main.childNodes)) {
            if (child !== head) child.remove();
        }
        head.before(...nodes.slice(0, at));
        head.after(...nodes.slice(at + 1));
        const title = head.querySelector('h1');
        const freshTitle = freshHead.querySelector('h1');
        if (title && freshTitle) title.replaceChildren(...freshTitle.childNodes);
    } else {
        main.replaceChildren(...arrived.childNodes);
    }
    mapArrived(oldMap);
    for (const box of main.querySelectorAll('details[id]')) {
        if (opened.has(box.id)) box.open = opened.get(box.id);
    }
    const status = document.querySelector('[data-status]');
    const freshStatus = doc.querySelector('[data-status]');
    if (status && freshStatus) status.textContent = freshStatus.textContent;
    document.body.setAttribute('data-rev', doc.body.getAttribute('data-rev') ?? '');
    window.scrollTo(scrollX, scrollY);
    return true;
};

// The padlock is in the header, which is never swapped: it takes the state of
// the one in the page just fetched, whether Live is on or not.
const syncLock = (doc) => {
    const lock = document.querySelector('[data-lock]');
    const fresh = doc.querySelector('[data-lock]');
    if (!lock || !fresh || lock.getAttribute('data-lock') === fresh.getAttribute('data-lock')) return;
    lock.replaceWith(document.importNode(fresh, true));
};

const tick = async () => {
    if (document.visibilityState !== 'visible') return;
    try {
        const doc = await fetchPage();
        if (!doc) return;
        syncLock(doc);
        const changed = doc.body.getAttribute('data-rev') !== document.body.getAttribute('data-rev');
        let swapped = false;
        if (live && !busy()) {
            swapped = swap(doc);
            if (swapped && changed) blink();
        } else if (changed) {
            setDot('new');
        }
        themeHook?.page?.(doc, swapped);
    } catch {
        // offline or signed out: the page stays as it is
    }
};

const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(
        () => {
            void tick().finally(schedule);
        },
        live ? LIVE_MS : IDLE_MS,
    );
};

if (document.body.hasAttribute('data-rev') && toggle instanceof HTMLInputElement && dot) {
    toggle.parentElement.hidden = false;
    dot.hidden = false;
    toggle.checked = live;
    // what this browser remembered from before there was a state database is taken along
    if (liveRoute !== null && liveStored === '' && live) remember(true);
    toggle.addEventListener('change', () => {
        live = toggle.checked;
        remember(live);
        schedule();
        if (live) void tick();
    });
    dot.addEventListener('click', () => {
        void (async () => {
            const doc = await fetchPage();
            // pressing the dot is a request to refresh, so a half-typed form does not stop it;
            // the show-once link still does
            if (doc) syncLock(doc);
            if (doc && !main?.querySelector('#invite-link') && swap(doc)) {
                setDot('idle');
                themeHook?.page?.(doc, true);
            }
        })();
    });
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            schedule();
            void tick();
        }
    });
    schedule();
}
