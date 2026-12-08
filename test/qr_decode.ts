// A QR code reader for the tests, written apart from lib/qr.ts and sharing no
// code with it, so that a mistake in the encoder is not repeated here: its
// own field arithmetic (no tables), its own map of the function patterns and
// its own walk over the modules. It reads a clean matrix and corrects no
// errors; it checks that every block is a valid Reed-Solomon codeword.

export type Modules = readonly (readonly boolean[])[];

// level M: [error correction codewords per block, blocks], versions 1 to 10
const LEVEL_M: readonly (readonly [number, number])[] = [
    [10, 1],
    [16, 1],
    [26, 1],
    [18, 2],
    [24, 2],
    [16, 4],
    [18, 4],
    [22, 4],
    [22, 5],
    [26, 5],
];

export const ALIGNMENT_CENTRES: readonly (readonly number[])[] = [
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

// multiplication in GF(256) modulo 0x11d, bit by bit
export const gfMul = (a: number, b: number): number => {
    let product = 0;
    for (let bit = 7; bit >= 0; bit--) {
        product = (product << 1) ^ ((product >>> 7) * 0x11d);
        if ((b >>> bit) & 1) product ^= a;
    }
    return product;
};

// The syndromes of a block: its polynomial evaluated at 2^0 to 2^(n-1). They
// are all zero exactly when the block is a codeword of the code with n error
// correction codewords.
export const syndromes = (block: readonly number[], n: number): number[] => {
    const out: number[] = [];
    let root = 1;
    for (let i = 0; i < n; i++) {
        out.push(block.reduce((sum, byte) => gfMul(sum, root) ^ byte, 0));
        root = gfMul(root, 2);
    }
    return out;
};

const at = (modules: Modules, x: number, y: number): boolean => modules[y]?.[x] === true;

// The 15 format bits of each copy, bit 14 first, as they lie in the symbol
// (ISO/IEC 18004, figure 25), still masked.
export const readFormat = (modules: Modules): [number, number] => {
    const n = modules.length;
    // around the upper left finder: up column 8 from row 0, then left along row 8
    const first: [number, number][] = [
        [8, 0],
        [8, 1],
        [8, 2],
        [8, 3],
        [8, 4],
        [8, 5],
        [8, 7],
        [8, 8],
        [7, 8],
        [5, 8],
        [4, 8],
        [3, 8],
        [2, 8],
        [1, 8],
        [0, 8],
    ];
    // along row 8 from the right edge, then down column 8 to the bottom
    const second: [number, number][] = [];
    for (let i = 0; i < 8; i++) second.push([n - 1 - i, 8]);
    for (let i = 0; i < 7; i++) second.push([8, n - 7 + i]);
    const read = (cells: [number, number][]) =>
        cells.reduce((bits, [x, y], i) => bits | (Number(at(modules, x, y)) << i), 0);
    return [read(first), read(second)];
};

// The 18 version bits of each copy (upper right, lower left), or null below
// version 7.
export const readVersion = (modules: Modules): [number, number] | null => {
    const n = modules.length;
    if (n < 45) return null;
    let upperRight = 0;
    let lowerLeft = 0;
    for (let i = 0; i < 18; i++) {
        const long = Math.floor(i / 3);
        const short = n - 11 + (i % 3);
        upperRight |= Number(at(modules, short, long)) << i;
        lowerLeft |= Number(at(modules, long, short)) << i;
    }
    return [upperRight, lowerLeft];
};

// true where a module carries no data
export const functionMap = (version: number): boolean[][] => {
    const n = 17 + 4 * version;
    const map = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
    const mark = (x0: number, y0: number, width: number, height: number) => {
        for (let y = y0; y < y0 + height; y++) for (let x = x0; x < x0 + width; x++) (map[y] ?? [])[x] = true;
    };
    // finders with separators and the format information beside them
    mark(0, 0, 9, 9);
    mark(n - 8, 0, 8, 9);
    mark(0, n - 8, 9, 8);
    // timing
    mark(6, 0, 1, n);
    mark(0, 6, n, 1);
    const centres = ALIGNMENT_CENTRES[version - 1] ?? [];
    for (const cy of centres) {
        for (const cx of centres) {
            const inFinder = (cx < 9 && cy < 9) || (cx > n - 10 && cy < 9) || (cx < 9 && cy > n - 10);
            if (!inFinder) mark(cx - 2, cy - 2, 5, 5);
        }
    }
    if (version >= 7) {
        mark(n - 11, 0, 3, 6);
        mark(0, n - 11, 6, 3);
    }
    return map;
};

const MASK_CONDITIONS: readonly ((row: number, col: number) => boolean)[] = [
    (i, j) => (i + j) % 2 === 0,
    (i) => i % 2 === 0,
    (_i, j) => j % 3 === 0,
    (i, j) => (i + j) % 3 === 0,
    (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0,
    (i, j) => ((i * j) % 2) + ((i * j) % 3) === 0,
    (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2 === 0,
    (i, j) => (((i + j) % 2) + ((i * j) % 3)) % 2 === 0,
];

export interface Decoded {
    version: number;
    level: number;
    mask: number;
    // data codewords, blocks put back in order
    data: number[];
    // the bytes of the byte-mode segment
    bytes: Uint8Array;
    text: string;
}

export const decodeQr = (modules: Modules): Decoded => {
    const n = modules.length;
    const version = (n - 17) / 4;
    if (!Number.isInteger(version) || version < 1 || version > 10) throw new Error(`size ${n}`);
    const format = readFormat(modules)[0] ^ 0b101010000010010;
    const level = format >>> 13;
    const mask = (format >>> 10) & 7;
    const condition = MASK_CONDITIONS[mask] ?? (() => false);
    const reserved = functionMap(version);

    // column pairs from the right, upwards first, skipping the timing column
    const bits: number[] = [];
    let up = true;
    for (let col = n - 1; col > 0; col -= 2) {
        if (col === 6) col--;
        for (let k = 0; k < n; k++) {
            const row = up ? n - 1 - k : k;
            for (const c of [col, col - 1]) {
                if (reserved[row]?.[c] === true) continue;
                bits.push(Number(at(modules, c, row) !== condition(row, c)));
            }
        }
        up = !up;
    }
    const codewords: number[] = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) {
        codewords.push(bits.slice(i, i + 8).reduce((byte, bit) => byte * 2 + bit, 0));
    }

    const [ecc, blockCount] = LEVEL_M[version - 1] ?? [0, 1];
    const dataTotal = codewords.length - ecc * blockCount;
    const short = Math.floor(dataTotal / blockCount);
    const longBlocks = dataTotal % blockCount;
    const lengths = Array.from({ length: blockCount }, (_, b) => short + (b >= blockCount - longBlocks ? 1 : 0));
    const blocks: number[][] = lengths.map(() => []);
    let next = 0;
    for (let i = 0; i <= short; i++) {
        blocks.forEach((block, b) => {
            if (i < (lengths[b] ?? 0)) block.push(codewords[next++] ?? -1);
        });
    }
    const data = blocks.flat();
    for (let i = 0; i < ecc; i++) {
        for (const block of blocks) block.push(codewords[next++] ?? -1);
    }
    blocks.forEach((block, b) => {
        if (syndromes(block, ecc).some((s) => s !== 0)) throw new Error(`block ${b} is not a Reed-Solomon codeword`);
    });

    const stream = data.flatMap((byte) => Array.from({ length: 8 }, (_, i) => (byte >>> (7 - i)) & 1));
    let pos = 0;
    const take = (length: number): number => {
        let value = 0;
        for (let i = 0; i < length; i++) value = value * 2 + (stream[pos++] ?? 0);
        return value;
    };
    const mode = take(4);
    if (mode !== 0b0100) throw new Error(`mode ${mode}`);
    const count = take(version <= 9 ? 8 : 16);
    const bytes = Uint8Array.from({ length: count }, () => take(8));
    return { version, level, mask, data, bytes, text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) };
};

// The module matrix that an SVG from qrSvg draws, without the quiet zone:
// read back from its path, to test the drawing.
export const svgModules = (svg: string): boolean[][] => {
    const side = Number(/viewBox="0 0 (\d+) \1"/.exec(svg)?.[1]);
    const d = / d="([^"]*)"/.exec(svg)?.[1] ?? '';
    const size = side - 8;
    const modules = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
    let rest = d;
    while (rest !== '') {
        const match = /^M(\d+) (\d+)h(\d+)v1h-(\d+)z/.exec(rest);
        if (!match || match[3] !== match[4]) throw new Error(`unexpected path at "${rest.slice(0, 20)}"`);
        const [x, y, run] = [Number(match[1]) - 4, Number(match[2]) - 4, Number(match[3])];
        const row = modules[y];
        if (!row || x < 0 || x + run > size) throw new Error('a module in the quiet zone');
        for (let i = 0; i < run; i++) row[x + i] = true;
        rest = rest.slice(match[0].length);
    }
    return modules;
};
