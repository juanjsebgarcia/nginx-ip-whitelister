import type { Messages } from './en-GB.ts';

// Dutch (nl).
//
// Glossary:
//   service   -> dienst
//   visitor   -> bezoeker
//   key       -> sleutel
//   invite    -> uitnodiging
//   let in / whitelist -> toelaten, toegelaten (tot een dienst) / whitelist
//   idle      -> inactief, inactiviteit
//   lockout   -> blokkering, geblokkeerd
//   live      -> Live (the switch); a live invite -> lopende uitnodiging
//   proxy     -> proxy, reverse proxy
//   label     -> label
//   policy    -> beleid
//   request   -> verzoek
//   snippet   -> snippet
//   traffic accounting -> verkeersmeting
//   setup     -> instellen (the page: Instellen)
//   kick      -> eruit zetten
//   revoke    -> intrekken
//   redeem    -> inwisselen
//   pending / in use / ended / expired / revoked
//             -> openstaand / in gebruik / beëindigd / verlopen / ingetrokken
//   login, sign-in -> aanmelding, aanmelden
//   alert     -> melding; test alert -> testmelding; destination -> bestemming
//   admin pages -> beheerpagina's
//   state file -> statusbestand; config file -> configuratiebestand
//   one-time code -> eenmalige code
//   down / up (data) -> download / upload

export const nl: Messages = {
    // ---- the frame of every page ----
    'nav.label': 'Hoofdmenu',
    'nav.overview': 'Overzicht',
    'nav.sites': 'Diensten',
    'nav.keys': 'Sleutels',
    'nav.invites': 'Uitnodigingen',
    'nav.setup': 'Instellen',
    'nav.activity': 'Activiteit',
    'nav.status': 'Status',
    'frame.skip': 'Naar de inhoud',
    'theme.label': 'Thema',
    'theme.current': 'Thema: {name}',
    'theme.auto': 'Automatisch (volgt het apparaat)',
    'theme.light': 'Licht',
    'theme.dark': 'Donker',
    'theme.contrast': 'Hoog contrast',
    'theme.rain': 'Digitale regen',
    'theme.hackerman': 'Hackerman',
    'theme.router': 'Router, 2004',
    'theme.console': 'Consolegrijs',
    'theme.teletext': 'Teletekst',
    'language.label': 'Taal',
    'language.current': 'Taal: {name}',
    'language.current.auto': 'Taal: Automatisch ({name})',
    'language.auto': 'Automatisch',
    'lock.attention': {
        one: 'Beveiligingscontrolelijst: {count} punt vraagt aandacht',
        other: 'Beveiligingscontrolelijst: {count} punten vragen aandacht',
    },
    'lock.ok': 'Beveiligingscontrolelijst: geen bekende problemen',
    'toolbar.label': 'Vernieuwen',
    'toolbar.updated': 'Bijgewerkt: {time}',
    'toolbar.refresh': 'Vernieuwen',
    'toolbar.live': 'Live',
    'toolbar.noNew': 'Niets nieuws sinds deze pagina is geladen',
    'toolbar.new': 'Nieuwe activiteit: deze pagina is zojuist bijgewerkt',
    'toolbar.newClick': 'Nieuwe activiteit sinds deze pagina is geladen: klik om te vernieuwen',

    // ---- words used in many places ----
    'common.unknown': 'onbekend',
    'common.none': 'geen',
    'common.on': 'aan',
    'common.off': 'uit',
    'common.idleTimeout': 'Time-out bij inactiviteit',
    'common.copy': 'Kopiëren',
    'common.siteNamed': 'Dienst {name}',
    'common.siteQuoted': 'Dienst “{name}”',
    'col.site': 'Dienst',
    'col.visitor': 'Bezoeker',
    'col.keys': 'Sleutels',
    'col.key': 'Sleutel',
    'col.ip': 'IP',
    'col.who': 'Wie',
    'col.country': 'Land',
    'col.signedIn': 'Aangemeld',
    'col.timeLeft': 'Resttijd',
    'col.idleLeft': 'Rest inactief',
    'col.lastSeen': 'Laatst gezien',
    'col.requests': 'Verzoeken',
    'col.data': 'Data',
    'col.actions': 'Acties',
    'col.activeIps': "Actieve IP's",
    'col.colour': 'Kleur',
    'col.expiry': 'Verloopt',
    'col.lastUsed': 'Laatst gebruikt',
    'col.label': 'Label',
    'col.status': 'Status',
    'col.created': 'Gemaakt',
    'col.lastProxyRequest': 'Laatste verzoek van de proxy',
    'col.lastTraffic': 'Laatste verkeersbericht van de proxy',
    'data.down': 'download',
    'data.up': 'upload',

    // ---- times ----
    'time.justNow': 'zojuist',
    'time.ago': '{time} geleden',
    'time.under1s': 'minder dan 1 s',
    'time.expired': 'verlopen',
    'time.none': 'geen tijd',

    // ---- labels the pages make up for keys and invites ----
    'label.hidden': '(verborgen)',
    'label.none': '(geen label)',
    'label.keyN': 'sleutel #{n}',
    'label.invite': '{label} (uitnodiging)',
    'label.inviteHint': '(uitnodiging)',

    // ---- what the script says ----
    'js.confirm': 'Weet je het zeker?',
    'js.copied': 'Gekopieerd',
    'js.copyManual': 'Druk op Ctrl+C of houd ingedrukt om te kopiëren',
    'js.imIn': 'Ik ben binnen.',
    'js.power': 'Power',

    // ---- charts ----
    'chart.requests24h': 'Verzoeken, afgelopen 24 uur',
    'chart.data24h': 'Data, afgelopen 24 uur',
    'chart.dataDown24h': 'Download, afgelopen 24 uur',
    'chart.dataUp24h': 'Upload, afgelopen 24 uur',
    'chart.summary': 'Afgelopen 24 uur: in totaal {total}, drukste kwartier {peak}',
    'chart.requests': { one: '{count} verzoek', other: '{count} verzoeken' },
    'chart.sent': '{amount} naar bezoekers verzonden',
    'chart.received': '{amount} van bezoekers ontvangen',

    // ---- overview ----
    'overview.empty': 'Er is nog geen dienst gebruikt. Diensten verschijnen hier zodra een bezoeker er een bereikt.',
    'overview.lead': '{visitors} toegelaten tot {sites}.',
    'overview.lead.visitors': { one: '{count} bezoeker is', other: '{count} bezoekers zijn' },
    'overview.lead.sites': { one: '{count} dienst', other: '{count} diensten' },
    'stat.visitorsNow': 'Bezoekers nu',
    'stat.dataToday': 'Data vandaag',
    'stat.requestsToday': 'Verzoeken vandaag',
    'stat.pendingInvites': 'Openstaande uitnodigingen',
    'stat.latestLogin': 'Laatste aanmelding',
    'stat.notAvailable': 'niet beschikbaar',
    'stat.noneYet': 'nog geen',

    // ---- the network map ----
    'map.title': 'Netwerkkaart',
    'map.empty':
        'Er is nu niemand toegelaten. Zodra iemand zich aanmeldt, verschijnt die hier met een lijn naar elke dienst die bereikbaar is.',
    'map.head.through': 'toegelaten via {product} · nu {total}',
    'map.head.via': 'via {product}',
    'map.noVisitors': 'geen bezoekers',
    'map.visitors': { one: '{count} bezoeker', other: '{count} bezoekers' },
    'map.idle': 'inactief',
    'map.idleFor': '{time} inactief',
    'map.ending': 'eindigt',
    'map.left': 'nog {time}',
    'map.seen': 'gezien {when}',
    'map.state.ending': 'Eindigt bijna',
    'map.state.idle': 'Inactief',
    'map.state.active': 'Actief',
    'map.group.idle': { one: '{count} inactief', other: '{count} inactief' },
    'map.group.more': { one: 'nog {count}', other: 'nog {count}' },
    'map.group.show': 'tonen',
    'map.group.seeSites': 'zie Diensten',
    'map.group.idleVisitors': { one: '{count} inactieve bezoeker', other: '{count} inactieve bezoekers' },
    'map.group.moreVisitors': { one: 'nog {count} bezoeker', other: 'nog {count} bezoekers' },
    'map.group.idleTitle': {
        one: '{count} inactieve bezoeker: toon op de kaart',
        other: '{count} inactieve bezoekers: toon ze op de kaart',
    },
    'map.group.moreTitle': {
        one: "Nog {count} bezoeker, te vinden op de pagina's van de diensten",
        other: "Nog {count} bezoekers, te vinden op de pagina's van de diensten",
    },
    'map.group.notDrawn': 'Niet getekend',
    'map.group.selectHint': 'Selecteer om ze op de kaart te tonen.',
    'map.group.fullHint': "De kaart is vol; ze staan op de pagina's van hun diensten.",
    'map.siteTitle': 'Dienst {name}, {line}',
    'map.visitorTitle': '{label}, {ip}, toegelaten tot {sites}, {line}',
    'map.card.lately': 'Recent',
    'map.card.down': 'Download',
    'map.card.up': 'Upload',
    'map.card.seenFrom': 'Gezien vanaf',
    'map.card.toVisitors': 'Naar bezoekers',
    'map.card.fromVisitors': 'Van bezoekers',
    'map.card.quiet': 'Rustig',
    'map.card.nobody': 'Er is nu niemand toegelaten tot deze dienst.',
    'map.card.andMore': { one: 'en nog {count}', other: 'en nog {count}' },
    'device.tv': 'televisie',
    'device.phone': 'telefoon',
    'device.tablet': 'tablet',
    'device.computer': 'computer',
    'device.app': 'app',
    'map.legend': 'Elke lijn is één bezoeker die tot één dienst is toegelaten.',
    'map.legend.traffic':
        'Een bredere lijn vervoert meer data, de stippen bewegen in de richting waarin de meeste data gaat, en een stippellijn is inactief.',
    'map.legend.fold': '{a}Inactieve bezoekers inklappen{/a}.',
    'map.legend.hiddenSites': {
        one: 'Nog {count} dienst paste niet op de kaart; alle diensten staan op de pagina Diensten.',
        other: 'Nog {count} diensten pasten niet op de kaart; alle diensten staan op de pagina Diensten.',
    },
    'map.words.title': 'Diensten en de bezoekers die tot elke dienst zijn toegelaten',
    'map.words.visitor': '{who}, {ip}, nog {left}, laatst gezien {seen}',

    // ---- diensten ----
    'sites.empty': 'Er is nog geen dienst gebruikt.',
    'crumbs.label': 'Kruimelpad',
    'site.rulesPerRequest':
        'Het beleid van deze dienst komt met elk verzoek mee, dus de regels worden hier niet getoond.',
    'site.rules': 'Toegang duurt hoogstens {fixed} en eindigt na {idle} zonder verzoek; {keys}.',
    'site.rules.keys': { one: '{count} sleutel', other: '{count} sleutels' },
    'site.activity24h': 'Activiteit, afgelopen 24 uur',
    'site.chartsNote': 'Grafieken staan alleen in het geheugen en beginnen opnieuw wanneer {product} herstart.',
    'site.visitors': 'Bezoekers',
    'site.nobody': 'Er is nu niemand toegelaten.',
    'site.you': 'jij',
    'site.kick': 'Eruit zetten',
    'site.kickIp': '{ip} eruit zetten',
    'site.kickEveryone': 'Iedereen eruit zetten',
    'site.confirmKick': '{ip} eruit zetten? Dit adres moet zich dan opnieuw aanmelden.',
    'site.confirmKickAll': 'Deze hele dienst leegmaken? Iedereen moet zich dan opnieuw aanmelden.',
    'site.keyExpired': 'sleutel verlopen',
    'site.keyEndsIn': 'sleutel verloopt over {time}',
    'site.notSinceStart': 'niet sinds de start',
    'bykey.title': 'Per sleutel',
    'bykey.basisBoth':
        'Sinds de start van {product}, op data. Per sleutel toont de bovenste balk, {down}download, wat naar de bezoekers is verzonden, en de lichtere onderste balk, {up}upload, wat zij hebben verzonden; beide op dezelfde schaal.',
    'bykey.basisData': 'Sinds de start van {product}, op verzonden data.',
    'bykey.basisRequests': 'Sinds de start van {product}, op toegestane verzoeken.',
    'bykey.empty': 'Nog niets geteld.',
    'bykey.unattributed': '(niet toegewezen)',
    'notFound.title': 'Niet gevonden',
    'notFound.site': 'Deze dienst bestaat niet.',
    'notFound.visitor': 'Dit adres staat niet meer op de lijst: het is eruit gezet, of de toegang is afgelopen.',
    'notFound.backSites': 'Terug naar de diensten',
    'notFound.backSite': 'Terug naar de dienst',

    // ---- one visitor ----
    'visitor.title': 'Bezoeker {ip}',
    'visitor.details': 'Details',
    'visitor.copyIp': 'IP kopiëren',
    'visitor.letInBy': 'Toegelaten via',
    'visitor.viaInvite': 'een uitnodiging, {b}{label}{/b}',
    'visitor.viaKeyHint': 'een sleutel ({hint})',
    'visitor.viaKey': 'sleutel {b}{label}{/b}',
    'visitor.signedInAgo': '{when} ({time} geleden)',
    'visitor.accessEnds': 'Toegang eindigt',
    'visitor.accessEndsIn': '{when}, over {time}',
    'visitor.idleNone': 'geen: alleen de tijd hierboven beëindigt de toegang',
    'visitor.idleEnds': 'eindigt over {time} zonder verzoek',
    'visitor.itsKey': 'Bijbehorende sleutel',
    'visitor.events': 'Laatste gebeurtenissen',
    'visitor.noEvents': 'Voor dit adres is niets vastgelegd.',
    'visitor.eventsNote':
        'Gebeurtenissen staan alleen in het geheugen; de oudste vervallen, en alles gaat verloren wanneer {product} herstart.',

    // ---- the activity feed ----
    'activity.note': {
        one: 'Beveiligingsgebeurtenissen, nieuwste eerst (nu {count}): aanmeldingen, afmeldingen, eruit gezette bezoekers, uitnodigingen, verkeerde sleutels en mislukte beheerdersaanmeldingen. Ze staan alleen in het geheugen: de lijst bevat er hoogstens 500 en is leeg wanneer {product} herstart.',
        other: 'Beveiligingsgebeurtenissen, nieuwste eerst (nu {count}): aanmeldingen, afmeldingen, eruit gezette bezoekers, uitnodigingen, verkeerde sleutels en mislukte beheerdersaanmeldingen. Ze staan alleen in het geheugen: de lijst bevat er hoogstens 500 en is leeg wanneer {product} herstart.',
    },
    'activity.empty': 'Er is niets gebeurd sinds {product} is gestart.',
    'severity.info': 'Info',
    'severity.notice': 'Opmerking',
    'severity.warning': 'Waarschuwing',
    'severity.alert': 'Alarm',
    'event.login': '{b}{label}{/b} heeft zich aangemeld bij {site} vanaf {ip}',
    'event.aKey': 'Een sleutel',
    'event.logout': '{label} heeft zich afgemeld bij {site}',
    'event.aVisitor': 'Een bezoeker',
    'event.kick': "{ip} is via de beheerpagina's uit {site} gezet",
    'event.anAddress': 'Een adres',
    'event.kickAll': "Iedereen is via de beheerpagina's uit {site} gezet",
    'event.inviteCreated': 'Uitnodiging {b}{label}{/b} is gemaakt voor {site}',
    'event.inviteRedeemed': 'Uitnodiging {b}{label}{/b} is geopend op {site} vanaf {ip}',
    'event.inviteReuse':
        'Uitnodiging {b}{label}{/b} voor {site} is geopend vanaf een ander netwerk, {ip}, en geweigerd',
    'event.inviteRevoked': 'Uitnodiging {b}{label}{/b} voor {site} is ingetrokken',
    'event.inviteRelinked': 'Er is een nieuwe link uitgegeven voor uitnodiging {b}{label}{/b} op {site}',
    'event.failedAttempt': 'Op {site} is vanaf {ip} een verkeerde sleutel of code geprobeerd',
    'event.adminLoginFailed': 'Vanaf {ip} is een verkeerd beheerderswachtwoord geprobeerd',
    'event.lockout': '{ip} heeft op {site} te vaak verkeerd gegokt en is een tijdje geblokkeerd voor aanmelden',
    'event.adminLockout':
        '{ip} gaf te veel verkeerde beheerderswachtwoorden: verdere verkeerde worden vertraagd beantwoord',
    'event.testAlertOk': 'Testmelding verzonden naar {host}: OK',
    'event.testAlertFailed': 'Testmelding verzonden naar {host}: mislukt',
    'event.times': { one: '({count} keer)', other: '({count} keer)' },

    // ---- keys ----
    'keys.note':
        'Sleutels worden met hun label getoond, nooit volledig. Totalen tellen vanaf de start van {product}. Een sleutel zonder label verschijnt als “sleutel #N” met het eerste en laatste teken.',
    'keys.empty':
        'Er zijn geen sleutels bekend. Ze worden getoond wanneer het beleid uit een configuratiebestand (CONFIG_FILE) komt en een dienst sleutels heeft.',
    'keys.neverExpires': 'Verloopt nooit',
    'keys.expired': 'Verlopen',
    'keys.expiresSoon': 'Verloopt binnenkort',
    'keys.valid': 'Geldig',
    'keys.since': 'sinds {when}',
    'keys.until': 'tot {when}',

    // ---- invites ----
    'invites.unavailable':
        'Uitnodigingen zijn niet beschikbaar: daarvoor moet het beleid in een configuratiebestand (CONFIG_FILE) staan.',
    'invites.memoryOnly':
        'Uitnodigingen staan alleen in het geheugen en gaan verloren wanneer {product} herstart. Stel STATE_FILE in om ze te bewaren.',
    'invites.noKeys': 'Deze dienst heeft geen sleutels, laat dus iedereen toe en heeft geen uitnodigingen nodig.',
    'invites.placeholder': 'Voor wie is het?',
    'invites.linkWorksFor': 'Link is geldig',
    'invites.accessLasts': 'Toegang duurt',
    'invites.create': 'Uitnodiging maken',
    'invites.new.title': 'Uitnodiging maken voor dienst “{site}”',
    'invites.hint': 'Nadat je een uitnodiging hebt gemaakt, worden de link en een QR-code één keer getoond.',
    'invites.hintPublicUrl':
        'Stel {c}publicUrl{/c} voor deze dienst in het configuratiebestand in voor een volledige link en QR-code.',
    'invites.hours': { one: '{count} uur', other: '{count} uur' },
    'invites.days': { one: '{count} dag', other: '{count} dagen' },
    'invites.newLink': 'Nieuwe link',
    'invites.newLink.title': 'Nieuwe link voor uitnodiging “{label}”',
    'invites.newLink.warning':
        'Een nieuwe link vervangt de bestaande: de link en QR-code die je al hebt gedeeld, werken dan niet meer.',
    'invites.newLink.facts':
        'Voor “{label}” op dienst “{site}”. De nieuwe link kan net als de oude tot {until} voor het eerst worden geopend. De toegang duurt {duration}; time-out bij inactiviteit: {idle}.',
    'invites.newLink.confirm': 'Nieuwe link maken',
    'invites.relinked.title': 'Nieuwe link gemaakt',
    'invites.error.notPending':
        'Een nieuwe link kan alleen worden gemaakt voor een uitnodiging die nog openstaat: niet geopend, niet verlopen en niet ingetrokken.',
    'invites.minutes': { one: '{count} minuut', other: '{count} minuten' },
    'invites.custom': 'Aangepast…',
    'invites.customHint': 'geldt als ‘Aangepast’ is gekozen',
    'invites.customAmount': '{field}: aangepaste duur',
    'invites.customUnit': '{field}: eenheid',
    'invites.unit.minutes': 'minuten',
    'invites.unit.hours': 'uur',
    'invites.unit.days': 'dagen',
    'invites.error.customWhole': '{field}: geef de aangepaste duur op als een heel getal, zonder decimalen.',
    'invites.error.customRange': '{field}: een aangepaste duur moet tussen {min} en {max} liggen.',
    'invites.error.idleLonger':
        'De time-out bij inactiviteit ({idle}) mag niet langer zijn dan de toegang duurt ({access}).',
    'invites.idleDefault': 'standaard van de dienst',
    'invites.idleNone': 'geen (alleen de toegangsduur beëindigt de toegang)',
    'invites.none': 'Geen uitnodigingen.',
    'invites.badge.pending': 'Openstaand',
    'invites.badge.active': 'In gebruik',
    'invites.badge.ended': 'Beëindigd',
    'invites.badge.revoked': 'Ingetrokken',
    'invites.badge.expired': 'Verlopen',
    'invites.pendingUntil': 'openstaand tot {time}',
    'invites.redeemedActive': 'ingewisseld door {ip}, {at}; toegang eindigt {ends}',
    'invites.redeemedEnded': 'ingewisseld door {ip}, {at}; toegang voortijdig beëindigd (inactief of verwijderd)',
    'invites.revokedAt': 'ingetrokken: {time}',
    'invites.expiredUnused': 'verlopen: {time}, nooit gebruikt',
    'invites.redeemedExpired': 'ingewisseld door {ip}, {at}; verlopen: {ends}',
    'invites.revoke': 'Intrekken',
    'invites.revokeTitle': 'zorgt dat deze link niet meer werkt',
    'invites.confirmRevoke':
        'Deze uitnodiging intrekken? De link werkt dan niet meer, en het IP wordt verwijderd als de uitnodiging is gebruikt.',
    'invites.back': 'Terug naar de uitnodigingen',
    'invites.error.method': 'Uitnodigingsverzoek met methode {method}.',
    'invites.error.unavailable':
        'Uitnodigingen hebben het beleid in een configuratiebestand (CONFIG_FILE) nodig en zijn hier niet beschikbaar.',
    'invites.error.body': 'De inhoud van het verzoek ontbreekt of is te groot.',
    'invites.error.token': 'Uitnodigingsverzoek met een ontbrekend of verkeerd token.',
    'invites.error.noKeys': 'Uitnodigingen kunnen alleen worden gemaakt voor een dienst met sleutels.',
    'invites.error.labelRequired': 'Het label is verplicht.',
    'invites.error.labelLong': 'Het label is langer dan {max} tekens.',
    'invites.error.labelControl': 'Het label bevat een stuurteken of onzichtbaar teken.',
    'invites.error.times': 'Kies een van de aangeboden tijden.',
    'invites.error.limit':
        'Dienst “{site}” heeft al {max} lopende uitnodigingen (openstaand of in gebruik); dat is het maximum. Trek er eerst een in.',
    'invites.error.noSuch': 'Deze uitnodiging bestaat niet.',
    'invites.error.notLive': 'Deze uitnodiging loopt niet meer, dus er valt niets in te trekken.',
    'invites.created.title': 'Uitnodiging gemaakt',
    'invites.created.body':
        'Voor “{label}” op dienst “{site}”. De link kan tot {until} voor het eerst worden geopend. Daarna werkt hij alleen vanaf dat netwerk, gedurende {duration}.',
    'invites.created.once':
        '{b}Deze link wordt maar één keer getoond.{/b} {product} bewaart het token niet en kan de link dus niet opnieuw tonen.',
    'invites.created.qrLabel': 'QR-code van de uitnodigingslink',
    'invites.created.qrCaption':
        'Scan deze met het apparaat van de gast om de link daar te openen. Het eerste netwerk dat de link opent, krijgt de toegang.',
    'invites.created.qrRefused':
        'Er wordt geen QR-code getoond: de link is langer dan de {max} bytes die {product} erin kwijt kan. Kopieer in plaats daarvan de link.',
    'invites.created.noPublicUrl':
        'Deze dienst heeft geen instelling {c}publicUrl{/c}, dus alleen het einde van de link wordt getoond, zonder QR-code: zet het achter het adres van de dienst, bijvoorbeeld {c}https://your.domain{/c} gevolgd door de tekst hierboven.',

    // ---- the Setup page, and what a dienst's page says of it ----
    'setup.title': 'Proxy instellen',
    'setup.pointer':
        'De tekst om in de proxy te plakken en de knop “Instellingen controleren” voor deze dienst staan op de {a}pagina Instellen{/a}.',
    'setup.intro':
        'Voor elke dienst: de tekst om in de reverse proxy te plakken, en een knop “Instellingen controleren” die aantoont of de proxy goed is aangesloten. De snippets bevatten geen sleutel, code of wachtwoord: alleen de naam van de dienst, het adres van {product}, poorten en time-outs.',
    'setup.once.title': 'Verplichte algemene instelling voor verkeer',
    'setup.global.off':
        'De verkeersmeting staat uit ({c}TRAFFIC_SYSLOG_PORT{/c} is niet ingesteld), dus de proxy heeft geen algemene instelling nodig: alleen de tekst van elke dienst hieronder.',
    'setup.global.lead':
        'De verkeersmeting heeft één regel nodig voor heel Nginx Proxy Manager, niet per proxyhost. Zonder deze regel worden de proxyhosts hieronder geweigerd, omdat de formaatnaam onbekend is.',
    'setup.global.step.file':
        'Zet deze regel in het bestand {file} (in het volume {c}/data{/c}; maak het bestand aan als het er niet is):',
    'setup.global.step.restart': 'Herstart Nginx Proxy Manager.',
    'setup.global.working': 'Er komen verkeersberichten binnen. Geaccepteerd sinds {product} is gestart: {accepted}.',
    'setup.global.notSeen': 'Nog niet gezien',
    'setup.global.notSeenDetail':
        'Sinds {product} is gestart, is er geen verkeersbericht binnengekomen. Controleer of de regel hieronder is geplaatst en Nginx Proxy Manager is herstart, of elke proxyhost zijn tekst van deze pagina heeft en of de proxy {address} via UDP kan bereiken. Open daarna een dienst via de proxy.',
    'setup.global.ignored':
        'Berichten die binnenkwamen maar zijn genegeerd: {ignored}. De afzender is niet toegestaan, of het zijn geen logregels van nginx; zie {a}Verkeersmeting op de pagina Status{/a}.',
    'setup.once.nginx':
        'Alleen nginx heeft dezelfde regel nodig in het {c}http{/c}-blok; de tekst “Alleen nginx” van elke dienst hieronder bevat hem.',
    'setup.never': 'Nooit',
    'setup.sinceStart': 'sinds de start van {product}',
    'setup.lookedRight': 'Zag er goed uit',
    'setup.lookedWrong': 'Zag er fout uit',
    'setup.state.proxyOk': 'Proxy vraagt',
    'setup.state.proxyNever': 'Proxy heeft niet gevraagd',
    'setup.state.proxyWrong': 'Proxyverzoek klopt niet',
    'setup.state.traffic': 'Verkeer komt binnen',
    'setup.state.noTraffic': 'Nog geen verkeer',
    'setup.check': 'Instellingen controleren',
    'setup.checkAgain': 'Opnieuw controleren',
    'setup.checkFor': 'Instellingen controleren voor dienst {site}',
    'setup.checkAgainFor': 'Opnieuw controleren voor dienst {site}',
    'setup.checkNote':
        'Toont aan dat de reverse proxy {product} over deze dienst raadpleegt en meestuurt wat {product} nodig heeft. Er wordt een link gemaakt die één keer werkt, {minutes} minuten lang; het openen ervan laat niemand toe.',
    'setup.started': 'Controle gestart om {time}.',
    'setup.open':
        'Open deze link {b}op een telefoon die mobiele data gebruikt, met Wi-Fi uit{/b}, zodat het verzoek van buiten je thuisnetwerk komt:',
    'setup.noPublicUrl':
        'Deze dienst heeft geen instelling {c}publicUrl{/c}, dus alleen het einde van de link wordt getoond: zet het adres van de dienst ervoor, bijvoorbeeld {c}https://your.domain{/c} gevolgd door de tekst hierboven.',
    'setup.expect':
        'De telefoon toont hoogstwaarschijnlijk een foutpagina ("403 Forbidden"). Dat is de bedoeling: de link laat niemand toe, maar laat {product} alleen zien wat de proxy stuurt. De link wordt één keer vastgelegd, werkt tot {time} en staat alleen in het geheugen. Druk daarna bovenaan deze pagina op Vernieuwen (of zet Live aan).',
    'setup.badge.pass': 'OK',
    'setup.badge.warn': 'Waarschuwing',
    'setup.badge.fail': 'Probleem',
    'setup.badge.info': 'Opmerking',
    'setup.badge.wait': 'Wacht',
    'setup.verdict.pass': 'Alle controles geslaagd: de proxy stuurt {product} wat het voor deze dienst nodig heeft.',
    'setup.verdict.warn': {
        one: 'De proxy bereikt {product}, met {count} waarschuwing: zie hieronder.',
        other: 'De proxy bereikt {product}, met {count} waarschuwingen: zie hieronder.',
    },
    'setup.verdict.fail': { one: '{count} probleem gevonden.', other: '{count} problemen gevonden.' },
    'setup.verdict.alsoWarn': { one: 'Ook {count} waarschuwing.', other: 'Ook {count} waarschuwingen.' },
    'setup.verdict.below': 'Bij elk staat hieronder wat er moet veranderen.',
    'setup.paste': 'Wat je in de proxy plakt',
    'setup.upstreamExplicit': 'Het adres van {product} in deze snippets, {address}, komt uit {c}PROXY_UPSTREAM{/c}.',
    'setup.upstream.lead':
        'Deze snippets bereiken {product} op {address}. {product} kan niet weten hoe jouw proxy het bereikt, dus controleer dit:',
    'setup.upstream.host':
        '{host} is de naam van de container van {product} op het Docker-netwerk dat die met de proxy deelt ({hostname} in het voorbeeld-composebestand).',
    'setup.upstream.port': '{port} is {c}PORT{/c}.',
    'setup.upstream.change':
        'Bereikt de proxy het via een andere naam of een ander adres, pas dat dan aan in de tekst die je plakt, of stel {c}PROXY_UPSTREAM{/c} in (bijvoorbeeld {example}); dan gebruiken deze snippets die waarde.',
    'setup.headerMode':
        'Deze {product} haalt het beleid uit verzoekheaders, dus de proxy heeft ook zijn regels {c}proxy_set_header x-nipw-...{/c} nodig binnen hetzelfde blok {c}location = /__auth{/c}. Daarin staan je sleutels, dus ze worden hier nooit getoond.',
    'setup.npm.intro':
        'Bewerk de proxyhost, open het tabblad {b}Advanced{/b} en plak dit in “Custom Nginx Configuration”:',
    'setup.npm.alsoOnce': 'Daarnaast is de ene regel voor heel Nginx Proxy Manager nodig, {a}bovenaan deze pagina{/a}.',
    'setup.nginx.summary': 'Alleen nginx',
    'setup.nginx.intro':
        'Voor nginx zonder Nginx Proxy Manager. De module {c}auth_request{/c} is nodig (controleer met {c}nginx -V{/c}). In de opmerkingen staat in welk blok elk deel hoort.',
    'setup.caddy.summary': 'Caddy (niet getest)',
    'setup.caddy.intro':
        'Overgenomen uit het voorbeeld van het oorspronkelijke project en nog niet getest met deze versie.',
    'setup.caddy.traffic': 'De verkeersmeting leest alleen het toegangslog van nginx, dus hier is er niets voor.',
    'setup.tooMany':
        'Er wachten al {max} controles; dat is het maximum. Wacht tot er een klaar is (ze eindigen na {minutes} minuten) en probeer het opnieuw.',

    // ---- what the setup checker found ----
    'probe.reached.title': 'Het verzoek heeft {product} bereikt',
    'probe.reached.detail': 'Om {time}; client: {browser}.',
    'probe.browser.on': '{browser} op {system}',
    'probe.browser.unknown': 'onbekend (geen User-Agent)',
    'probe.browser.other': 'een andere client',
    'probe.waiting.title': 'Wachten tot de link wordt geopend',
    'probe.waiting.detail': 'Er is nog niets binnengekomen. De link werkt tot {time}.',
    'probe.expired.title': 'Geen verzoek met de link heeft {product} bereikt',
    'probe.expired.detail':
        'De link is niet op tijd geopend, of de proxy heeft {product} er nooit naar gevraagd. Controleer of het snippet is opgeslagen op de proxyhost die deze dienst bedient, of de host is ingeschakeld en of het adres achter proxy_pass er een is waarop de proxy {product} kan bereiken (anders staat er "host not found" of "connect() failed" in het foutlog van de proxy). Voer de controle daarna opnieuw uit.',
    'probe.uri.ok.title': 'X-Original-URI is aangekomen',
    'probe.uri.ok.detail': '{product} zag het adres waar de bezoeker om vroeg; daar zoekt het naar een sleutel.',
    'probe.uri.missing.title': 'Geen X-Original-URI',
    'probe.uri.missing.detail': 'Een verzoek voor deze dienst bereikte {product} om {time} zonder X-Original-URI.',
    'probe.uri.fix':
        'Voeg "proxy_set_header X-Original-URI $request_uri;" toe binnen het blok "location = /__auth". Zonder die regel kan {product} het adres waar de bezoeker om vroeg niet zien, en dus ook deze link en sleutels niet.',
    'probe.other.title': 'De proxy raadpleegt {product} wel over deze dienst',
    'probe.other.detail': {
        one: 'Sinds de start van de controle heeft {count} verzoek voor deze dienst {product} bereikt, geen enkel met de link. Als de link is geopend, bevat X-Original-URI niet het hele adres: het moet $request_uri zijn (niet $uri, dat alles na het "?" weglaat).',
        other: 'Sinds de start van de controle hebben {count} verzoeken voor deze dienst {product} bereikt, geen enkel met de link. Als de link is geopend, bevat X-Original-URI niet het hele adres: het moet $request_uri zijn (niet $uri, dat alles na het "?" weglaat).',
    },
    'probe.site.ok.title': 'De proxy vroeg naar deze dienst',
    'probe.site.other.title': 'De proxy vroeg naar een andere dienst',
    'probe.site.other.impossible':
        'Het verzoek bereikte {product} als {asked}, wat geen mogelijke dienstnaam is (alleen letters en cijfers), maar dit is de dienst {site}.',
    'probe.site.other.known':
        'Het verzoek bereikte {product} als {asked}, wat de dienst {other} is, maar dit is de dienst {site}.',
    'probe.site.other.unknown':
        'Het verzoek bereikte {product} als {asked}, wat geen dienst is die {product} kent, maar dit is de dienst {site}.',
    'probe.site.other.fix':
        'Wijzig het einde van de proxy_pass-regel in {fix}. Zoals het nu is, deelt deze proxyhost de sleutels en whitelist van de andere dienst, of wordt hij geweigerd.',
    'probe.forwarded.missing.title': 'Geen X-Forwarded-For',
    'probe.forwarded.missing.detail':
        'De proxy zei niet wie de bezoeker is, dus {product} weigert elk verzoek. Voeg "proxy_set_header X-Forwarded-For $realip_remote_addr;" toe binnen het blok "location = /__auth".',
    'probe.forwarded.many.title': {
        one: 'X-Forwarded-For bevatte {count} adres',
        other: 'X-Forwarded-For bevatte {count} adressen',
    },
    'probe.forwarded.many.detail':
        'De waarde was "{shown}". {product} heeft precies één adres nodig en weigert een lijst. Gebruik "proxy_set_header X-Forwarded-For $realip_remote_addr;", niet $proxy_add_x_forwarded_for, dat aanvult wat de bezoeker al stuurde.',
    'probe.forwarded.invalid.title': 'X-Forwarded-For was geen IP-adres',
    'probe.forwarded.invalid.detail':
        'De waarde was "{shown}". Gebruik "proxy_set_header X-Forwarded-For $realip_remote_addr;".',
    'probe.forwarded.one.title': 'X-Forwarded-For was één geldig adres',
    'probe.address.proxy.title': 'Het adres was de proxy zelf, geen bezoeker',
    'probe.address.proxy.detail':
        'X-Forwarded-For was {ip}, het eigen adres van je proxy: gebruik "proxy_set_header X-Forwarded-For $realip_remote_addr;". Staat dat er al, dan is de link geopend op de machine waarop de proxy draait: open hem in plaats daarvan op een telefoon met mobiele data.',
    'probe.address.private.title': 'Het adres was een privéadres',
    'probe.address.private.detail':
        'X-Forwarded-For was {ip}, en dat is geen adres op internet. Is de link vanuit het thuisnetwerk geopend, voer de controle dan opnieuw uit vanaf een telefoon met mobiele data (Wi-Fi uit). Is hij van buitenaf geopend, dan verbergt iets vóór de proxy (een router die adressen herschrijft, de port forwarding van Docker, een andere proxy of een CDN) de bezoekers: ze zouden allemaal dit ene adres delen, en één aanmelding zou hen allemaal toelaten. Zorg eerst dat de proxy het echte adres ziet (nginx: de module real_ip).',
    'probe.address.public.title': 'Het adres was een openbaar adres',
    'probe.address.public.detail': '{ip}. Dit hoort het adres van de telefoon te zijn, niet dat van je huis.',
    'probe.address.countryUnknown': 'land onbekend',
    'probe.realip.title': 'real_ip verandert het adres van de bezoeker',
    'probe.realip.detail':
        'De verbinding kwam van {peer}, en de real_ip-instellingen van nginx maken daar {claimed} van, een adres uit een header van het verzoek. {product} laat binnen op het adres van de verbinding, dus niemand kan met die header zijn eigen adres kiezen. Staat de proxy achter een CDN, dan komen alle bezoekers via het CDN en delen ze de adressen daarvan: stel real_ip alleen voor dat CDN in, zoals "Behind a CDN" in de documentatie over de proxy-instellingen beschrijft. Anders hoeft er niets te veranderen.',
    'probe.headers.needed.title': 'Beleidsheaders zijn aangekomen',
    'probe.headers.needed.detail': {
        one: '{count} x-nipw-*-header kwam met het verzoek mee, zoals deze modus vereist. {product} kan van hieruit niet zien of de proxy of de bezoeker hem heeft ingesteld.',
        other: '{count} x-nipw-*-headers kwamen met het verzoek mee, zoals deze modus vereist. {product} kan van hieruit niet zien of de proxy of de bezoeker ze heeft ingesteld.',
    },
    'probe.headers.missing.title': 'Geen beleidsheaders aangekomen',
    'probe.headers.missing.detail':
        '{product} haalt het beleid hier uit x-nipw-*-headers en er kwam er geen met het verzoek mee, dus het wordt geweigerd. Voeg de proxy_set_header-regels ervoor toe binnen het blok "location = /__auth".',
    'probe.headers.none.title': 'Geen x-nipw-*-headers aangekomen',
    'probe.headers.none.detail': 'Het beleid komt uit het configuratiebestand, dus ze zijn niet nodig.',
    'probe.headers.extra.title': 'x-nipw-*-headers zijn aangekomen',
    'probe.headers.extra.detail': {
        one: '{count} x-nipw-*-header kwam met het verzoek mee. Het beleid komt uit het configuratiebestand, dus hij verandert niets en kan uit de proxy worden verwijderd; als de proxy hem niet instelt, deed de bezoeker dat, en gaf de proxy hem door. Dat is hier onschadelijk, maar met LEGACY_HEADERS zou een bezoeker zo zijn eigen beleid kunnen schrijven.',
        other: '{count} x-nipw-*-headers kwamen met het verzoek mee. Het beleid komt uit het configuratiebestand, dus ze veranderen niets en kunnen uit de proxy worden verwijderd; als de proxy ze niet instelt, deed de bezoeker dat, en gaf de proxy ze door. Dat is hier onschadelijk, maar met LEGACY_HEADERS zou een bezoeker zo zijn eigen beleid kunnen schrijven.',
    },
    'probe.answer.title': '{product} antwoordde {status}',
    'probe.answer.allowed':
        'Het adres was al toegelaten (of de dienst laat het zonder sleutel toe), dus de telefoon zag de dienst. De controle zelf laat niemand toe.',
    'probe.answer.refused':
        'De telefoon zag een foutpagina, en dat klopt: de controle laat niemand toe, en een bezoeker zonder sleutel wordt geweigerd.',
    'problem.noForwarded': 'geen X-Forwarded-For',
    'problem.proxyOwn': 'X-Forwarded-For was het eigen adres van de proxy',
    'problem.noUri': 'geen X-Original-URI',

    // ---- status ----
    'status.intro':
        'Hoe deze instantie is ingesteld, en of de onderdelen werken. Niets op deze pagina is geheim: sleutels, geheimen van eenmalige codes, wachtwoorden, tokens en het privédeel van meldingsadressen worden nooit getoond.',
    'status.version': 'Versie',
    'status.commit': 'Gebouwd uit commit',
    'status.commitUnknown':
        '(niet ingesteld: {product} draait vanuit de broncode, of de image is gebouwd zonder {variable})',
    'status.started': 'Gestart',
    'status.up': '({time} actief)',
    'status.checklist': 'Beveiligingschecklist',
    'status.badge.ok': 'OK',
    'status.badge.warn': 'Controleren',
    'status.badge.info': 'Opmerking',
    'status.geoip': 'GeoIP-database',
    'status.policy': 'Beleid',
    'status.policy.source': 'Bron van het beleid: {source}',
    'status.policy.file': 'configuratiebestand {path}',
    'status.policy.secret': 'verzoekheaders met een geheim voorvoegsel (HEADER_SECRET)',
    'status.policy.legacy': 'gewone {c}x-nipw-*{/c}-verzoekheaders (LEGACY_HEADERS)',
    'status.policy.legacyWarning':
        'LEGACY_HEADERS staat aan: bezoekers kunnen zelf x-nipw-*-headers sturen, tenzij de proxy ze allemaal wist. Stap over op CONFIG_FILE of HEADER_SECRET.',
    'status.policy.perRequest':
        'Het beleid van elke dienst komt met elk verzoek mee, dus de diensten en hun regels kunnen hier niet worden getoond.',
    'status.policy.secretsNote':
        'Sleutels en geheimen van eenmalige codes worden nooit getoond, hier niet en nergens anders.',
    'status.site.totp': 'Eenmalige codes',
    'status.site.countries': 'Landen',
    'status.site.alwaysLetIn': 'Altijd toegelaten',
    'status.site.endsAfterIdle': 'Eindigt na inactiviteit',
    'status.site.liveInvites': 'Lopende uitnodigingen',
    'status.countries.any': 'alle',
    'status.countries.allowed': 'toegestaan: {list}',
    'status.countries.denied': 'geweigerd: {list}',
    'status.keys.noneNote': '(iedereen die aan de andere regels voldoet, wordt toegelaten)',
    'status.keys.line': '{keys}: {details}',
    'status.keys.count': { one: '{count} sleutel', other: '{count} sleutels' },
    'status.keys.labelled': { one: '{count} met label', other: '{count} met label' },
    'status.keys.unlabelled': { one: '{count} zonder label', other: '{count} zonder label' },
    'status.keys.expiringSoon': {
        one: '{count} verloopt binnen 7 dagen',
        other: '{count} verlopen binnen 7 dagen',
    },
    'status.keys.expired': { one: '{count} verlopen', other: '{count} verlopen' },
    'status.state': 'Statusbestand',
    'status.state.off':
        'Uit: whitelists en uitnodigingen staan alleen in het geheugen en gaan verloren wanneer {product} herstart (STATE_FILE is niet ingesteld).',
    'status.state.path': 'Pad',
    'status.state.lastWrite': 'Laatste geslaagde schrijfactie',
    'status.state.size': 'Grootte',
    'status.state.entries': 'Vermeldingen op de whitelist',
    'status.state.failing':
        'De laatste schrijfactie is mislukt; {product} probeert het elke seconde opnieuw. In het log staat waarom.',
    'site.chartsNote.kept': 'Grafieken staan in het statusbestand en blijven bewaard na een herstart.',
    'visitor.eventsNote.kept': 'Gebeurtenissen worden 90 dagen in het statusbestand bewaard.',
    'activity.note.kept':
        'Beveiligingsgebeurtenissen, de nieuwste eerst. Er worden er hooguit 500 getoond; het statusbestand bewaart ze 90 dagen.',
    'activity.empty.kept': 'Er is nog niets gebeurd.',
    'keys.note.kept':
        'Sleutels worden met hun label getoond, nooit volledig. Totalen tellen vanaf het begin van de verkeersgeschiedenis. Een sleutel zonder label verschijnt als “sleutel #N” met het eerste en laatste teken.',
    'event.trafficReset': "De verkeersgeschiedenis en de totalen zijn via de beheerpagina's gewist",
    'status.state.memory': 'in het geheugen',
    'status.state.schema': 'Schemaversie',
    'status.state.lastFlush': 'Verkeer laatst opgeslagen',
    'status.state.rows': 'Rijen per tabel',
    'status.state.oldest': 'Oudste verkeersgegevens',
    'status.state.preferences': 'Onthouden keuzes',
    'status.state.preferences.browser': 'door elke browser bewaard (STATE_FILE is niet ingesteld)',
    'status.state.preferences.unset': 'niet gekozen',
    'status.state.preferences.follows': 'niet gekozen (volgt de browser)',
    'status.state.preferences.theme': 'Thema: {name}',
    'status.state.preferences.language': 'Taal: {name}',
    'status.state.preferences.live': 'Live: {state}',
    'status.reset.button': 'Verkeersgegevens wissen',
    'status.reset.note':
        'Wist de verkeersgeschiedenis en de totalen, na een extra bevestiging. Wie is toegelaten en de uitnodigingen blijven bewaard.',
    'status.reset.title': 'Verkeersgegevens wissen?',
    'status.reset.warning':
        'Hiermee worden de hele verkeersgeschiedenis en alle totalen gewist. Wie is toegelaten en de uitnodigingen blijven bewaard.',
    'status.reset.confirm': 'Ja, verkeersgegevens wissen',
    'status.reset.cancel': 'Annuleren',
    'status.reset.done': 'De verkeersgeschiedenis en de totalen zijn gewist.',
    'status.alerts': 'Meldingen',
    'status.offUnset': 'Uit ({variable} is niet ingesteld).',
    'status.stateLabel': 'Status',
    'status.alerts.destination': 'Bestemming',
    'status.alerts.secretRest': '(de rest van het adres is geheim en wordt niet getoond)',
    'status.alerts.lastDelivery': 'Laatste aflevering',
    'status.alerts.lastTest': 'Laatste test',
    'status.alerts.nothing': 'nog niets verzonden',
    'status.alerts.delivered': 'Afgeleverd',
    'status.alerts.failed': 'Mislukt',
    'status.alerts.send': 'Testmelding sturen',
    'status.alerts.sendTo': 'Testmelding sturen naar de bestemming {name}',
    'status.alerts.limited':
        'Er is geen test verzonden: minder dan {seconds} seconden geleden ging er al een naar {host}. Wacht even en druk opnieuw op de knop.',
    'status.alerts.testOk': 'Testmelding verzonden naar {host}: OK. Die zou nu aangekomen moeten zijn.',
    'status.alerts.testFailed': 'Testmelding verzonden naar {host}: mislukt.',
    'status.alerts.note':
        'Een test is een echte melding, gemarkeerd als test en op dezelfde manier verzonden als elke andere melding; deze pagina wacht hoogstens 5 seconden op het antwoord. Hoogstens één test per bestemming per {seconds} seconden.',
    'status.traffic': 'Verkeersmeting',
    'status.traffic.udp': 'Luistert op (UDP)',
    'status.traffic.upload': 'Upload tellen',
    'status.traffic.uploadOff': '(TRAFFIC_UPLOAD is niet ingesteld)',
    'status.traffic.accepted': 'Pakketten geaccepteerd',
    'status.traffic.ignored': 'Pakketten genegeerd',
    'status.traffic.note':
        'Geteld sinds de start van {product}. Een pakket wordt genegeerd als de afzender niet is toegestaan of als het geen logregel van nginx is.',
    'status.admin': "Beheerpagina's",
    'status.admin.listening': 'Luistert op',
    'status.admin.bind': '{host}, poort {port}',
    'status.admin.allInterfaces': 'alle interfaces',
    'status.admin.theme': 'Standaardthema',
    'status.admin.language': 'Standaardtaal',
    'status.check.password.title': 'Lengte van het beheerderswachtwoord',
    'status.check.password.ok': 'Het beheerderswachtwoord heeft minstens {min} tekens.',
    'status.check.password.short': 'Het beheerderswachtwoord is korter dan {min} tekens.',
    'status.check.bind.title': "Beheerpagina's op een loopback- of privéadres",
    'status.check.bind.unknown': "Het adres waarop de beheerpagina's luisteren is niet bekend.",
    'status.check.bind.wildcard':
        'De beheerpagina\'s luisteren op elke netwerkinterface (0.0.0.0), poort {port}: iedereen die die poort kan bereiken krijgt de wachtwoordvraag, en het wachtwoord wordt onversleuteld verzonden tenzij een proxy TLS toevoegt. In een container is dit gebruikelijk en prima zolang de poort niet is gepubliceerd, of alleen op een loopback- of privéadres is gepubliceerd (bijvoorbeeld "127.0.0.1:{port}:{port}"). Stel buiten een container ADMIN_HOST in op 127.0.0.1 of op een privéadres.',
    'status.check.bind.private': 'Ze luisteren op {host}, een loopback- of privéadres.',
    'status.check.bind.public':
        'Ze luisteren op {host}, een openbaar adres: de wachtwoordvraag staat open voor het internet. Stel ADMIN_HOST in op 127.0.0.1 of op een privéadres.',
    'status.check.bind.localhost': 'Ze luisteren op localhost.',
    'status.check.bind.name': 'Ze luisteren op de naam “{host}”; {product} kan niet zien of dat een privéadres is.',
    'status.check.policy.title': 'Beleid komt niet uit legacy-headers',
    'status.check.policy.file': 'Het beleid komt uit een configuratiebestand, waar bezoekers geen invloed op hebben.',
    'status.check.policy.secret':
        'Het beleid komt uit verzoekheaders met een geheim voorvoegsel, dat bezoekers niet kunnen raden.',
    'status.check.policy.unknown': 'De bron van het beleid is niet bekend.',
    'status.check.state.title': 'Rechten van het statusbestand zijn 0600',
    'status.check.state.none': 'Er wordt geen statusbestand gebruikt (STATE_FILE is niet ingesteld).',
    'status.check.state.unreadable': 'Het statusbestand kon niet worden onderzocht.',
    'status.check.state.ok':
        'Alleen de gebruiker waaronder {product} draait kan het bestand lezen, dat adressen van bezoekers bevat.',
    'status.check.state.wrong':
        'Het bestand heeft rechten {mode}. Het bevat adressen van bezoekers, dus alleen de gebruiker van {product} hoort het te kunnen lezen (0600). {product} stelt dat in bij de volgende schrijfactie.',
    'status.check.alerts.title': 'HTTPS voor meldingsbestemmingen',
    'status.check.alerts.off': 'Meldingen staan uit.',
    'status.check.alerts.ok': 'Elke meldingsbestemming wordt via HTTPS bereikt.',
    'status.check.alerts.plain': {
        one: '{hosts} wordt via gewoon http bereikt, wat {product} alleen accepteert voor privéadressen en lokale namen. Adressen van bezoekers en labels worden onversleuteld verzonden, dus zorg dat het verkeer op je eigen netwerk blijft.',
        other: '{hosts} worden via gewoon http bereikt, wat {product} alleen accepteert voor privéadressen en lokale namen. Adressen van bezoekers en labels worden onversleuteld verzonden, dus zorg dat het verkeer op je eigen netwerk blijft.',
    },
    'status.check.lockout.title': 'Blokkering na verkeerde pogingen',
    'status.check.lockout.detail':
        '{limit} verkeerde sleutels, codes of uitnodigingslinks vanaf één adres binnen {minutes} minuten blokkeren het aanmelden vanaf dat adres voor de rest van die {minutes} minuten; bij IPv6 wordt een hele /56 of /48 geblokkeerd zodra meerdere adressen daarin geblokkeerd zijn. Veel verkeerde pogingen op één dienst vanaf veel adressen zorgen ervoor dat die dienst nog maar één aanmeldpoging per paar seconden bekijkt. Na {limit} verkeerde beheerderswachtwoorden wordt elk volgend verkeerd wachtwoord vertraagd beantwoord; het juiste wachtwoord werkt altijd. Deze aantallen liggen vast.',
    'unsaved.title': 'Niet opgeslagen',
    'unsaved.body':
        'De wijziging is van kracht, maar kon niet in het statusbestand worden opgeslagen, dus een herstart van {product} zou haar ongedaan maken. In het log staat waarom. Voer haar opnieuw uit zodra de pagina Status niet meer meldt dat de laatste schrijfactie is mislukt.',
    'unsaved.continue': 'Doorgaan',
    'unsaved.relink':
        'De nieuwe link werkt nu, maar kon niet in het statusbestand worden opgeslagen: na een herstart van {product} zou de oude link weer werken en deze niet. In het log staat waarom.',
};
