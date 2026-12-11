import net from 'node:net';

// Addresses are read into their bytes and written back out in one canonical
// text form, so that two spellings of the same address are the same string
// everywhere a whitelist, a lockout bucket or a range compares them:
// `2001:DB8:0:0::1`, `2001:db8::0:1` and `2001:db8::1` are one address.

// The 4 or 16 bytes of an IP address, or null when the text is not exactly
// one address. Zone ids (`fe80::1%eth0`) are refused: they name an interface
// of the machine that saw the address, not a visitor.
export const parseIP = (text: string): Uint8Array | null => {
    if (text.includes('%')) return null;
    const family = net.isIP(text);
    if (family === 4) return Uint8Array.from(text.split('.').map(Number));
    if (family !== 6) return null;

    let ip = text;
    // an embedded IPv4 tail (::ffff:1.2.3.4) stands for the last two groups
    const lastColon = ip.lastIndexOf(':');
    const tail = ip.slice(lastColon + 1);
    if (tail.includes('.')) {
        const [a = 0, b = 0, c = 0, d = 0] = tail.split('.').map(Number);
        ip = `${ip.slice(0, lastColon + 1)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
    }
    const halves = ip.split('::');
    const head = halves[0] ? halves[0].split(':') : [];
    const rest = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
    const groups =
        halves.length === 2 ? [...head, ...new Array<string>(8 - head.length - rest.length).fill('0'), ...rest] : head;
    if (groups.length !== 8) return null;
    const bytes = new Uint8Array(16);
    groups.forEach((group, index) => {
        const value = parseInt(group, 16);
        bytes[index * 2] = value >> 8;
        bytes[index * 2 + 1] = value & 255;
    });
    return bytes;
};

const startsWith = (bytes: Uint8Array, prefix: readonly number[]): boolean =>
    prefix.every((value, index) => bytes[index] === value);

const IPV4_MAPPED = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 255, 255];

const ipv4Text = (bytes: Uint8Array, from = 0): string => Array.from(bytes.subarray(from, from + 4)).join('.');

// RFC 5952: lower case, no leading zeros, the longest run of two or more zero
// groups (the first of equal runs) written as `::`.
const ipv6Text = (bytes: Uint8Array): string => {
    const groups = Array.from(
        { length: 8 },
        (_, index) => ((bytes[index * 2] ?? 0) << 8) | (bytes[index * 2 + 1] ?? 0),
    );
    let bestStart = -1;
    let bestLength = 1;
    for (let start = 0; start < 8; start++) {
        let length = 0;
        while (start + length < 8 && groups[start + length] === 0) length++;
        if (length > bestLength) {
            bestStart = start;
            bestLength = length;
        }
    }
    const hex = groups.map((group) => group.toString(16));
    if (bestStart === -1) return hex.join(':');
    return `${hex.slice(0, bestStart).join(':')}::${hex.slice(bestStart + bestLength).join(':')}`;
};

// The canonical text of an address, from its bytes. IPv4-mapped IPv6
// (`::ffff:1.2.3.4`, however written) is the IPv4 address it carries, so it is
// whitelisted, geolocated and throttled as that IPv4 address.
export const formatIP = (bytes: Uint8Array): string => {
    if (bytes.length === 4) return ipv4Text(bytes);
    if (startsWith(bytes, IPV4_MAPPED)) return ipv4Text(bytes, 12);
    return ipv6Text(bytes);
};

// Returns the canonical text of an IP address, or null when the input is not a
// single valid IP address (surrounding white space aside).
export const normaliseIP = (raw: string | undefined): string | null => {
    const bytes = parseIP((raw ?? '').trim());
    return bytes === null ? null : formatIP(bytes);
};

// The IPv4 address an IPv6 transition address carries, for finding where a
// visitor is: the NAT64 well-known prefix 64:ff9b::/96 (RFC 6052), 6to4
// 2002::/16 (RFC 3056) and Teredo 2001::/32 (RFC 4380, whose client address is
// stored inverted). null for any other address. Only the country lookup uses
// it: the address itself, as the connection came, is what gets admitted.
export const embeddedIPv4 = (ip: string): string | null => {
    const bytes = parseIP(ip);
    if (bytes?.length !== 16) return null;
    if (startsWith(bytes, [0, 0x64, 0xff, 0x9b, 0, 0, 0, 0, 0, 0, 0, 0])) return ipv4Text(bytes, 12);
    if (startsWith(bytes, [0x20, 0x02])) return ipv4Text(bytes, 2);
    if (startsWith(bytes, [0x20, 0x01, 0, 0]))
        return Array.from(bytes.subarray(12, 16), (byte) => byte ^ 255).join('.');
    return null;
};

export const escapeHTML = (value: string): string =>
    value
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
