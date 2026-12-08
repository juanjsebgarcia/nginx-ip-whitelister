import type { AppHandler } from '../lib/context.ts';
import type { CountryLookup } from '../lib/geo.ts';
import type { PolicyProvider } from '../lib/policy.ts';
import { observe } from '../lib/probes.ts';
import type { ProbeStore } from '../lib/probes.ts';
import type { Clock } from '../lib/time.ts';

// Writes down what the proxy sent, for the setup checker of the admin pages
// (lib/probes.ts). It runs before every check, so that a request the checks
// refuse (no X-Forwarded-For, an unknown site) is still seen, and it decides
// nothing: no path through here ends the response or lets anyone in.
//
// A request that carries a live probe token is then judged as a visit that
// presents nothing. The query is taken off the original URI for that, so the
// token reaches no later step: it cannot be counted as a wrong key (which
// would lock the owner out and raise an alert), matched against keys or
// invites, or logged. Any other request, one with an unknown or expired token
// included, goes on exactly as it came.
export const verifyProbe = (
    now: Clock,
    probes: ProbeStore,
    policyProvider: PolicyProvider,
    countryOf: CountryLookup,
): AppHandler => {
    const lookup = policyProvider.lookup;
    const deps = {
        now,
        countryOf,
        canonicalName: policyProvider.canonicalName,
        isKnownSite: lookup && ((site: string) => lookup(site) !== null),
    };
    return (req, res) => {
        const { logger, originalURI, url } = res.locals;
        let probe: ReturnType<ProbeStore['match']>;
        try {
            probe = probes.match(originalURI);
        } catch {
            // an original URI that cannot be read carries no probe
            probe = undefined;
        }
        if (probe) {
            res.locals.originalURI = originalURI.slice(0, originalURI.indexOf('?'));
            logger.addMeta('setup_check', probe.site);
        }
        try {
            const observation = observe(req, url.search.substring(1), deps);
            if (probe && probes.record(probe, observation)) {
                res.once('finish', () => {
                    observation.status = res.statusCode;
                });
            }
            if (observation.requestedSite !== null && observation.siteKnown) {
                probes.note(observation.requestedSite, observation, probe !== undefined);
            }
        } catch {
            // the checker is a convenience: a fault in it must not change the answer
        }
    };
};
