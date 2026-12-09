import { PRODUCT_NAME } from './admin_html.ts';
import { Safe } from './html.ts';
import { escapeHTML } from './ip.ts';
import { formatTimestamp } from './time.ts';
import { da } from './i18n/da.ts';
import { de } from './i18n/de.ts';
import { enGB } from './i18n/en-GB.ts';
import type { Base, Key, Messages, Plural } from './i18n/en-GB.ts';
import { enUS } from './i18n/en-US.ts';
import { es } from './i18n/es.ts';
import { fi } from './i18n/fi.ts';
import { fr } from './i18n/fr.ts';
import { it } from './i18n/it.ts';
import { ja } from './i18n/ja.ts';
import { ko } from './i18n/ko.ts';
import { nb } from './i18n/nb.ts';
import { nl } from './i18n/nl.ts';
import { pl } from './i18n/pl.ts';
import { ptBR } from './i18n/pt-BR.ts';
import { ptPT } from './i18n/pt-PT.ts';
import { ru } from './i18n/ru.ts';
import { sv } from './i18n/sv.ts';
import { tr } from './i18n/tr.ts';
import { zhHans } from './i18n/zh-Hans.ts';
import { zhHant } from './i18n/zh-Hant.ts';

// The languages of the admin pages. The words are in lib/i18n/<language>.ts,
// one file per language, all with the keys of the British English one
// (lib/i18n/en-GB.ts), which is the source text. This file chooses a language
// for a request and turns a key and its values into text: plurals by the
// language's own rules, numbers, dates and lengths of time by Intl.

export type { Key, Messages, Plural };

// In the order the selector lists them; each under its own name.
export const LOCALES = [
    { tag: 'ja', name: '日本語', messages: ja },
    { tag: 'en-US', name: 'English (US)', messages: enUS },
    { tag: 'fr', name: 'Français', messages: fr },
    { tag: 'es', name: 'Español', messages: es },
    { tag: 'de', name: 'Deutsch', messages: de },
    { tag: 'it', name: 'Italiano', messages: it },
    { tag: 'nl', name: 'Nederlands', messages: nl },
    { tag: 'pt-PT', name: 'Português (Portugal)', messages: ptPT },
    { tag: 'ru', name: 'Русский', messages: ru },
    { tag: 'ko', name: '한국어', messages: ko },
    { tag: 'zh-Hant', name: '繁體中文', messages: zhHant },
    { tag: 'zh-Hans', name: '简体中文', messages: zhHans },
    { tag: 'fi', name: 'Suomi', messages: fi },
    { tag: 'sv', name: 'Svenska', messages: sv },
    { tag: 'da', name: 'Dansk', messages: da },
    { tag: 'nb', name: 'Norsk bokmål', messages: nb },
    { tag: 'pl', name: 'Polski', messages: pl },
    { tag: 'pt-BR', name: 'Português (Brasil)', messages: ptBR },
    { tag: 'en-GB', name: 'English (UK)', messages: enGB },
    { tag: 'tr', name: 'Türkçe', messages: tr },
] as const satisfies readonly { tag: string; name: string; messages: Messages }[];

export type Locale = (typeof LOCALES)[number]['tag'];
export const DEFAULT_LOCALE: Locale = 'en-GB';
export const LANGUAGE_COOKIE = 'admin_lang';

export const isLocale = (value: string): value is Locale => LOCALES.some((locale) => locale.tag === value);
// A language by its tag, whatever the case: "PT-br" is "pt-BR".
export const findLocale = (value: string): Locale | undefined => {
    const wanted = value.trim().toLowerCase();
    return LOCALES.find((locale) => locale.tag.toLowerCase() === wanted)?.tag;
};
const messagesOf = (locale: Locale): Messages =>
    LOCALES.find((candidate) => candidate.tag === locale)?.messages ?? enGB;

// ---- choosing a language from Accept-Language ----

const MAX_HEADER = 1000;
const MAX_RANGES = 40;
const RANGE = /^[a-z]{1,8}(?:-[a-z0-9]{1,8})*$/;
const QUALITY = /^q=(0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/;
const TRADITIONAL_REGIONS = ['tw', 'hk', 'mo'];

// The language for one range of the header ("pt-br", "zh-tw", "de-at"), or
// undefined when it is none of ours. `listed` is every range of the header: a
// bare "pt" or "en" means the Brazilian or American one when the header names
// that anywhere, and the European one otherwise.
const forRange = (range: string, listed: ReadonlySet<string>): Locale | undefined => {
    const [language = '', ...rest] = range.split('-');
    switch (language) {
        case 'zh':
            if (rest.includes('hant')) return 'zh-Hant';
            if (rest.includes('hans')) return 'zh-Hans';
            return rest.some((part) => TRADITIONAL_REGIONS.includes(part)) ? 'zh-Hant' : 'zh-Hans';
        case 'no':
        case 'nb':
        case 'nn':
            return 'nb';
        case 'pt':
            if (rest.includes('br')) return 'pt-BR';
            return rest.length === 0 && listed.has('pt-br') ? 'pt-BR' : 'pt-PT';
        case 'en':
            if (rest.includes('us')) return 'en-US';
            return rest.length === 0 && listed.has('en-us') ? 'en-US' : 'en-GB';
        default:
            return LOCALES.find((locale) => locale.tag === language)?.tag;
    }
};

// The best language we have for an Accept-Language header, by its q-values
// (the order of the header breaks ties), or undefined when it names none of
// ours. "*" and anything malformed are passed over.
export const negotiate = (header: string | undefined): Locale | undefined => {
    const ranges = (header ?? '')
        .slice(0, MAX_HEADER)
        .split(',')
        .slice(0, MAX_RANGES)
        .map((part, index) => {
            const [tag = '', ...params] = part.split(';').map((piece) => piece.trim().toLowerCase());
            let q = 1;
            for (const param of params) {
                if (!param.startsWith('q')) continue;
                // a q that cannot be read is no preference at all
                q = Number(QUALITY.exec(param.replace(/\s+/g, ''))?.[1] ?? 0);
            }
            return { tag, q, index };
        })
        .filter((range) => range.q > 0 && RANGE.test(range.tag))
        .sort((a, b) => b.q - a.q || a.index - b.index);
    const listed = new Set(ranges.map((range) => range.tag));
    for (const range of ranges) {
        const locale = forRange(range.tag, listed);
        if (locale) return locale;
    }
    return undefined;
};

// ---- messages ----

// The names in braces of a message, as a type, so that a call that forgets a
// value or misspells one does not compile.
type Names<S> = S extends `${string}{${infer Name}}${infer Rest}` ? Name | Names<Rest> : never;
type Forms<V> = V extends string ? V : V[keyof V];
type BuiltIn = 'b' | 'c' | 'product' | 'count' | `/${string}`;
type ParamName<K extends Key> = Exclude<Names<Forms<Base[K]>>, BuiltIn>;
type Counted<K extends Key> = Base[K] extends string ? unknown : { readonly count: number };
type Params<K extends Key, V> = Readonly<Record<ParamName<K>, V>> & Counted<K>;
type Args<K extends Key, V> = keyof Params<K, V> extends never ? [] : [params: Params<K, V>];

type Value = string | number;
type Values = Readonly<Record<string, Value | Safe>>;

// What stands for a value in a message, and the names every message may use.
export const TOKEN = /\{(\/?)([A-Za-z][A-Za-z0-9]*)\}/g;
const TAGS: Readonly<Record<string, string>> = { b: 'strong', c: 'code' };
const OPENING_TAG = /^<([a-z][a-z0-9]*)/;

const BYTE_UNITS = ['B', 'kB', 'MB', 'GB', 'TB', 'PB'];
const DURATION_UNITS = [
    { unit: 'day', ms: 24 * 60 * 60 * 1000 },
    { unit: 'hour', ms: 60 * 60 * 1000 },
    { unit: 'minute', ms: 60 * 1000 },
    { unit: 'second', ms: 1000 },
] as const;

// the labels the code makes up for entries without one (lib/keys.ts,
// lib/traffic.ts, middleware/verify_invite.ts)
const HIDDEN = '(hidden)';
const NO_LABEL = '(no label)';
const INVITE_HINT = '(invite)';
const INVITE_SUFFIX = ' (invite)';
const KEY_NUMBER = /^key #(\d+)$/;

// A message is our own text and stands between tags, never in an attribute:
// only what could start a tag or an entity is escaped, so that an apostrophe
// stays an apostrophe. The values put into it are escaped in full.
const escapeText = (source: string): string =>
    source.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export interface I18n {
    readonly locale: Locale;
    // The text of a message. Not for markup: {b} and {c} leave no trace in it.
    t: <K extends Key>(key: K, ...args: Args<K, Value>) => string;
    // The same as escaped markup; a value may be markup itself.
    h: <K extends Key>(key: K, ...args: Args<K, Value | Safe>) => Safe;
    number: (value: number) => string;
    // decimal units, one decimal place: 1234567 is "1.2 MB"
    bytes: (bytes: number) => string;
    // bytes a second
    rate: (bytes: number) => string;
    // a length of time in every unit it has ("1h 12m 3s"), or only in its `units` largest
    interval: (ms: number, units?: number) => string;
    // the same with the units written out: "1 day 12 hours"
    words: (ms: number) => string;
    // the two largest units, as the pages show most lengths of time
    approx: (ms: number) => string;
    timeLeft: (ms: number) => string;
    ago: (ms: number, nowMs: number) => string;
    // "14:05:09", in the server's time zone like every time here
    clock: (ms: number) => string;
    // the date and the time to the second, or to the minute
    dateTime: (ms: number) => string;
    dateMinute: (ms: number) => string;
    // the two halves of that, for where the time goes on a line under the date
    date: (ms: number) => string;
    minute: (ms: number) => string;
    // the time of day for today, the date and time for anything older
    stamp: (ms: number, nowMs: number) => string;
    // "a, b and c"
    list: (items: readonly string[]) => string;
    // a label as the pages show it: the ones the code makes up are translated
    who: (label: string) => string;
}

const build = (locale: Locale): I18n => {
    const messages = messagesOf(locale);
    const plural = new Intl.PluralRules(locale);
    const numbers = new Intl.NumberFormat(locale);
    const oneDecimal = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const unitFormats = (unitDisplay: 'narrow' | 'long') =>
        DURATION_UNITS.map(({ unit, ms }) => ({
            ms,
            format: new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay }),
        }));
    const narrowUnits = unitFormats('narrow');
    // Intl knows the plural of each unit in each language: "2 hours", "2 Stunden", "2 часа"
    const longUnits = unitFormats('long');
    // the house style is the 24-hour clock, in every language
    const time = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const;
    const date = { year: 'numeric', month: '2-digit', day: '2-digit' } as const;
    const clockFormat = new Intl.DateTimeFormat(locale, { ...time, second: '2-digit' });
    const secondFormat = new Intl.DateTimeFormat(locale, { ...date, ...time, second: '2-digit' });
    const minuteFormat = new Intl.DateTimeFormat(locale, { ...date, ...time });
    const dateFormat = new Intl.DateTimeFormat(locale, date);
    const timeFormat = new Intl.DateTimeFormat(locale, time);
    const lists = new Intl.ListFormat(locale, { type: 'conjunction' });

    const template = (key: Key, values: Values | undefined): string => {
        const message: string | Plural = messages[key];
        if (typeof message === 'string') return message;
        const count = values?.['count'];
        return (typeof count === 'number' ? message[plural.select(count)] : undefined) ?? message.other;
    };

    const fill = (key: Key, values: Values | undefined, markup: boolean): string => {
        const source = template(key, values);
        return (markup ? escapeText(source) : source).replace(TOKEN, (whole: string, slash: string, name: string) => {
            const tag = TAGS[name];
            if (tag !== undefined) return markup ? `<${slash}${tag}>` : '';
            if (name === 'product') return PRODUCT_NAME;
            const value = values?.[name];
            if (slash !== '') {
                // the end of what a value opened: "{a}words{/a}"
                const opened = value instanceof Safe ? OPENING_TAG.exec(value.value)?.[1] : undefined;
                return markup && opened !== undefined ? `</${opened}>` : '';
            }
            if (value === undefined) return whole;
            if (value instanceof Safe) return markup ? value.value : '';
            if (typeof value === 'number') return name === 'count' ? numbers.format(value) : String(value);
            return markup ? escapeHTML(value) : value;
        });
    };

    const t: I18n['t'] = (key, ...args) => fill(key, args[0], false);
    const h: I18n['h'] = (key, ...args) => new Safe(fill(key, args[0], true));

    const bytes = (amount: number): string => {
        if (!Number.isFinite(amount) || amount < 0) return '0 B';
        let value = amount;
        let unit = 0;
        while ((value >= 999.95 || (unit === 0 && value >= 1000)) && unit < BYTE_UNITS.length - 1) {
            value /= 1000;
            unit++;
        }
        return unit === 0 ? `${Math.round(value)} B` : `${oneDecimal.format(value)} ${BYTE_UNITS[unit] ?? ''}`;
    };

    const parts = (ms: number, formats: typeof narrowUnits): string[] => {
        const found: string[] = [];
        let remainder = ms;
        for (const { ms: size, format } of formats) {
            const amount = Math.floor(remainder / size);
            if (amount > 0) found.push(format.format(amount));
            remainder %= size;
        }
        return found;
    };
    const interval = (ms: number, units: number = DURATION_UNITS.length): string =>
        parts(ms, narrowUnits).slice(0, units).join(' ');
    const approx = (ms: number): string => interval(ms, 2) || t('time.under1s');
    const sameDay = (a: number, b: number): boolean =>
        formatTimestamp(a).slice(0, 10) === formatTimestamp(b).slice(0, 10);

    return {
        locale,
        t,
        h,
        number: (value) => numbers.format(value),
        bytes,
        rate: (amount) => `${bytes(amount)}/s`,
        interval,
        words: (ms) => parts(ms, longUnits).join(' ') || t('time.none'),
        approx,
        timeLeft: (ms) => (ms <= 0 ? t('time.expired') : approx(ms)),
        ago: (ms, nowMs) => (nowMs - ms < 5000 ? t('time.justNow') : t('time.ago', { time: approx(nowMs - ms) })),
        clock: (ms) => clockFormat.format(ms),
        dateTime: (ms) => secondFormat.format(ms),
        dateMinute: (ms) => minuteFormat.format(ms),
        date: (ms) => dateFormat.format(ms),
        minute: (ms) => timeFormat.format(ms),
        stamp: (ms, nowMs) => (sameDay(ms, nowMs) ? clockFormat.format(ms) : minuteFormat.format(ms)),
        list: (items) => lists.format(items),
        who: (label) => {
            if (label === HIDDEN) return t('label.hidden');
            if (label === NO_LABEL) return t('label.none');
            if (label === INVITE_HINT) return t('label.inviteHint');
            const numbered = KEY_NUMBER.exec(label)?.[1];
            if (numbered !== undefined) return t('label.keyN', { n: numbered });
            if (label.endsWith(INVITE_SUFFIX)) {
                return t('label.invite', { label: label.slice(0, -INVITE_SUFFIX.length) });
            }
            return label;
        },
    };
};

const built = new Map<Locale, I18n>();

// The words and formats of one language. Made once per language and kept.
export const i18n = (locale: Locale): I18n => {
    let made = built.get(locale);
    if (!made) {
        made = build(locale);
        built.set(locale, made);
    }
    return made;
};

// What the script of the pages says (static/admin.js). It reads these from the
// page, so that it holds no words of its own.
export const scriptMessages = ({ t, locale }: I18n): Record<string, unknown> => ({
    confirm: t('js.confirm'),
    copied: t('js.copied'),
    copyManual: t('js.copyManual'),
    imIn: t('js.imIn'),
    power: t('js.power'),
    noNew: t('toolbar.noNew'),
    newData: t('toolbar.new'),
    newClick: t('toolbar.newClick'),
    // every plural form: the browser picks one with its own Intl.PluralRules
    requests: messagesOf(locale)['chart.requests'],
});
