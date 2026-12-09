// The lab's command line, behind the npm scripts:
//
//   npm run lab:up                      build and start, print what to open
//   npm run lab:test [-- words]         the walk-through of the documentation
//   npm run lab:attack [-- words]       the attack campaign
//   npm run lab:down                    remove everything
//
// `words` choose scenarios by id ("u1", "smuggling"); `--proxy=npm,caddy`
// chooses proxies. The exit code of test and attack says whether every step
// did what is expected of it today (see lab/lib/scenario.ts).
import path from 'node:path';
import { down, isUp, up } from './lib/provision.ts';
import { loadScenarios, runAll } from './lib/scenario.ts';
import { LAB_DIR, PROXIES, ensureDocker, type Proxy } from './lib/stack.ts';

const [command, ...rest] = process.argv.slice(2);

const chosenProxies = (): readonly Proxy[] => {
    const option = rest.find((word) => word.startsWith('--proxy='));
    if (option === undefined) return PROXIES;
    const named = option.slice('--proxy='.length).split(',');
    const unknown = named.filter((name) => !(PROXIES as readonly string[]).includes(name));
    if (unknown.length > 0) throw new Error(`unknown proxy ${unknown.join(', ')}: there are ${PROXIES.join(', ')}`);
    return PROXIES.filter((proxy) => named.includes(proxy));
};

const scenarios = async (folder: string): Promise<number> => {
    if (!(await isUp())) {
        console.error('The lab is not running. Start it with: npm run lab:up');
        return 2;
    }
    return runAll(await loadScenarios(path.join(LAB_DIR, folder)), {
        only: rest.filter((word) => !word.startsWith('--')),
        proxies: chosenProxies(),
    });
};

let exitCode = 0;
try {
    // every command starts by making sure Docker answers, and stops if not
    if (['up', 'down', 'test', 'attack'].includes(command ?? '')) await ensureDocker();
    if (command === 'up') await up();
    else if (command === 'down') await down();
    else if (command === 'test') exitCode = await scenarios('walkthrough');
    else if (command === 'attack') exitCode = await scenarios('attacks');
    else {
        console.error('usage: node lab/run.ts up | test [words] | attack [words] | down   [--proxy=npm,nginx,caddy]');
        exitCode = 2;
    }
} catch (error) {
    console.error(error instanceof Error ? error.message : error);
    exitCode = 1;
}
process.exit(exitCode);
