import net from 'node:net';
import { parseIP } from './ip.ts';

// IP ranges on top of net.BlockList. BlockList treats IPv4 and IPv4-mapped IPv6
// addresses alike (an IPv4 address matches `::/0`), so the address family is
// checked here first: an IPv4 address is never inside an IPv6 range or the
// other way round.

const MAX_PREFIX = { 4: 32, 6: 128 } as const;

export interface IPRange {
    family: 4 | 6;
    contains: (ip: string) => boolean;
}

// Parses a single IP address or `address/prefix`. Throws on anything else
// (bad address, bad prefix, empty string, whitespace, trailing junk, zone ids).
export const parseRange = (notation: unknown): IPRange => {
    if (typeof notation !== 'string' || notation === '') {
        throw new Error('empty IP range');
    }
    const parts = notation.split('/');
    if (parts.length > 2) throw new Error(`invalid IP range "${notation}"`);
    const [address = '', prefixText] = parts;
    const family = net.isIP(address);
    if ((family !== 4 && family !== 6) || address.includes('%')) {
        throw new Error(`invalid IP address in range "${notation}"`);
    }
    const list = new net.BlockList();
    const listFamily = family === 4 ? 'ipv4' : 'ipv6';
    if (prefixText === undefined) {
        list.addAddress(address, listFamily);
    } else {
        if (!/^\d{1,3}$/.test(prefixText) || Number(prefixText) > MAX_PREFIX[family]) {
            throw new Error(`invalid prefix length in range "${notation}"`);
        }
        list.addSubnet(address, Number(prefixText), listFamily);
    }
    return {
        family,
        contains: (ip) => net.isIP(ip) === family && !ip.includes('%') && list.check(ip, listFamily),
    };
};

// The eight 16-bit groups of an IPv6 address, as numbers. Throws on anything
// that is not an IPv6 address.
const ipv6Groups = (ip: string): number[] => {
    const bytes = net.isIP(ip) === 6 ? parseIP(ip) : null;
    if (bytes === null) throw new Error(`"${ip}" is not an IPv6 address`);
    return Array.from({ length: 8 }, (_, index) => ((bytes[index * 2] ?? 0) << 8) | (bytes[index * 2 + 1] ?? 0));
};

// A stable key for the prefix of `bits` (a multiple of 8, up to 64) that an
// IPv6 address belongs to: the same string for every address in the prefix,
// however it is written ("2001:db8:5:600::/56").
export const ipv6Prefix = (ip: string, bits: 48 | 56 | 64): string => {
    const groups = ipv6Groups(ip).slice(0, Math.ceil(bits / 16));
    const spare = groups.length * 16 - bits;
    const last = groups.length - 1;
    groups[last] = ((groups[last] ?? 0) >> spare) << spare;
    return `${groups.map((group) => group.toString(16)).join(':')}::/${bits}`;
};

// The /64 of an IPv6 address: what one subscriber normally holds.
export const ipv6Bucket64 = (ip: string): string => ipv6Prefix(ip, 64);
