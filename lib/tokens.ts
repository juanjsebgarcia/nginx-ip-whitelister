import crypto from 'node:crypto';

// An unguessable URL-safe string, used as a CSP nonce and as the delete token.
export const randomToken = (): string => crypto.randomBytes(24).toString('base64url');

// Returns a checker for `expected` that compares in constant time; hashing
// first hides the length as well.
export const tokenChecker = (expected: string): ((given: string) => boolean) => {
    const digest = (value: string) => crypto.createHash('sha256').update(value).digest();
    const expectedDigest = digest(expected);
    return (given) => crypto.timingSafeEqual(digest(given), expectedDigest);
};
