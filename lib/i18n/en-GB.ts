// British English: the source text of the admin pages. Every other language
// in this folder has exactly these keys (the type below and the tests see to
// that).
//
// How a message is written:
//   {name}          a value put in by the page: a number, a name, a time.
//   {b}...{/b}      strong text; {c}...{/c} a literal name shown as code.
//   {a}...{/a}      a link the page supplies.
//   {product}       the name of the product. No message spells the name out
//                   or hangs an ending on it, so that it can change (also to
//                   one of several words) without any message being touched.
//   { one, other }  a message that depends on {count}; each language gives the
//                   forms its own plural rules ask for (Intl.PluralRules).
// Names of settings (CONFIG_FILE), headers (X-Forwarded-For) and what is
// typed into a proxy stay as they are in every language.
//
// Glossary: service, visitor, key, invite, let in (to be on the whitelist),
// idle, lockout, live, proxy.

// The forms of a counted message. `other` is always there.
export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';
export type Plural = Partial<Record<PluralCategory, string>> & { other: string };

export const enGB = {
    // ---- the frame of every page ----
    'nav.label': 'Main',
    'nav.overview': 'Overview',
    'nav.sites': 'Services',
    'nav.keys': 'Keys',
    'nav.invites': 'Invites',
    'nav.setup': 'Setup',
    'nav.activity': 'Activity',
    'nav.status': 'Status',
    'frame.skip': 'Skip to the content',
    'theme.label': 'Theme',
    'theme.current': 'Theme: {name}',
    'theme.auto': 'Automatic (follow the device)',
    'theme.light': 'Light',
    'theme.dark': 'Dark',
    'theme.contrast': 'High contrast',
    'theme.rain': 'Digital rain',
    'theme.hackerman': 'Hackerman',
    'theme.router': 'Router, 2004',
    'theme.console': 'Console grey',
    'theme.teletext': 'Teletext',
    'language.label': 'Language',
    'language.current': 'Language: {name}',
    'language.current.auto': 'Language: Automatic ({name})',
    'language.auto': 'Automatic',
    // the padlock of the header: never "secure", only what the checklist found
    'lock.attention': {
        one: 'Security checklist: {count} item needs attention',
        other: 'Security checklist: {count} items need attention',
    },
    'lock.ok': 'Security checklist: no known problems',
    'toolbar.label': 'Refresh',
    'toolbar.updated': 'Updated {time}',
    'toolbar.refresh': 'Refresh',
    'toolbar.live': 'Live',
    'toolbar.noNew': 'Nothing new since this page loaded',
    'toolbar.new': 'New activity: this page has just been updated',
    'toolbar.newClick': 'New activity since this page loaded: click to refresh',

    // ---- words used in many places ----
    'common.unknown': 'unknown',
    'common.none': 'none',
    'common.on': 'on',
    'common.off': 'off',
    'common.idleTimeout': 'Idle timeout',
    'common.copy': 'Copy',
    // "Service blog": the title of a service's page, and a heading with a link
    'common.siteNamed': 'Service {name}',
    'common.siteQuoted': 'Service "{name}"',
    'col.site': 'Service',
    'col.visitor': 'Visitor',
    'col.keys': 'Keys',
    'col.key': 'Key',
    'col.ip': 'IP',
    'col.who': 'Who',
    'col.country': 'Country',
    'col.signedIn': 'Signed in',
    'col.timeLeft': 'Time left',
    'col.idleLeft': 'Idle left',
    'col.lastSeen': 'Last seen',
    'col.requests': 'Requests',
    'col.data': 'Data',
    'col.actions': 'Actions',
    'col.activeIps': 'Active IPs',
    'col.colour': 'Colour',
    'col.expiry': 'Expiry',
    'col.lastUsed': 'Last used',
    'col.label': 'Label',
    'col.status': 'Status',
    'col.created': 'Created',
    'col.lastProxyRequest': 'Last request from the proxy',
    'col.lastTraffic': 'Last traffic message from the proxy',
    // the two directions of data: to the visitors, and from them
    'data.down': 'down',
    'data.up': 'up',

    // ---- times ----
    'time.justNow': 'just now',
    'time.ago': '{time} ago',
    'time.under1s': 'under 1s',
    'time.expired': 'expired',
    // a length of time that is nothing at all
    'time.none': 'no time',

    // ---- labels the pages make up for keys and invites ----
    'label.hidden': '(hidden)',
    'label.none': '(no label)',
    'label.keyN': 'key #{n}',
    'label.invite': '{label} (invite)',
    'label.inviteHint': '(invite)',

    // ---- what the script says ----
    'js.confirm': 'Are you sure?',
    'js.copied': 'Copied',
    'js.copyManual': 'Press Ctrl+C or long-press to copy',
    // the Hackerman theme says this when somebody logs in
    'js.imIn': "I'm in.",
    // the first lamp of the "Router, 2004" theme
    'js.power': 'Power',

    // ---- charts ----
    'chart.requests24h': 'Requests, last 24 hours',
    'chart.data24h': 'Data, last 24 hours',
    'chart.dataDown24h': 'Data down, last 24 hours',
    'chart.dataUp24h': 'Data up, last 24 hours',
    // read out for a chart; {total} and {peak} are one of the three messages after it
    'chart.summary': 'Last 24 hours: {total} in total, busiest quarter hour {peak}',
    'chart.requests': { one: '{count} request', other: '{count} requests' },
    'chart.sent': '{amount} sent to visitors',
    'chart.received': '{amount} received from visitors',

    // ---- overview ----
    'overview.empty': 'No service has been used yet. Services appear here as soon as a visitor reaches one.',
    // "3 visitors are let in across 2 services.": {visitors} and {sites} are the two messages after it
    'overview.lead': '{visitors} let in across {sites}.',
    'overview.lead.visitors': { one: '{count} visitor is', other: '{count} visitors are' },
    'overview.lead.sites': { one: '{count} service', other: '{count} services' },
    'stat.visitorsNow': 'Visitors now',
    'stat.dataToday': 'Data today',
    'stat.requestsToday': 'Requests today',
    'stat.pendingInvites': 'Pending invites',
    'stat.latestLogin': 'Latest login',
    'stat.notAvailable': 'not available',
    'stat.noneYet': 'none yet',

    // ---- the network map ----
    'map.title': 'Network map',
    'map.empty':
        'Nobody is let in right now. When someone logs in, they are drawn here with a line to each service they can reach.',
    // the heading over the middle of the map; {total} is how many visitors
    'map.head.through': 'let in through {product} · {total} now',
    'map.head.via': 'via {product}',
    'map.noVisitors': 'no visitors',
    'map.visitors': { one: '{count} visitor', other: '{count} visitors' },
    'map.idle': 'idle',
    // "idle 12m": idle, and for how long
    'map.idleFor': 'idle {time}',
    'map.ending': 'ending',
    'map.left': '{time} left',
    'map.seen': 'seen {when}',
    'map.state.ending': 'Ending soon',
    'map.state.idle': 'Idle',
    'map.state.active': 'Active',
    // under a circle that stands for several visitors
    'map.group.idle': { one: '{count} idle', other: '{count} idle' },
    'map.group.more': { one: '{count} more', other: '{count} more' },
    'map.group.show': 'show them',
    'map.group.seeSites': 'see Services',
    'map.group.idleVisitors': { one: '{count} idle visitor', other: '{count} idle visitors' },
    'map.group.moreVisitors': { one: '{count} more visitor', other: '{count} more visitors' },
    'map.group.idleTitle': {
        one: '{count} idle visitor: show them on the map',
        other: '{count} idle visitors: show them on the map',
    },
    'map.group.moreTitle': {
        one: '{count} more visitor, listed on the pages of the services',
        other: '{count} more visitors, listed on the pages of the services',
    },
    'map.group.notDrawn': 'Not drawn',
    'map.group.selectHint': 'Select it to show them on the map.',
    'map.group.fullHint': 'The map is full; they are listed on the pages of their services.',
    // read out for a service and for a visitor; {line} is how it is doing ("2 visitors", "seen 5m ago")
    'map.siteTitle': 'Service {name}, {line}',
    'map.visitorTitle': '{label}, {ip}, let in to {sites}, {line}',
    'map.card.lately': 'Lately',
    'map.card.down': 'Down',
    'map.card.up': 'Up',
    'map.card.seenFrom': 'Seen from',
    'map.card.toVisitors': 'To visitors',
    'map.card.fromVisitors': 'From visitors',
    'map.card.quiet': 'Quiet',
    'map.card.nobody': 'Nobody is let in to this service right now.',
    'map.card.andMore': { one: 'and {count} more', other: 'and {count} more' },
    'device.tv': 'television',
    'device.phone': 'phone',
    'device.tablet': 'tablet',
    'device.computer': 'computer',
    'device.app': 'app',
    'map.legend': 'Each line is one visitor let in to one service.',
    'map.legend.traffic':
        'A wider line is carrying more data, the dots drift the way most of it is going, and a dashed line is idle.',
    'map.legend.fold': '{a}Fold the idle visitors away{/a}.',
    'map.legend.hiddenSites': {
        one: '{count} more service did not fit on the map; all are on the Services page.',
        other: '{count} more services did not fit on the map; all are on the Services page.',
    },
    'map.words.title': 'Services and the visitors let in to each',
    // one visitor, in words: {left} is a length of time, {seen} is "5m ago" or "just now"
    'map.words.visitor': '{who}, {ip}, {left} left, last seen {seen}',

    // ---- services ----
    'sites.empty': 'No service has been used yet.',
    'crumbs.label': 'Breadcrumb',
    'site.rulesPerRequest': 'The policy of this service comes with each request, so its rules are not shown here.',
    // {fixed} and {idle} are lengths of time ("2h", "5m"); {keys} is the message after it
    'site.rules': 'Entries last {fixed} at most and end after {idle} without a request; {keys}.',
    'site.rules.keys': { one: '{count} key', other: '{count} keys' },
    'site.activity24h': 'Activity, last 24 hours',
    'site.chartsNote': 'Charts are kept in memory and start again when {product} restarts.',
    'site.visitors': 'Visitors',
    'site.nobody': 'Nobody is let in right now.',
    'site.you': 'you',
    'site.kick': 'Kick',
    'site.kickIp': 'Kick {ip}',
    'site.kickEveryone': 'Kick everyone',
    'site.confirmKick': 'Kick out {ip}? It has to log in again.',
    'site.confirmKickAll': 'Clear this whole service? Everybody has to log in again.',
    'site.keyExpired': 'key expired',
    'site.keyEndsIn': 'key ends in {time}',
    'site.notSinceStart': 'not since start',
    'bykey.title': 'By key',
    // {down} and {up} are small arrows in front of the words
    'bykey.basisBoth':
        'Since {product} started, by data. For each key the upper bar, {down}down, is what was sent to its visitors, and the paler lower bar, {up}up, what they sent; both are on the same scale.',
    'bykey.basisData': 'Since {product} started, by data sent.',
    'bykey.basisRequests': 'Since {product} started, by requests allowed.',
    'bykey.empty': 'Nothing counted yet.',
    'bykey.unattributed': '(unattributed)',
    'notFound.title': 'Not found',
    'notFound.site': 'There is no such service.',
    'notFound.visitor': 'That address is not on the list any more: it was kicked, or its access ended.',
    'notFound.backSites': 'Back to the services',
    'notFound.backSite': 'Back to the service',

    // ---- one visitor ----
    'visitor.title': 'Visitor {ip}',
    'visitor.details': 'Details',
    'visitor.copyIp': 'Copy IP',
    'visitor.letInBy': 'Let in by',
    'visitor.viaInvite': 'an invite, {b}{label}{/b}',
    'visitor.viaKeyHint': 'a key ({hint})',
    'visitor.viaKey': 'key {b}{label}{/b}',
    // {when} is a date and time, {time} a length of time
    'visitor.signedInAgo': '{when} ({time} ago)',
    'visitor.accessEnds': 'Access ends',
    'visitor.accessEndsIn': '{when}, in {time}',
    'visitor.idleNone': 'none: only the time above ends it',
    'visitor.idleEnds': 'ends in {time} without a request',
    'visitor.itsKey': 'Its key',
    'visitor.events': 'Latest events',
    'visitor.noEvents': 'Nothing has been recorded for this address.',
    'visitor.eventsNote':
        'Events are kept in memory only; the oldest are dropped, and all are lost when {product} restarts.',

    // ---- the activity feed ----
    'activity.note': {
        one: 'The latest {count} security event, newest first: logins, logouts, kicks, invites, wrong keys and admin sign-in failures. They are kept in memory only: the list holds at most 500 and starts empty when {product} restarts.',
        other: 'The latest {count} security events, newest first: logins, logouts, kicks, invites, wrong keys and admin sign-in failures. They are kept in memory only: the list holds at most 500 and starts empty when {product} restarts.',
    },
    'activity.empty': 'Nothing has happened since {product} started.',
    'severity.info': 'Info',
    'severity.notice': 'Notice',
    'severity.warning': 'Warning',
    'severity.alert': 'Alert',
    // {label} is the label of a key or an invite; {ip} may end with a country, "203.0.113.7 (GB)"
    'event.login': '{b}{label}{/b} logged in on {site} from {ip}',
    'event.aKey': 'A key',
    'event.logout': '{label} logged out of {site}',
    'event.aVisitor': 'A visitor',
    'event.kick': '{ip} was kicked out of {site} from the admin pages',
    'event.anAddress': 'An address',
    'event.kickAll': 'Everyone was kicked out of {site} from the admin pages',
    'event.inviteCreated': 'Invite {b}{label}{/b} was created on {site}',
    'event.inviteRedeemed': 'Invite {b}{label}{/b} was opened on {site} from {ip}',
    'event.inviteReuse': 'Invite {b}{label}{/b} on {site} was opened from another network, {ip}, and refused',
    'event.inviteRevoked': 'Invite {b}{label}{/b} on {site} was revoked',
    'event.inviteRelinked': 'A new link was issued for invite {b}{label}{/b} on {site}',
    'event.failedAttempt': 'A wrong key or code was tried on {site} from {ip}',
    'event.adminLoginFailed': 'A wrong admin password was tried from {ip}',
    'event.lockout': '{ip} made too many wrong guesses on {site} and is locked out of logging in for a while',
    'event.adminLockout': '{ip} gave too many wrong admin passwords: further wrong ones are answered slowly',
    'event.testAlertOk': 'Test alert sent to {host}: OK',
    'event.testAlertFailed': 'Test alert sent to {host}: failed',
    // after an event that happened several times in a row; {count} is 2 or more
    'event.times': { one: '({count} time)', other: '({count} times)' },

    // ---- keys ----
    'keys.note':
        'Keys are shown by label, never in full. Totals count since {product} started. A key without a label is shown as "key #N" with its first and last characters.',
    'keys.empty':
        'No keys are known. They are listed when the policy comes from a config file (CONFIG_FILE) and a service has keys.',
    'keys.neverExpires': 'Never expires',
    'keys.expired': 'Expired',
    'keys.expiresSoon': 'Expires soon',
    'keys.valid': 'Valid',
    // after the badges above; {when} is a date (the time of day goes on a line under it)
    'keys.since': 'since {when}',
    'keys.until': 'until {when}',

    // ---- invites ----
    'invites.unavailable': 'Invites are not available: they need the policy in a config file (CONFIG_FILE).',
    'invites.memoryOnly':
        'Invites are kept in memory only and will be lost when {product} restarts. Set STATE_FILE to keep them.',
    'invites.noKeys': 'This service has no keys, so it lets everyone in and has no use for invites.',
    'invites.placeholder': 'Who is it for?',
    'invites.linkWorksFor': 'Link works for',
    'invites.accessLasts': 'Access lasts',
    'invites.create': 'Create invite',
    // the title of the form that makes one, and what the button is called for a screen reader
    'invites.new.title': 'Create an invite for service "{site}"',
    'invites.hint': 'After you create an invite, its link and a QR code are shown once.',
    'invites.hintPublicUrl': 'Set {c}publicUrl{/c} for this service in the config file to get a full link and QR code.',
    'invites.hours': { one: '{count} hour', other: '{count} hours' },
    'invites.days': { one: '{count} day', other: '{count} days' },
    'invites.newLink': 'New link',
    'invites.newLink.title': 'New link for invite "{label}"',
    'invites.newLink.warning':
        'Creating a new link replaces the existing one: the link and QR code you already shared will stop working.',
    'invites.newLink.facts':
        'For "{label}" on service "{site}". The new link can be opened for the first time until {until}, as the old one could. Access lasts {duration}; idle timeout: {idle}.',
    'invites.newLink.confirm': 'Create new link',
    'invites.relinked.title': 'New link created',
    'invites.error.notPending':
        'A new link can only be made for an invite that is still pending: not opened, not expired and not revoked.',
    'invites.minutes': { one: '{count} minute', other: '{count} minutes' },
    'invites.custom': 'Custom…',
    'invites.customHint': 'used when Custom is chosen',
    'invites.customAmount': '{field}: custom amount',
    'invites.customUnit': '{field}: unit',
    'invites.unit.minutes': 'minutes',
    'invites.unit.hours': 'hours',
    'invites.unit.days': 'days',
    'invites.error.customWhole': '{field}: enter the custom time as a whole number, without decimals.',
    'invites.error.customRange': '{field}: a custom time must be between {min} and {max}.',
    'invites.error.idleLonger': 'The idle timeout ({idle}) cannot be longer than the access lasts ({access}).',
    'invites.idleDefault': 'service default',
    'invites.idleNone': 'none (only the access duration ends it)',
    'invites.none': 'No invites.',
    'invites.badge.pending': 'Pending',
    'invites.badge.active': 'In use',
    'invites.badge.ended': 'Ended',
    'invites.badge.revoked': 'Revoked',
    'invites.badge.expired': 'Expired',
    // after the badges above; {time}, {at} and {ends} are dates with times, {ip} an address
    'invites.pendingUntil': 'pending until {time}',
    'invites.redeemedActive': 'redeemed by {ip} at {at}, access ends {ends}',
    'invites.redeemedEnded': 'redeemed by {ip} at {at}, access ended early (idle or removed)',
    'invites.revokedAt': 'revoked at {time}',
    'invites.expiredUnused': 'expired at {time}, never used',
    'invites.redeemedExpired': 'redeemed by {ip} at {at}, expired at {ends}',
    'invites.revoke': 'Revoke',
    'invites.revokeTitle': 'make this link stop working',
    'invites.confirmRevoke': 'Revoke this invite? Its link stops working, and its IP is removed if it was used.',
    'invites.back': 'Back to the invites',
    'invites.error.method': 'Invite request with method {method}.',
    'invites.error.unavailable': 'Invites need the policy in a config file (CONFIG_FILE) and are unavailable here.',
    'invites.error.body': 'The request body is missing or too large.',
    'invites.error.token': 'Invite request with a missing or wrong token.',
    'invites.error.noKeys': 'Invites can only be made for a service that has keys.',
    'invites.error.labelRequired': 'The label is required.',
    // {max} is 64
    'invites.error.labelLong': 'The label is longer than {max} characters.',
    'invites.error.labelControl': 'The label contains a control or invisible character.',
    'invites.error.times': 'Choose one of the offered times.',
    // {max} is 50
    'invites.error.limit':
        'Service "{site}" already has {max} live invites (pending or in use), which is the limit. Revoke one first.',
    'invites.error.noSuch': 'No such invite.',
    'invites.error.notLive': 'That invite is no longer live, so there is nothing to revoke.',
    'invites.created.title': 'Invite created',
    // {until} is a date and time; {duration} is "4 hours" or "3 days" as in the form
    'invites.created.body':
        'For "{label}" on service "{site}". The link can be opened for the first time until {until}. Once it has been opened, it works only from that network, for {duration}.',
    'invites.created.once':
        '{b}This link is shown only once.{/b} {product} does not keep the token, so it cannot show it again.',
    'invites.created.qrLabel': 'QR code of the invite link',
    'invites.created.qrCaption':
        "Scan this with the guest's device to open the link there. The first network that opens it is the one that gets access.",
    // {max} is 213
    'invites.created.qrRefused':
        'No QR code is shown: the link is longer than the {max} bytes that {product} can put in one. Copy the link instead.',
    'invites.created.noPublicUrl':
        'This service has no {c}publicUrl{/c} setting, so only the end of the link is shown, without a QR code: add it to the address of the service, for example {c}https://your.domain{/c} followed by the text above.',

    // ---- the Setup page, and what a service's page says of it ----
    'setup.title': 'Proxy setup',
    'setup.pointer':
        'The text to paste into the proxy and the "Check setup" button for this service are on the {a}Setup page{/a}.',
    'setup.intro':
        'For each service: the text to paste into the reverse proxy, and a "Check setup" button that proves whether the proxy is wired correctly. The snippets hold no key, code or password: only the service\'s name, {product}\'s address, ports and timeouts.',
    'setup.once.title': 'Mandatory global traffic setup',
    'setup.global.off':
        'Traffic accounting is off ({c}TRAFFIC_SYSLOG_PORT{/c} is not set), so the proxy needs no global setup: only the text of each service below.',
    'setup.global.lead':
        'Traffic accounting needs one line for the whole of Nginx Proxy Manager, not per proxy host. Without it the proxy hosts below are refused, because the format name is unknown.',
    'setup.global.step.file':
        'Put this line in the file {file} (inside the {c}/data{/c} volume; create the file if it is not there):',
    'setup.global.step.restart': 'Restart Nginx Proxy Manager.',
    'setup.global.working': 'Traffic messages are arriving. Accepted since {product} started: {accepted}.',
    'setup.global.notSeen': 'Not seen yet',
    'setup.global.notSeenDetail':
        'No traffic message has arrived since {product} started. Check that the line below is in place and Nginx Proxy Manager was restarted, that each proxy host has its text from this page, and that the proxy can reach {address} over UDP. Then open a service through the proxy.',
    'setup.global.ignored':
        'Messages that arrived but were ignored: {ignored}. Their sender is not allowed, or they are not log lines of nginx; see {a}Traffic accounting on the Status page{/a}.',
    // {file} is the path of a file
    'setup.once.nginx':
        'Plain nginx needs the same line in its {c}http{/c} block; each service\'s "Plain nginx" text below includes it.',
    'setup.never': 'Never',
    'setup.sinceStart': 'since {product} started',
    'setup.lookedRight': 'Looked right',
    'setup.lookedWrong': 'Looked wrong',
    'setup.state.proxyOk': 'Proxy asks',
    'setup.state.proxyNever': 'Proxy has not asked',
    'setup.state.proxyWrong': 'Proxy request looks wrong',
    'setup.state.traffic': 'Traffic arrives',
    'setup.state.noTraffic': 'No traffic yet',
    'setup.check': 'Check setup',
    'setup.checkAgain': 'Check again',
    // what the two buttons above are called for a screen reader
    'setup.checkFor': 'Check setup for service {site}',
    'setup.checkAgainFor': 'Check again for service {site}',
    // {minutes} is 10
    'setup.checkNote':
        'Proves that the reverse proxy asks {product} about this service and sends what {product} needs. It makes a link that works once, for {minutes} minutes; opening it lets nobody in.',
    'setup.started': 'Check started at {time}.',
    'setup.open':
        'Open this link {b}on a phone that is using mobile data, with Wi-Fi off{/b}, so that the request comes from outside your home network:',
    'setup.noPublicUrl':
        'This service has no {c}publicUrl{/c} setting, so only the end of the link is shown: put the address of the service in front of it, for example {c}https://your.domain{/c} followed by the text above.',
    'setup.expect':
        'The phone will most likely show an error page ("403 Forbidden"). That is expected: the link lets nobody in, it only lets {product} see what the proxy sends. It is recorded once, works until {time} and is kept in memory only. Afterwards press Refresh at the top of this page (or switch Live on).',
    'setup.badge.pass': 'OK',
    'setup.badge.warn': 'Warning',
    'setup.badge.fail': 'Problem',
    'setup.badge.info': 'Note',
    'setup.badge.wait': 'Waiting',
    'setup.verdict.pass': 'All checks passed: the proxy sends {product} what it needs for this service.',
    'setup.verdict.warn': {
        one: 'The proxy reaches {product}, with {count} warning: see below.',
        other: 'The proxy reaches {product}, with {count} warnings: see below.',
    },
    'setup.verdict.fail': { one: '{count} problem found.', other: '{count} problems found.' },
    'setup.verdict.alsoWarn': { one: 'Also {count} warning.', other: 'Also {count} warnings.' },
    'setup.verdict.below': 'Each one says below what to change.',
    'setup.paste': 'What to paste into the proxy',
    // {address} is a host and port
    'setup.upstreamExplicit': "{product}'s address in these snippets, {address}, comes from {c}PROXY_UPSTREAM{/c}.",
    'setup.upstream.lead':
        'These snippets reach {product} at {address}. {product} cannot know how your proxy reaches it, so check this:',
    'setup.upstream.host':
        "{host} is the name of {product}'s container on the Docker network it shares with the proxy ({hostname} in the example compose file).",
    'setup.upstream.port': '{port} is {c}PORT{/c}.',
    'setup.upstream.change':
        'If the proxy reaches it by another name or address, change it in the text you paste, or set {c}PROXY_UPSTREAM{/c} (for example {example}) and these snippets will use it.',
    // {address}, {host}, {hostname} and {example} are shown as code; {port} is a port number
    'setup.headerMode':
        'This {product} takes its policy from request headers, so the proxy also needs its {c}proxy_set_header x-nipw-...{/c} lines inside the same {c}location = /__auth{/c} block. They hold your keys, so they are never shown here.',
    // "Advanced" and "Custom Nginx Configuration" are what Nginx Proxy Manager calls them: keep them in English
    'setup.npm.intro':
        'Edit the proxy host, open its {b}Advanced{/b} tab and paste this into "Custom Nginx Configuration":',
    'setup.npm.alsoOnce':
        'It also needs the one line for the whole of Nginx Proxy Manager, {a}at the top of this page{/a}.',
    'setup.nginx.summary': 'Plain nginx',
    'setup.nginx.intro':
        'For nginx without Nginx Proxy Manager. It needs the {c}auth_request{/c} module (check {c}nginx -V{/c}). The comments say which block each part belongs in.',
    'setup.caddy.summary': 'Caddy (untested)',
    'setup.caddy.intro': "Adapted from the original project's example and not yet tested against this version.",
    'setup.caddy.traffic': 'Traffic accounting reads the access log of nginx only, so there is nothing for it here.',
    // {max} is 20, {minutes} is 10
    'setup.tooMany':
        '{max} checks are waiting already, which is the limit. Wait for one to finish (they end after {minutes} minutes) and try again.',

    // ---- what the setup checker found ----
    'probe.reached.title': 'The request reached {product}',
    // {browser} is "Chrome on Android" and the like
    'probe.reached.detail': 'At {time}, from {browser}.',
    'probe.browser.on': '{browser} on {system}',
    'probe.browser.unknown': 'unknown (no User-Agent)',
    'probe.browser.other': 'another client',
    'probe.waiting.title': 'Waiting for the link to be opened',
    'probe.waiting.detail': 'Nothing has arrived yet. The link works until {time}.',
    'probe.expired.title': 'No request with the link reached {product}',
    'probe.expired.detail':
        'The link was not opened in time, or the proxy never asked {product} about it. Check that the snippet is saved on the proxy host that serves this service, that the host is switched on, and that the address after proxy_pass is one the proxy can reach {product} at (its error log says "host not found" or "connect() failed" when it is not). Then run the check again.',
    'probe.uri.ok.title': 'X-Original-URI arrived',
    'probe.uri.ok.detail': '{product} saw the address the visitor asked for, which is where it looks for a key.',
    'probe.uri.missing.title': 'No X-Original-URI',
    'probe.uri.missing.detail': 'A request for this service reached {product} at {time} without X-Original-URI.',
    'probe.uri.fix':
        'Add "proxy_set_header X-Original-URI $request_uri;" inside the "location = /__auth" block. Without it {product} cannot see the address the visitor asked for, so it can see neither this link nor any key.',
    'probe.other.title': 'The proxy does ask {product} about this service',
    'probe.other.detail': {
        one: '{count} request for this service has reached {product} since the check started, none with the link. If the link has been opened, X-Original-URI is not carrying the whole address: it must be $request_uri (not $uri, which leaves out everything after the "?").',
        other: '{count} requests for this service have reached {product} since the check started, none with the link. If the link has been opened, X-Original-URI is not carrying the whole address: it must be $request_uri (not $uri, which leaves out everything after the "?").',
    },
    'probe.site.ok.title': 'The proxy asked for this service',
    'probe.site.other.title': 'The proxy asked for another service',
    // {asked} is what the proxy asked for, such as /verify?blog; {site} and {other} are names of services
    'probe.site.other.impossible':
        'Request reached {product} as {asked}, which is not a possible service name (letters and digits only), but this is the {site} service.',
    'probe.site.other.known':
        'Request reached {product} as {asked}, which is the {other} service, but this is the {site} service.',
    'probe.site.other.unknown':
        'Request reached {product} as {asked}, which is not a service {product} knows, but this is the {site} service.',
    'probe.site.other.fix':
        "Change the end of the proxy_pass line to {fix}. As it is, this proxy host shares the other service's keys and whitelist, or is refused.",
    'probe.forwarded.missing.title': 'No X-Forwarded-For',
    'probe.forwarded.missing.detail':
        'The proxy did not say who the visitor is, so {product} refuses every request. Add "proxy_set_header X-Forwarded-For $realip_remote_addr;" inside the "location = /__auth" block.',
    // {count} is 2 or more
    'probe.forwarded.many.title': {
        one: 'X-Forwarded-For held {count} address',
        other: 'X-Forwarded-For held {count} addresses',
    },
    'probe.forwarded.many.detail':
        'It was "{shown}". {product} needs exactly one address and refuses a list. Use "proxy_set_header X-Forwarded-For $realip_remote_addr;", not $proxy_add_x_forwarded_for, which adds to whatever the visitor sent.',
    'probe.forwarded.invalid.title': 'X-Forwarded-For was not an IP address',
    'probe.forwarded.invalid.detail': 'It was "{shown}". Use "proxy_set_header X-Forwarded-For $realip_remote_addr;".',
    'probe.forwarded.one.title': 'X-Forwarded-For was one valid address',
    'probe.address.proxy.title': 'The address was the proxy itself, not a visitor',
    'probe.address.proxy.detail':
        'X-Forwarded-For was {ip}, which is your proxy\'s own address: use "proxy_set_header X-Forwarded-For $realip_remote_addr;". If it already says that, the link was opened from the machine the proxy runs on: open it from a phone on mobile data instead.',
    'probe.address.private.title': 'The address was a private one',
    'probe.address.private.detail':
        "X-Forwarded-For was {ip}, which is not an address on the internet. If the link was opened from the home network, run the check again from a phone on mobile data (Wi-Fi off). If it was opened from outside, something in front of the proxy (a router that rewrites addresses, Docker's port forwarding, another proxy or a CDN) hides the visitors: they would all share this one address, and one login would let all of them in. Make the proxy see the real address first (nginx: the real_ip module).",
    'probe.address.public.title': 'The address was a public one',
    // {ip} ends with a country in brackets, "203.0.113.7 (GB)", or with the message after it
    'probe.address.public.detail': "{ip}. It should be the phone's address, not your home's.",
    'probe.address.countryUnknown': 'country unknown',
    // {peer} is the address of the connection, {claimed} the one real_ip makes of it
    'probe.realip.title': "real_ip changes the visitor's address",
    'probe.realip.detail':
        'The connection came from {peer}, and nginx\'s real_ip settings turn that into {claimed}, an address taken from a request header. {product} admits by the connection\'s address, so nobody can choose theirs with that header. If the proxy is behind a CDN, every visitor arrives from the CDN and shares its addresses: set up real_ip for that CDN alone, as "Behind a CDN" in the proxy setup documentation describes. Otherwise nothing needs changing.',
    'probe.headers.needed.title': 'Policy headers arrived',
    'probe.headers.needed.detail': {
        one: '{count} x-nipw-* header came with the request, as this mode needs. {product} cannot tell from here whether the proxy or the visitor set it.',
        other: '{count} x-nipw-* headers came with the request, as this mode needs. {product} cannot tell from here whether the proxy or the visitor set them.',
    },
    'probe.headers.missing.title': 'No policy headers arrived',
    'probe.headers.missing.detail':
        '{product} takes the policy from x-nipw-* headers here and none came with the request, so it is refused. Add the proxy_set_header lines for them inside the "location = /__auth" block.',
    'probe.headers.none.title': 'No x-nipw-* headers arrived',
    'probe.headers.none.detail': 'The policy comes from the config file, so none are needed.',
    'probe.headers.extra.title': 'x-nipw-* headers arrived',
    'probe.headers.extra.detail': {
        one: '{count} x-nipw-* header came with the request. The policy comes from the config file, so it changes nothing and can be removed from the proxy; if the proxy does not set it, the visitor did, and the proxy passed it on. That is harmless here, and would let a visitor write their own policy with LEGACY_HEADERS.',
        other: '{count} x-nipw-* headers came with the request. The policy comes from the config file, so they change nothing and can be removed from the proxy; if the proxy does not set them, the visitor did, and the proxy passed them on. That is harmless here, and would let a visitor write their own policy with LEGACY_HEADERS.',
    },
    'probe.answer.title': '{product} answered {status}',
    'probe.answer.allowed':
        'The address was already let in (or the service lets it in without a key), so the phone saw the service. The check itself lets nobody in.',
    'probe.answer.refused':
        'The phone saw an error page, which is right: the check lets nobody in, and a visitor without a key is refused.',
    // what was wrong with the latest request, in a few words each
    'problem.noForwarded': 'no X-Forwarded-For',
    'problem.proxyOwn': "X-Forwarded-For was the proxy's own address",
    'problem.noUri': 'no X-Original-URI',

    // ---- status ----
    'status.intro':
        'How this instance is set up, and whether its parts work. Nothing on this page is a secret: keys, one-time code secrets, passwords, tokens and the private part of alert addresses are never shown.',
    'status.version': 'Version',
    'status.commit': 'Built from commit',
    'status.commitUnknown': '(not set: {product} is running from source, or the image was built without {variable})',
    'status.started': 'Started',
    // {time} is a length of time
    'status.up': '(up {time})',
    'status.checklist': 'Security checklist',
    'status.badge.ok': 'OK',
    'status.badge.warn': 'Check',
    'status.badge.info': 'Note',
    'status.geoip': 'GeoIP database',
    'status.policy': 'Policy',
    // {source} is one of the three messages after it
    'status.policy.source': 'Policy source: {source}',
    'status.policy.file': 'config file {path}',
    'status.policy.secret': 'request headers with a secret prefix (HEADER_SECRET)',
    'status.policy.legacy': 'plain {c}x-nipw-*{/c} request headers (LEGACY_HEADERS)',
    'status.policy.legacyWarning':
        'LEGACY_HEADERS is on: visitors can send x-nipw-* headers themselves unless the proxy clears every one of them. Move to CONFIG_FILE or HEADER_SECRET.',
    'status.policy.perRequest':
        'The policy of each service comes with every request, so the services and their rules cannot be listed here.',
    'status.policy.secretsNote': 'Keys and one-time code secrets are never shown, here or anywhere else.',
    // one service's rules, as a few labelled lines
    'status.site.totp': 'One-time codes',
    'status.site.countries': 'Countries',
    'status.site.alwaysLetIn': 'Always let in',
    'status.site.endsAfterIdle': 'Ends after idle',
    'status.site.liveInvites': 'Live invites',
    'status.countries.any': 'any',
    // {list} is country codes: "GB, FR"
    'status.countries.allowed': 'allowed: {list}',
    'status.countries.denied': 'denied: {list}',
    'status.keys.noneNote': '(everyone who passes the other rules is let in)',
    // "3 keys: 2 labelled, 1 unlabelled; 1 expires within 7 days; 1 expired": {keys} is the
    // message after it and {details} is made of the four after that
    'status.keys.line': '{keys}: {details}',
    'status.keys.count': { one: '{count} key', other: '{count} keys' },
    'status.keys.labelled': { one: '{count} labelled', other: '{count} labelled' },
    'status.keys.unlabelled': { one: '{count} unlabelled', other: '{count} unlabelled' },
    'status.keys.expiringSoon': { one: '{count} expires within 7 days', other: '{count} expire within 7 days' },
    'status.keys.expired': { one: '{count} expired', other: '{count} expired' },
    'status.state': 'State file',
    'status.state.off':
        'Off: whitelists and invites are kept in memory only and are lost when {product} restarts (STATE_FILE is not set).',
    'status.state.path': 'Path',
    'status.state.lastWrite': 'Last successful write',
    'status.state.size': 'Size',
    'status.state.entries': 'Whitelist entries',
    'status.state.failing': 'The latest write failed; {product} tries again every second. The log says why.',
    'site.chartsNote.kept': 'Charts are kept in the state file and survive a restart.',
    'visitor.eventsNote.kept': 'Events are kept in the state file for 90 days.',
    'activity.note.kept':
        'Security events, newest first. At most 500 are shown; the state file keeps them for 90 days.',
    'activity.empty.kept': 'Nothing has happened yet.',
    'keys.note.kept':
        'Keys are shown by label, never in full. Totals count since the traffic history began. A key without a label is shown as "key #N" with its first and last characters.',
    'event.trafficReset': 'The traffic history and totals were deleted from the admin pages',
    // the state database: where it is when there is no file, and what is in it
    'status.state.memory': 'in memory',
    'status.state.schema': 'Schema version',
    'status.state.lastFlush': 'Last traffic flush',
    'status.state.rows': 'Rows per table',
    'status.state.oldest': 'Oldest traffic data',
    'status.state.preferences': 'Remembered choices',
    'status.state.preferences.browser': 'kept by each browser (STATE_FILE is not set)',
    'status.state.preferences.unset': 'not chosen',
    'status.state.preferences.follows': 'not chosen (follows the browser)',
    'status.state.preferences.theme': 'Theme: {name}',
    'status.state.preferences.language': 'Language: {name}',
    'status.state.preferences.live': 'Live: {state}',
    // the button, the note under it, and the page that asks once more
    'status.reset.button': 'Reset traffic data',
    'status.reset.note':
        'Deletes the traffic history and totals, after asking once more. Who is let in and the invites are kept.',
    'status.reset.title': 'Reset traffic data?',
    'status.reset.warning': 'This deletes all traffic history and totals. Who is let in and invites are kept.',
    'status.reset.confirm': 'Delete the traffic data',
    'status.reset.cancel': 'Cancel',
    'status.reset.done': 'The traffic history and totals were deleted.',
    'status.alerts': 'Alerts',
    // {variable} is the name of a setting, such as ALERT_WEBHOOK_URL
    'status.offUnset': 'Off ({variable} is not set).',
    'status.stateLabel': 'State',
    'status.alerts.destination': 'Destination',
    'status.alerts.secretRest': '(the rest of the address is a secret and is not shown)',
    'status.alerts.lastDelivery': 'Latest delivery',
    'status.alerts.lastTest': 'Latest test',
    'status.alerts.nothing': 'nothing sent yet',
    'status.alerts.delivered': 'Delivered',
    'status.alerts.failed': 'Failed',
    'status.alerts.send': 'Send test alert',
    // {name} is "Webhook" or "ntfy"
    'status.alerts.sendTo': 'Send test alert to the {name} destination',
    // {seconds} is 10
    'status.alerts.limited':
        'No test was sent: one went to {host} less than {seconds} seconds ago. Wait a moment and press the button again.',
    'status.alerts.testOk': 'Test alert sent to {host}: OK. It should have arrived by now.',
    'status.alerts.testFailed': 'Test alert sent to {host}: failed.',
    'status.alerts.note':
        'A test is a real notification, marked as a test, sent the same way as every other alert; this page waits up to 5 seconds for the answer. At most one test per destination every {seconds} seconds.',
    'status.traffic': 'Traffic accounting',
    'status.traffic.udp': 'Listening on (UDP)',
    'status.traffic.upload': 'Upload counting',
    'status.traffic.uploadOff': '(TRAFFIC_UPLOAD is not on)',
    'status.traffic.accepted': 'Packets accepted',
    'status.traffic.ignored': 'Packets ignored',
    'status.traffic.note':
        "Counted since {product} started. A packet is ignored when its sender is not allowed or it is not one of nginx's log lines.",
    'status.admin': 'Admin pages',
    'status.admin.listening': 'Listening on',
    'status.admin.bind': '{host}, port {port}',
    'status.admin.allInterfaces': 'all interfaces',
    'status.admin.theme': 'Default theme',
    'status.admin.language': 'Default language',
    // {min} is 12
    'status.check.password.title': 'Admin password length',
    'status.check.password.ok': 'The admin password has at least {min} characters.',
    'status.check.password.short': 'The admin password is shorter than {min} characters.',
    'status.check.bind.title': 'Admin pages on a loopback or private address',
    'status.check.bind.unknown': 'The address the admin pages listen on is not known.',
    'status.check.bind.wildcard':
        'The admin pages listen on every network interface (0.0.0.0), port {port}: anyone who can reach that port gets the password prompt, and the password is sent unencrypted unless a proxy adds TLS. Inside a container this is usual and fine as long as the port is not published, or is published on a loopback or private address only (for example "127.0.0.1:{port}:{port}"). Outside a container, set ADMIN_HOST to 127.0.0.1 or to a private address.',
    'status.check.bind.private': 'They listen on {host}, a loopback or private address.',
    'status.check.bind.public':
        'They listen on {host}, a public address: the password prompt is open to the internet. Set ADMIN_HOST to 127.0.0.1 or to a private address.',
    'status.check.bind.localhost': 'They listen on localhost.',
    'status.check.bind.name':
        'They listen on the name "{host}"; {product} cannot tell whether that is a private address.',
    'status.check.policy.title': 'Policy source is not legacy headers',
    'status.check.policy.file': 'The policy comes from a config file, which visitors cannot influence.',
    'status.check.policy.secret':
        'The policy comes from request headers with a secret prefix, which visitors cannot guess.',
    'status.check.policy.unknown': 'The policy source is not known.',
    'status.check.state.title': 'State file permissions are 0600',
    'status.check.state.none': 'No state file is used (STATE_FILE is not set).',
    'status.check.state.unreadable': 'The state file could not be examined.',
    'status.check.state.ok': 'Only the user {product} runs as can read the file, which lists visitor addresses.',
    // {mode} is a number such as 0644
    'status.check.state.wrong':
        "The file has permissions {mode}. It lists visitor addresses, so it should be readable by {product}'s user only (0600). {product} sets that at its next write.",
    'status.check.alerts.title': 'HTTPS for alert destinations',
    'status.check.alerts.off': 'Alerts are off.',
    'status.check.alerts.ok': 'Every alert destination is reached over HTTPS.',
    // {hosts} is one host name, or two joined with "and"; {count} is how many
    'status.check.alerts.plain': {
        one: '{hosts} is reached over plain http, which {product} only accepts for private addresses and local names. Visitor addresses and labels are sent unencrypted, so make sure the traffic stays on your own network.',
        other: '{hosts} are reached over plain http, which {product} only accepts for private addresses and local names. Visitor addresses and labels are sent unencrypted, so make sure the traffic stays on your own network.',
    },
    'status.check.lockout.title': 'Lockout after wrong guesses',
    // {limit} and {minutes} are both 10
    'status.check.lockout.detail':
        '{limit} wrong keys, codes or invite links from one address within {minutes} minutes lock it out of logging in for the rest of those {minutes} minutes; with IPv6 a whole /56 or /48 is locked out once several of its addresses are. Many wrong guesses on one service from many addresses make it look at only one login attempt every few seconds. After {limit} wrong admin passwords, each further wrong one is answered slowly; the right password always works. These numbers are fixed.',
    'unsaved.title': 'Not saved',
    'unsaved.body':
        'This has taken effect, but it could not be saved in the state file, so a restart of {product} would undo it. The log says why. Once the Status page no longer says that the latest write failed, do it again.',
    'unsaved.continue': 'Continue',
    'unsaved.relink':
        'The new link works now, but it could not be saved in the state file: after a restart of {product} the old link would work again and this one would not. The log says why.',
} as const satisfies Record<string, string | Plural>;

export type Base = typeof enGB;
export type Key = keyof Base;

// What a language has to provide: the same keys, a text where the base has a
// text and plural forms where the base has plural forms.
export type Messages = { readonly [K in Key]: Base[K] extends string ? string : Plural };
