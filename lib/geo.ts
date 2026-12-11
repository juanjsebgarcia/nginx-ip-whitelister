import { Reader } from 'mmdb-lib';
import type { CountryResponse } from 'mmdb-lib';
import { embeddedIPv4 } from './ip.ts';

// Looks up the ISO country code of an IP address; undefined when the database
// has no country for it. Throws on something that is not an IP address. An
// IPv6 transition address (NAT64, 6to4, Teredo) is placed by the IPv4 address
// it carries, which is where the visitor really is.
export type CountryLookup = (ip: string) => string | undefined;

export const createCountryLookup = (database: Buffer): CountryLookup => {
    const reader = new Reader<CountryResponse>(database);
    return (ip) => {
        // the database is data from outside, so check what it really holds
        const isoCode: unknown = reader.get(embeddedIPv4(ip) ?? ip)?.country?.iso_code;
        return typeof isoCode === 'string' ? isoCode : undefined;
    };
};
