# Invites

An invite is a link for a one-off guest: a TV in a holiday let, a friend's flat. A long-lived key is the wrong tool for that. You make the invite in the admin panel, from your phone if you like, and send the link or show its QR code. The first network that opens it gets access for the time you chose. The link is then bound to that network and is worthless if forwarded.

Invites need `CONFIG_FILE` and the [admin panel](admin-panel.md). They are not available in the header modes, or for a service without keys (which lets everyone in already).

<!-- screenshot: the "Invite created" page with the link and QR code -->

## Making one

On the **Invites** page, open the service and press **Create invite**; a service's own page has the same button in its Invites section. Give a label and choose:

| Setting | Choices | Default |
|---|---|---|
| Link works for | How long the link can be opened for the first time: 1h, 24h, 48h, 7d, or **Custom…** (5 minutes to 30 days) | 48h |
| Access lasts | How long access lasts once open, whatever the guest does: 4h, 24h, 3d, 7d, 14d, or **Custom…** (5 minutes to 90 days) | 24h |
| Idle timeout | The service's own, 1h, 12h, none, or **Custom…** (1 minute to 30 days, and no longer than the access lasts) | service default |

**Custom…** takes a whole number of minutes, hours or days. A custom time outside its limits is not accepted: the form comes back with what you entered and says what to change. Without scripts the number and unit fields are always shown under each choice, and count only when that choice says Custom.

The label follows the same rules as a key label: 1 to 64 printable characters. It is shown in the admin panel, logs and alerts.

The next page shows the link **once**, with a copy button. Pinhole keeps only a SHA-256 hash of the token, so the link cannot be shown again.

If you lose the link, or it went to the wrong person, press **New link** beside the invite. It asks first, then gives the same invite a fresh link and QR code, shown once like the first. The old link and QR code stop working at once: opening them is refused like a wrong key. The invite keeps its label, its times and its deadline for the first opening; a new link replaces the old one, it does not give more time. **New link** is offered only while the invite is pending: not once it has been opened, has expired or was revoked.

- With a [`publicUrl`](configuration.md#service-settings) on the service, the link is complete (`<publicUrl>/?<token>`, for example `https://media.example.com/?<token>`) and the page also shows a **QR code**. A guest's phone on the right network can scan it from your screen.
- Without a `publicUrl` the page shows `/?<token>` and you add the service's address in front. There is no QR code.
- Pinhole draws the QR code itself. No external service sees the link.
- The invite link must use HTTPS, like every pinhole link. It is the service's address with the token added, and over plain HTTP the token could be read on the way and used first by someone else.
- Send the link by a private channel. Whoever opens it first, from whatever network, gets the access.

## Opening one

- A visitor who opens a pending link is let in. The address is listed as `<label> (invite)`, with the invite's access duration and idle timeout.
- The invite is now bound to that address. The same address opening it again is simply already admitted.
- A **different** address opening it is refused, counted as a failed attempt, and raises the high-priority `invite_reuse` alert: the link was forwarded or intercepted.
- A link that was not opened in time, was revoked, or whose access has ended is refused like a key that does not exist. That includes access that ended early because the guest was idle too long or was kicked. The link is spent; make a new one.

What is and is not checked for an invite:

| Rule | Applies to invites |
|---|---|
| Country rules (`geoAllow`, `geoDeny`) | Yes. A refusal for the country does not use the invite up. |
| `ipExclude` | Yes |
| Lockout of guessing | Yes |
| One-time code (`totp`) | No. The invite is itself the one-time secret. |
| Key isolation | No. An invite is not a key. |

## Managing them

Each service lists its invites with the label, a status (Pending; In use, with the address that opened it; Ended, when access stopped early because the guest was idle too long or was kicked; Expired; Revoked), the creation time and a **Revoke** button.

- Revoking a redeemed invite also removes the address it admitted.
- Expired and revoked invites stay in the list for 7 days, and at most 500 of them are kept: beyond that the oldest are dropped first.
- A service can have at most 50 live invites (pending or in use).

## Alerts and persistence

With [alerts](alerts.md) on: `invite_created` (low), `invite_redeemed` (default) and `invite_reuse` (high). None contains the token. A new link for a pending invite sends no alert, since it hands out nothing more than the invite already did; it is in the activity feed and the log.

With [`STATE_FILE`](database.md) set, invites survive a restart together with the addresses they admitted. Without it they live in memory only, and the admin panel says so.
