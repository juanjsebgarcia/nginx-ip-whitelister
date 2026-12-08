// Small enhancements for the admin pages. Everything works without this
// script; it adds confirmations, copy buttons, the theme switch, chart
// tooltips and the Live view.
const root = document.documentElement;
root.classList.add('js');

// ---- theme hooks ----
// A theme may run a little code for decorative effects. Add one under the
// theme's name (see THEMES in lib/admin_html.ts); it runs once per page load
// and must do nothing when `reducedMotion` is true.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const themeHooks = {
    // name: ({ reducedMotion }) => { ... },
};
themeHooks[root.getAttribute('data-theme') ?? 'auto']?.({ reducedMotion });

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
        if (live && !busy()) {
            if (swap(doc) && changed) blink();
        } else if (changed) {
            setDot('new');
        }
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
            if (doc && !main?.querySelector('#invite-link') && swap(doc)) setDot('idle');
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
