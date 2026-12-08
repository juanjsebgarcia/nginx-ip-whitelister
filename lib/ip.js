import net from 'node:net';

const MAPPED_DOTTED = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i;
const MAPPED_HEX = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i;

// Returns a normalised IP string, or null when the input is not a single
// valid IP address. IPv4-mapped IPv6 addresses are unwrapped to plain IPv4
// so they are whitelisted, geolocated and throttled as the IPv4 they are.
export const normaliseIP = (raw) => {
    const ip = String(raw ?? '').trim();
    const family = net.isIP(ip);
    if (family === 4) return ip;
    if (family !== 6) return null;

    const dotted = ip.match(MAPPED_DOTTED);
    if (dotted && net.isIP(dotted[1]) === 4) return dotted[1];

    const hex = ip.match(MAPPED_HEX);
    if (hex) {
        const hi = parseInt(hex[1], 16);
        const lo = parseInt(hex[2], 16);
        return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
    }

    return ip.toLowerCase();
};

export const escapeHTML = (value) => String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
