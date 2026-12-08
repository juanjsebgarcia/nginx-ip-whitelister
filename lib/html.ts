import { escapeHTML } from './ip.ts';

// A tiny HTML builder in which escaping is the default. Everything that is
// interpolated into `h` is escaped unless it is itself the result of
// `h` (or `raw`), so a user-controlled string cannot become markup by
// forgetting a call to an escape function.
export class Safe {
    readonly value: string;
    constructor(value: string) {
        this.value = value;
    }
    toString(): string {
        return this.value;
    }
}

export type Part = Safe | string | number | boolean | null | undefined | readonly Part[];

const render = (part: Part): string => {
    if (part instanceof Safe) return part.value;
    if (typeof part === 'string') return escapeHTML(part);
    if (typeof part === 'number') return String(part);
    if (Array.isArray(part)) return (part as readonly Part[]).map(render).join('');
    return '';
};

// Markup that is trusted as it is: only for literals in this code base.
export const raw = (markup: string): Safe => new Safe(markup);

export const h = (strings: TemplateStringsArray, ...values: Part[]): Safe =>
    new Safe(strings.reduce((out, text, i) => out + text + (i < values.length ? render(values[i] ?? null) : ''), ''));

// The escaped text of a part, for building attribute values and the like.
export const text = (part: Part): string => render(part);
