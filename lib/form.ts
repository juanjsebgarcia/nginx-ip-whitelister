import type { IncomingMessage } from 'node:http';

// Reads a small application/x-www-form-urlencoded body. Returns null when it
// is larger than `maxBytes` (what is left of it is read and thrown away, so
// that the answer can still be sent) or when the connection dies first.
export const readForm = (req: IncomingMessage, maxBytes = 4096): Promise<URLSearchParams | null> =>
    new Promise((resolve) => {
        const chunks: Buffer[] = [];
        let size = 0;
        let tooLarge = false;
        req.on('data', (chunk: Buffer) => {
            if (tooLarge) return;
            size += chunk.length;
            if (size > maxBytes) {
                tooLarge = true;
                chunks.length = 0;
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => {
            resolve(tooLarge ? null : new URLSearchParams(Buffer.concat(chunks).toString('utf8')));
        });
        req.on('error', () => {
            resolve(null);
        });
        req.on('close', () => {
            resolve(null);
        });
    });
