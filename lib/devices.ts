// What kind of device a request seems to come from, guessed from its
// User-Agent. The admin pages use it to draw a visitor as a television or a
// phone and to say when several kinds share one address. It is a hint and
// nothing more: the header is whatever the client says, so nothing is decided
// by it, and the header itself is never kept: an entry remembers one bit per
// kind and that is all.

export const DEVICE_KINDS = ['tv', 'phone', 'tablet', 'computer', 'app'] as const;
export type DeviceKind = (typeof DEVICE_KINDS)[number];

export const DEVICE_TEXT: Record<DeviceKind, string> = {
    tv: 'television',
    phone: 'phone',
    tablet: 'tablet',
    computer: 'computer',
    app: 'app',
};

// only the start of the header is looked at, so a huge one costs nothing
const MAX_LENGTH = 256;

const TV = /smart-?tv|\btv\b|tizen|web0s|webos|roku|bravia|crkey|aft[a-z]{1,2}\b|hbbtv|playstation|xbox|nintendo/i;
const TABLET = /ipad|tablet|kindle|silk\//i;
const PHONE = /iphone|ipod|windows phone|mobile/i;
const COMPUTER = /windows nt|macintosh|x11|cros|linux x86_64/i;

// The kind of device a User-Agent names, or undefined when there is none.
// Anything that is not recognisably a browser on some device is an "app": a
// media player, a sync client, a script.
export const deviceKind = (userAgent: string | undefined): DeviceKind | undefined => {
    const text = (userAgent ?? '').slice(0, MAX_LENGTH).trim();
    if (text === '') return undefined;
    if (TV.test(text)) return 'tv';
    if (TABLET.test(text)) return 'tablet';
    if (PHONE.test(text)) return 'phone';
    // Android without "Mobile" is what its tablets send
    if (/android/i.test(text)) return 'tablet';
    if (COMPUTER.test(text)) return 'computer';
    return 'app';
};

// The kinds an entry has seen are kept as bits of one small number, so that
// they can never take more room however many clients there are.
export const addDevice = (seen: number | undefined, userAgent: string | undefined): number | undefined => {
    const kind = deviceKind(userAgent);
    if (kind === undefined) return seen;
    return (seen ?? 0) | (1 << DEVICE_KINDS.indexOf(kind));
};

export const devicesOf = (seen: number | undefined): DeviceKind[] =>
    DEVICE_KINDS.filter((_, index) => ((seen ?? 0) & (1 << index)) !== 0);
