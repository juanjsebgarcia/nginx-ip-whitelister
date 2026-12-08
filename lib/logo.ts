import { h, raw } from './html.ts';
import type { Safe } from './html.ts';

// The logo: a "turbo" wordmark of slanted block letters with three speed
// stripes in front and a bar underneath. It is drawn here once, as plain
// shapes without fonts or filters, and used three ways: inline in the admin
// header (coloured by the theme), as static/logo.svg and static/logo-mark.svg
// (fixed colours, written by `npm run logo`), and as the favicon.

// The letters of the logo ("NPH", for Nginx PinHole), upright, each on a box
// 50 high that starts at its top left corner. `outline` continues a path from
// that corner, with relative moves sideways, so that a letter can be placed
// anywhere. Every stem is 16 wide. The inside of the P is a second outline
// drawn the other way round, which is what makes it a hole. These are the only
// shapes to replace when the name changes.
interface Letter {
    width: number;
    outline: string;
}
const LETTERS: readonly Letter[] = [
    { width: 46, outline: 'h19l11 20.4V0h16v50h-19l-11-20.4V50h-16z' },
    { width: 44, outline: 'h37l7 7v18l-7 7h-21v18h-16zm16 11v10h12v-10z' },
    { width: 46, outline: 'h16v19h14V0h16v50h-16V31h-14v19h-16z' },
];
// The letter of the compact mark: the P, the letter the name does not share
// with nginx, and the only one of the three with a closed shape, which stays
// recognisable when the mark is 16 pixels wide.
const MARK_LETTER = 1;

const HEIGHT = 50;
const LETTER_GAP = 6;
// How far a shape leans to the right for each unit it rises: about 14 degrees.
const SLANT = 0.25;

// The three stripes, top to bottom: where each starts (they all end together,
// just before the first letter) and how far down it sits.
const STRIPE_END = 66;
const STRIPE_HEIGHT = 6;
const STRIPES: readonly { x: number; y: number }[] = [
    { x: 10, y: 2 },
    { x: 0, y: 17 },
    { x: 14, y: 32 },
];
const LETTERS_X = STRIPE_END + 8;
const BAR = { y: HEIGHT + 7, height: 5 };

export interface LogoColours {
    start: string;
    end: string;
    stripes: readonly [string, string, string];
    bar: string;
}

// The colours of static/logo.svg: the cyan to pink of the original, deepened
// until every part is at least 3:1 against both a white and a near-black
// page, because the README is read on either.
export const LOGO_COLOURS: LogoColours = {
    start: '#0b9dc4',
    end: '#e335ad',
    stripes: ['#0b9dc4', '#6c82ee', '#e335ad'],
    bar: '#e335ad',
};

// The neon of the original, for the compact mark on its own dark tile.
const MARK_COLOURS = {
    tile: '#14102a',
    start: '#21e6ff',
    end: '#ff4fd8',
    stripes: ['#21e6ff', '#7b9bff', '#ff4fd8'],
} as const;

const number = (value: number): string => String(Math.round(value * 10000) / 10000);

const lettersWidth = LETTERS.reduce((sum, letter) => sum + letter.width, 0) + LETTER_GAP * (LETTERS.length - 1);

// All the letters as one path, so that one gradient runs across the word.
const lettersPath = ((): string => {
    let x = LETTERS_X;
    let path = '';
    for (const letter of LETTERS) {
        path += `M${x} 0${letter.outline}`;
        x += letter.width + LETTER_GAP;
    }
    return path;
})();

// The slant moves the bottom of the drawing to the left; this moves it back
// so that the drawing starts at the left edge of its box.
const lowestStripe = Math.max(...STRIPES.map((stripe) => SLANT * (stripe.y + STRIPE_HEIGHT) - stripe.x));
const SHIFT = Math.ceil(lowestStripe);
export const LOGO_WIDTH = LETTERS_X + lettersWidth + SHIFT;
export const LOGO_HEIGHT = BAR.y + BAR.height;
const SLANTED = `matrix(1 0 ${-SLANT} 1 ${SHIFT} 0)`;

// The drawing itself. With `colours` every shape carries its own colour; the
// classes are there for the admin pages, whose CSS colours them by theme.
const wordmarkShapes = (gradientId: string, colours: LogoColours): string =>
    `<defs><linearGradient id="${gradientId}">` +
    `<stop class="logo-start" offset="0" stop-color="${colours.start}"/>` +
    `<stop class="logo-end" offset="1" stop-color="${colours.end}"/>` +
    `</linearGradient></defs>` +
    `<g transform="${SLANTED}">` +
    STRIPES.map(
        (stripe, i) =>
            `<rect class="logo-stripe-${i + 1}" x="${stripe.x}" y="${stripe.y}" width="${STRIPE_END - stripe.x}" height="${STRIPE_HEIGHT}" fill="${colours.stripes[i as 0 | 1 | 2]}"/>`,
    ).join('') +
    `<path class="logo-letters" fill="url(#${gradientId})" d="${lettersPath}"/>` +
    `<rect class="logo-bar" x="${LETTERS_X}" y="${BAR.y}" width="${lettersWidth}" height="${BAR.height}" fill="${colours.bar}"/>` +
    `</g>`;

// The wordmark for the admin header, `height` pixels high. Its colours come
// from the --logo-* custom properties of the theme (static/admin.css).
export const inlineWordmark = (name: string, height: number): Safe =>
    h`<svg class="logo" viewBox="0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}" width="${Math.round((height * LOGO_WIDTH) / LOGO_HEIGHT)}" height="${height}" role="img" aria-label="${name}">${raw(wordmarkShapes('logo-fill', LOGO_COLOURS))}</svg>`;

const escapeXML = (value: string): string =>
    value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

// static/logo.svg: the wordmark as a file of its own.
export const wordmarkFile = (name: string, colours: LogoColours = LOGO_COLOURS): string =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}" role="img" aria-label="${escapeXML(name)}">` +
    `<title>${escapeXML(name)}</title>` +
    wordmarkShapes('fill', colours) +
    `</svg>\n`;

// The compact mark: one letter with short stripes, on a dark tile so
// that it reads on a light and on a dark tab bar alike.
const MARK_SIZE = 64;
const MARK_STRIPES: readonly { x: number; y: number }[] = [
    { x: -14, y: 2 },
    { x: -18, y: 17 },
    { x: -12, y: 32 },
];
const MARK_STRIPE_END = -6;

// static/logo-mark.svg, which is also the favicon.
export const markFile = (name: string): string => {
    const letter = LETTERS[MARK_LETTER];
    if (letter === undefined) throw new Error('the logo has no letter for the mark');
    const left = Math.min(...MARK_STRIPES.map((stripe) => stripe.x - SLANT * (stripe.y + STRIPE_HEIGHT)));
    const width = letter.width - left;
    const scale = Math.min((MARK_SIZE - 10) / width, (MARK_SIZE - 20) / HEIGHT);
    const dx = (MARK_SIZE - width * scale) / 2 - left * scale;
    const dy = (MARK_SIZE - HEIGHT * scale) / 2;
    const matrix = `matrix(${number(scale)} 0 ${number(-SLANT * scale)} ${number(scale)} ${number(dx)} ${number(dy)})`;
    return (
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MARK_SIZE} ${MARK_SIZE}" role="img" aria-label="${escapeXML(name)}">` +
        `<title>${escapeXML(name)}</title>` +
        `<defs><linearGradient id="fill">` +
        `<stop offset="0" stop-color="${MARK_COLOURS.start}"/>` +
        `<stop offset="1" stop-color="${MARK_COLOURS.end}"/>` +
        `</linearGradient></defs>` +
        `<rect width="${MARK_SIZE}" height="${MARK_SIZE}" rx="14" fill="${MARK_COLOURS.tile}"/>` +
        `<g transform="${matrix}">` +
        MARK_STRIPES.map(
            (stripe, i) =>
                `<rect x="${stripe.x}" y="${stripe.y}" width="${MARK_STRIPE_END - stripe.x}" height="${STRIPE_HEIGHT}" fill="${MARK_COLOURS.stripes[i as 0 | 1 | 2]}"/>`,
        ).join('') +
        `<path fill="url(#fill)" d="M0 0${letter.outline}"/>` +
        `</g></svg>\n`
    );
};

// The favicon as a data URI: the page's CSP allows images from `data:` only,
// and this way the browser asks for nothing, so no route has to serve it.
export const faviconURI = (name: string): string => `data:image/svg+xml,${encodeURIComponent(markFile(name).trim())}`;

// The files in static/ that are drawn by this module.
export const LOGO_FILES: Readonly<Record<string, (name: string) => string>> = {
    'logo.svg': (name) => wordmarkFile(name),
    'logo-mark.svg': markFile,
};
