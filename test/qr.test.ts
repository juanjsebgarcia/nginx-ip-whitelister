import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    MAX_QR_BYTES,
    MAX_VERSION,
    QUIET_ZONE,
    capacity,
    dataCodewords,
    encodeQr,
    formatBits,
    penalty,
    qrSvg,
    rsRemainder,
    sizeOf,
    totalCodewords,
    versionBits,
} from '../lib/qr.ts';
import type { QrCode } from '../lib/qr.ts';
import {
    ALIGNMENT_CENTRES,
    decodeQr,
    functionMap,
    readFormat,
    readVersion,
    svgModules,
    syndromes,
} from './qr_decode.ts';

const encode = (text: string): QrCode => {
    const qr = encodeQr(text);
    assert.ok(qr, `"${text.slice(0, 20)}" (${text.length}) was refused`);
    return qr;
};

const rows = (qr: QrCode): string[] => qr.modules.map((row) => row.map((dark) => (dark ? '#' : '.')).join(''));

// a text of exactly n ASCII characters that does not repeat much
const sample = (n: number): string => {
    let out = '';
    for (let i = 0; out.length < n; i++) out += `${(i * 7919 + n).toString(36)}/`;
    return out.slice(0, n);
};

const VERSIONS = Array.from({ length: MAX_VERSION }, (_, i) => i + 1);

// ---- published values ----

test('the tables of the standard: codewords and byte capacity of versions 1 to 10 at level M', () => {
    // ISO/IEC 18004, tables 7 and 9
    assert.deepEqual(VERSIONS.map(totalCodewords), [26, 44, 70, 100, 134, 172, 196, 242, 292, 346]);
    assert.deepEqual(VERSIONS.map(dataCodewords), [16, 28, 44, 64, 86, 108, 124, 154, 182, 216]);
    assert.deepEqual(VERSIONS.map(capacity), [14, 26, 42, 62, 84, 106, 122, 152, 180, 213]);
    assert.equal(MAX_QR_BYTES, 213);
});

test('Reed-Solomon: the well-known 1-M worked example', () => {
    // "HELLO WORLD" in alphanumeric mode, version 1-M: its 16 data codewords
    // and the 10 error correction codewords that the worked examples give
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    const ecc = [196, 35, 39, 119, 235, 215, 231, 226, 93, 23];
    assert.deepEqual(rsRemainder(data, 10), ecc);
    assert.deepEqual(syndromes([...data, ...ecc], 10), new Array(10).fill(0));
});

test('Reed-Solomon: data with its remainder is a codeword, for every block size in use', () => {
    for (const degree of [10, 16, 18, 22, 24, 26]) {
        const data = Array.from({ length: 44 }, (_, i) => (i * 73 + degree * 5) % 256);
        const block = [...data, ...rsRemainder(data, degree)];
        assert.deepEqual(syndromes(block, degree), new Array(degree).fill(0), `degree ${degree}`);
        // and a single wrong bit is noticed
        block[3] = (block[3] ?? 0) ^ 1;
        assert.ok(syndromes(block, degree).some((s) => s !== 0));
    }
});

test('format information: the 8 published bit sequences of level M', () => {
    // ISO/IEC 18004, annex C, table C.1 (level M is the rows 00xxx)
    const published = [
        '101010000010010',
        '101000100100101',
        '101111001111100',
        '101101101001011',
        '100010111111001',
        '100000011001110',
        '100111110010111',
        '100101010100000',
    ];
    assert.deepEqual(
        published.map((_, mask) => formatBits(mask).toString(2).padStart(15, '0')),
        published,
    );
});

test('version information: the published bit sequences of versions 7 to 10', () => {
    // ISO/IEC 18004, annex D, table D.1
    assert.deepEqual([7, 8, 9, 10].map(versionBits), [0x07c94, 0x085bc, 0x09a99, 0x0a4d3]);
});

// ---- structure of the symbol ----

const FINDER = ['#######', '#.....#', '#.###.#', '#.###.#', '#.###.#', '#.....#', '#######'];
const ALIGNMENT = ['#####', '#...#', '#.#.#', '#...#', '#####'];

const patch = (grid: string[], x: number, y: number, width: number, height: number): string[] =>
    grid.slice(y, y + height).map((row) => row.slice(x, x + width));

test('every version has its finder, separator, timing and alignment patterns and the dark module', () => {
    for (const version of VERSIONS) {
        const qr = encode(sample(capacity(version)));
        const grid = rows(qr);
        const n = sizeOf(version);
        assert.equal(qr.version, version);
        assert.equal(qr.size, n);
        assert.equal(n, 17 + 4 * version);
        assert.equal(grid.length, n);
        assert.ok(grid.every((row) => row.length === n));

        for (const [x, y] of [
            [0, 0],
            [n - 7, 0],
            [0, n - 7],
        ] as const) {
            assert.deepEqual(patch(grid, x, y, 7, 7), FINDER, `finder at ${x},${y} of version ${version}`);
        }
        // separators: one light module around each finder, inside the symbol
        for (let i = 0; i < 8; i++) {
            for (const [x, y] of [
                [7, i],
                [i, 7],
                [n - 8, i],
                [n - 8 + i, 7],
                [7, n - 8 + i],
                [i, n - 8],
            ] as const) {
                assert.equal(grid[y]?.[x], '.', `separator at ${x},${y} of version ${version}`);
            }
        }
        // timing: alternating between the finders, dark at even positions
        for (let i = 8; i < n - 8; i++) {
            const expected = i % 2 === 0 ? '#' : '.';
            assert.equal(grid[6]?.[i], expected, `row timing at ${i}`);
            assert.equal(grid[i]?.[6], expected, `column timing at ${i}`);
        }
        // alignment patterns: version 1 none, 2 to 6 one, 7 to 10 six
        const centres = ALIGNMENT_CENTRES[version - 1] ?? [];
        let found = 0;
        for (const cy of centres) {
            for (const cx of centres) {
                if ((cx === 6 && cy === 6) || (cx === 6 && cy === n - 7) || (cx === n - 7 && cy === 6)) continue;
                assert.deepEqual(patch(grid, cx - 2, cy - 2, 5, 5), ALIGNMENT, `alignment at ${cx},${cy}`);
                found++;
            }
        }
        assert.equal(found, version === 1 ? 0 : version < 7 ? 1 : 6);
        assert.equal(grid[n - 8]?.[8], '#', 'the dark module');
    }
});

test('both copies of the format information say level M and the mask that was applied', () => {
    const seen = new Set<number>();
    for (let n = 1; n <= MAX_QR_BYTES; n += 3) {
        const qr = encode(sample(n));
        const [first, second] = readFormat(qr.modules);
        assert.equal(first, second);
        assert.equal(first, formatBits(qr.mask));
        const data = (first ^ 0b101010000010010) >>> 10;
        assert.equal(data >>> 3, 0b00, 'level M');
        assert.equal(data & 7, qr.mask);
        seen.add(qr.mask);
    }
    assert.ok(seen.size >= 4, 'the choice of mask depends on the data');
});

test('versions 7 and up carry both copies of the version information; lower versions none', () => {
    for (const version of VERSIONS) {
        const qr = encode(sample(capacity(version)));
        const read = readVersion(qr.modules);
        if (version < 7) {
            assert.equal(read, null);
            continue;
        }
        assert.ok(read);
        assert.equal(read[0], read[1]);
        assert.equal(read[0] >>> 12, version);
        assert.equal(read[0], versionBits(version));
    }
});

test('the free modules of every version hold its codewords and the remainder bits of the standard', () => {
    // ISO/IEC 18004, table 1: 0 remainder bits for versions 1 and 7 to 10, 7 for 2 to 6
    for (const version of VERSIONS) {
        const free = functionMap(version)
            .flat()
            .filter((reserved) => !reserved).length;
        assert.equal(free, totalCodewords(version) * 8 + (version >= 2 && version <= 6 ? 7 : 0), `version ${version}`);
    }
});

// ---- reading the codes back ----

test('every length from 1 to 213 bytes reads back, in the smallest version, with valid Reed-Solomon blocks', () => {
    for (let n = 1; n <= MAX_QR_BYTES; n++) {
        const text = sample(n);
        const qr = encode(text);
        const decoded = decodeQr(qr.modules);
        assert.equal(decoded.text, text, `length ${n}`);
        assert.equal(decoded.level, 0b00);
        assert.equal(decoded.mask, qr.mask);
        assert.equal(
            decoded.version,
            VERSIONS.find((v) => capacity(v) >= n),
        );
        assert.equal(decoded.data.length, dataCodewords(qr.version));
    }
});

test('invite links read back, and so does UTF-8', () => {
    for (const text of [
        'https://media.example.com/?abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ-_',
        'https://a.io/?0123456789012345678901234567890123456789012',
        'HELLO WORLD',
        'a',
        'Grüße, 世界 👋',
    ]) {
        assert.equal(decodeQr(encode(text).modules).text, text);
    }
});

test('the rest of the data is the terminator and the alternating pad codewords', () => {
    // 1 byte in version 1: mode, count, the byte and the terminator fill 3 codewords
    assert.deepEqual(
        decodeQr(encode('a').modules).data,
        [0x40, 0x16, 0x10, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec],
    );
    // 14 bytes fill version 1 to the last four bits, which are the terminator
    const full = decodeQr(encode('abcdefghijklmn').modules).data;
    assert.equal(full.length, 16);
    assert.equal(full[15], ('n'.charCodeAt(0) & 0x0f) << 4);
});

test('a fixed vector: "HELLO WORLD" in byte mode', () => {
    // Kept from a run whose output a real decoder (the barcode detector of a
    // browser) read back; it guards against any later change.
    const qr = encode('HELLO WORLD');
    assert.equal(qr.version, 1);
    assert.equal(qr.mask, 4);
    assert.deepEqual(rows(qr), [
        '#######.##..#.#######',
        '#.....#....#..#.....#',
        '#.###.#..#.#..#.###.#',
        '#.###.#.#..#..#.###.#',
        '#.###.#.###.#.#.###.#',
        '#.....#.#..#..#.....#',
        '#######.#.#.#.#######',
        '........#..##........',
        '#...#.######.#####..#',
        '...#....#.###....####',
        '..######..##.##.#..#.',
        '#####...##...#.......',
        '#####.#.#.#.#.##..##.',
        '........#.#.####.#.##',
        '#######.###.#.#.##.#.',
        '#.....#..#.###.##..##',
        '#.###.#.##.#.##...##.',
        '#.###.#..#..#...##.##',
        '#.###.#..###...###...',
        '#.....#....#.#.......',
        '#######.#########.#.#',
    ]);
});

// ---- masking ----

const matrix = (lines: string[]): boolean[][] => lines.map((line) => Array.from(line, (c) => c === '#'));

test('the penalty score follows the four rules of the standard', () => {
    // a chessboard: no runs, no blocks, no finder-like pattern, half dark
    const chess = Array.from({ length: 21 }, (_, y) => Array.from({ length: 21 }, (_, x) => (x + y) % 2 === 0));
    assert.equal(penalty(chess), 0);
    // all light: 42 runs of 21 (3 + 16 each), 400 blocks (3 each), 50% off balance (100)
    const light = Array.from({ length: 21 }, () => new Array<boolean>(21).fill(false));
    assert.equal(penalty(light), 42 * 19 + 400 * 3 + 100);
    // 11 rows of 1:1:3:1:1 and four light: 11 patterns (40 each), 11 columns
    // of one colour (3 + 6 each), 5 pairs of like columns over 10 row pairs
    // (3 each), and 45% dark, which is within the first 5%
    const finderLike = matrix(new Array<string>(11).fill('#.###.#....'));
    assert.equal(penalty(finderLike), 11 * 40 + 11 * 9 + 5 * 10 * 3);
    // the same pattern the other way round and turned on its side scores the same
    const turned = matrix(Array.from('....#.###.#', (c) => c.repeat(11)));
    assert.equal(penalty(turned), 11 * 40 + 11 * 9 + 5 * 10 * 3);
});

// ---- refusal ----

test('a text longer than 213 bytes is refused, counted in bytes of UTF-8', () => {
    assert.equal(encode(sample(213)).version, 10);
    assert.equal(encodeQr(sample(214)), null);
    assert.equal(encodeQr(sample(5000)), null);
    // 71 characters of 3 bytes each are 213 bytes; one more character is too many
    assert.equal(encode('世'.repeat(71)).version, 10);
    assert.equal(encodeQr('世'.repeat(71) + 'a'), null);
    assert.equal(encode('').version, 1);
});

// ---- drawing ----

test('the SVG is one path of dark modules on a light square with a quiet zone of 4', () => {
    for (const version of [1, 4, 7, 10]) {
        const qr = encode(sample(capacity(version)));
        const svg = qrSvg(qr, 'QR code of the invite link').value;
        const side = qr.size + 2 * QUIET_ZONE;
        assert.equal(QUIET_ZONE, 4);
        assert.ok(svg.startsWith('<svg class="qr" '));
        assert.ok(svg.includes(`viewBox="0 0 ${side} ${side}"`));
        assert.ok(svg.includes('shape-rendering="crispEdges"'));
        assert.ok(svg.includes('role="img" aria-label="QR code of the invite link"'));
        assert.ok(svg.includes(`<rect width="${side}" height="${side}" fill="#ffffff"/>`), 'a light background');
        assert.equal(svg.split('<path').length - 1, 1, 'one path');
        assert.ok(svg.includes('<path fill="#000000" d="M'));
        assert.ok(!/\sstyle=|<style/.test(svg), 'no inline styles');
        // the path draws exactly the modules, none of them in the quiet zone
        assert.deepEqual(svgModules(svg), qr.modules);
        assert.equal(decodeQr(svgModules(svg)).text, sample(capacity(version)));
    }
});

test('the label of the SVG is escaped', () => {
    const svg = qrSvg(encode('x'), '"><script>').value;
    assert.ok(svg.includes('aria-label="&quot;&gt;&lt;script&gt;"'));
    assert.ok(!svg.includes('<script'));
});
