import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRange, ipv6Bucket64, ipv6Prefix } from '../lib/cidr.ts';

test('valid ranges are accepted', () => {
    for (const ok of [
        '1.2.3.4',
        '10.0.0.0/8',
        '0.0.0.0/0',
        '1.2.3.4/32',
        '::1',
        '::/0',
        '2001:db8::/32',
        'fe80::1/128',
        '::ffff:1.2.3.4',
    ]) {
        assert.doesNotThrow(() => parseRange(ok), ok);
    }
});

test('garbage ranges are rejected', () => {
    for (const bad of [
        '',
        ' ',
        'abc',
        '1.2.3',
        '1.2.3.4.5',
        '256.1.1.1',
        '1.2.3.4/',
        '1.2.3.4/33',
        '1.2.3.4/-1',
        '1.2.3.4/8/8',
        '1.2.3.4/abc',
        '1.2.3.4/8x',
        '1.2.3.4/1.5',
        '1.2.3.4 ',
        ' 1.2.3.4',
        '1.2.3.4/8 ',
        '::/129',
        '::g',
        '1:2:3:4:5:6:7:8:9',
        'fe80::1%eth0',
        '/8',
        '1.2.3.4//8',
        '1.2.3.4/0x8',
    ]) {
        assert.throws(() => parseRange(bad), Error, `accepted ${JSON.stringify(bad)}`);
    }
    for (const notString of [undefined, null, 5, {}]) {
        assert.throws(() => parseRange(notString));
    }
});

test('a bare IP matches only itself', () => {
    const range = parseRange('1.2.3.4');
    assert.equal(range.contains('1.2.3.4'), true);
    assert.equal(range.contains('1.2.3.5'), false);
    const v6 = parseRange('2001:db8::1');
    assert.equal(v6.contains('2001:db8::1'), true);
    assert.equal(v6.contains('2001:0db8:0:0:0:0:0:1'), true);
    assert.equal(v6.contains('2001:db8::2'), false);
});

test('prefixes match whole blocks and ignore host bits in the range', () => {
    const range = parseRange('10.1.2.3/8');
    assert.equal(range.contains('10.255.255.255'), true);
    assert.equal(range.contains('11.0.0.0'), false);
    const v6 = parseRange('2001:db8:1::/48');
    assert.equal(v6.contains('2001:db8:1:ffff::1'), true);
    assert.equal(v6.contains('2001:db8:2::1'), false);
});

test('0.0.0.0/0 matches every IPv4 address and ::/0 every IPv6 address', () => {
    const all4 = parseRange('0.0.0.0/0');
    const all6 = parseRange('::/0');
    for (const ip of ['0.0.0.0', '8.8.8.8', '255.255.255.255']) {
        assert.equal(all4.contains(ip), true, ip);
        assert.equal(all6.contains(ip), false, ip);
    }
    for (const ip of ['::', '::1', '2001:db8::1', 'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff']) {
        assert.equal(all6.contains(ip), true, ip);
        assert.equal(all4.contains(ip), false, ip);
    }
});

test('a different address family is never inside a range, and nothing throws', () => {
    assert.equal(parseRange('10.0.0.0/8').contains('::ffff:10.0.0.1'), false);
    assert.equal(parseRange('::/0').contains('10.0.0.1'), false);
    assert.equal(parseRange('1.2.3.4').contains('not an ip'), false);
    assert.equal(parseRange('1.2.3.4').contains(''), false);
    assert.equal(parseRange('::/0').contains('fe80::1%eth0'), false);
});

test('ipv6Bucket64 gives one key per /64, however the address is written', () => {
    const key = ipv6Bucket64('2001:db8:1:2::1');
    assert.equal(key, '2001:db8:1:2::/64');
    assert.equal(ipv6Bucket64('2001:0DB8:0001:0002:ffff:ffff:ffff:ffff'), key);
    assert.equal(ipv6Bucket64('2001:db8:1:2:3:4:5:6'), key);
    assert.notEqual(ipv6Bucket64('2001:db8:1:3::1'), key);
    assert.equal(ipv6Bucket64('::'), '0:0:0:0::/64');
    assert.equal(ipv6Bucket64('::1'), '0:0:0:0::/64');
    assert.equal(ipv6Bucket64('1::'), '1:0:0:0::/64');
    assert.equal(ipv6Bucket64('1:2:3::'), '1:2:3:0::/64');
    assert.equal(ipv6Bucket64('1::5:6:7:8'), '1:0:0:0::/64');
    assert.equal(ipv6Bucket64('1:2:3:4::'), '1:2:3:4::/64');
});

test('ipv6Bucket64 handles embedded IPv4 and rejects non-IPv6 input', () => {
    assert.equal(ipv6Bucket64('::ffff:1.2.3.4'), '0:0:0:0::/64');
    assert.equal(ipv6Bucket64('64:ff9b::1.2.3.4'), '64:ff9b:0:0::/64');
    assert.equal(ipv6Bucket64('1:2:3:4:5:6:1.2.3.4'), '1:2:3:4::/64');
    assert.equal(ipv6Bucket64('1:2:3:4:0:0:255.255.255.255'), '1:2:3:4::/64');
    assert.equal(ipv6Bucket64('::1.2.3.4'), '0:0:0:0::/64');
    for (const bad of ['1.2.3.4', '', 'garbage', '1::2::3', 'fe80::1%eth0', '2001:db8::/64']) {
        assert.throws(() => ipv6Bucket64(bad), Error, bad);
    }
});

test('ipv6Prefix: the same key for every address of a /48, /56 or /64, however it is written', () => {
    assert.equal(ipv6Prefix('2001:db8:5:6ff::1', 56), '2001:db8:5:600::/56');
    assert.equal(ipv6Prefix('2001:0db8:0005:0600:0:0:0:9', 56), '2001:db8:5:600::/56');
    assert.equal(ipv6Prefix('2001:db8:5:6ff::1', 48), '2001:db8:5::/48');
    assert.equal(ipv6Prefix('2001:db8:5:6ff::1', 64), ipv6Bucket64('2001:db8:5:6ff::2'));
    assert.equal(ipv6Bucket64('2001:db8:5:6ff::1'), '2001:db8:5:6ff::/64');
});
