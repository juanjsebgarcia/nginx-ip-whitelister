import crypto from 'node:crypto';

// RFC 6238 time-based one-time passwords (RFC 4226 HOTP with SHA-1, 30 second
// step, 6 digits) as Google Authenticator computes them.

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_SECONDS = 30;
const DIGITS = 6;

// Calculates the current code for a base32 secret; throws on an invalid secret.
export type TotpCalculator = (secret: string) => string;

// Case-insensitive; spaces and trailing "=" padding are ignored. Bits left
// over after the last whole byte are dropped, as base32 decoders do.
export const base32Decode = (text: string): Buffer => {
    const clean = text.replace(/\s+/g, '').replace(/=+$/, '').toUpperCase();
    if (!/^[A-Z2-7]+$/.test(clean)) throw new Error('invalid base32 secret');
    const bytes: number[] = [];
    let bits = 0;
    let value = 0;
    for (const char of clean) {
        value = (value << 5) | ALPHABET.indexOf(char);
        bits += 5;
        if (bits >= 8) {
            bits -= 8;
            bytes.push((value >>> bits) & 0xff);
            value &= (1 << bits) - 1;
        }
    }
    return Buffer.from(bytes);
};

// The current code for a base32 secret. `nowMs` is injectable for tests.
// Throws on an invalid secret.
export const createTOTP = (secret: string, nowMs = Date.now()): string => {
    const key = base32Decode(secret);
    if (key.length === 0) throw new Error('invalid base32 secret');
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(Math.floor(nowMs / 1000 / STEP_SECONDS)));
    const hmac = crypto.createHmac('sha1', key).update(counter).digest();
    const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
    const binary = hmac.readUInt32BE(offset) & 0x7fffffff;
    return String(binary % 10 ** DIGITS).padStart(DIGITS, '0');
};
