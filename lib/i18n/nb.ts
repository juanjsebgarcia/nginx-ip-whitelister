import type { Messages } from './en-GB.ts';

// Norwegian Bokmål (nb).
//
// Glossary:
//   service   -> tjeneste
//   visitor   -> besøkende
//   key       -> nøkkel
//   invite    -> invitasjon
//   let in / whitelist -> slippe inn / hviteliste
//   idle      -> inaktiv (idle timeout: inaktivitetsgrense)
//   lockout   -> utestengelse (locked out: utestengt)
//   live      -> Direkte (the switch); a live invite is "aktiv"
//   proxy     -> proxy (reverse proxy: omvendt proxy; proxy host: proxyvert)
//   label     -> etikett
//   policy    -> regelsett
//   request   -> forespørsel
//   header    -> header
//   snippet   -> kodesnutt
//   traffic accounting -> trafikkmåling
//   kick      -> kaste ut
//   revoke    -> tilbakekalle
//   pending / in use / ended / expired / revoked
//             -> venter / i bruk / avsluttet / utløpt / tilbakekalt
//   redeemed  -> innløst
//   log in    -> logge inn
//   setup     -> oppsett (check: sjekk)
//   alert     -> varsel (destination: mål)
//   state file -> tilstandsfil
//   config file -> konfigurasjonsfil
//   admin pages -> adminsidene

export const nb: Messages = {
    // ---- the frame of every page ----
    'nav.label': 'Hovedmeny',
    'nav.overview': 'Oversikt',
    'nav.sites': 'Tjenester',
    'nav.keys': 'Nøkler',
    'nav.invites': 'Invitasjoner',
    'nav.setup': 'Oppsett',
    'nav.activity': 'Aktivitet',
    'nav.status': 'Status',
    'frame.skip': 'Hopp til innholdet',
    'theme.label': 'Tema',
    'theme.current': 'Tema: {name}',
    'theme.auto': 'Automatisk (følg enheten)',
    'theme.light': 'Lys',
    'theme.dark': 'Mørk',
    'theme.contrast': 'Høy kontrast',
    'theme.rain': 'Digitalt regn',
    'theme.hackerman': 'Hackerman',
    'theme.router': 'Ruter, 2004',
    'theme.console': 'Konsollgrå',
    'theme.teletext': 'Tekst-TV',
    'language.label': 'Språk',
    'language.current': 'Språk: {name}',
    'language.current.auto': 'Språk: Automatisk ({name})',
    'language.auto': 'Automatisk',
    'lock.attention': {
        one: 'Sikkerhetssjekkliste: {count} punkt trenger oppmerksomhet',
        other: 'Sikkerhetssjekkliste: {count} punkter trenger oppmerksomhet',
    },
    'lock.ok': 'Sikkerhetssjekkliste: ingen kjente problemer',
    'toolbar.label': 'Oppdatering',
    'toolbar.updated': 'Oppdatert {time}',
    'toolbar.refresh': 'Oppdater',
    'toolbar.live': 'Direkte',
    'toolbar.noNew': 'Ikke noe nytt siden siden ble lastet',
    'toolbar.new': 'Ny aktivitet: siden ble nettopp oppdatert',
    'toolbar.newClick': 'Ny aktivitet siden siden ble lastet: klikk for å oppdatere',

    // ---- words used in many places ----
    'common.unknown': 'ukjent',
    'common.none': 'ingen',
    'common.on': 'på',
    'common.off': 'av',
    'common.idleTimeout': 'Inaktivitetsgrense',
    'common.copy': 'Kopier',
    'common.siteNamed': 'Tjenesten {name}',
    'common.siteQuoted': 'Tjenesten «{name}»',
    'col.site': 'Tjeneste',
    'col.visitor': 'Besøkende',
    'col.keys': 'Nøkler',
    'col.key': 'Nøkkel',
    'col.ip': 'IP',
    'col.who': 'Hvem',
    'col.country': 'Land',
    'col.signedIn': 'Logget inn',
    'col.timeLeft': 'Tid igjen',
    'col.idleLeft': 'Inaktiv igjen',
    'col.lastSeen': 'Sist sett',
    'col.requests': 'Forespørsler',
    'col.data': 'Data',
    'col.actions': 'Handlinger',
    'col.activeIps': 'Aktive IP-er',
    'col.colour': 'Farge',
    'col.expiry': 'Utløp',
    'col.lastUsed': 'Sist brukt',
    'col.label': 'Etikett',
    'col.status': 'Status',
    'col.created': 'Opprettet',
    'col.lastProxyRequest': 'Siste forespørsel fra proxyen',
    'col.lastTraffic': 'Siste trafikkmelding fra proxyen',
    'data.down': 'ned',
    'data.up': 'opp',

    // ---- times ----
    'time.justNow': 'akkurat nå',
    'time.ago': 'for {time} siden',
    'time.under1s': 'under 1 s',
    'time.expired': 'utløpt',
    'time.none': 'ingen tid',

    // ---- labels the pages make up for keys and invites ----
    'label.hidden': '(skjult)',
    'label.none': '(ingen etikett)',
    'label.keyN': 'nøkkel #{n}',
    'label.invite': '{label} (invitasjon)',
    'label.inviteHint': '(invitasjon)',

    // ---- what the script says ----
    'js.confirm': 'Er du sikker?',
    'js.copied': 'Kopiert',
    'js.copyManual': 'Trykk Ctrl+C eller hold inne for å kopiere',
    'js.imIn': 'Jeg er inne.',
    'js.power': 'Strøm',

    // ---- charts ----
    'chart.requests24h': 'Forespørsler, siste 24 timer',
    'chart.data24h': 'Data, siste 24 timer',
    'chart.dataDown24h': 'Data ned, siste 24 timer',
    'chart.dataUp24h': 'Data opp, siste 24 timer',
    'chart.summary': 'Siste 24 timer: {total} totalt, travleste kvarter {peak}',
    'chart.requests': { one: '{count} forespørsel', other: '{count} forespørsler' },
    'chart.sent': '{amount} sendt til besøkende',
    'chart.received': '{amount} mottatt fra besøkende',

    // ---- overview ----
    'overview.empty': 'Ingen tjenester er brukt ennå. Tjenester vises her så snart en besøkende når et av dem.',
    'overview.lead': '{visitors} sluppet inn på {sites}.',
    'overview.lead.visitors': { one: '{count} besøkende er', other: '{count} besøkende er' },
    'overview.lead.sites': { one: '{count} tjeneste', other: '{count} tjenester' },
    'stat.visitorsNow': 'Besøkende nå',
    'stat.dataToday': 'Data i dag',
    'stat.requestsToday': 'Forespørsler i dag',
    'stat.pendingInvites': 'Ventende invitasjoner',
    'stat.latestLogin': 'Siste innlogging',
    'stat.notAvailable': 'ikke tilgjengelig',
    'stat.noneYet': 'ingen ennå',

    // ---- the network map ----
    'map.title': 'Nettverkskart',
    'map.empty':
        'Ingen er sluppet inn akkurat nå. Når noen logger inn, tegnes de her med en linje til hver tjeneste de kan nå.',
    'map.head.through': 'sluppet inn gjennom {product} · {total} nå',
    'map.head.via': 'via {product}',
    'map.noVisitors': 'ingen besøkende',
    'map.visitors': { one: '{count} besøkende', other: '{count} besøkende' },
    'map.idle': 'inaktiv',
    'map.idleFor': 'inaktiv i {time}',
    'map.ending': 'avsluttes',
    'map.left': '{time} igjen',
    'map.seen': 'sett {when}',
    'map.state.ending': 'Avsluttes snart',
    'map.state.idle': 'Inaktiv',
    'map.state.active': 'Aktiv',
    'map.group.idle': { one: '{count} inaktiv', other: '{count} inaktive' },
    'map.group.more': { one: '{count} til', other: '{count} til' },
    'map.group.show': 'vis dem',
    'map.group.seeSites': 'se Tjenester',
    'map.group.idleVisitors': { one: '{count} inaktiv besøkende', other: '{count} inaktive besøkende' },
    'map.group.moreVisitors': { one: '{count} besøkende til', other: '{count} besøkende til' },
    'map.group.idleTitle': {
        one: '{count} inaktiv besøkende: vis på kartet',
        other: '{count} inaktive besøkende: vis dem på kartet',
    },
    'map.group.moreTitle': {
        one: '{count} besøkende til, oppført på sidene til tjenestene',
        other: '{count} besøkende til, oppført på sidene til tjenestene',
    },
    'map.group.notDrawn': 'Ikke tegnet',
    'map.group.selectHint': 'Velg den for å vise dem på kartet.',
    'map.group.fullHint': 'Kartet er fullt; de er oppført på sidene til tjenestene sine.',
    'map.siteTitle': 'Tjenesten {name}, {line}',
    'map.visitorTitle': '{label}, {ip}, sluppet inn på {sites}, {line}',
    'map.card.lately': 'I det siste',
    'map.card.down': 'Ned',
    'map.card.up': 'Opp',
    'map.card.seenFrom': 'Sett fra',
    'map.card.toVisitors': 'Til besøkende',
    'map.card.fromVisitors': 'Fra besøkende',
    'map.card.quiet': 'Stille',
    'map.card.nobody': 'Ingen er sluppet inn på denne tjenesten akkurat nå.',
    'map.card.andMore': { one: 'og {count} til', other: 'og {count} til' },
    'device.tv': 'TV',
    'device.phone': 'telefon',
    'device.tablet': 'nettbrett',
    'device.computer': 'datamaskin',
    'device.app': 'app',
    'map.legend': 'Hver linje er én besøkende som er sluppet inn på én tjeneste.',
    'map.legend.traffic':
        'En bredere linje bærer mer data, prikkene beveger seg den veien det meste går, og en stiplet linje er inaktiv.',
    'map.legend.fold': '{a}Slå sammen de inaktive besøkende{/a}.',
    'map.legend.hiddenSites': {
        one: '{count} tjeneste til fikk ikke plass på kartet; alle står på siden Tjenester.',
        other: '{count} tjenester til fikk ikke plass på kartet; alle står på siden Tjenester.',
    },
    'map.words.title': 'Tjenester og de besøkende som er sluppet inn på hvert av dem',
    'map.words.visitor': '{who}, {ip}, {left} igjen, sist sett {seen}',

    // ---- sites ----
    'sites.empty': 'Ingen tjenester er brukt ennå.',
    'crumbs.label': 'Brødsmulesti',
    'site.rulesPerRequest': 'Regelsettet for denne tjenesten følger med hver forespørsel, så reglene vises ikke her.',
    'site.rules': 'Tilgang varer i høyst {fixed} og avsluttes etter {idle} uten forespørsler; {keys}.',
    'site.rules.keys': { one: '{count} nøkkel', other: '{count} nøkler' },
    'site.activity24h': 'Aktivitet, siste 24 timer',
    'site.chartsNote': 'Diagrammene ligger bare i minnet og begynner på nytt når {product} startes på nytt.',
    'site.visitors': 'Besøkende',
    'site.nobody': 'Ingen er sluppet inn akkurat nå.',
    'site.you': 'deg',
    'site.kick': 'Kast ut',
    'site.kickIp': 'Kast ut {ip}',
    'site.kickEveryone': 'Kast ut alle',
    'site.confirmKick': 'Kaste ut {ip}? Adressen må logge inn på nytt.',
    'site.confirmKickAll': 'Tømme hele tjenesten? Alle må logge inn på nytt.',
    'site.keyExpired': 'nøkkelen er utløpt',
    'site.keyEndsIn': 'nøkkelen utløper om {time}',
    'site.notSinceStart': 'ikke siden oppstart',
    'bykey.title': 'Per nøkkel',
    'bykey.basisBoth':
        'Siden {product} startet, etter datamengde. For hver nøkkel viser den øvre stolpen, {down}ned, det som ble sendt til nøkkelens besøkende, og den lysere nedre stolpen, {up}opp, det de sendte; begge har samme skala.',
    'bykey.basisData': 'Siden {product} startet, etter sendt datamengde.',
    'bykey.basisRequests': 'Siden {product} startet, etter tillatte forespørsler.',
    'bykey.empty': 'Ingenting er talt ennå.',
    'bykey.unattributed': '(ikke tilordnet)',
    'notFound.title': 'Ikke funnet',
    'notFound.site': 'Det finnes ikke noen slik tjeneste.',
    'notFound.visitor': 'Den adressen står ikke lenger på listen: den ble kastet ut, eller tilgangen tok slutt.',
    'notFound.backSites': 'Tilbake til tjenestene',
    'notFound.backSite': 'Tilbake til tjenesten',

    // ---- one visitor ----
    'visitor.title': 'Besøkende {ip}',
    'visitor.details': 'Detaljer',
    'visitor.copyIp': 'Kopier IP',
    'visitor.letInBy': 'Sluppet inn med',
    'visitor.viaInvite': 'en invitasjon, {b}{label}{/b}',
    'visitor.viaKeyHint': 'en nøkkel ({hint})',
    'visitor.viaKey': 'nøkkelen {b}{label}{/b}',
    'visitor.signedInAgo': '{when} (for {time} siden)',
    'visitor.accessEnds': 'Tilgangen avsluttes',
    'visitor.accessEndsIn': '{when}, om {time}',
    'visitor.idleNone': 'ingen: bare tiden over avslutter tilgangen',
    'visitor.idleEnds': 'avsluttes om {time} uten forespørsler',
    'visitor.itsKey': 'Nøkkelen',
    'visitor.events': 'Siste hendelser',
    'visitor.noEvents': 'Ingenting er registrert for denne adressen.',
    'visitor.eventsNote':
        'Hendelser ligger bare i minnet; de eldste fjernes, og alle går tapt når {product} startes på nytt.',

    // ---- the activity feed ----
    'activity.note': {
        one: 'Den siste sikkerhetshendelsen ({count}), nyeste først: innlogginger, utlogginger, utkastelser, invitasjoner, feil nøkler og mislykkede admininnlogginger. Hendelsene ligger bare i minnet: listen rommer høyst 500 og er tom når {product} startes på nytt.',
        other: 'De siste {count} sikkerhetshendelsene, nyeste først: innlogginger, utlogginger, utkastelser, invitasjoner, feil nøkler og mislykkede admininnlogginger. Hendelsene ligger bare i minnet: listen rommer høyst 500 og er tom når {product} startes på nytt.',
    },
    'activity.empty': 'Ingenting har skjedd siden {product} startet.',
    'severity.info': 'Info',
    'severity.notice': 'Merknad',
    'severity.warning': 'Advarsel',
    'severity.alert': 'Alarm',
    'event.login': '{b}{label}{/b} logget inn på {site} fra {ip}',
    'event.aKey': 'En nøkkel',
    'event.logout': '{label} logget ut av {site}',
    'event.aVisitor': 'En besøkende',
    'event.kick': '{ip} ble kastet ut av {site} fra adminsidene',
    'event.anAddress': 'En adresse',
    'event.kickAll': 'Alle ble kastet ut av {site} fra adminsidene',
    'event.inviteCreated': 'Invitasjonen {b}{label}{/b} ble opprettet på {site}',
    'event.inviteRedeemed': 'Invitasjonen {b}{label}{/b} ble åpnet på {site} fra {ip}',
    'event.inviteReuse': 'Invitasjonen {b}{label}{/b} på {site} ble åpnet fra et annet nettverk, {ip}, og avvist',
    'event.inviteRevoked': 'Invitasjonen {b}{label}{/b} på {site} ble tilbakekalt',
    'event.inviteRelinked': 'En ny lenke ble utstedt for invitasjonen {b}{label}{/b} på {site}',
    'event.failedAttempt': 'Feil nøkkel eller kode ble forsøkt på {site} fra {ip}',
    'event.adminLoginFailed': 'Feil adminpassord ble forsøkt fra {ip}',
    'event.lockout': '{ip} gjettet feil for mange ganger på {site} og er utestengt fra innlogging en stund',
    'event.adminLockout': '{ip} oppga for mange feil adminpassord: flere feil besvares sakte',
    'event.testAlertOk': 'Testvarsel sendt til {host}: OK',
    'event.testAlertFailed': 'Testvarsel sendt til {host}: mislyktes',
    'event.times': { one: '({count} gang)', other: '({count} ganger)' },

    // ---- keys ----
    'keys.note':
        'Nøkler vises med etikett, aldri i sin helhet. Totalene teller fra {product} startet. En nøkkel uten etikett vises som «nøkkel #N» med de første og siste tegnene.',
    'keys.empty':
        'Ingen nøkler er kjent. De vises når regelsettet kommer fra en konfigurasjonsfil (CONFIG_FILE) og en tjeneste har nøkler.',
    'keys.neverExpires': 'Utløper aldri',
    'keys.expired': 'Utløpt',
    'keys.expiresSoon': 'Utløper snart',
    'keys.valid': 'Gyldig',
    'keys.since': 'siden {when}',
    'keys.until': 'til {when}',

    // ---- invites ----
    'invites.unavailable':
        'Invitasjoner er ikke tilgjengelige: de krever at regelsettet ligger i en konfigurasjonsfil (CONFIG_FILE).',
    'invites.memoryOnly':
        'Invitasjoner ligger bare i minnet og går tapt når {product} startes på nytt. Angi STATE_FILE for å beholde dem.',
    'invites.noKeys': 'Denne tjenesten har ingen nøkler, så det slipper inn alle og har ikke bruk for invitasjoner.',
    'invites.placeholder': 'Hvem er den til?',
    'invites.linkWorksFor': 'Lenken virker i',
    'invites.accessLasts': 'Tilgangen varer i',
    'invites.create': 'Opprett invitasjon',
    'invites.new.title': 'Opprett en invitasjon til tjenesten «{site}»',
    'invites.hint': 'Når du har opprettet en invitasjon, vises lenken og en QR-kode én gang.',
    'invites.hintPublicUrl':
        'Angi {c}publicUrl{/c} for denne tjenesten i konfigurasjonsfilen for å få en fullstendig lenke og QR-kode.',
    'invites.hours': { one: '{count} time', other: '{count} timer' },
    'invites.days': { one: '{count} dag', other: '{count} dager' },
    'invites.newLink': 'Ny lenke',
    'invites.newLink.title': 'Ny lenke for invitasjonen «{label}»',
    'invites.newLink.warning':
        'En ny lenke erstatter den eksisterende: lenken og QR-koden du allerede har delt, slutter å virke.',
    'invites.newLink.facts':
        'Til «{label}» på tjenesten «{site}». Den nye lenken kan åpnes første gang fram til {until}, som den gamle. Tilgangen varer i {duration}; inaktivitetsgrense: {idle}.',
    'invites.newLink.confirm': 'Lag ny lenke',
    'invites.relinked.title': 'Ny lenke laget',
    'invites.error.notPending':
        'En ny lenke kan bare lages for en invitasjon som fortsatt venter: ikke åpnet, ikke utløpt og ikke tilbakekalt.',
    'invites.minutes': { one: '{count} minutt', other: '{count} minutter' },
    'invites.custom': 'Egen tid…',
    'invites.customHint': 'brukes når «Egen tid» er valgt',
    'invites.customAmount': '{field}: egen tid',
    'invites.customUnit': '{field}: enhet',
    'invites.unit.minutes': 'minutter',
    'invites.unit.hours': 'timer',
    'invites.unit.days': 'dager',
    'invites.error.customWhole': '{field}: oppgi den egne tiden som et heltall, uten desimaler.',
    'invites.error.customRange': '{field}: en egen tid må være mellom {min} og {max}.',
    'invites.error.idleLonger': 'Inaktivitetsgrensen ({idle}) kan ikke være lengre enn tilgangen varer ({access}).',
    'invites.idleDefault': 'tjenestens standard',
    'invites.idleNone': 'ingen (bare tilgangens varighet avslutter den)',
    'invites.none': 'Ingen invitasjoner.',
    'invites.badge.pending': 'Venter',
    'invites.badge.active': 'I bruk',
    'invites.badge.ended': 'Avsluttet',
    'invites.badge.revoked': 'Tilbakekalt',
    'invites.badge.expired': 'Utløpt',
    'invites.pendingUntil': 'venter til {time}',
    'invites.redeemedActive': 'innløst av {ip} {at}, tilgangen avsluttes {ends}',
    'invites.redeemedEnded': 'innløst av {ip} {at}, tilgangen ble avsluttet tidlig (inaktiv eller fjernet)',
    'invites.revokedAt': 'tilbakekalt {time}',
    'invites.expiredUnused': 'utløp {time}, aldri brukt',
    'invites.redeemedExpired': 'innløst av {ip} {at}, utløp {ends}',
    'invites.revoke': 'Tilbakekall',
    'invites.revokeTitle': 'få denne lenken til å slutte å virke',
    'invites.confirmRevoke':
        'Tilbakekalle denne invitasjonen? Lenken slutter å virke, og IP-adressen fjernes hvis invitasjonen var brukt.',
    'invites.back': 'Tilbake til invitasjonene',
    'invites.error.method': 'Invitasjonsforespørsel med metoden {method}.',
    'invites.error.unavailable':
        'Invitasjoner krever at regelsettet ligger i en konfigurasjonsfil (CONFIG_FILE), og er ikke tilgjengelige her.',
    'invites.error.body': 'Innholdet i forespørselen mangler eller er for stort.',
    'invites.error.token': 'Invitasjonsforespørsel med manglende eller feil token.',
    'invites.error.noKeys': 'Invitasjoner kan bare lages for en tjeneste som har nøkler.',
    'invites.error.labelRequired': 'Etiketten er påkrevd.',
    'invites.error.labelLong': 'Etiketten er lengre enn {max} tegn.',
    'invites.error.labelControl': 'Etiketten inneholder et kontrolltegn eller et usynlig tegn.',
    'invites.error.times': 'Velg en av de tilbudte tidene.',
    'invites.error.limit':
        'Tjenesten «{site}» har allerede {max} aktive invitasjoner (ventende eller i bruk), som er grensen. Tilbakekall en først.',
    'invites.error.noSuch': 'Ingen slik invitasjon.',
    'invites.error.notLive': 'Den invitasjonen er ikke lenger aktiv, så det er ingenting å tilbakekalle.',
    'invites.created.title': 'Invitasjon opprettet',
    'invites.created.body':
        'Til «{label}» på tjenesten «{site}». Lenken kan åpnes første gang frem til {until}. Når den er åpnet, virker den bare fra det nettverket, i {duration}.',
    'invites.created.once':
        '{b}Denne lenken vises bare én gang.{/b} {product} lagrer ikke tokenet og kan derfor ikke vise den igjen.',
    'invites.created.qrLabel': 'QR-kode for invitasjonslenken',
    'invites.created.qrCaption':
        'Skann denne med gjestens enhet for å åpne lenken der. Det første nettverket som åpner den, er det som får tilgang.',
    'invites.created.qrRefused':
        'Ingen QR-kode vises: lenken er lengre enn de {max} bytene {product} får plass til i en slik kode. Kopier lenken i stedet.',
    'invites.created.noPublicUrl':
        'Denne tjenesten har ingen {c}publicUrl{/c}-innstilling, så bare slutten av lenken vises, uten QR-kode: sett den etter adressen til tjenesten, for eksempel {c}https://your.domain{/c} etterfulgt av teksten over.',

    // ---- the Setup page, and what a site's page says of it ----
    'setup.title': 'Proxyoppsett',
    'setup.pointer':
        'Teksten som skal limes inn i proxyen, og knappen «Sjekk oppsett» for denne tjenesten finner du på {a}siden Oppsett{/a}.',
    'setup.intro':
        'For hver tjeneste: teksten som skal limes inn i den omvendte proxyen, og en «Sjekk oppsett»-knapp som viser om proxyen er riktig koblet. Kodesnuttene inneholder ingen nøkkel, kode eller passord: bare navnet på tjenesten, adressen til {product}, porter og tidsgrenser.',
    'setup.once.title': 'Obligatorisk globalt trafikkoppsett',
    'setup.global.off':
        'Trafikkmåling er av ({c}TRAFFIC_SYSLOG_PORT{/c} er ikke angitt), så proxyen trenger ikke noe globalt oppsett: bare teksten for hver tjeneste nedenfor.',
    'setup.global.lead':
        'Trafikkmåling trenger én linje for hele Nginx Proxy Manager, ikke per proxyvert. Uten den blir proxyvertene nedenfor avvist, fordi formatnavnet er ukjent.',
    'setup.global.step.file':
        'Legg denne linjen i filen {file} (i volumet {c}/data{/c}; opprett filen hvis den ikke finnes):',
    'setup.global.step.restart': 'Start Nginx Proxy Manager på nytt.',
    'setup.global.working': 'Trafikkmeldinger kommer fram. Godtatt siden {product} startet: {accepted}.',
    'setup.global.notSeen': 'Ikke sett ennå',
    'setup.global.notSeenDetail':
        'Ingen trafikkmelding har kommet siden {product} startet. Sjekk at linjen nedenfor er på plass og at Nginx Proxy Manager er startet på nytt, at hver proxyvert har teksten sin fra denne siden, og at proxyen når {address} over UDP. Åpne deretter en tjeneste gjennom proxyen.',
    'setup.global.ignored':
        'Meldinger som kom fram, men ble ignorert: {ignored}. Avsenderen er ikke tillatt, eller de er ikke logglinjer fra nginx; se {a}Trafikkmåling på siden Status{/a}.',
    'setup.once.nginx':
        'Ren nginx trenger den samme linjen i {c}http{/c}-blokken; teksten «Ren nginx» for hver tjeneste nedenfor inneholder den.',
    'setup.never': 'Aldri',
    'setup.sinceStart': 'siden {product} startet',
    'setup.lookedRight': 'Så riktig ut',
    'setup.lookedWrong': 'Så feil ut',
    'setup.state.proxyOk': 'Proxyen spør',
    'setup.state.proxyNever': 'Proxyen har ikke spurt',
    'setup.state.proxyWrong': 'Proxyens forespørsel ser feil ut',
    'setup.state.traffic': 'Trafikk kommer fram',
    'setup.state.noTraffic': 'Ingen trafikk ennå',
    'setup.check': 'Sjekk oppsett',
    'setup.checkAgain': 'Sjekk på nytt',
    'setup.checkFor': 'Sjekk oppsettet for tjenesten {site}',
    'setup.checkAgainFor': 'Sjekk på nytt for tjenesten {site}',
    'setup.checkNote':
        'Viser at den omvendte proxyen spør {product} om denne tjenesten og sender det {product} trenger. Det lages en lenke som virker én gang, i {minutes} minutter; å åpne den slipper ingen inn.',
    'setup.started': 'Sjekken startet {time}.',
    'setup.open':
        'Åpne denne lenken {b}på en telefon som bruker mobildata, med Wi-Fi av{/b}, slik at forespørselen kommer utenfra hjemmenettverket:',
    'setup.noPublicUrl':
        'Denne tjenesten har ingen {c}publicUrl{/c}-innstilling, så bare slutten av lenken vises: sett adressen til tjenesten foran, for eksempel {c}https://your.domain{/c} etterfulgt av teksten over.',
    'setup.expect':
        'Telefonen viser mest sannsynlig en feilside ("403 Forbidden"). Det er som forventet: lenken slipper ingen inn, den lar bare {product} se hva proxyen sender. Den registreres én gang, virker til {time} og ligger bare i minnet. Trykk deretter Oppdater øverst på denne siden (eller slå på Direkte).',
    'setup.badge.pass': 'OK',
    'setup.badge.warn': 'Advarsel',
    'setup.badge.fail': 'Problem',
    'setup.badge.info': 'Merk',
    'setup.badge.wait': 'Venter',
    'setup.verdict.pass': 'Alle sjekker bestått: proxyen sender {product} det som trengs for denne tjenesten.',
    'setup.verdict.warn': {
        one: 'Proxyen når {product}, med {count} advarsel: se nedenfor.',
        other: 'Proxyen når {product}, med {count} advarsler: se nedenfor.',
    },
    'setup.verdict.fail': { one: '{count} problem funnet.', other: '{count} problemer funnet.' },
    'setup.verdict.alsoWarn': { one: 'I tillegg {count} advarsel.', other: 'I tillegg {count} advarsler.' },
    'setup.verdict.below': 'For hvert av dem står det nedenfor hva som må endres.',
    'setup.paste': 'Dette limes inn i proxyen',
    'setup.upstreamExplicit':
        'Adressen til {product} i disse kodesnuttene, {address}, kommer fra {c}PROXY_UPSTREAM{/c}.',
    'setup.upstream.lead':
        'Disse kodesnuttene når {product} på {address}. {product} kan ikke vite hvordan proxyen din når den, så sjekk dette:',
    'setup.upstream.host':
        '{host} er navnet på containeren til {product} i Docker-nettverket den deler med proxyen ({hostname} i eksempelfilen for compose).',
    'setup.upstream.port': '{port} er {c}PORT{/c}.',
    'setup.upstream.change':
        'Hvis proxyen når den med et annet navn eller en annen adresse, endrer du det i teksten du limer inn, eller angir {c}PROXY_UPSTREAM{/c} (for eksempel {example}), så bruker kodesnuttene den.',
    'setup.headerMode':
        'Denne installasjonen av {product} henter regelsettet fra forespørselsheadere, så proxyen trenger også linjene {c}proxy_set_header x-nipw-...{/c} i den samme {c}location = /__auth{/c}-blokken. De inneholder nøklene dine og vises derfor aldri her.',
    'setup.npm.intro':
        'Rediger proxyverten, åpne fanen {b}Advanced{/b} og lim dette inn i «Custom Nginx Configuration»:',
    'setup.npm.alsoOnce': 'Den trenger også den ene linjen for hele Nginx Proxy Manager, {a}øverst på denne siden{/a}.',
    'setup.nginx.summary': 'Ren nginx',
    'setup.nginx.intro':
        'For nginx uten Nginx Proxy Manager. Modulen {c}auth_request{/c} kreves (sjekk med {c}nginx -V{/c}). Kommentarene sier hvilken blokk hver del hører hjemme i.',
    'setup.caddy.summary': 'Caddy (ikke testet)',
    'setup.caddy.intro':
        'Tilpasset fra eksempelet i det opprinnelige prosjektet og ennå ikke testet mot denne versjonen.',
    'setup.caddy.traffic': 'Trafikkmåling leser bare tilgangsloggen til nginx, så her er det ingenting til den.',
    'setup.tooMany':
        '{max} sjekker venter allerede, og det er grensen. Vent til en av dem er ferdig (de avsluttes etter {minutes} minutter), og prøv igjen.',

    // ---- what the setup checker found ----
    'probe.reached.title': 'Forespørselen nådde {product}',
    'probe.reached.detail': '{time}, fra {browser}.',
    'probe.browser.on': '{browser} på {system}',
    'probe.browser.unknown': 'ukjent (ingen User-Agent)',
    'probe.browser.other': 'en annen klient',
    'probe.waiting.title': 'Venter på at lenken åpnes',
    'probe.waiting.detail': 'Ingenting har kommet ennå. Lenken virker til {time}.',
    'probe.expired.title': 'Ingen forespørsel med lenken nådde {product}',
    'probe.expired.detail':
        'Lenken ble ikke åpnet i tide, eller proxyen spurte aldri {product} om den. Kontroller at kodesnutten er lagret på proxyverten som betjener denne tjenesten, at verten er slått på, og at adressen etter proxy_pass er en der proxyen kan nå {product} (feilloggen sier "host not found" eller "connect() failed" når den ikke kan det). Kjør deretter sjekken på nytt.',
    'probe.uri.ok.title': 'X-Original-URI kom frem',
    'probe.uri.ok.detail': '{product} så adressen den besøkende ba om, og det er der den leter etter en nøkkel.',
    'probe.uri.missing.title': 'Ingen X-Original-URI',
    'probe.uri.missing.detail': 'En forespørsel for denne tjenesten nådde {product} {time} uten X-Original-URI.',
    'probe.uri.fix':
        'Legg til "proxy_set_header X-Original-URI $request_uri;" i blokken "location = /__auth". Uten den kan ikke {product} se adressen den besøkende ba om, og ser derfor verken denne lenken eller noen nøkkel.',
    'probe.other.title': 'Proxyen spør {product} om denne tjenesten',
    'probe.other.detail': {
        one: '{count} forespørsel for denne tjenesten har nådd {product} siden sjekken startet, ingen med lenken. Hvis lenken er åpnet, inneholder ikke X-Original-URI hele adressen: verdien må være $request_uri (ikke $uri, som utelater alt etter "?").',
        other: '{count} forespørsler for denne tjenesten har nådd {product} siden sjekken startet, ingen med lenken. Hvis lenken er åpnet, inneholder ikke X-Original-URI hele adressen: verdien må være $request_uri (ikke $uri, som utelater alt etter "?").',
    },
    'probe.site.ok.title': 'Proxyen spurte om denne tjenesten',
    'probe.site.other.title': 'Proxyen spurte om en annen tjeneste',
    'probe.site.other.impossible':
        'Forespørselen nådde {product} som {asked}, som ikke er et mulig tjenestenavn (bare bokstaver og sifre), men dette er tjenesten {site}.',
    'probe.site.other.known':
        'Forespørselen nådde {product} som {asked}, som er tjenesten {other}, men dette er tjenesten {site}.',
    'probe.site.other.unknown':
        'Forespørselen nådde {product} som {asked}, som ikke er en tjeneste {product} kjenner, men dette er tjenesten {site}.',
    'probe.site.other.fix':
        'Endre slutten av proxy_pass-linjen til {fix}. Slik det er nå, deler denne proxyverten nøkler og hviteliste med den andre tjenesten, eller blir avvist.',
    'probe.forwarded.missing.title': 'Ingen X-Forwarded-For',
    'probe.forwarded.missing.detail':
        'Proxyen sa ikke hvem den besøkende er, så {product} avviser alle forespørsler. Legg til "proxy_set_header X-Forwarded-For $realip_remote_addr;" i blokken "location = /__auth".',
    'probe.forwarded.many.title': {
        one: 'X-Forwarded-For inneholdt {count} adresse',
        other: 'X-Forwarded-For inneholdt {count} adresser',
    },
    'probe.forwarded.many.detail':
        'Verdien var "{shown}". {product} trenger nøyaktig én adresse og avviser en liste. Bruk "proxy_set_header X-Forwarded-For $realip_remote_addr;", ikke $proxy_add_x_forwarded_for, som legger til etter det den besøkende sendte.',
    'probe.forwarded.invalid.title': 'X-Forwarded-For var ikke en IP-adresse',
    'probe.forwarded.invalid.detail':
        'Verdien var "{shown}". Bruk "proxy_set_header X-Forwarded-For $realip_remote_addr;".',
    'probe.forwarded.one.title': 'X-Forwarded-For var én gyldig adresse',
    'probe.address.proxy.title': 'Adressen var proxyen selv, ikke en besøkende',
    'probe.address.proxy.detail':
        'X-Forwarded-For var {ip}, som er proxyens egen adresse: bruk "proxy_set_header X-Forwarded-For $realip_remote_addr;". Hvis det allerede står der, ble lenken åpnet fra maskinen proxyen kjører på: åpne den fra en telefon på mobildata i stedet.',
    'probe.address.private.title': 'Adressen var privat',
    'probe.address.private.detail':
        'X-Forwarded-For var {ip}, som ikke er en adresse på internett. Hvis lenken ble åpnet fra hjemmenettverket, kjører du sjekken på nytt fra en telefon på mobildata (Wi-Fi av). Hvis den ble åpnet utenfra, er det noe foran proxyen (en ruter som skriver om adresser, portvideresendingen i Docker, en annen proxy eller et CDN) som skjuler de besøkende: alle ville delt denne ene adressen, og én innlogging ville sluppet inn alle sammen. Sørg først for at proxyen ser den virkelige adressen (nginx: modulen real_ip).',
    'probe.address.public.title': 'Adressen var offentlig',
    'probe.address.public.detail': '{ip}. Det skal være adressen til telefonen, ikke til hjemmet ditt.',
    'probe.address.countryUnknown': 'ukjent land',
    'probe.realip.title': 'real_ip endrer adressen til den besøkende',
    'probe.realip.detail':
        'Tilkoblingen kom fra {peer}, og real_ip-innstillingene i nginx gjør den om til {claimed}, en adresse hentet fra en header i forespørselen. {product} slipper inn etter tilkoblingens adresse, så ingen kan velge sin egen med den headeren. Hvis proxyen står bak et CDN, kommer alle besøkende fra CDN-et og deler adressene dets: sett opp real_ip bare for det CDN-et, slik "Behind a CDN" i dokumentasjonen om proxyoppsett beskriver. Ellers trenger ingenting å endres.',
    'probe.headers.needed.title': 'Regelsett-headere kom frem',
    'probe.headers.needed.detail': {
        one: '{count} x-nipw-*-header fulgte med forespørselen, slik denne modusen krever. {product} kan ikke se herfra om det var proxyen eller den besøkende som satte den.',
        other: '{count} x-nipw-*-headere fulgte med forespørselen, slik denne modusen krever. {product} kan ikke se herfra om det var proxyen eller den besøkende som satte dem.',
    },
    'probe.headers.missing.title': 'Ingen regelsett-headere kom frem',
    'probe.headers.missing.detail':
        '{product} henter regelsettet fra x-nipw-*-headere her, og ingen fulgte med forespørselen, så den avvises. Legg til proxy_set_header-linjene for dem i blokken "location = /__auth".',
    'probe.headers.none.title': 'Ingen x-nipw-*-headere kom frem',
    'probe.headers.none.detail': 'Regelsettet kommer fra konfigurasjonsfilen, så ingen trengs.',
    'probe.headers.extra.title': 'x-nipw-*-headere kom frem',
    'probe.headers.extra.detail': {
        one: '{count} x-nipw-*-header fulgte med forespørselen. Regelsettet kommer fra konfigurasjonsfilen, så den endrer ingenting og kan fjernes fra proxyen; hvis proxyen ikke setter den, gjorde den besøkende det, og proxyen sendte den videre. Det er ufarlig her, men med LEGACY_HEADERS ville det latt en besøkende skrive sitt eget regelsett.',
        other: '{count} x-nipw-*-headere fulgte med forespørselen. Regelsettet kommer fra konfigurasjonsfilen, så de endrer ingenting og kan fjernes fra proxyen; hvis proxyen ikke setter dem, gjorde den besøkende det, og proxyen sendte dem videre. Det er ufarlig her, men med LEGACY_HEADERS ville det latt en besøkende skrive sitt eget regelsett.',
    },
    'probe.answer.title': '{product} svarte {status}',
    'probe.answer.allowed':
        'Adressen var allerede sluppet inn (eller tjenesten slipper den inn uten nøkkel), så telefonen så tjenesten. Sjekken i seg selv slipper ingen inn.',
    'probe.answer.refused':
        'Telefonen så en feilside, og det er riktig: sjekken slipper ingen inn, og en besøkende uten nøkkel avvises.',
    'problem.noForwarded': 'ingen X-Forwarded-For',
    'problem.proxyOwn': 'X-Forwarded-For var proxyens egen adresse',
    'problem.noUri': 'ingen X-Original-URI',

    // ---- status ----
    'status.intro':
        'Hvordan denne instansen er satt opp, og om delene virker. Ingenting på denne siden er hemmelig: nøkler, hemmeligheter for engangskoder, passord, tokener og den private delen av varslingsadresser vises aldri.',
    'status.version': 'Versjon',
    'status.commit': 'Bygget fra commit',
    'status.commitUnknown':
        '(ikke angitt: {product} kjører fra kildekode, eller avbildningen ble bygget uten {variable})',
    'status.started': 'Startet',
    'status.up': '(oppe i {time})',
    'status.checklist': 'Sikkerhetssjekkliste',
    'status.badge.ok': 'OK',
    'status.badge.warn': 'Sjekk',
    'status.badge.info': 'Merk',
    'status.geoip': 'GeoIP-database',
    'status.policy': 'Regelsett',
    'status.policy.source': 'Regelsettets kilde: {source}',
    'status.policy.file': 'konfigurasjonsfilen {path}',
    'status.policy.secret': 'forespørselsheadere med hemmelig prefiks (HEADER_SECRET)',
    'status.policy.legacy': 'vanlige {c}x-nipw-*{/c}-forespørselsheadere (LEGACY_HEADERS)',
    'status.policy.legacyWarning':
        'LEGACY_HEADERS er på: besøkende kan selv sende x-nipw-*-headere med mindre proxyen fjerner hver eneste av dem. Bytt til CONFIG_FILE eller HEADER_SECRET.',
    'status.policy.perRequest':
        'Regelsettet for hver tjeneste følger med hver forespørsel, så tjenestene og reglene deres kan ikke vises her.',
    'status.policy.secretsNote': 'Nøkler og hemmeligheter for engangskoder vises aldri, verken her eller andre steder.',
    'status.site.totp': 'Engangskoder',
    'status.site.countries': 'Land',
    'status.site.alwaysLetIn': 'Slippes alltid inn',
    'status.site.endsAfterIdle': 'Avsluttes etter inaktivitet',
    'status.site.liveInvites': 'Aktive invitasjoner',
    'status.countries.any': 'alle',
    'status.countries.allowed': 'tillatt: {list}',
    'status.countries.denied': 'nektet: {list}',
    'status.keys.noneNote': '(alle som oppfyller de andre reglene, slippes inn)',
    'status.keys.line': '{keys}: {details}',
    'status.keys.count': { one: '{count} nøkkel', other: '{count} nøkler' },
    'status.keys.labelled': { one: '{count} med etikett', other: '{count} med etikett' },
    'status.keys.unlabelled': { one: '{count} uten etikett', other: '{count} uten etikett' },
    'status.keys.expiringSoon': { one: '{count} utløper innen 7 dager', other: '{count} utløper innen 7 dager' },
    'status.keys.expired': { one: '{count} utløpt', other: '{count} utløpt' },
    'status.state': 'Tilstandsfil',
    'status.state.off':
        'Av: hvitelister og invitasjoner ligger bare i minnet og går tapt når {product} startes på nytt (STATE_FILE er ikke angitt).',
    'status.state.path': 'Sti',
    'status.state.lastWrite': 'Siste vellykkede skriving',
    'status.state.size': 'Størrelse',
    'status.state.entries': 'Oppføringer i hvitelisten',
    'status.state.failing': 'Siste skriving mislyktes; {product} prøver igjen hvert sekund. Loggen sier hvorfor.',
    'site.chartsNote.kept': 'Diagrammene lagres i tilstandsfilen og overlever en omstart.',
    'visitor.eventsNote.kept': 'Hendelser lagres i tilstandsfilen i 90 dager.',
    'activity.note.kept':
        'Sikkerhetshendelser, de nyeste først. Høyst 500 vises; tilstandsfilen lagrer dem i 90 dager.',
    'activity.empty.kept': 'Ingenting har skjedd ennå.',
    'keys.note.kept':
        'Nøkler vises med etikett, aldri i sin helhet. Totalene teller fra trafikkhistorikken begynte. En nøkkel uten etikett vises som «nøkkel #N» med de første og siste tegnene.',
    'event.trafficReset': 'Trafikkhistorikken og totalene ble slettet fra adminsidene',
    'status.state.memory': 'i minnet',
    'status.state.schema': 'Skjemaversjon',
    'status.state.lastFlush': 'Trafikk sist lagret',
    'status.state.rows': 'Rader per tabell',
    'status.state.oldest': 'Eldste trafikkdata',
    'status.state.preferences': 'Lagrede valg',
    'status.state.preferences.browser': 'lagres av hver nettleser (STATE_FILE er ikke satt)',
    'status.state.preferences.unset': 'ikke valgt',
    'status.state.preferences.follows': 'ikke valgt (følger nettleseren)',
    'status.state.preferences.theme': 'Tema: {name}',
    'status.state.preferences.language': 'Språk: {name}',
    'status.state.preferences.live': 'Direkte: {state}',
    'status.reset.button': 'Nullstill trafikkdata',
    'status.reset.note':
        'Sletter trafikkhistorikken og totalene etter en ekstra bekreftelse. Hvem som er sluppet inn, og invitasjonene beholdes.',
    'status.reset.title': 'Nullstille trafikkdata?',
    'status.reset.warning':
        'Dette sletter all trafikkhistorikk og alle totaler. Hvem som er sluppet inn, og invitasjonene beholdes.',
    'status.reset.confirm': 'Slett trafikkdata',
    'status.reset.cancel': 'Avbryt',
    'status.reset.done': 'Trafikkhistorikken og totalene ble slettet.',
    'status.alerts': 'Varsler',
    'status.offUnset': 'Av ({variable} er ikke angitt).',
    'status.stateLabel': 'Tilstand',
    'status.alerts.destination': 'Mål',
    'status.alerts.secretRest': '(resten av adressen er hemmelig og vises ikke)',
    'status.alerts.lastDelivery': 'Siste levering',
    'status.alerts.lastTest': 'Siste test',
    'status.alerts.nothing': 'ingenting sendt ennå',
    'status.alerts.delivered': 'Levert',
    'status.alerts.failed': 'Mislyktes',
    'status.alerts.send': 'Send testvarsel',
    'status.alerts.sendTo': 'Send testvarsel til målet {name}',
    'status.alerts.limited':
        'Ingen test ble sendt: en gikk til {host} for under {seconds} sekunder siden. Vent litt og trykk på knappen igjen.',
    'status.alerts.testOk': 'Testvarsel sendt til {host}: OK. Det skal ha kommet frem nå.',
    'status.alerts.testFailed': 'Testvarsel sendt til {host}: mislyktes.',
    'status.alerts.note':
        'En test er et ekte varsel, merket som test, og sendes på samme måte som alle andre varsler; denne siden venter opptil 5 sekunder på svaret. Høyst én test per mål hvert {seconds}. sekund.',
    'status.traffic': 'Trafikkmåling',
    'status.traffic.udp': 'Lytter på (UDP)',
    'status.traffic.upload': 'Telling av opplasting',
    'status.traffic.uploadOff': '(TRAFFIC_UPLOAD er ikke angitt)',
    'status.traffic.accepted': 'Pakker godtatt',
    'status.traffic.ignored': 'Pakker ignorert',
    'status.traffic.note':
        'Talt siden {product} startet. En pakke ignoreres når avsenderen ikke er tillatt, eller når den ikke er en av logglinjene til nginx.',
    'status.admin': 'Adminsider',
    'status.admin.listening': 'Lytter på',
    'status.admin.bind': '{host}, port {port}',
    'status.admin.allInterfaces': 'alle grensesnitt',
    'status.admin.theme': 'Standardtema',
    'status.admin.language': 'Standardspråk',
    'status.check.password.title': 'Lengden på adminpassordet',
    'status.check.password.ok': 'Adminpassordet har minst {min} tegn.',
    'status.check.password.short': 'Adminpassordet er kortere enn {min} tegn.',
    'status.check.bind.title': 'Adminsidene på en loopback- eller privat adresse',
    'status.check.bind.unknown': 'Adressen adminsidene lytter på, er ikke kjent.',
    'status.check.bind.wildcard':
        'Adminsidene lytter på alle nettverksgrensesnitt (0.0.0.0), port {port}: alle som kan nå den porten, får opp passordspørsmålet, og passordet sendes ukryptert med mindre en proxy legger til TLS. I en container er dette vanlig og greit så lenge porten ikke er publisert, eller bare er publisert på en loopback- eller privat adresse (for eksempel "127.0.0.1:{port}:{port}"). Utenfor en container setter du ADMIN_HOST til 127.0.0.1 eller til en privat adresse.',
    'status.check.bind.private': 'De lytter på {host}, en loopback- eller privat adresse.',
    'status.check.bind.public':
        'De lytter på {host}, en offentlig adresse: passordspørsmålet er åpent mot internett. Sett ADMIN_HOST til 127.0.0.1 eller til en privat adresse.',
    'status.check.bind.localhost': 'De lytter på localhost.',
    'status.check.bind.name': 'De lytter på navnet «{host}»; {product} kan ikke avgjøre om det er en privat adresse.',
    'status.check.policy.title': 'Regelsettet kommer ikke fra headere i gammel stil',
    'status.check.policy.file': 'Regelsettet kommer fra en konfigurasjonsfil, som besøkende ikke kan påvirke.',
    'status.check.policy.secret':
        'Regelsettet kommer fra forespørselsheadere med hemmelig prefiks, som besøkende ikke kan gjette.',
    'status.check.policy.unknown': 'Regelsettets kilde er ikke kjent.',
    'status.check.state.title': 'Tilstandsfilen har rettighetene 0600',
    'status.check.state.none': 'Ingen tilstandsfil brukes (STATE_FILE er ikke angitt).',
    'status.check.state.unreadable': 'Tilstandsfilen kunne ikke undersøkes.',
    'status.check.state.ok':
        'Bare brukeren {product} kjører som, kan lese filen, som inneholder adressene til besøkende.',
    'status.check.state.wrong':
        'Filen har rettighetene {mode}. Den inneholder adressene til besøkende og bør derfor bare kunne leses av brukeren {product} kjører som (0600). {product} setter det ved neste skriving.',
    'status.check.alerts.title': 'HTTPS for varslingsmål',
    'status.check.alerts.off': 'Varsler er av.',
    'status.check.alerts.ok': 'Alle varslingsmål nås over HTTPS.',
    'status.check.alerts.plain': {
        one: '{hosts} nås over vanlig http, som {product} bare godtar for private adresser og lokale navn. Adressene til besøkende og etiketter sendes ukryptert, så sørg for at trafikken holder seg i ditt eget nettverk.',
        other: '{hosts} nås over vanlig http, som {product} bare godtar for private adresser og lokale navn. Adressene til besøkende og etiketter sendes ukryptert, så sørg for at trafikken holder seg i ditt eget nettverk.',
    },
    'status.check.lockout.title': 'Utestengelse etter feil gjetninger',
    'status.check.lockout.detail':
        '{limit} feil nøkler, koder eller invitasjonslenker fra én adresse innen {minutes} minutter stenger den ute fra innlogging resten av de {minutes} minuttene; med IPv6 stenges et helt /56 eller /48 ute når flere av adressene der er det. Mange feil forsøk på én tjeneste fra mange adresser gjør at den bare ser på ett innloggingsforsøk med noen sekunders mellomrom. Etter {limit} feil adminpassord besvares hvert nye feil passord sakte; riktig passord virker alltid. Disse tallene er faste.',
    'unsaved.title': 'Ikke lagret',
    'unsaved.body':
        'Endringen har trådt i kraft, men kunne ikke lagres i tilstandsfilen, så en omstart av {product} ville gjøre den om. Loggen sier hvorfor. Gjør den på nytt når Status-siden ikke lenger sier at den siste skrivingen mislyktes.',
    'unsaved.continue': 'Fortsett',
    'unsaved.relink':
        'Den nye lenken virker nå, men kunne ikke lagres i tilstandsfilen: etter en omstart av {product} ville den gamle lenken virke igjen og ikke denne. Loggen sier hvorfor.',
};
