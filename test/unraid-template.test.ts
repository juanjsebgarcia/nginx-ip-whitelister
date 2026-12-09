import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseRange } from '../lib/cidr.ts';
import { readSettings } from '../lib/settings.ts';
import { parseInterval } from '../lib/time.ts';

// The Unraid template repeats names that are defined elsewhere (variables,
// paths, ports). These tests fail when one side changes without the other.

const root = new URL('../', import.meta.url);
const template = fs.readFileSync(new URL('unraid/nginx-pinhole.xml', root), 'utf8');
const readme = fs.readFileSync(new URL('README.md', root), 'utf8');
const configuration = fs.readFileSync(new URL('docs/configuration.md', root), 'utf8');
const exampleConfig = fs.readFileSync(new URL('pinhole.example.json', root), 'utf8');

interface Entry {
    attributes: Record<string, string>;
    // what Unraid passes when the user changes nothing: the element's text, or else Default
    value: string;
}

const unescape = (text: string): string =>
    text.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');

const entries: Entry[] = [...template.matchAll(/<Config ([^>]*?)(?:\/>|>([^<]*)<\/Config>)/g)].map((match) => {
    const attributes = Object.fromEntries(
        [...(match[1] ?? '').matchAll(/(\w+)="([^"]*)"/g)].map((pair) => [pair[1] ?? '', unescape(pair[2] ?? '')]),
    );
    const text = unescape(match[2] ?? '');
    // a Default such as "info|debug" is a list of choices, and the first one is the default
    const firstChoice = (attributes['Default'] ?? '').split('|')[0] ?? '';
    return { attributes, value: text === '' ? firstChoice : text };
});

const ofType = (type: string): Entry[] => entries.filter((entry) => entry.attributes['Type'] === type);
const variables = (): Record<string, string> =>
    Object.fromEntries(ofType('Variable').map((entry) => [entry.attributes['Target'] ?? '', entry.value]));

test('the template has entries, each with the attributes Unraid writes', () => {
    assert.ok(entries.length >= 10);
    for (const { attributes } of entries) {
        for (const name of [
            'Name',
            'Target',
            'Default',
            'Mode',
            'Description',
            'Type',
            'Display',
            'Required',
            'Mask',
        ]) {
            assert.ok(name in attributes, `${attributes['Name'] ?? '?'} has no ${name}`);
        }
        assert.ok(['Port', 'Path', 'Variable', 'Label', 'Device'].includes(attributes['Type'] ?? ''));
        assert.ok(['always', 'always-hide', 'advanced', 'advanced-hide'].includes(attributes['Display'] ?? ''));
        assert.ok(['true', 'false'].includes(attributes['Required'] ?? ''));
        assert.ok(['true', 'false'].includes(attributes['Mask'] ?? ''));
        // Community Applications treats text that looks like a tag as an attempt to inject markup
        assert.doesNotMatch(attributes['Description'] ?? '', /[<>]/);
    }
});

test('every variable of the template is documented in the table of variables', () => {
    // "Environment variables" in docs/configuration.md, up to the next heading
    const start = configuration.indexOf('\n### Environment variables\n');
    assert.ok(start >= 0, 'docs/configuration.md has no "Environment variables" section');
    const table = configuration.slice(start, configuration.indexOf('\n### ', start + 1));
    const names = Object.keys(variables());
    assert.ok(names.length >= 5);
    for (const name of names) {
        assert.ok(table.includes(`\n| \`${name}\` |`), `${name} is not in the table of variables`);
    }
    // and the README says where that table is
    assert.ok(readme.includes('](docs/configuration.md)'));
});

test('the README and the installation page give the command that fetches this template', () => {
    const installation = fs.readFileSync(new URL('docs/installation.md', root), 'utf8');
    const command =
        'wget -O /boot/config/plugins/dockerMan/templates-user/my-nginx-pinhole.xml \\\n' +
        '  https://raw.githubusercontent.com/juanjsebgarcia/nginx-pinhole/master/unraid/nginx-pinhole.xml\n';
    assert.ok(readme.includes(command));
    assert.ok(installation.includes(command));
});

test('secrets have no default and are masked', () => {
    for (const name of ['ADMIN_PASSWORD', 'ALERT_NTFY_TOKEN']) {
        const entry = ofType('Variable').find((candidate) => candidate.attributes['Target'] === name);
        assert.ok(entry, name);
        assert.equal(entry.attributes['Mask'], 'true');
        assert.equal(entry.value, '');
    }
});

test('the defaults of the template start the app, empty variables included', () => {
    // Unraid passes a variable that was left empty as an empty string, not as unset
    const env: Record<string, string> = { ...variables(), ADMIN_PASSWORD: 'a-long-enough-password' };
    const read: string[] = [];
    const settings = readSettings(
        env,
        (path) => {
            read.push(path);
            return exampleConfig;
        },
        parseInterval,
        parseRange,
    );
    assert.deepEqual(read, ['/config/pinhole.json']);
    assert.equal(settings.stateFile, env['STATE_FILE']);
    assert.equal(settings.alerts, null);
    assert.equal(settings.traffic, null);
    assert.equal(settings.proxyUpstream, 'http://nginx-pinhole:3000');
    assert.equal(settings.admin?.port, 3001);
});

test('the files of the template are inside the folders it mounts', () => {
    const modeOf = (target: string): string | undefined =>
        ofType('Path').find((entry) => entry.attributes['Target'] === target)?.attributes['Mode'];
    assert.equal(modeOf('/config'), 'ro');
    assert.equal(modeOf('/state'), 'rw');
    const env = variables();
    assert.match(env['CONFIG_FILE'] ?? '', /^\/config\/[^/]+$/);
    assert.match(env['STATE_FILE'] ?? '', /^\/state\/[^/]+$/);
});

test('only the admin port is published, and it is the one the app listens on', () => {
    const ports = ofType('Port');
    assert.equal(ports.length, 1);
    assert.equal(ports[0]?.attributes['Target'], variables()['ADMIN_PORT']);
    assert.match(template, /<WebUI>http:\/\/\[IP\]:\[PORT:3001\]\/<\/WebUI>/);
    // the name NPM uses to reach the container is the container's name
    assert.match(template, /<Name>nginx-pinhole<\/Name>/);
});
