import crypto from 'node:crypto';

// What identifies a key once it has been used to log in: whitelist entries
// keep this and never the key itself, so that nothing that is written to disk
// can be used as a key. Keys are meant to be long and random (see the README),
// which is what makes a plain hash enough.
export const hashKey = (key: string): string => crypto.createHash('sha256').update(key, 'utf8').digest('hex');

// never show enough of a key to help someone guess the rest
export const keyHint = (key: string): string =>
    key.length >= 16 ? `${key.slice(0, 3)}..${key.slice(-3)}` : '(hidden)';
