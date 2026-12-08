import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTOTP, base32Decode } from '../lib/totp.ts';

const base32Encode = (buffer: Buffer): string => {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let bits = '';
    for (const byte of buffer) bits += byte.toString(2).padStart(8, '0');
    let out = '';
    for (let i = 0; i < bits.length; i += 5) out += alphabet[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)] ?? '';
    return out;
};

// RFC 6238 Appendix B, SHA-1 secret "12345678901234567890"; the RFC lists
// 8-digit codes, of which the last 6 digits are the 6-digit code
const SECRET = base32Encode(Buffer.from('12345678901234567890'));
const VECTORS: [number, string][] = [
    [59, '94287082'],
    [1111111109, '07081804'],
    [1111111111, '14050471'],
    [1234567890, '89005924'],
    [2000000000, '69279037'],
    [20000000000, '65353130'],
];

test('RFC 6238 SHA-1 test vectors', () => {
    for (const [seconds, eight] of VECTORS) {
        assert.equal(createTOTP(SECRET, seconds * 1000), eight.slice(-6), `time ${seconds}`);
    }
});

test('codes with a leading zero are zero-padded to 6 digits', () => {
    // 1111111109 -> 07081804 in the RFC vectors, so 081804
    assert.equal(createTOTP(SECRET, 1111111109 * 1000), '081804');
});

test('the code is stable inside a 30 second step and changes at the boundary', () => {
    assert.equal(createTOTP(SECRET, 30000), createTOTP(SECRET, 59999));
    assert.notEqual(createTOTP(SECRET, 59999), createTOTP(SECRET, 60000));
});

test('base32 secrets: case, spaces and padding are ignored', () => {
    const expected = createTOTP(SECRET, 59000);
    assert.equal(createTOTP(SECRET.toLowerCase(), 59000), expected);
    assert.equal(createTOTP(SECRET.replace(/(.{4})/g, '$1 '), 59000), expected);
    assert.equal(createTOTP(SECRET + '====', 59000), expected);
    assert.deepEqual(base32Decode('MFRGG==='), Buffer.from('abc'));
});

test('an invalid secret throws', () => {
    for (const bad of ['', '   ', '====', 'ABC1', 'AB-CD', 'ABC=DEF', 'JBSWY3DPEHPK3PX!', 'é']) {
        assert.throws(() => createTOTP(bad), Error, `accepted ${JSON.stringify(bad)}`);
    }
});
