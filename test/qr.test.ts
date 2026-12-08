import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_QR_BYTES, MAX_VERSION, QUIET_ZONE, encodeQr, qrSvg } from '../lib/qr.ts';
import type { QrCode } from '../lib/qr.ts';
import { decodeQr, readFormat, svgModules } from './qr_decode.ts';

// The symbols come from a library; these tests hold it to what the page
// promises, by reading every code back with the separate reader in
// qr_decode.ts.

const encode = (text: string): QrCode => {
    const qr = encodeQr(text);
    assert.ok(qr, `"${text.slice(0, 20)}" (${text.length}) was refused`);
    return qr;
};

// a text of exactly n ASCII characters that does not repeat much
const sample = (n: number): string => {
    let out = '';
    for (let i = 0; out.length < n; i++) out += `${(i * 7919 + n).toString(36)}/`;
    return out.slice(0, n);
};

// Bytes that versions 1 to 10 hold at level M in byte mode (ISO/IEC 18004, table 7).
const CAPACITY = [14, 26, 42, 62, 84, 106, 122, 152, 180, 213];

test('the limit is what version 10 holds at level M', () => {
    assert.equal(MAX_VERSION, 10);
    assert.equal(CAPACITY.length, MAX_VERSION);
    assert.equal(MAX_QR_BYTES, CAPACITY[MAX_VERSION - 1]);
});

// ---- reading the codes back ----

test('every length from 1 to 213 bytes reads back, in the smallest version, at level M, with valid Reed-Solomon blocks', () => {
    for (let n = 1; n <= MAX_QR_BYTES; n++) {
        const text = sample(n);
        const qr = encode(text);
        const decoded = decodeQr(qr.modules);
        assert.equal(decoded.text, text, `length ${n}`);
        assert.equal(decoded.level, 0b00, 'level M');
        const smallest = CAPACITY.findIndex((bytes) => bytes >= n) + 1;
        assert.equal(decoded.version, smallest, `length ${n}`);
        assert.equal(qr.version, smallest);
        assert.equal(qr.size, 17 + 4 * smallest);
        assert.equal(qr.modules.length, qr.size);
        assert.ok(qr.modules.every((row) => row.length === qr.size));
        // both copies of the format information agree
        const [first, second] = readFormat(qr.modules);
        assert.equal(first, second);
    }
});

test('invite links read back, and so does UTF-8', () => {
    for (const text of [
        'https://media.example.com/?abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ-_',
        'https://a.io/?0123456789012345678901234567890123456789012',
        'HELLO WORLD',
        'a',
        'Grüße, 世界 👋',
        'https://exämple.com/ü/?0123456789012345678901234567890123456789012',
    ]) {
        assert.equal(decodeQr(encode(text).modules).text, text);
    }
});

test('every byte value reads back unchanged', () => {
    // the text goes to the library one byte at a time; none may be folded or dropped
    for (const text of ['\u0000\u0001\u007f', '\u0080ÿĀ߿ࠀ￿', '\u{10000}\u{10ffff}']) {
        const decoded = decodeQr(encode(text).modules);
        assert.deepEqual([...decoded.bytes], [...new TextEncoder().encode(text)]);
        assert.equal(decoded.text, text);
    }
});

// ---- refusal ----

test('a text longer than 213 bytes is refused, counted in bytes of UTF-8', () => {
    assert.equal(encode(sample(213)).version, 10);
    assert.equal(encodeQr(sample(214)), null);
    assert.equal(encodeQr(sample(5000)), null);
    assert.equal(encodeQr(sample(100000)), null);
    // 71 characters of 3 bytes each are 213 bytes; one more character is too many
    assert.equal(encode('世'.repeat(71)).version, 10);
    assert.equal(encodeQr('世'.repeat(71) + 'a'), null);
    assert.equal(encode('').version, 1);
});

// ---- drawing ----

test('the SVG is one path of dark modules on a light square with a quiet zone of 4', () => {
    for (const version of [1, 4, 7, 10]) {
        const text = sample(CAPACITY[version - 1] ?? 0);
        const qr = encode(text);
        const svg = qrSvg(qr, 'QR code of the invite link').value;
        const side = qr.size + 2 * QUIET_ZONE;
        assert.equal(qr.version, version);
        assert.equal(QUIET_ZONE, 4);
        assert.ok(svg.startsWith('<svg class="qr" '), 'no XML or doctype preamble');
        assert.ok(svg.endsWith('</svg>'));
        assert.ok(svg.includes(`viewBox="0 0 ${side} ${side}"`));
        assert.ok(svg.includes('shape-rendering="crispEdges"'));
        assert.ok(svg.includes('role="img" aria-label="QR code of the invite link"'));
        assert.ok(svg.includes(`<rect width="${side}" height="${side}" fill="#ffffff"/>`), 'a light background');
        assert.equal(svg.split('<path').length - 1, 1, 'one path');
        assert.ok(svg.includes('<path fill="#000000" d="M'));
        assert.ok(!/\sstyle=|<style/.test(svg), 'no inline styles');
        // nothing but the three elements that this code writes
        assert.deepEqual(svg.match(/<[a-z]+/g), ['<svg', '<rect', '<path']);
        // the path draws exactly the modules, none of them in the quiet zone
        assert.deepEqual(svgModules(svg), qr.modules);
        assert.equal(decodeQr(svgModules(svg)).text, text);
    }
});

test('the label of the SVG is escaped', () => {
    const svg = qrSvg(encode('x'), '"><script>').value;
    assert.ok(svg.includes('aria-label="&quot;&gt;&lt;script&gt;"'));
    assert.ok(!svg.includes('<script'));
});
