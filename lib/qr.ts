import qrcode from 'qrcode-generator';
import { h } from './html.ts';
import type { Safe } from './html.ts';

// QR codes for invite links. The symbol itself (data encoding, error
// correction, masking) comes from the qrcode-generator package; this file
// decides what may be encoded and draws the result, so that the markup on the
// page stays in our hands.

// Error correction level M: about 15% of the symbol may be unreadable.
const LEVEL = 'M';

// The largest symbol that is drawn: version 10, 57 modules a side, which a
// phone still reads from a screen at the size the page shows it.
export const MAX_VERSION = 10;

// The longest text, in bytes of UTF-8, that version 10 holds at level M in
// byte mode (ISO/IEC 18004, table 7). A longer text is refused.
export const MAX_QR_BYTES = 213;

export interface QrCode {
    version: number;
    // modules per side, without the quiet zone
    size: number;
    // modules[y][x], true for a dark module
    modules: boolean[][];
}

// The QR code of `text`, in the smallest version that holds it, or null when
// it is longer than MAX_QR_BYTES bytes of UTF-8.
export const encodeQr = (text: string): QrCode | null => {
    const bytes = new TextEncoder().encode(text);
    if (bytes.length > MAX_QR_BYTES) return null;
    // type number 0: the library picks the smallest version that fits
    const qr = qrcode(0, LEVEL);
    // The library's byte mode keeps the low 8 bits of every UTF-16 unit, so
    // it is handed one character per byte of UTF-8.
    qr.addData(String.fromCharCode(...bytes), 'Byte');
    qr.make();
    const size = qr.getModuleCount();
    const version = (size - 17) / 4;
    if (version > MAX_VERSION) return null;
    const modules = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => qr.isDark(y, x)));
    return { version, size, modules };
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
