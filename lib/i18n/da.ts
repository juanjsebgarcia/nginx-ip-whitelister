import type { Messages } from './en-GB.ts';

// Danish (da).
//
// Glossary:
//   service   -> tjeneste
//   visitor   -> besøgende
//   key       -> nøgle
//   invite    -> invitation
//   let in / whitelist -> lukke ind (lukket ind) / hvidliste
//   idle      -> inaktiv; idle timeout -> timeout ved inaktivitet
//   lockout   -> spærring (spærret)
//   live      -> Live (the switch); a live invite -> gældende invitation
//   proxy     -> proxy (reverse proxy -> reverse proxy)
//   label     -> etiket
//   policy    -> regelsæt
//   request   -> anmodning
//   header    -> header
//   snippet   -> kodestykke
//   traffic accounting -> trafiktælling
//   setup     -> opsætning; "Check setup" -> Tjek opsætning
//   kick      -> smide ud
//   revoke    -> tilbagekalde
//   pending / in use / ended / expired / revoked -> afventer / i brug / afsluttet / udløbet / tilbagekaldt
//   alert     -> alarm (test alert -> testalarm)
//   state file -> tilstandsfil; config file -> konfigurationsfil
//   admin pages -> adminsiderne
//   one-time code -> engangskode

export const da: Messages = {
    // ---- the frame of every page ----
    'nav.label': 'Hovedmenu',
    'nav.overview': 'Oversigt',
    'nav.sites': 'Tjenester',
    'nav.keys': 'Nøgler',
    'nav.invites': 'Invitationer',
    'nav.setup': 'Opsætning',
    'nav.activity': 'Aktivitet',
    'nav.status': 'Status',
    'frame.skip': 'Spring til indholdet',
    'theme.label': 'Tema',
    'theme.current': 'Tema: {name}',
    'theme.auto': 'Automatisk (følg enheden)',
    'theme.light': 'Lyst',
    'theme.dark': 'Mørkt',
    'theme.contrast': 'Høj kontrast',
    'theme.rain': 'Digital regn',
    'theme.hackerman': 'Hackerman',
    'theme.router': 'Router, 2004',
    'theme.console': 'Konsolgrå',
    'theme.teletext': 'Tekst-tv',
    'language.label': 'Sprog',
    'language.current': 'Sprog: {name}',
    'language.current.auto': 'Sprog: Automatisk ({name})',
    'language.auto': 'Automatisk',
    'lock.attention': {
        one: 'Sikkerhedstjekliste: {count} punkt kræver opmærksomhed',
        other: 'Sikkerhedstjekliste: {count} punkter kræver opmærksomhed',
    },
    'lock.ok': 'Sikkerhedstjekliste: ingen kendte problemer',
    'toolbar.label': 'Opdatering',
    'toolbar.updated': 'Opdateret {time}',
    'toolbar.refresh': 'Opdater',
    'toolbar.live': 'Live',
    'toolbar.noNew': 'Intet nyt, siden siden blev indlæst',
    'toolbar.new': 'Ny aktivitet: siden er netop blevet opdateret',
    'toolbar.newClick': 'Ny aktivitet, siden siden blev indlæst: klik for at opdatere',

    // ---- words used in many places ----
    'common.unknown': 'ukendt',
    'common.none': 'ingen',
    'common.on': 'til',
    'common.off': 'fra',
    'common.idleTimeout': 'Timeout ved inaktivitet',
    'common.copy': 'Kopiér',
    'common.siteNamed': 'Tjenesten {name}',
    'common.siteQuoted': 'Tjenesten ”{name}”',
    'col.site': 'Tjeneste',
    'col.visitor': 'Besøgende',
    'col.keys': 'Nøgler',
    'col.key': 'Nøgle',
    'col.ip': 'IP',
    'col.who': 'Hvem',
    'col.country': 'Land',
    'col.signedIn': 'Logget ind',
    'col.timeLeft': 'Tid tilbage',
    'col.idleLeft': 'Inaktivitet tilbage',
    'col.lastSeen': 'Sidst set',
    'col.requests': 'Anmodninger',
    'col.data': 'Data',
    'col.actions': 'Handlinger',
    'col.activeIps': "Aktive IP'er",
    'col.colour': 'Farve',
    'col.expiry': 'Udløb',
    'col.lastUsed': 'Sidst brugt',
    'col.label': 'Etiket',
    'col.status': 'Status',
    'col.created': 'Oprettet',
    'col.lastProxyRequest': 'Seneste anmodning fra proxyen',
    'col.lastTraffic': 'Seneste trafikmeddelelse fra proxyen',
    'data.down': 'ned',
    'data.up': 'op',

    // ---- times ----
    'time.justNow': 'lige nu',
    'time.ago': 'for {time} siden',
    'time.under1s': 'under 1 s',
    'time.expired': 'udløbet',
    'time.none': 'ingen tid',

    // ---- labels the pages make up for keys and invites ----
    'label.hidden': '(skjult)',
    'label.none': '(ingen etiket)',
    'label.keyN': 'nøgle #{n}',
    'label.invite': '{label} (invitation)',
    'label.inviteHint': '(invitation)',

    // ---- what the script says ----
    'js.confirm': 'Er du sikker?',
    'js.copied': 'Kopieret',
    'js.copyManual': 'Tryk Ctrl+C, eller tryk længe for at kopiere',
    'js.imIn': 'Jeg er inde.',
    'js.power': 'Strøm',

    // ---- charts ----
    'chart.requests24h': 'Anmodninger, seneste 24 timer',
    'chart.data24h': 'Data, seneste 24 timer',
    'chart.dataDown24h': 'Data ned, seneste 24 timer',
    'chart.dataUp24h': 'Data op, seneste 24 timer',
    'chart.summary': 'Seneste 24 timer: i alt {total}, travleste kvarter {peak}',
    'chart.requests': { one: '{count} anmodning', other: '{count} anmodninger' },
    'chart.sent': '{amount} sendt til besøgende',
    'chart.received': '{amount} modtaget fra besøgende',

    // ---- overview ----
    'overview.empty': 'Ingen tjeneste har været brugt endnu. Tjenester vises her, så snart en besøgende når et af dem.',
    'overview.lead': '{visitors} lukket ind på {sites}.',
    'overview.lead.visitors': { one: '{count} besøgende er', other: '{count} besøgende er' },
    'overview.lead.sites': { one: '{count} tjeneste', other: '{count} tjenester' },
    'stat.visitorsNow': 'Besøgende nu',
    'stat.dataToday': 'Data i dag',
    'stat.requestsToday': 'Anmodninger i dag',
    'stat.pendingInvites': 'Afventende invitationer',
    'stat.latestLogin': 'Seneste login',
    'stat.notAvailable': 'ikke tilgængelig',
    'stat.noneYet': 'ingen endnu',

    // ---- the network map ----
    'map.title': 'Netværkskort',
    'map.empty':
        'Ingen er lukket ind lige nu. Når nogen logger ind, tegnes de her med en linje til hver tjeneste, de kan nå.',
    'map.head.through': 'lukket ind via {product} · {total} nu',
    'map.head.via': 'via {product}',
    'map.noVisitors': 'ingen besøgende',
    'map.visitors': { one: '{count} besøgende', other: '{count} besøgende' },
    'map.idle': 'inaktiv',
    'map.idleFor': 'inaktiv {time}',
    'map.ending': 'ophører snart',
    'map.left': '{time} tilbage',
    'map.seen': 'set {when}',
    'map.state.ending': 'Ophører snart',
    'map.state.idle': 'Inaktiv',
    'map.state.active': 'Aktiv',
    'map.group.idle': { one: '{count} inaktiv', other: '{count} inaktive' },
    'map.group.more': { one: '{count} mere', other: '{count} flere' },
    'map.group.show': 'vis dem',
    'map.group.seeSites': 'se Tjenester',
    'map.group.idleVisitors': { one: '{count} inaktiv besøgende', other: '{count} inaktive besøgende' },
    'map.group.moreVisitors': { one: '{count} besøgende mere', other: '{count} flere besøgende' },
    'map.group.idleTitle': {
        one: '{count} inaktiv besøgende: vis på kortet',
        other: '{count} inaktive besøgende: vis dem på kortet',
    },
    'map.group.moreTitle': {
        one: '{count} besøgende mere, som står på tjenesternes sider',
        other: '{count} flere besøgende, som står på tjenesternes sider',
    },
    'map.group.notDrawn': 'Ikke tegnet',
    'map.group.selectHint': 'Vælg den for at vise dem på kortet.',
    'map.group.fullHint': 'Kortet er fuldt; de står på siderne for deres tjenester.',
    'map.siteTitle': 'Tjenesten {name}, {line}',
    'map.visitorTitle': '{label}, {ip}, lukket ind på {sites}, {line}',
    'map.card.lately': 'På det seneste',
    'map.card.down': 'Ned',
    'map.card.up': 'Op',
    'map.card.seenFrom': 'Set fra',
    'map.card.toVisitors': 'Til besøgende',
    'map.card.fromVisitors': 'Fra besøgende',
    'map.card.quiet': 'Stille',
    'map.card.nobody': 'Ingen er lukket ind på denne tjeneste lige nu.',
    'map.card.andMore': { one: 'og {count} mere', other: 'og {count} flere' },
    'device.tv': 'tv',
    'device.phone': 'telefon',
    'device.tablet': 'tablet',
    'device.computer': 'computer',
    'device.app': 'app',
    'map.legend': 'Hver linje er én besøgende, der er lukket ind på én tjeneste.',
    'map.legend.traffic':
        'En bredere linje bærer mere data, prikkerne bevæger sig i den retning, det meste går, og en stiplet linje er inaktiv.',
    'map.legend.fold': '{a}Fold de inaktive besøgende væk{/a}.',
    'map.legend.hiddenSites': {
        one: '{count} tjeneste mere kunne ikke være på kortet; alle står på siden Tjenester.',
        other: '{count} flere tjenester kunne ikke være på kortet; alle står på siden Tjenester.',
    },
    'map.words.title': 'Tjenester og de besøgende, der er lukket ind på hvert af dem',
    'map.words.visitor': '{who}, {ip}, {left} tilbage, sidst set {seen}',

    // ---- sites ----
    'sites.empty': 'Ingen tjeneste har været brugt endnu.',
    'crumbs.label': 'Brødkrummesti',
    'site.rulesPerRequest': 'Denne tjenestes regelsæt følger med hver anmodning, så dets regler vises ikke her.',
    'site.rules': 'Adgangen gælder i højst {fixed} og ophører efter {idle} uden anmodninger; {keys}.',
    'site.rules.keys': { one: '{count} nøgle', other: '{count} nøgler' },
    'site.activity24h': 'Aktivitet, seneste 24 timer',
    'site.chartsNote': 'Diagrammerne ligger i hukommelsen og starter forfra, når {product} genstartes.',
    'site.visitors': 'Besøgende',
    'site.nobody': 'Ingen er lukket ind lige nu.',
    'site.you': 'dig',
    'site.kick': 'Smid ud',
    'site.kickIp': 'Smid {ip} ud',
    'site.kickEveryone': 'Smid alle ud',
    'site.confirmKick': 'Smid {ip} ud? Adressen skal logge ind igen.',
    'site.confirmKickAll': 'Ryd hele denne tjeneste? Alle skal logge ind igen.',
    'site.keyExpired': 'nøglen er udløbet',
    'site.keyEndsIn': 'nøglen udløber om {time}',
    'site.notSinceStart': 'ikke siden start',
    'bykey.title': 'Pr. nøgle',
    'bykey.basisBoth':
        'Siden {product} startede, efter data. For hver nøgle viser den øverste bjælke, {down}ned, hvad der blev sendt til dens besøgende, og den lysere nederste bjælke, {up}op, hvad de sendte; begge har samme skala.',
    'bykey.basisData': 'Siden {product} startede, efter sendte data.',
    'bykey.basisRequests': 'Siden {product} startede, efter tilladte anmodninger.',
    'bykey.empty': 'Intet er talt endnu.',
    'bykey.unattributed': '(ikke tilskrevet)',
    'notFound.title': 'Ikke fundet',
    'notFound.site': 'Der findes ikke nogen sådan tjeneste.',
    'notFound.visitor': 'Adressen er ikke længere på listen: den blev smidt ud, eller dens adgang ophørte.',
    'notFound.backSites': 'Tilbage til tjenesterne',
    'notFound.backSite': 'Tilbage til tjenesten',

    // ---- one visitor ----
    'visitor.title': 'Besøgende {ip}',
    'visitor.details': 'Detaljer',
    'visitor.copyIp': 'Kopiér IP',
    'visitor.letInBy': 'Lukket ind via',
    'visitor.viaInvite': 'en invitation, {b}{label}{/b}',
    'visitor.viaKeyHint': 'en nøgle ({hint})',
    'visitor.viaKey': 'nøglen {b}{label}{/b}',
    'visitor.signedInAgo': '{when} (for {time} siden)',
    'visitor.accessEnds': 'Adgangen ophører',
    'visitor.accessEndsIn': '{when}, om {time}',
    'visitor.idleNone': 'ingen: kun tiden ovenfor afslutter adgangen',
    'visitor.idleEnds': 'ophører om {time} uden anmodninger',
    'visitor.itsKey': 'Den besøgendes nøgle',
    'visitor.events': 'Seneste hændelser',
    'visitor.noEvents': 'Intet er registreret for denne adresse.',
    'visitor.eventsNote':
        'Hændelser ligger kun i hukommelsen; de ældste fjernes, og alle går tabt, når {product} genstartes.',

    // ---- the activity feed ----
    'activity.note': {
        one: 'Den seneste sikkerhedshændelse ({count}), nyeste først: logins, logouts, udsmidninger, invitationer, forkerte nøgler og mislykkede adminlogins. Hændelserne ligger kun i hukommelsen: listen rummer højst 500 og starter tom, når {product} genstartes.',
        other: 'De seneste {count} sikkerhedshændelser, nyeste først: logins, logouts, udsmidninger, invitationer, forkerte nøgler og mislykkede adminlogins. Hændelserne ligger kun i hukommelsen: listen rummer højst 500 og starter tom, når {product} genstartes.',
    },
    'activity.empty': 'Der er ikke sket noget, siden {product} startede.',
    'severity.info': 'Info',
    'severity.notice': 'Bemærk',
    'severity.warning': 'Advarsel',
    'severity.alert': 'Alarm',
    'event.login': '{b}{label}{/b} loggede ind på {site} fra {ip}',
    'event.aKey': 'En nøgle',
    'event.logout': '{label} loggede ud af {site}',
    'event.aVisitor': 'En besøgende',
    'event.kick': '{ip} blev smidt ud af {site} fra adminsiderne',
    'event.anAddress': 'En adresse',
    'event.kickAll': 'Alle blev smidt ud af {site} fra adminsiderne',
    'event.inviteCreated': 'Invitationen {b}{label}{/b} blev oprettet på {site}',
    'event.inviteRedeemed': 'Invitationen {b}{label}{/b} blev åbnet på {site} fra {ip}',
    'event.inviteReuse': 'Invitationen {b}{label}{/b} på {site} blev åbnet fra et andet netværk, {ip}, og afvist',
    'event.inviteRevoked': 'Invitationen {b}{label}{/b} på {site} blev tilbagekaldt',
    'event.inviteRelinked': 'Der blev udstedt et nyt link til invitationen {b}{label}{/b} på {site}',
    'event.failedAttempt': 'En forkert nøgle eller kode blev prøvet på {site} fra {ip}',
    'event.adminLoginFailed': 'En forkert adminadgangskode blev prøvet fra {ip}',
    'event.lockout': '{ip} gættede forkert for mange gange på {site} og er spærret for login i et stykke tid',
    'event.adminLockout': '{ip} gav for mange forkerte adminadgangskoder: flere forkerte besvares langsomt',
    'event.testAlertOk': 'Testalarm sendt til {host}: OK',
    'event.testAlertFailed': 'Testalarm sendt til {host}: mislykkedes',
    'event.times': { one: '({count} gang)', other: '({count} gange)' },

    // ---- keys ----
    'keys.note':
        'Nøgler vises ved deres etiket, aldrig i fuld længde. Totalerne tæller, fra {product} startede. En nøgle uden etiket vises som ”nøgle #N” med sine første og sidste tegn.',
    'keys.empty':
        'Ingen nøgler er kendt. De vises, når regelsættet kommer fra en konfigurationsfil (CONFIG_FILE), og en tjeneste har nøgler.',
    'keys.neverExpires': 'Udløber aldrig',
    'keys.expired': 'Udløbet',
    'keys.expiresSoon': 'Udløber snart',
    'keys.valid': 'Gyldig',
    'keys.since': 'siden {when}',
    'keys.until': 'indtil {when}',

    // ---- invites ----
    'invites.unavailable':
        'Invitationer er ikke tilgængelige: de kræver, at regelsættet ligger i en konfigurationsfil (CONFIG_FILE).',
    'invites.memoryOnly':
        'Invitationer ligger kun i hukommelsen og går tabt, når {product} genstartes. Angiv STATE_FILE for at bevare dem.',
    'invites.noKeys': 'Denne tjeneste har ingen nøgler, så det lukker alle ind og har ikke brug for invitationer.',
    'invites.placeholder': 'Hvem er den til?',
    'invites.linkWorksFor': 'Linket virker i',
    'invites.accessLasts': 'Adgangen varer',
    'invites.create': 'Opret invitation',
    'invites.new.title': 'Opret en invitation til tjenesten ”{site}”',
    'invites.hint': 'Når du har oprettet en invitation, vises dens link og en QR-kode én gang.',
    'invites.hintPublicUrl':
        'Angiv {c}publicUrl{/c} for denne tjeneste i konfigurationsfilen for at få et fuldt link og en QR-kode.',
    'invites.hours': { one: '{count} time', other: '{count} timer' },
    'invites.days': { one: '{count} dag', other: '{count} dage' },
    'invites.newLink': 'Nyt link',
    'invites.newLink.title': 'Nyt link til invitationen ”{label}”',
    'invites.newLink.warning':
        'Et nyt link erstatter det eksisterende: det link og den QR-kode, du allerede har delt, holder op med at virke.',
    'invites.newLink.facts':
        'Til ”{label}” på tjenesten ”{site}”. Det nye link kan åbnes første gang indtil {until}, ligesom det gamle. Adgangen varer {duration}; timeout ved inaktivitet: {idle}.',
    'invites.newLink.confirm': 'Opret nyt link',
    'invites.relinked.title': 'Nyt link oprettet',
    'invites.error.notPending':
        'Et nyt link kan kun oprettes til en invitation, der stadig afventer: ikke åbnet, ikke udløbet og ikke tilbagekaldt.',
    'invites.minutes': { one: '{count} minut', other: '{count} minutter' },
    'invites.custom': 'Egen tid…',
    'invites.customHint': 'bruges, når ”Egen tid” er valgt',
    'invites.customAmount': '{field}: egen tid',
    'invites.customUnit': '{field}: enhed',
    'invites.unit.minutes': 'minutter',
    'invites.unit.hours': 'timer',
    'invites.unit.days': 'dage',
    'invites.error.customWhole': '{field}: angiv den egne tid som et helt tal, uden decimaler.',
    'invites.error.customRange': '{field}: en egen tid skal være mellem {min} og {max}.',
    'invites.error.idleLonger':
        'Timeout ved inaktivitet ({idle}) kan ikke være længere, end adgangen varer ({access}).',
    'invites.idleDefault': 'tjenestens standard',
    'invites.idleNone': 'ingen (kun adgangens varighed afslutter den)',
    'invites.none': 'Ingen invitationer.',
    'invites.badge.pending': 'Afventer',
    'invites.badge.active': 'I brug',
    'invites.badge.ended': 'Afsluttet',
    'invites.badge.revoked': 'Tilbagekaldt',
    'invites.badge.expired': 'Udløbet',
    'invites.pendingUntil': 'afventer indtil {time}',
    'invites.redeemedActive': 'åbnet {at} af {ip}, adgangen ophører {ends}',
    'invites.redeemedEnded': 'åbnet {at} af {ip}, adgangen ophørte før tid (inaktiv eller fjernet)',
    'invites.revokedAt': 'tilbagekaldt {time}',
    'invites.expiredUnused': 'udløb {time}, aldrig brugt',
    'invites.redeemedExpired': 'åbnet {at} af {ip}, udløb {ends}',
    'invites.revoke': 'Tilbagekald',
    'invites.revokeTitle': 'få linket til at holde op med at virke',
    'invites.confirmRevoke':
        'Tilbagekald denne invitation? Linket holder op med at virke, og dens IP fjernes, hvis den har været brugt.',
    'invites.back': 'Tilbage til invitationerne',
    'invites.error.method': 'Invitationsanmodning med metoden {method}.',
    'invites.error.unavailable':
        'Invitationer kræver, at regelsættet ligger i en konfigurationsfil (CONFIG_FILE), og er ikke tilgængelige her.',
    'invites.error.body': 'Anmodningens indhold mangler eller er for stort.',
    'invites.error.token': 'Invitationsanmodning med manglende eller forkert token.',
    'invites.error.noKeys': 'Invitationer kan kun oprettes for en tjeneste, der har nøgler.',
    'invites.error.labelRequired': 'Etiketten skal udfyldes.',
    'invites.error.labelLong': 'Etiketten er længere end {max} tegn.',
    'invites.error.labelControl': 'Etiketten indeholder et kontroltegn eller et usynligt tegn.',
    'invites.error.times': 'Vælg en af de tilbudte tider.',
    'invites.error.limit':
        'Tjenesten ”{site}” har allerede {max} gældende invitationer (afventende eller i brug), hvilket er grænsen. Tilbagekald en først.',
    'invites.error.noSuch': 'Der findes ingen sådan invitation.',
    'invites.error.notLive': 'Den invitation gælder ikke længere, så der er intet at tilbagekalde.',
    'invites.created.title': 'Invitation oprettet',
    'invites.created.body':
        'Til ”{label}” på tjenesten ”{site}”. Linket kan åbnes første gang indtil {until}. Når det er åbnet, virker det kun fra det netværk, i {duration}.',
    'invites.created.once':
        '{b}Dette link vises kun én gang.{/b} {product} gemmer ikke tokenet og kan derfor ikke vise det igen.',
    'invites.created.qrLabel': 'QR-kode for invitationslinket',
    'invites.created.qrCaption':
        'Scan koden med gæstens enhed for at åbne linket dér. Det første netværk, der åbner det, er det, der får adgang.',
    'invites.created.qrRefused':
        'Der vises ingen QR-kode: linket er længere end de {max} byte, som {product} kan lægge i en. Kopiér linket i stedet.',
    'invites.created.noPublicUrl':
        'Denne tjeneste har ingen {c}publicUrl{/c}-indstilling, så kun slutningen af linket vises, uden QR-kode: sæt den efter tjenestens adresse, for eksempel {c}https://your.domain{/c} efterfulgt af teksten ovenfor.',

    // ---- the Setup page, and what a site's page says of it ----
    'setup.title': 'Opsætning af proxy',
    'setup.pointer':
        'Teksten, der skal indsættes i proxyen, og knappen ”Tjek opsætning” for denne tjeneste findes på {a}siden Opsætning{/a}.',
    'setup.intro':
        'For hver tjeneste: teksten, der skal indsættes i reverse proxyen, og knappen ”Tjek opsætning”, som viser, om proxyen er koblet rigtigt til. Kodestykkerne indeholder ingen nøgle, kode eller adgangskode: kun tjenestens navn, adressen på {product}, porte og timeouts.',
    'setup.once.title': 'Obligatorisk global trafikopsætning',
    'setup.global.off':
        'Trafiktællingen er slået fra ({c}TRAFFIC_SYSLOG_PORT{/c} er ikke angivet), så proxyen behøver ingen global opsætning: kun teksten til hver tjeneste nedenfor.',
    'setup.global.lead':
        'Trafiktællingen kræver én linje for hele Nginx Proxy Manager, ikke pr. proxyvært. Uden den afvises proxyværterne nedenfor, fordi formatnavnet er ukendt.',
    'setup.global.step.file':
        'Læg denne linje i filen {file} (i {c}/data{/c}-volumen; opret filen, hvis den ikke findes):',
    'setup.global.step.restart': 'Genstart Nginx Proxy Manager.',
    'setup.global.working': 'Trafikmeddelelser kommer frem. Accepteret, siden {product} startede: {accepted}.',
    'setup.global.notSeen': 'Ikke set endnu',
    'setup.global.notSeenDetail':
        'Der er ikke kommet nogen trafikmeddelelse, siden {product} startede. Kontrollér, at linjen nedenfor er på plads, og at Nginx Proxy Manager er genstartet, at hver proxyvært har sin tekst fra denne side, og at proxyen kan nå {address} via UDP. Åbn derefter en tjeneste gennem proxyen.',
    'setup.global.ignored':
        'Meddelelser, der kom frem, men blev ignoreret: {ignored}. Afsenderen er ikke tilladt, eller det er ikke loglinjer fra nginx; se {a}Trafiktælling på siden Status{/a}.',
    'setup.once.nginx':
        'Almindelig nginx kræver samme linje i sin {c}http{/c}-blok; teksten under ”Almindelig nginx” for hver tjeneste nedenfor indeholder den.',
    'setup.never': 'Aldrig',
    'setup.sinceStart': 'siden {product} startede',
    'setup.lookedRight': 'Så rigtigt ud',
    'setup.lookedWrong': 'Så forkert ud',
    'setup.state.proxyOk': 'Proxyen spørger',
    'setup.state.proxyNever': 'Proxyen har ikke spurgt',
    'setup.state.proxyWrong': 'Proxyens anmodning ser forkert ud',
    'setup.state.traffic': 'Trafik kommer frem',
    'setup.state.noTraffic': 'Ingen trafik endnu',
    'setup.check': 'Tjek opsætning',
    'setup.checkAgain': 'Tjek igen',
    'setup.checkFor': 'Tjek opsætning for tjenesten {site}',
    'setup.checkAgainFor': 'Tjek igen for tjenesten {site}',
    'setup.checkNote':
        'Viser, at reverse proxyen spørger {product} om denne tjeneste og sender det, {product} har brug for. Der oprettes et link, som virker én gang, i {minutes} minutter; at åbne det lukker ingen ind.',
    'setup.started': 'Tjekket startede {time}.',
    'setup.open':
        'Åbn dette link {b}på en telefon, der bruger mobildata, med Wi-Fi slået fra{/b}, så anmodningen kommer udefra og ikke fra dit hjemmenetværk:',
    'setup.noPublicUrl':
        'Denne tjeneste har ingen {c}publicUrl{/c}-indstilling, så kun slutningen af linket vises: sæt tjenestens adresse foran, for eksempel {c}https://your.domain{/c} efterfulgt af teksten ovenfor.',
    'setup.expect':
        'Telefonen viser sandsynligvis en fejlside ("403 Forbidden"). Det er forventet: linket lukker ingen ind, det lader kun {product} se, hvad proxyen sender. Det registreres én gang, virker indtil {time} og ligger kun i hukommelsen. Tryk bagefter på Opdater øverst på denne side (eller slå Live til).',
    'setup.badge.pass': 'OK',
    'setup.badge.warn': 'Advarsel',
    'setup.badge.fail': 'Problem',
    'setup.badge.info': 'Note',
    'setup.badge.wait': 'Venter',
    'setup.verdict.pass': 'Alle tjek bestået: proxyen sender det, {product} har brug for til denne tjeneste.',
    'setup.verdict.warn': {
        one: 'Proxyen når {product}, med {count} advarsel: se nedenfor.',
        other: 'Proxyen når {product}, med {count} advarsler: se nedenfor.',
    },
    'setup.verdict.fail': { one: '{count} problem fundet.', other: '{count} problemer fundet.' },
    'setup.verdict.alsoWarn': { one: 'Desuden {count} advarsel.', other: 'Desuden {count} advarsler.' },
    'setup.verdict.below': 'Ved hvert punkt står der nedenfor, hvad der skal ændres.',
    'setup.paste': 'Det, der skal indsættes i proxyen',
    'setup.upstreamExplicit': 'Adressen på {product} i disse kodestykker, {address}, kommer fra {c}PROXY_UPSTREAM{/c}.',
    'setup.upstream.lead':
        'Disse kodestykker når {product} på {address}. {product} kan ikke vide, hvordan din proxy når den, så kontrollér dette:',
    'setup.upstream.host':
        '{host} er navnet på containeren med {product} på det Docker-netværk, den deler med proxyen ({hostname} i eksempelfilen til compose).',
    'setup.upstream.port': '{port} er {c}PORT{/c}.',
    'setup.upstream.change':
        'Hvis proxyen når den via et andet navn eller en anden adresse, så ret det i teksten, du indsætter, eller angiv {c}PROXY_UPSTREAM{/c} (for eksempel {example}), så bruger kodestykkerne den.',
    'setup.headerMode':
        'Denne {product} henter sit regelsæt fra anmodningsheadere, så proxyen skal også have sine {c}proxy_set_header x-nipw-...{/c}-linjer i den samme {c}location = /__auth{/c}-blok. De indeholder dine nøgler og vises derfor aldrig her.',
    'setup.npm.intro':
        'Redigér proxyværten, åbn fanen {b}Advanced{/b}, og indsæt dette i ”Custom Nginx Configuration”:',
    'setup.npm.alsoOnce': 'Den kræver også den ene linje for hele Nginx Proxy Manager, {a}øverst på denne side{/a}.',
    'setup.nginx.summary': 'Almindelig nginx',
    'setup.nginx.intro':
        'Til nginx uden Nginx Proxy Manager. Modulet {c}auth_request{/c} er påkrævet (tjek med {c}nginx -V{/c}). Kommentarerne siger, hvilken blok hver del hører til i.',
    'setup.caddy.summary': 'Caddy (ikke testet)',
    'setup.caddy.intro': 'Tilpasset fra det oprindelige projekts eksempel og endnu ikke testet mod denne version.',
    'setup.caddy.traffic': 'Trafiktællingen læser kun adgangsloggen fra nginx, så her er der intet til den.',
    'setup.tooMany':
        '{max} tjek venter allerede, hvilket er grænsen. Vent, til et er færdigt (de slutter efter {minutes} minutter), og prøv igen.',

    // ---- what the setup checker found ----
    'probe.reached.title': 'Anmodningen nåede {product}',
    'probe.reached.detail': '{time}, fra {browser}.',
    'probe.browser.on': '{browser} på {system}',
    'probe.browser.unknown': 'ukendt (ingen User-Agent)',
    'probe.browser.other': 'en anden klient',
    'probe.waiting.title': 'Venter på, at linket bliver åbnet',
    'probe.waiting.detail': 'Der er ikke kommet noget endnu. Linket virker indtil {time}.',
    'probe.expired.title': 'Ingen anmodning med linket nåede {product}',
    'probe.expired.detail':
        'Linket blev ikke åbnet i tide, eller proxyen spurgte aldrig {product} om det. Tjek, at kodestykket er gemt på den proxyvært, der betjener denne tjeneste, at værten er slået til, og at adressen efter proxy_pass er en, hvor proxyen kan nå {product} (ellers står der "host not found" eller "connect() failed" i proxyens fejllog). Kør derefter tjekket igen.',
    'probe.uri.ok.title': 'X-Original-URI kom frem',
    'probe.uri.ok.detail': '{product} så den adresse, den besøgende bad om, og det er dér, den leder efter en nøgle.',
    'probe.uri.missing.title': 'Ingen X-Original-URI',
    'probe.uri.missing.detail': 'En anmodning til denne tjeneste nåede {product} {time} uden X-Original-URI.',
    'probe.uri.fix':
        'Tilføj "proxy_set_header X-Original-URI $request_uri;" i blokken "location = /__auth". Uden den kan {product} ikke se den adresse, den besøgende bad om, og ser derfor hverken dette link eller nogen nøgle.',
    'probe.other.title': 'Proxyen spørger faktisk {product} om denne tjeneste',
    'probe.other.detail': {
        one: '{count} anmodning til denne tjeneste har nået {product}, siden tjekket startede, ingen med linket. Hvis linket er blevet åbnet, indeholder X-Original-URI ikke hele adressen: værdien skal være $request_uri (ikke $uri, som udelader alt efter "?").',
        other: '{count} anmodninger til denne tjeneste har nået {product}, siden tjekket startede, ingen med linket. Hvis linket er blevet åbnet, indeholder X-Original-URI ikke hele adressen: værdien skal være $request_uri (ikke $uri, som udelader alt efter "?").',
    },
    'probe.site.ok.title': 'Proxyen spurgte om denne tjeneste',
    'probe.site.other.title': 'Proxyen spurgte om en anden tjeneste',
    'probe.site.other.impossible':
        'Anmodningen nåede {product} som {asked}, hvilket ikke er et muligt tjenestenavn (kun bogstaver og cifre), men dette er tjenesten {site}.',
    'probe.site.other.known':
        'Anmodningen nåede {product} som {asked}, hvilket er tjenesten {other}, men dette er tjenesten {site}.',
    'probe.site.other.unknown':
        'Anmodningen nåede {product} som {asked}, hvilket ikke er en tjeneste, {product} kender, men dette er tjenesten {site}.',
    'probe.site.other.fix':
        'Ret slutningen af proxy_pass-linjen til {fix}. Som det er nu, deler denne proxyvært den anden tjenestes nøgler og hvidliste, eller den afvises.',
    'probe.forwarded.missing.title': 'Ingen X-Forwarded-For',
    'probe.forwarded.missing.detail':
        'Proxyen oplyste ikke, hvem den besøgende er, så {product} afviser alle anmodninger. Tilføj "proxy_set_header X-Forwarded-For $realip_remote_addr;" i blokken "location = /__auth".',
    'probe.forwarded.many.title': {
        one: 'X-Forwarded-For indeholdt {count} adresse',
        other: 'X-Forwarded-For indeholdt {count} adresser',
    },
    'probe.forwarded.many.detail':
        'Værdien var "{shown}". {product} skal have præcis én adresse og afviser en liste. Brug "proxy_set_header X-Forwarded-For $realip_remote_addr;", ikke $proxy_add_x_forwarded_for, som føjer adressen til det, den besøgende sendte.',
    'probe.forwarded.invalid.title': 'X-Forwarded-For var ikke en IP-adresse',
    'probe.forwarded.invalid.detail':
        'Værdien var "{shown}". Brug "proxy_set_header X-Forwarded-For $realip_remote_addr;".',
    'probe.forwarded.one.title': 'X-Forwarded-For var én gyldig adresse',
    'probe.address.proxy.title': 'Adressen var proxyen selv, ikke en besøgende',
    'probe.address.proxy.detail':
        'X-Forwarded-For var {ip}, som er proxyens egen adresse: brug "proxy_set_header X-Forwarded-For $realip_remote_addr;". Hvis det allerede står der, blev linket åbnet fra den maskine, proxyen kører på: åbn det i stedet fra en telefon på mobildata.',
    'probe.address.private.title': 'Adressen var privat',
    'probe.address.private.detail':
        'X-Forwarded-For var {ip}, som ikke er en adresse på internettet. Hvis linket blev åbnet fra hjemmenetværket, så kør tjekket igen fra en telefon på mobildata (Wi-Fi slået fra). Hvis det blev åbnet udefra, skjuler noget foran proxyen (en router, der omskriver adresser, portvideresendelse i Docker, en anden proxy eller et CDN) de besøgende: de ville alle dele denne ene adresse, og ét login ville lukke dem alle ind. Sørg først for, at proxyen ser den rigtige adresse (nginx: modulet real_ip).',
    'probe.address.public.title': 'Adressen var offentlig',
    'probe.address.public.detail': '{ip}. Det skal være telefonens adresse, ikke dit hjems.',
    'probe.address.countryUnknown': 'ukendt land',
    'probe.realip.title': 'real_ip ændrer den besøgendes adresse',
    'probe.realip.detail':
        'Forbindelsen kom fra {peer}, og nginx\' real_ip-indstillinger gør den til {claimed}, en adresse taget fra en header i forespørgslen. {product} lukker ind efter forbindelsens adresse, så ingen kan vælge deres egen med den header. Hvis proxyen står bag et CDN, kommer alle besøgende fra CDN\'et og deler dets adresser: opsæt real_ip kun for det CDN, som "Behind a CDN" i dokumentationen om proxyopsætning beskriver. Ellers skal intet ændres.',
    'probe.headers.needed.title': 'Regelsætheadere kom frem',
    'probe.headers.needed.detail': {
        one: '{count} x-nipw-*-header fulgte med anmodningen, som denne tilstand kræver. {product} kan ikke herfra afgøre, om det var proxyen eller den besøgende, der satte den.',
        other: '{count} x-nipw-*-headere fulgte med anmodningen, som denne tilstand kræver. {product} kan ikke herfra afgøre, om det var proxyen eller den besøgende, der satte dem.',
    },
    'probe.headers.missing.title': 'Ingen regelsætheadere kom frem',
    'probe.headers.missing.detail':
        '{product} henter her regelsættet fra x-nipw-*-headere, og ingen fulgte med anmodningen, så den afvises. Tilføj proxy_set_header-linjerne til dem i blokken "location = /__auth".',
    'probe.headers.none.title': 'Ingen x-nipw-*-headere kom frem',
    'probe.headers.none.detail': 'Regelsættet kommer fra konfigurationsfilen, så ingen er nødvendige.',
    'probe.headers.extra.title': 'x-nipw-*-headere kom frem',
    'probe.headers.extra.detail': {
        one: '{count} x-nipw-*-header fulgte med anmodningen. Regelsættet kommer fra konfigurationsfilen, så den ændrer intet og kan fjernes fra proxyen; hvis proxyen ikke sætter den, gjorde den besøgende det, og proxyen sendte den videre. Det er harmløst her, men ville med LEGACY_HEADERS lade en besøgende skrive sit eget regelsæt.',
        other: '{count} x-nipw-*-headere fulgte med anmodningen. Regelsættet kommer fra konfigurationsfilen, så de ændrer intet og kan fjernes fra proxyen; hvis proxyen ikke sætter dem, gjorde den besøgende det, og proxyen sendte dem videre. Det er harmløst her, men ville med LEGACY_HEADERS lade en besøgende skrive sit eget regelsæt.',
    },
    'probe.answer.title': '{product} svarede {status}',
    'probe.answer.allowed':
        'Adressen var allerede lukket ind (eller tjenesten lukker den ind uden nøgle), så telefonen så tjenesten. Selve tjekket lukker ingen ind.',
    'probe.answer.refused':
        'Telefonen så en fejlside, hvilket er rigtigt: tjekket lukker ingen ind, og en besøgende uden nøgle afvises.',
    'problem.noForwarded': 'ingen X-Forwarded-For',
    'problem.proxyOwn': 'X-Forwarded-For var proxyens egen adresse',
    'problem.noUri': 'ingen X-Original-URI',

    // ---- status ----
    'status.intro':
        'Hvordan denne instans er sat op, og om dens dele virker. Intet på denne side er hemmeligt: nøgler, hemmeligheder til engangskoder, adgangskoder, tokens og den private del af alarmadresser vises aldrig.',
    'status.version': 'Version',
    'status.commit': 'Bygget fra commit',
    'status.commitUnknown': '(ikke angivet: {product} kører fra kildekode, eller imaget blev bygget uden {variable})',
    'status.started': 'Startet',
    'status.up': '(oppe i {time})',
    'status.checklist': 'Sikkerhedstjekliste',
    'status.badge.ok': 'OK',
    'status.badge.warn': 'Tjek',
    'status.badge.info': 'Note',
    'status.geoip': 'GeoIP-database',
    'status.policy': 'Regelsæt',
    'status.policy.source': 'Regelsættets kilde: {source}',
    'status.policy.file': 'konfigurationsfilen {path}',
    'status.policy.secret': 'anmodningsheadere med hemmeligt præfiks (HEADER_SECRET)',
    'status.policy.legacy': 'almindelige {c}x-nipw-*{/c}-anmodningsheadere (LEGACY_HEADERS)',
    'status.policy.legacyWarning':
        'LEGACY_HEADERS er slået til: besøgende kan selv sende x-nipw-*-headere, medmindre proxyen fjerner hver eneste af dem. Skift til CONFIG_FILE eller HEADER_SECRET.',
    'status.policy.perRequest':
        'Hver tjenestes regelsæt følger med hver anmodning, så tjenesterne og deres regler kan ikke vises her.',
    'status.policy.secretsNote':
        'Nøgler og hemmeligheder til engangskoder vises aldrig, hverken her eller andre steder.',
    'status.site.totp': 'Engangskoder',
    'status.site.countries': 'Lande',
    'status.site.alwaysLetIn': 'Lukkes altid ind',
    'status.site.endsAfterIdle': 'Ophører efter inaktivitet',
    'status.site.liveInvites': 'Gældende invitationer',
    'status.countries.any': 'alle',
    'status.countries.allowed': 'tilladt: {list}',
    'status.countries.denied': 'afvist: {list}',
    'status.keys.noneNote': '(alle, der består de øvrige regler, lukkes ind)',
    'status.keys.line': '{keys}: {details}',
    'status.keys.count': { one: '{count} nøgle', other: '{count} nøgler' },
    'status.keys.labelled': { one: '{count} med etiket', other: '{count} med etiket' },
    'status.keys.unlabelled': { one: '{count} uden etiket', other: '{count} uden etiket' },
    'status.keys.expiringSoon': {
        one: '{count} udløber inden for 7 dage',
        other: '{count} udløber inden for 7 dage',
    },
    'status.keys.expired': { one: '{count} udløbet', other: '{count} udløbne' },
    'status.state': 'Tilstandsfil',
    'status.state.off':
        'Fra: hvidlister og invitationer ligger kun i hukommelsen og går tabt, når {product} genstartes (STATE_FILE er ikke angivet).',
    'status.state.path': 'Sti',
    'status.state.lastWrite': 'Seneste vellykkede skrivning',
    'status.state.size': 'Størrelse',
    'status.state.entries': 'Poster på hvidlisten',
    'status.state.failing':
        'Den seneste skrivning mislykkedes; {product} prøver igen hvert sekund. Loggen siger hvorfor.',
    'site.chartsNote.kept': 'Diagrammerne gemmes i tilstandsfilen og overlever en genstart.',
    'visitor.eventsNote.kept': 'Hændelser gemmes i tilstandsfilen i 90 dage.',
    'activity.note.kept':
        'Sikkerhedshændelser, de nyeste først. Der vises højst 500; tilstandsfilen gemmer dem i 90 dage.',
    'activity.empty.kept': 'Der er ikke sket noget endnu.',
    'keys.note.kept':
        'Nøgler vises ved deres etiket, aldrig i fuld længde. Totalerne tæller, fra trafikhistorikken begyndte. En nøgle uden etiket vises som ”nøgle #N” med sine første og sidste tegn.',
    'event.trafficReset': 'Trafikhistorikken og totalerne blev slettet fra adminsiderne',
    'status.state.memory': 'i hukommelsen',
    'status.state.schema': 'Skemaversion',
    'status.state.lastFlush': 'Trafik senest gemt',
    'status.state.rows': 'Rækker pr. tabel',
    'status.state.oldest': 'Ældste trafikdata',
    'status.state.preferences': 'Huskede valg',
    'status.state.preferences.browser': 'gemmes af hver browser (STATE_FILE er ikke sat)',
    'status.state.preferences.unset': 'ikke valgt',
    'status.state.preferences.follows': 'ikke valgt (følger browseren)',
    'status.state.preferences.theme': 'Tema: {name}',
    'status.state.preferences.language': 'Sprog: {name}',
    'status.state.preferences.live': 'Live: {state}',
    'status.reset.button': 'Nulstil trafikdata',
    'status.reset.note':
        'Sletter trafikhistorikken og totalerne efter en ekstra bekræftelse. Hvem der er lukket ind, og invitationerne bevares.',
    'status.reset.title': 'Nulstil trafikdata?',
    'status.reset.warning':
        'Dette sletter al trafikhistorik og alle totaler. Hvem der er lukket ind, og invitationerne bevares.',
    'status.reset.confirm': 'Slet trafikdata',
    'status.reset.cancel': 'Annuller',
    'status.reset.done': 'Trafikhistorikken og totalerne blev slettet.',
    'status.alerts': 'Alarmer',
    'status.offUnset': 'Fra ({variable} er ikke angivet).',
    'status.stateLabel': 'Tilstand',
    'status.alerts.destination': 'Destination',
    'status.alerts.secretRest': '(resten af adressen er hemmelig og vises ikke)',
    'status.alerts.lastDelivery': 'Seneste levering',
    'status.alerts.lastTest': 'Seneste test',
    'status.alerts.nothing': 'intet sendt endnu',
    'status.alerts.delivered': 'Leveret',
    'status.alerts.failed': 'Mislykkedes',
    'status.alerts.send': 'Send testalarm',
    'status.alerts.sendTo': 'Send testalarm til destinationen {name}',
    'status.alerts.limited':
        'Der blev ikke sendt nogen test: en blev sendt til {host} for mindre end {seconds} sekunder siden. Vent et øjeblik, og tryk på knappen igen.',
    'status.alerts.testOk': 'Testalarm sendt til {host}: OK. Den burde være kommet frem nu.',
    'status.alerts.testFailed': 'Testalarm sendt til {host}: mislykkedes.',
    'status.alerts.note':
        'En test er en rigtig notifikation, mærket som test, der sendes på samme måde som alle andre alarmer; denne side venter op til 5 sekunder på svaret. Højst én test pr. destination hvert {seconds}. sekund.',
    'status.traffic': 'Trafiktælling',
    'status.traffic.udp': 'Lytter på (UDP)',
    'status.traffic.upload': 'Tælling af upload',
    'status.traffic.uploadOff': '(TRAFFIC_UPLOAD er ikke angivet)',
    'status.traffic.accepted': 'Accepterede pakker',
    'status.traffic.ignored': 'Ignorerede pakker',
    'status.traffic.note':
        'Talt, siden {product} startede. En pakke ignoreres, når afsenderen ikke er tilladt, eller når den ikke er en af loglinjerne fra nginx.',
    'status.admin': 'Adminsider',
    'status.admin.listening': 'Lytter på',
    'status.admin.bind': '{host}, port {port}',
    'status.admin.allInterfaces': 'alle grænseflader',
    'status.admin.theme': 'Standardtema',
    'status.admin.language': 'Standardsprog',
    'status.check.password.title': 'Adminadgangskodens længde',
    'status.check.password.ok': 'Adminadgangskoden har mindst {min} tegn.',
    'status.check.password.short': 'Adminadgangskoden er kortere end {min} tegn.',
    'status.check.bind.title': 'Adminsiderne på en loopback-adresse eller privat adresse',
    'status.check.bind.unknown': 'Adressen, som adminsiderne lytter på, er ikke kendt.',
    'status.check.bind.wildcard':
        'Adminsiderne lytter på alle netværksgrænseflader (0.0.0.0), port {port}: enhver, der kan nå den port, får adgangskodeprompten, og adgangskoden sendes ukrypteret, medmindre en proxy tilføjer TLS. I en container er det normalt og i orden, så længe porten ikke er publiceret, eller kun er publiceret på en loopback-adresse eller privat adresse (for eksempel "127.0.0.1:{port}:{port}"). Uden for en container: sæt ADMIN_HOST til 127.0.0.1 eller til en privat adresse.',
    'status.check.bind.private': 'De lytter på {host}, en loopback-adresse eller privat adresse.',
    'status.check.bind.public':
        'De lytter på {host}, en offentlig adresse: adgangskodeprompten er åben mod internettet. Sæt ADMIN_HOST til 127.0.0.1 eller til en privat adresse.',
    'status.check.bind.localhost': 'De lytter på localhost.',
    'status.check.bind.name': 'De lytter på navnet ”{host}”; {product} kan ikke afgøre, om det er en privat adresse.',
    'status.check.policy.title': 'Regelsættets kilde er ikke ældre headere',
    'status.check.policy.file': 'Regelsættet kommer fra en konfigurationsfil, som besøgende ikke kan påvirke.',
    'status.check.policy.secret':
        'Regelsættet kommer fra anmodningsheadere med hemmeligt præfiks, som besøgende ikke kan gætte.',
    'status.check.policy.unknown': 'Regelsættets kilde er ikke kendt.',
    'status.check.state.title': 'Tilstandsfilens rettigheder er 0600',
    'status.check.state.none': 'Der bruges ingen tilstandsfil (STATE_FILE er ikke angivet).',
    'status.check.state.unreadable': 'Tilstandsfilen kunne ikke undersøges.',
    'status.check.state.ok':
        'Kun den bruger, {product} kører som, kan læse filen, som indeholder de besøgendes adresser.',
    'status.check.state.wrong':
        'Filen har rettighederne {mode}. Den indeholder de besøgendes adresser og bør derfor kun kunne læses af den bruger, {product} kører som (0600). {product} sætter det ved næste skrivning.',
    'status.check.alerts.title': 'HTTPS til alarmdestinationer',
    'status.check.alerts.off': 'Alarmer er slået fra.',
    'status.check.alerts.ok': 'Alle alarmdestinationer nås over HTTPS.',
    'status.check.alerts.plain': {
        one: '{hosts} nås over ukrypteret http, hvilket {product} kun accepterer for private adresser og lokale navne. De besøgendes adresser og etiketter sendes ukrypteret, så sørg for, at trafikken bliver på dit eget netværk.',
        other: '{hosts} nås over ukrypteret http, hvilket {product} kun accepterer for private adresser og lokale navne. De besøgendes adresser og etiketter sendes ukrypteret, så sørg for, at trafikken bliver på dit eget netværk.',
    },
    'status.check.lockout.title': 'Spærring efter forkerte gæt',
    'status.check.lockout.detail':
        '{limit} forkerte nøgler, koder eller invitationslinks fra én adresse inden for {minutes} minutter spærrer adressen for login i resten af de {minutes} minutter; med IPv6 spærres et helt /56 eller /48, når flere af dets adresser er spærret. Mange forkerte gæt på én tjeneste fra mange adresser får den til kun at se på ét loginforsøg med få sekunders mellemrum. Efter {limit} forkerte adminadgangskoder besvares hver yderligere forkert langsomt; den rigtige adgangskode virker altid. Disse tal er faste.',
    'unsaved.title': 'Ikke gemt',
    'unsaved.body':
        'Det har taget effekt, men kunne ikke gemmes i tilstandsfilen, så en genstart af {product} ville gøre det om. Loggen siger hvorfor. Gør det igen, når siden Status ikke længere siger, at den seneste skrivning mislykkedes.',
    'unsaved.continue': 'Fortsæt',
    'unsaved.relink':
        'Det nye link virker nu, men kunne ikke gemmes i tilstandsfilen: efter en genstart af {product} ville det gamle link virke igen og dette ikke. Loggen siger hvorfor.',
};
