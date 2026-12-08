// Small enhancements for the admin pages. Everything works without this
// script; it adds confirmations, copy buttons, the theme switch, chart
// tooltips and the Live view.
const root = document.documentElement;
root.classList.add('js');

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
                toast.textContent = "I'm in.";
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
            const rows = [['Power', 'on']];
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
        if (confirming && !confirm(confirming.getAttribute('data-confirm') ?? 'Are you sure?')) {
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

const copy = async (button, text, source) => {
    try {
        await navigator.clipboard.writeText(text);
        button.textContent = 'Copied';
    } catch {
        if (source) {
            const range = document.createRange();
            range.selectNodeContents(source);
            getSelection().removeAllRanges();
            getSelection().addRange(range);
        }
        button.textContent = 'Press Ctrl+C or long-press to copy';
    }
};

// the theme form posts as soon as a theme is chosen (its button is for no-script use)
for (const select of document.querySelectorAll('select[data-autosubmit]')) {
    select.addEventListener('change', () => {
        select.form?.submit();
    });
}

const pad = (n) => String(n).padStart(2, '0');
const clock = (ms) => {
    const d = new Date(ms);
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const formatBytes = (bytes) => {
    const units = ['B', 'kB', 'MB', 'GB', 'TB'];
    let value = bytes;
    let unit = 0;
    while (value >= 999.95 && unit < units.length - 1) {
        value /= 1000;
        unit++;
    }
    return unit === 0 ? `${Math.round(value)} B` : `${value.toFixed(1)} ${units[unit]}`;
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
    const label = svg.classList.contains('bytes')
        ? formatBytes(value)
        : `${value.toLocaleString('en-GB')} ${value === 1 ? 'request' : 'requests'}`;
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

// ---- the Live view ----
// The toolbar is in the page from the start but hidden; showing it is what
// switches the feature on. Every few seconds the script fetches the page it is
// on, from this server only, and compares what it holds (data-rev). With Live
// on, the content area (<main>) is replaced by the fetched one; with Live off
// the activity dot only says that there is something new.
const LIVE_KEY = 'admin-live';
const LIVE_MS = 5000;
const IDLE_MS = 15000;
const toggle = document.querySelector('[data-live-toggle]');
const dot = document.querySelector('[data-live-dot]');

const stored = (() => {
    try {
        return localStorage.getItem(LIVE_KEY) === '1';
    } catch {
        return false;
    }
})();
let live = stored;
let timer = 0;
let dotTimer = 0;

const setDot = (state) => {
    if (!dot) return;
    dot.setAttribute('data-state', state);
    const text = state === 'idle' ? 'No new data' : 'New data';
    dot.title = state === 'new' ? 'New data: click to refresh' : text;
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

// Whether replacing the content now would get in the way of the person using it
const busy = () => {
    if (!main) return true;
    if (isControl(document.activeElement) && main.contains(document.activeElement)) return true;
    for (const control of main.querySelectorAll('input, select, textarea')) {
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
    main.replaceChildren(...document.importNode(fresh, true).childNodes);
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

const tick = async () => {
    if (document.visibilityState !== 'visible') return;
    try {
        const doc = await fetchPage();
        if (!doc) return;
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
    toggle.addEventListener('change', () => {
        live = toggle.checked;
        try {
            localStorage.setItem(LIVE_KEY, live ? '1' : '0');
        } catch {
            // the choice is just not remembered
        }
        schedule();
        if (live) void tick();
    });
    dot.addEventListener('click', () => {
        void (async () => {
            const doc = await fetchPage();
            // pressing the dot is a request to refresh, so a half-typed form does not stop it;
            // the show-once link still does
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
