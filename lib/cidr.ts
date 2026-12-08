import net from 'node:net';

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

// Expands any IPv6 text form (`::` shortcuts, embedded IPv4) to its eight
// 16-bit groups, as numbers. Throws on anything that is not an IPv6 address.
const ipv6Groups = (ip: string): number[] => {
    if (net.isIP(ip) !== 6 || ip.includes('%')) throw new Error(`"${ip}" is not an IPv6 address`);
    let text = ip;
    // an embedded IPv4 tail (::ffff:1.2.3.4) stands for two groups
    const lastColon = text.lastIndexOf(':');
    const tail = text.slice(lastColon + 1);
    if (tail.includes('.')) {
        const [a = 0, b = 0, c = 0, d = 0] = tail.split('.').map(Number);
        text = text.slice(0, lastColon + 1) + ((a << 8) | b).toString(16) + ':' + ((c << 8) | d).toString(16);
    }
    const halves = text.split('::');
    const head = halves[0] ? halves[0].split(':') : [];
    const rest = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
    const groups =
        halves.length === 2 ? [...head, ...new Array<string>(8 - head.length - rest.length).fill('0'), ...rest] : head;
    if (groups.length !== 8) throw new Error(`"${ip}" is not an IPv6 address`);
    return groups.map((group) => parseInt(group, 16));
};

// A stable key for the /64 an IPv6 address belongs to: the same string for
// every address in the prefix, however it is written.
export const ipv6Bucket64 = (ip: string): string =>
    ipv6Groups(ip)
        .slice(0, 4)
        .map((group) => group.toString(16))
        .join(':') + '::/64';
