import type { AppHandler } from '../lib/context.ts';
import { policyOf, whitelistOf } from '../lib/context.ts';
import { recordWrongSecret } from '../lib/guesses.ts';
import { inviteStatus } from '../lib/invites.ts';
import type { InviteStore } from '../lib/invites.ts';
import { DEFAULT_SLIDING_TIMEOUT } from '../lib/policy.ts';
import type { Throttle } from '../lib/throttle.ts';
import type { Clock } from '../lib/time.ts';

// Redeems an invite link (see "Invites" in the README). It runs after the
// whitelist check, so an address that is already let in never gets here, and
// before the TOTP and key checks, which it replaces: a guest has no TOTP app,
// and the invite is itself the one-time secret. Geo rules and exclusions have
// already been applied; key isolation does not apply, as an invite is not a key.
//
// Only a link that is still pending is redeemed. A link that has expired, was
// revoked, or whose access has ended is passed on, and the key check refuses
// it like any key that does not exist. A link opened from another address
// while its access lasts is refused here, and is the one case that raises the
// `invite_reuse` alert.
export const verifyInvite =
    (now: Clock, invites: InviteStore | undefined, guesses: Throttle): AppHandler =>
    (_req, res) => {
        if (!invites) return;
        const policy = policyOf(res);
        if (policy.accessKeys.length === 0) return;

        const { logger, forwardedIP, visitorKey, storeName, alerts } = res.locals;
        // invites exist only with a config file, where the whitelist name is the site's name
        const site = storeName;
        const invite = invites.findByToken(site, visitorKey);
        if (!invite) return;
        // whatever happens next, the token must not reach a log line
        logger.addScrubString(visitorKey);
        logger.addMeta('invite', invite.label, true);

        const nowMs = now();
        const whitelist = whitelistOf(res);
        const status = inviteStatus(invite, nowMs, res.locals.whitelistStore);

        if (status === 'pending') {
            const sliding =
                invite.idle === 'none'
                    ? undefined
                    : invite.idle === 'default'
                      ? (policy.slidingTimeout ?? DEFAULT_SLIDING_TIMEOUT)
                      : invite.idle;
            invite.redeemedAt = nowMs;
            invite.boundIp = forwardedIP;
            invite.accessEndsAt = nowMs + invite.accessMs;
            whitelist.set(forwardedIP, {
                createdAt: nowMs,
                lastModifiedAt: nowMs,
                keyHash: invite.tokenHash,
                keyHint: '(invite)',
                label: `${invite.label} (invite)`,
                countryCode: res.locals.ipCountryCode,
                fixedTimeout: invite.accessMs,
                ...(sliding === undefined ? {} : { slidingTimeout: sliding }),
                inviteId: invite.id,
            });
            logger.notice('Invite redeemed, IP added.');
            alerts.inviteRedeemed({
                site,
                label: invite.label,
                ip: forwardedIP,
                country: res.locals.ipCountryCode,
                accessEndsAt: invite.accessEndsAt,
            });
            res.statusCode = 200;
            res.end();
            return;
        }

        if (status === 'active' && invite.boundIp !== forwardedIP) {
            // someone else is holding a link that is bound to another network
            logger.warn(`Invite is bound to IP ${invite.boundIp ?? ''}. Rejected.`);
            recordWrongSecret(guesses, res);
            alerts.inviteReuse({
                site,
                label: invite.label,
                boundIp: invite.boundIp ?? '',
                ip: forwardedIP,
                country: res.locals.ipCountryCode,
            });
            res.statusCode = 403;
            res.end();
            return;
        }

        // expired, revoked, ended, or this very address after its access was
        // removed: not a way in. Say why in the log; the key check refuses it.
        logger.queue(`Invite is ${status}.`);
    };
