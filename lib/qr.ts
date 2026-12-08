import { h } from './html.ts';
import type { Safe } from './html.ts';

// A small QR code encoder after ISO/IEC 18004:2015: byte mode, error
// correction level M, versions 1 to 10. That is enough for an invite link
// (see MAX_QR_BYTES); a longer text is refused rather than drawn wrongly.

export const MIN_VERSION = 1;
export const MAX_VERSION = 10;

// Level M, per version (index 0 is unused): error correction codewords per
// block and the number of blocks (18004, table 9).
const ECC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];

// Centres of the alignment patterns, the same list for rows and columns
// (18004, annex E). Version 1 has none.
const ALIGNMENT = [
    [],
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50],
];

// The two bits that say "level M" in the format information (18004, table 12).
const LEVEL_M = 0b00;
// Byte mode indicator (18004, table 2).
const MODE_BYTE = 0b0100;

export interface QrCode {
    version: number;
    // the data mask pattern that was chosen, 0 to 7
    mask: number;
    // modules per side, without the quiet zone
    size: number;
    // modules[y][x], true for a dark module
    modules: boolean[][];
}

export const sizeOf = (version: number): number => 17 + 4 * version;

// ---- GF(256) and Reed-Solomon (18004, 7.5.2 and annex A) ----

// The field is GF(2^8) modulo x^8 + x^4 + x^3 + x^2 + 1 (0x11d), with 2 as
// the primitive element.
const EXP: number[] = [];
const LOG: number[] = new Array<number>(256).fill(0);
for (let i = 0, x = 1; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
}

const gfMultiply = (a: number, b: number): number =>
    a === 0 || b === 0 ? 0 : (EXP[((LOG[a] ?? 0) + (LOG[b] ?? 0)) % 255] ?? 0);

// The generator polynomial of `degree` error correction codewords: the
// product of (x - 2^i) for i from 0 to degree-1. Highest power first, without
// the leading 1.
const rsGenerator = (degree: number): number[] => {
    const poly = new Array<number>(degree).fill(0);
    poly[degree - 1] = 1;
    let root = 1;
    for (let i = 0; i < degree; i++) {
        for (let j = 0; j < degree; j++) {
            poly[j] = gfMultiply(poly[j] ?? 0, root) ^ (poly[j + 1] ?? 0);
        }
        root = gfMultiply(root, 2);
    }
    return poly;
};

// The error correction codewords of one block: the remainder of the data
// polynomial, shifted up by `degree`, divided by the generator.
export const rsRemainder = (data: readonly number[], degree: number): number[] => {
    const generator = rsGenerator(degree);
    const remainder = new Array<number>(degree).fill(0);
    for (const byte of data) {
        const factor = byte ^ (remainder.shift() ?? 0);
        remainder.push(0);
        for (let i = 0; i < degree; i++) remainder[i] = (remainder[i] ?? 0) ^ gfMultiply(generator[i] ?? 0, factor);
    }
    return remainder;
};

// ---- format and version information ----

// The 15 format bits for level M and a mask: 5 data bits, 10 BCH(15,5) bits
// (generator 0x537), all XORed with 0x5412 (18004, 7.9.1 and annex C).
export const formatBits = (mask: number): number => {
    const data = (LEVEL_M << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    return ((data << 10) | rem) ^ 0x5412;
};

// The 18 version bits, for version 7 and up: 6 data bits and 12 BCH(18,6)
// bits (generator 0x1f25), not masked (18004, 7.10 and annex D).
export const versionBits = (version: number): number => {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    return (version << 12) | rem;
};

// ---- the matrix ----

interface Matrix {
    size: number;
    modules: boolean[][];
    // true where a module belongs to a function pattern or to the format or
    // version information, which carry no data and are not masked
    reserved: boolean[][];
}

const grid = (size: number): boolean[][] => Array.from({ length: size }, () => new Array<boolean>(size).fill(false));

const setFunction = (m: Matrix, x: number, y: number, dark: boolean): void => {
    const row = m.modules[y];
    const reservedRow = m.reserved[y];
    if (!row || !reservedRow || x < 0 || x >= m.size) return;
    row[x] = dark;
    reservedRow[x] = true;
};

// A finder pattern with its light separator, centred on (cx, cy)
// (18004, 6.3.3 and 6.3.4). Modules off the symbol are skipped.
const drawFinder = (m: Matrix, cx: number, cy: number): void => {
    for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
            const ring = Math.max(Math.abs(dx), Math.abs(dy));
            setFunction(m, cx + dx, cy + dy, ring !== 2 && ring !== 4);
        }
    }
};

const drawAlignment = (m: Matrix, cx: number, cy: number): void => {
    for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
            setFunction(m, cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
    }
};

// Both copies of the format information (18004, 7.9.1, figure 25), and the
// module beside the lower left finder that is always dark.
const drawFormat = (m: Matrix, mask: number): void => {
    const bits = formatBits(mask);
    const bit = (i: number): boolean => ((bits >>> i) & 1) !== 0;
    const { size } = m;
    // around the upper left finder, stepping over the timing patterns
    for (let i = 0; i <= 5; i++) setFunction(m, 8, i, bit(i));
    setFunction(m, 8, 7, bit(6));
    setFunction(m, 8, 8, bit(7));
    setFunction(m, 7, 8, bit(8));
    for (let i = 9; i < 15; i++) setFunction(m, 14 - i, 8, bit(i));
    // split between the upper right and the lower left finders
    for (let i = 0; i < 8; i++) setFunction(m, size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) setFunction(m, 8, size - 15 + i, bit(i));
    setFunction(m, 8, size - 8, true);
};

// Both copies of the version information, 6 by 3 modules each beside the
// upper right and the lower left finders (18004, 7.10, figure 27).
const drawVersion = (m: Matrix, version: number): void => {
    if (version < 7) return;
    const bits = versionBits(version);
    for (let i = 0; i < 18; i++) {
        const dark = ((bits >>> i) & 1) !== 0;
        const a = m.size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunction(m, a, b, dark);
        setFunction(m, b, a, dark);
    }
};

const functionPatterns = (version: number): Matrix => {
    const size = sizeOf(version);
    const m: Matrix = { size, modules: grid(size), reserved: grid(size) };
    // timing patterns (18004, 6.3.5); the finders are drawn over their ends
    for (let i = 0; i < size; i++) {
        setFunction(m, 6, i, i % 2 === 0);
        setFunction(m, i, 6, i % 2 === 0);
    }
    drawFinder(m, 3, 3);
    drawFinder(m, size - 4, 3);
    drawFinder(m, 3, size - 4);
    // alignment patterns at every pair of centres, except where a finder is
    const centres = ALIGNMENT[version] ?? [];
    const last = centres.length - 1;
    centres.forEach((cy, i) => {
        centres.forEach((cx, j) => {
            if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
            drawAlignment(m, cx, cy);
        });
    });
    // reserves the format modules; the real bits come with the mask
    drawFormat(m, 0);
    drawVersion(m, version);
    return m;
};

// How many codewords (data and error correction together) fit a version: the
// modules that the function patterns leave free, in whole bytes. The few
// modules left over are the remainder bits and stay light (18004, table 1).
const freeModules = (m: Matrix): number => m.reserved.reduce((sum, row) => sum + row.filter((r) => !r).length, 0);

export const totalCodewords = (version: number): number => Math.floor(freeModules(functionPatterns(version)) / 8);

export const dataCodewords = (version: number): number =>
    totalCodewords(version) - (ECC_PER_BLOCK[version] ?? 0) * (BLOCKS[version] ?? 0);

// Bits of the character count in byte mode (18004, table 3).
const countBits = (version: number): number => (version <= 9 ? 8 : 16);

// The longest text, in bytes, that a version holds.
export const capacity = (version: number): number =>
    Math.floor((dataCodewords(version) * 8 - 4 - countBits(version)) / 8);

export const MAX_QR_BYTES = capacity(MAX_VERSION);

// ---- data codewords (18004, 7.4) ----

const dataBytes = (bytes: Uint8Array, version: number): number[] => {
    const bits: number[] = [];
    const push = (value: number, length: number): void => {
        for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
    };
    push(MODE_BYTE, 4);
    push(bytes.length, countBits(version));
    for (const byte of bytes) push(byte, 8);
    const room = dataCodewords(version) * 8;
    // the terminator: up to four zero bits, then zeros to a whole codeword
    push(0, Math.min(4, room - bits.length));
    push(0, (8 - (bits.length % 8)) % 8);
    const out: number[] = [];
    for (let i = 0; i < bits.length; i += 8) {
        out.push(bits.slice(i, i + 8).reduce((byte, b) => (byte << 1) | b, 0));
    }
    // pad codewords, alternating (18004, 7.4.10)
    for (let pad = 0xec; out.length < room / 8; pad ^= 0xec ^ 0x11) out.push(pad);
    return out;
};

// Splits the data into blocks, gives each its error correction codewords and
// interleaves them: the first codeword of every block, then the second, and
// so on, the data first and the error correction after (18004, 7.5 and 7.6).
// The blocks at the end are one data codeword longer when the data does not
// divide evenly.
const withErrorCorrection = (data: readonly number[], version: number): number[] => {
    const blocks = BLOCKS[version] ?? 1;
    const eccLength = ECC_PER_BLOCK[version] ?? 0;
    const total = totalCodewords(version);
    const shortBlocks = blocks - (total % blocks);
    const shortLength = Math.floor(total / blocks) - eccLength;
    const dataBlocks: number[][] = [];
    const eccBlocks: number[][] = [];
    for (let i = 0, at = 0; i < blocks; i++) {
        const length = shortLength + (i < shortBlocks ? 0 : 1);
        const block = data.slice(at, at + length);
        at += length;
        dataBlocks.push(block);
        eccBlocks.push(rsRemainder(block, eccLength));
    }
    const out: number[] = [];
    for (let i = 0; i <= shortLength; i++) {
        for (const block of dataBlocks) {
            const byte = block[i];
            if (byte !== undefined) out.push(byte);
        }
    }
    for (let i = 0; i < eccLength; i++) {
        for (const block of eccBlocks) out.push(block[i] ?? 0);
    }
    return out;
};

// Lays the codewords out in the free modules: two columns at a time from the
// right edge, going up and down in turn, the most significant bit first. The
// column of the vertical timing pattern is stepped over (18004, 7.7.3).
const placeCodewords = (m: Matrix, codewords: readonly number[]): void => {
    let i = 0;
    for (let right = m.size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        const upward = ((right + 1) & 2) === 0;
        for (let step = 0; step < m.size; step++) {
            const y = upward ? m.size - 1 - step : step;
            for (const x of [right, right - 1]) {
                const row = m.modules[y];
                if (!row || m.reserved[y]?.[x] !== false) continue;
                row[x] = i < codewords.length * 8 && (((codewords[i >>> 3] ?? 0) >>> (7 - (i & 7))) & 1) !== 0;
                i++;
            }
        }
    }
};

// ---- masking (18004, 7.8) ----

// The eight data mask patterns (18004, table 10): a module at column x, row
// y is inverted where the condition holds.
export const MASKS: readonly ((x: number, y: number) => boolean)[] = [
    (x, y) => (x + y) % 2 === 0,
    (_x, y) => y % 2 === 0,
    (x) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
    (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
    (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

const applyMask = (m: Matrix, mask: number): boolean[][] => {
    const condition = MASKS[mask] ?? (() => false);
    return m.modules.map((row, y) =>
        row.map((dark, x) => (m.reserved[y]?.[x] === false && condition(x, y) ? !dark : dark)),
    );
};

// The 1:1:3:1:1 finder-like pattern with four light modules on one side.
const FINDER_LIKE = [
    [true, false, true, true, true, false, true, false, false, false, false],
    [false, false, false, false, true, false, true, true, true, false, true],
];

// The penalty score of a masked symbol; the mask with the lowest one is
// used (18004, 7.8.3, table 11).
export const penalty = (modules: readonly (readonly boolean[])[]): number => {
    const size = modules.length;
    const at = (x: number, y: number): boolean => modules[y]?.[x] === true;
    let score = 0;
    // N1: runs of five or more modules of one colour in a row or column,
    // and N3: the finder-like pattern in a row or column
    for (const line of [(i: number, j: number) => at(j, i), (i: number, j: number) => at(i, j)]) {
        for (let i = 0; i < size; i++) {
            let run = 1;
            for (let j = 1; j <= size; j++) {
                if (j < size && line(i, j) === line(i, j - 1)) {
                    run++;
                } else {
                    if (run >= 5) score += 3 + (run - 5);
                    run = 1;
                }
            }
            for (let j = 0; j + 11 <= size; j++) {
                for (const pattern of FINDER_LIKE) {
                    if (pattern.every((dark, k) => line(i, j + k) === dark)) score += 40;
                }
            }
        }
    }
    // N2: every 2 by 2 block of one colour
    for (let y = 0; y < size - 1; y++) {
        for (let x = 0; x < size - 1; x++) {
            const colour = at(x, y);
            if (at(x + 1, y) === colour && at(x, y + 1) === colour && at(x + 1, y + 1) === colour) score += 3;
        }
    }
    // N4: 10 points for every 5% that the share of dark modules is away from 50%
    const dark = modules.reduce((sum, row) => sum + row.filter(Boolean).length, 0);
    const total = size * size;
    score += Math.floor(Math.abs(dark * 20 - total * 10) / total) * 10;
    return score;
};

// ---- the encoder ----

// The QR code of `text`, in the smallest version that holds it, or null when
// it is longer than MAX_QR_BYTES bytes of UTF-8.
export const encodeQr = (text: string): QrCode | null => {
    const bytes = new TextEncoder().encode(text);
    let version = MIN_VERSION;
    while (version <= MAX_VERSION && bytes.length > capacity(version)) version++;
    if (version > MAX_VERSION) return null;

    const m = functionPatterns(version);
    placeCodewords(m, withErrorCorrection(dataBytes(bytes, version), version));
    let best: QrCode | null = null;
    let bestScore = Infinity;
    for (let mask = 0; mask < MASKS.length; mask++) {
        // the format information counts towards the penalty, so it is drawn first
        drawFormat(m, mask);
        const modules = applyMask(m, mask);
        const score = penalty(modules);
        if (score < bestScore) {
            bestScore = score;
            best = { version, mask, size: m.size, modules };
        }
    }
    return best;
};

// ---- drawing ----

// Light modules that must surround the symbol (18004, 6.3.8).
export const QUIET_ZONE = 4;

// An inline SVG of the code: one path of dark modules on a light rectangle
// that includes the quiet zone. The colours are fixed and do not follow the
// theme, because a scanner needs dark on light. `label` is the accessible
// name; it must not contain what the code says when that is a secret.
export const qrSvg = (qr: QrCode, label: string): Safe => {
    const side = qr.size + 2 * QUIET_ZONE;
    let path = '';
    qr.modules.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
            if (row[x] !== true) continue;
            let run = 1;
            while (row[x + run] === true) run++;
            path += `M${x + QUIET_ZONE} ${y + QUIET_ZONE}h${run}v1h-${run}z`;
            x += run;
        }
    });
    return h`<svg class="qr" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${side}" height="${side}" fill="#ffffff"/><path fill="#000000" d="${path}"/></svg>`;
};
