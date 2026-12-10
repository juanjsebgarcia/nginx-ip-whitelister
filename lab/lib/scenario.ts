// What a scenario file is, and how scenarios are run and reported.
//
// A scenario is one file in lab/walkthrough/ or lab/attacks/ whose default
// export is `scenario({ ... })`. It is run once for every proxy it names, and
// is made of steps. A step states something that must be true ("the outsider
// is refused") and throws when it is not. A step that is known to fail because
// of a product bug carries that bug's finding id: it is then reported as an
// expected failure and does not fail the run, and when the bug is fixed the
// step starts passing, which does fail the run until the id is taken off.
//
// Adding a feature to the lab is adding one file.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { kickAll } from './admin.ts';
import { DockerGone, KINDS, PROXIES, PROXY_NAMES, ensureDocker, serviceOf, type Proxy } from './stack.ts';

export type Outcome = 'pass' | 'fail' | 'xfail' | 'xpass' | 'skip';

export interface StepOptions {
    // the id of the known finding that makes this step fail today
    finding?: string;
    // the proxies the finding applies to, when not all of them
    findingOn?: readonly Proxy[];
}

export interface Tools {
    proxy: Proxy;
    // the proxy's name as people write it
    proxyName: string;
    // Runs one step; true when it passed.
    step: (name: string, body: () => Promise<void>, options?: StepOptions) => Promise<boolean>;
    // A line of evidence, printed under the step it is called in.
    note: (text: string) => void;
    // A step that cannot apply to this proxy, and why.
    skip: (name: string, why: string) => void;
}

export interface Scenario {
    id: string;
    title: string;
    // default: every proxy. 'once' is for what does not go through a proxy at all.
    proxies?: readonly Proxy[] | 'once';
    // run only when named on the command line (a long one, such as the soak test)
    optIn?: boolean;
    run: (t: Tools) => Promise<void>;
}

export const scenario = (definition: Scenario): Scenario => definition;

interface Result {
    scenario: string;
    step: string;
    proxy: Proxy | 'once';
    outcome: Outcome;
    finding?: string;
    detail?: string;
}

const LABELS: Readonly<Record<Outcome, string>> = {
    pass: 'PASS ',
    fail: 'FAIL ',
    xfail: 'XFAIL',
    xpass: 'XPASS',
    skip: 'SKIP ',
};

const say = (text: string): void => {
    console.log(text);
};

const runScenario = async (definition: Scenario, proxy: Proxy, once: boolean, results: Result[]): Promise<void> => {
    say(`\n== ${definition.id}: ${definition.title}${once ? '' : ` [${PROXY_NAMES[proxy]}]`} ==`);
    // the lab must never keep hammering a Docker daemon that has fallen over
    await ensureDocker();
    const record = (result: Omit<Result, 'scenario' | 'proxy'>): void => {
        results.push({ scenario: definition.id, proxy: once ? 'once' : proxy, ...result });
        const finding = result.finding === undefined ? '' : ` [${result.finding}]`;
        say(`  ${LABELS[result.outcome]}${finding} ${result.step}`);
        if (result.detail !== undefined) say(result.detail.replace(/^/gm, '          '));
    };
    let notes: string[] = [];
    const tools: Tools = {
        proxy,
        proxyName: PROXY_NAMES[proxy],
        note: (text) => {
            notes.push(text);
        },
        skip: (name, why) => {
            record({ step: name, outcome: 'skip', detail: why });
        },
        step: async (name, body, options = {}) => {
            notes = [];
            const finding =
                options.finding !== undefined && (options.findingOn ?? PROXIES).includes(proxy)
                    ? options.finding
                    : undefined;
            let failure: string | undefined;
            try {
                await body();
            } catch (error) {
                failure = error instanceof Error ? error.message : String(error);
            }
            const detail = [...notes, ...(failure === undefined ? [] : [failure])].join('\n');
            const outcome: Outcome =
                failure === undefined
                    ? finding === undefined
                        ? 'pass'
                        : 'xpass'
                    : finding === undefined
                      ? 'fail'
                      : 'xfail';
            record({
                step: name,
                outcome,
                ...(finding === undefined ? {} : { finding }),
                ...(detail === '' ? {} : { detail }),
            });
            return failure === undefined;
        },
    };
    // every scenario starts with nobody admitted on this proxy's services
    if (!once) for (const kind of KINDS) await kickAll(serviceOf(proxy, kind));
    try {
        await definition.run(tools);
    } catch (error) {
        record({
            step: 'the scenario itself',
            outcome: 'fail',
            detail: error instanceof Error ? (error.stack ?? error.message) : String(error),
        });
    }
};

export const loadScenarios = async (folder: string): Promise<Scenario[]> => {
    const files = fs
        .readdirSync(folder)
        .filter((file) => file.endsWith('.ts'))
        .sort();
    const loaded: Scenario[] = [];
    for (const file of files) {
        const module = (await import(pathToFileURL(path.join(folder, file)).href)) as { default: Scenario };
        loaded.push(module.default);
    }
    return loaded;
};

export interface RunOptions {
    // run only scenarios whose id contains one of these; none: every scenario but the opt-in ones
    only: string[];
    proxies: readonly Proxy[];
}

// Runs the scenarios, prints a table of every step against every proxy, and
// returns the exit code: 0 unless a step failed, or passed when it is recorded
// as a known finding.
export const runAll = async (scenarios: Scenario[], options: RunOptions): Promise<number> => {
    const chosen = scenarios.filter((candidate) =>
        options.only.length === 0 ? candidate.optIn !== true : options.only.some((word) => candidate.id.includes(word)),
    );
    if (chosen.length === 0) {
        say(`No scenario matches ${options.only.join(', ')}. There are: ${scenarios.map((s) => s.id).join(', ')}`);
        return 2;
    }
    const results: Result[] = [];
    const started = Date.now();
    let stoppedBy: string | undefined;
    try {
        for (const definition of chosen) {
            if (definition.proxies === 'once') {
                await runScenario(definition, 'npm', true, results);
                continue;
            }
            for (const proxy of (definition.proxies ?? PROXIES).filter((candidate) =>
                options.proxies.includes(candidate),
            )) {
                await runScenario(definition, proxy, false, results);
            }
        }
    } catch (error) {
        if (!(error instanceof DockerGone)) throw error;
        stoppedBy = error.message;
    }

    say('\n== Summary ==');
    const cell = (outcome: Outcome | undefined, finding: string | undefined): string =>
        (outcome === undefined ? '-' : LABELS[outcome].trim() + (finding === undefined ? '' : `[${finding}]`)).padEnd(
            12,
        );
    say(`  ${'npm'.padEnd(12)}${'nginx'.padEnd(12)}${'caddy'.padEnd(12)}step`);
    const seen = new Set<string>();
    for (const result of results) {
        const key = `${result.scenario}\n${result.step}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const same = results.filter((other) => other.scenario === result.scenario && other.step === result.step);
        if (result.proxy === 'once') {
            say(`  ${cell(result.outcome, result.finding)}${''.padEnd(24)}${result.scenario}: ${result.step}`);
            continue;
        }
        const columns = PROXIES.map((proxy) => {
            const found = same.find((other) => other.proxy === proxy);
            return cell(found?.outcome, found?.finding);
        }).join('');
        say(`  ${columns}${result.scenario}: ${result.step}`);
    }
    const count = (outcome: Outcome): number => results.filter((result) => result.outcome === outcome).length;
    say(
        `\n  ${count('pass')} passed, ${count('fail')} failed, ${count('xfail')} failed as expected (known findings), ${count('xpass')} passed unexpectedly, ${count('skip')} skipped`,
    );
    const findings = [...new Set(results.filter((r) => r.outcome === 'xfail').map((r) => r.finding ?? ''))].sort();
    if (findings.length > 0) say(`  Known findings reproduced: ${findings.join(', ')}`);
    if (count('xpass') > 0) {
        say('  A step recorded as a known finding now passes: if the bug is fixed, take the finding id off the step.');
    }
    say(`  Took ${Math.round((Date.now() - started) / 1000)} s.`);
    if (stoppedBy !== undefined) {
        say(`\n  STOPPED EARLY: ${stoppedBy}`);
        return 3;
    }
    return count('fail') + count('xpass') > 0 ? 1 : 0;
};

// What the scenarios use to say what must be true.
export const expect = (condition: boolean, message: string): void => {
    if (!condition) throw new Error(message);
};
