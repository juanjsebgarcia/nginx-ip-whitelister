import type { Messages } from './en-GB.ts';

// Swedish (sv).
//
// Glossary:
//   service   -> tjänst
//   visitor   -> besökare
//   key       -> nyckel
//   invite    -> inbjudan
//   let in / whitelist -> släppa in (insläppt) / vitlista
//   idle      -> inaktiv; idle timeout -> tidsgräns för inaktivitet
//   lockout   -> spärr (spärrad)
//   live      -> Live (the switch); a live invite -> gällande inbjudan
//   proxy     -> proxy (reverse proxy -> omvänd proxy)
//   label     -> etikett
//   policy    -> policy
//   request   -> anrop
//   header    -> huvud (anropshuvud)
//   snippet   -> kodavsnitt
//   traffic accounting -> trafikräkning
//   setup     -> konfiguration; "Check setup" -> Kontrollera proxyn
//   kick      -> kasta ut
//   revoke    -> återkalla
//   pending / in use / ended / expired / revoked -> väntar / används / avslutad / utgången / återkallad
//   alert     -> larm (test alert -> testlarm)
//   state file -> tillståndsfil; config file -> konfigurationsfil
//   admin pages -> adminsidorna
//   one-time code -> engångskod

export const sv: Messages = {
    // ---- the frame of every page ----
    'nav.label': 'Huvudmeny',
    'nav.overview': 'Översikt',
    'nav.sites': 'Tjänster',
    'nav.keys': 'Nycklar',
    'nav.invites': 'Inbjudningar',
    'nav.setup': 'Konfiguration',
    'nav.activity': 'Aktivitet',
    'nav.status': 'Status',
    'frame.skip': 'Hoppa till innehållet',
    'theme.label': 'Tema',
    'theme.current': 'Tema: {name}',
    'theme.auto': 'Automatiskt (följ enheten)',
    'theme.light': 'Ljust',
    'theme.dark': 'Mörkt',
    'theme.contrast': 'Hög kontrast',
    'theme.rain': 'Digitalt regn',
    'theme.hackerman': 'Hackerman',
    'theme.router': 'Router, 2004',
    'theme.console': 'Konsolgrå',
    'theme.teletext': 'Text-tv',
    'language.label': 'Språk',
    'language.current': 'Språk: {name}',
    'language.current.auto': 'Språk: Automatiskt ({name})',
    'language.auto': 'Automatiskt',
    'lock.attention': {
        one: 'Säkerhetschecklista: {count} punkt behöver ses över',
        other: 'Säkerhetschecklista: {count} punkter behöver ses över',
    },
    'lock.ok': 'Säkerhetschecklista: inga kända problem',
    'toolbar.label': 'Uppdatering',
    'toolbar.updated': 'Uppdaterad {time}',
    'toolbar.refresh': 'Uppdatera',
    'toolbar.live': 'Live',
    'toolbar.noNew': 'Inget nytt sedan sidan lästes in',
    'toolbar.new': 'Ny aktivitet: sidan har just uppdaterats',
    'toolbar.newClick': 'Ny aktivitet sedan sidan lästes in: klicka för att uppdatera',

    // ---- words used in many places ----
    'common.unknown': 'okänd',
    'common.none': 'ingen',
    'common.on': 'på',
    'common.off': 'av',
    'common.idleTimeout': 'Tidsgräns för inaktivitet',
    'common.copy': 'Kopiera',
    'common.siteNamed': 'Tjänsten {name}',
    'common.siteQuoted': 'Tjänsten ”{name}”',
    'col.site': 'Tjänst',
    'col.visitor': 'Besökare',
    'col.keys': 'Nycklar',
    'col.key': 'Nyckel',
    'col.ip': 'IP',
    'col.who': 'Vem',
    'col.country': 'Land',
    'col.signedIn': 'Inloggad',
    'col.timeLeft': 'Tid kvar',
    'col.idleLeft': 'Inaktivitet kvar',
    'col.lastSeen': 'Senast sedd',
    'col.requests': 'Anrop',
    'col.data': 'Data',
    'col.actions': 'Åtgärder',
    'col.activeIps': 'Aktiva IP',
    'col.colour': 'Färg',
    'col.expiry': 'Går ut',
    'col.lastUsed': 'Senast använd',
    'col.label': 'Etikett',
    'col.status': 'Status',
    'col.created': 'Skapad',
    'col.lastProxyRequest': 'Senaste anrop från proxyn',
    'col.lastTraffic': 'Senaste trafikmeddelande från proxyn',
    'data.down': 'ned',
    'data.up': 'upp',

    // ---- times ----
    'time.justNow': 'nyss',
    'time.ago': 'för {time} sedan',
    'time.under1s': 'under 1 s',
    'time.expired': 'utgången',
    'time.none': 'ingen tid',

    // ---- labels the pages make up for keys and invites ----
    'label.hidden': '(dold)',
    'label.none': '(ingen etikett)',
    'label.keyN': 'nyckel #{n}',
    'label.invite': '{label} (inbjudan)',
    'label.inviteHint': '(inbjudan)',

    // ---- what the script says ----
    'js.confirm': 'Är du säker?',
    'js.copied': 'Kopierat',
    'js.copyManual': 'Tryck Ctrl+C eller tryck länge för att kopiera',
    'js.imIn': 'Jag är inne.',
    'js.power': 'Ström',

    // ---- charts ----
    'chart.requests24h': 'Anrop, senaste 24 timmarna',
    'chart.data24h': 'Data, senaste 24 timmarna',
    'chart.dataDown24h': 'Data ned, senaste 24 timmarna',
    'chart.dataUp24h': 'Data upp, senaste 24 timmarna',
    'chart.summary': 'Senaste 24 timmarna: totalt {total}, mest belastade kvarten {peak}',
    'chart.requests': { one: '{count} anrop', other: '{count} anrop' },
    'chart.sent': '{amount} skickat till besökare',
    'chart.received': '{amount} mottaget från besökare',

    // ---- overview ----
    'overview.empty': 'Ingen tjänst har använts ännu. Tjänster visas här så snart en besökare når en av dem.',
    'overview.lead': '{visitors} på {sites}.',
    'overview.lead.visitors': { one: '{count} besökare är insläppt', other: '{count} besökare är insläppta' },
    'overview.lead.sites': { one: '{count} tjänst', other: '{count} tjänster' },
    'stat.visitorsNow': 'Besökare nu',
    'stat.dataToday': 'Data i dag',
    'stat.requestsToday': 'Anrop i dag',
    'stat.pendingInvites': 'Väntande inbjudningar',
    'stat.latestLogin': 'Senaste inloggning',
    'stat.notAvailable': 'inte tillgängligt',
    'stat.noneYet': 'ingen ännu',

    // ---- the network map ----
    'map.title': 'Nätverkskarta',
    'map.empty':
        'Ingen är insläppt just nu. När någon loggar in ritas den ut här med en linje till varje tjänst den kan nå.',
    'map.head.through': 'insläppta via {product} · {total} nu',
    'map.head.via': 'via {product}',
    'map.noVisitors': 'inga besökare',
    'map.visitors': { one: '{count} besökare', other: '{count} besökare' },
    'map.idle': 'inaktiv',
    'map.idleFor': 'inaktiv {time}',
    'map.ending': 'upphör snart',
    'map.left': '{time} kvar',
    'map.seen': 'sågs {when}',
    'map.state.ending': 'Upphör snart',
    'map.state.idle': 'Inaktiv',
    'map.state.active': 'Aktiv',
    'map.group.idle': { one: '{count} inaktiv', other: '{count} inaktiva' },
    'map.group.more': { one: '{count} till', other: '{count} till' },
    'map.group.show': 'visa dem',
    'map.group.seeSites': 'se Tjänster',
    'map.group.idleVisitors': { one: '{count} inaktiv besökare', other: '{count} inaktiva besökare' },
    'map.group.moreVisitors': { one: '{count} besökare till', other: '{count} besökare till' },
    'map.group.idleTitle': {
        one: '{count} inaktiv besökare: visa på kartan',
        other: '{count} inaktiva besökare: visa dem på kartan',
    },
    'map.group.moreTitle': {
        one: '{count} besökare till, listad på tjänsternas sidor',
        other: '{count} besökare till, listade på tjänsternas sidor',
    },
    'map.group.notDrawn': 'Inte utritade',
    'map.group.selectHint': 'Välj den för att visa dem på kartan.',
    'map.group.fullHint': 'Kartan är full; de listas på sina tjänsters sidor.',
    'map.siteTitle': 'Tjänsten {name}, {line}',
    'map.visitorTitle': '{label}, {ip}, insläppt på {sites}, {line}',
    'map.card.lately': 'Nyligen',
    'map.card.down': 'Ned',
    'map.card.up': 'Upp',
    'map.card.seenFrom': 'Sedd från',
    'map.card.toVisitors': 'Till besökare',
    'map.card.fromVisitors': 'Från besökare',
    'map.card.quiet': 'Lugnt',
    'map.card.nobody': 'Ingen är insläppt på den här tjänsten just nu.',
    'map.card.andMore': { one: 'och {count} till', other: 'och {count} till' },
    'device.tv': 'tv',
    'device.phone': 'telefon',
    'device.tablet': 'surfplatta',
    'device.computer': 'dator',
    'device.app': 'app',
    'map.legend': 'Varje linje är en besökare som är insläppt på en tjänst.',
    'map.legend.traffic':
        'En bredare linje bär mer data, prickarna rör sig åt det håll dit det mesta går, och en streckad linje är inaktiv.',
    'map.legend.fold': '{a}Fäll undan de inaktiva besökarna{/a}.',
    'map.legend.hiddenSites': {
        one: '{count} tjänst till fick inte plats på kartan; alla finns på sidan Tjänster.',
        other: '{count} tjänster till fick inte plats på kartan; alla finns på sidan Tjänster.',
    },
    'map.words.title': 'Tjänster och de besökare som är insläppta på var och en',
    'map.words.visitor': '{who}, {ip}, {left} kvar, sågs senast {seen}',

    // ---- sites ----
    'sites.empty': 'Ingen tjänst har använts ännu.',
    'crumbs.label': 'Brödsmulor',
    'site.rulesPerRequest': 'Den här tjänstens policy följer med varje anrop, så dess regler visas inte här.',
    'site.rules': 'Åtkomsten gäller i högst {fixed} och upphör efter {idle} utan anrop; {keys}.',
    'site.rules.keys': { one: '{count} nyckel', other: '{count} nycklar' },
    'site.activity24h': 'Aktivitet, senaste 24 timmarna',
    'site.chartsNote': 'Diagrammen sparas i minnet och börjar om när {product} startas om.',
    'site.visitors': 'Besökare',
    'site.nobody': 'Ingen är insläppt just nu.',
    'site.you': 'du',
    'site.kick': 'Kasta ut',
    'site.kickIp': 'Kasta ut {ip}',
    'site.kickEveryone': 'Kasta ut alla',
    'site.confirmKick': 'Kasta ut {ip}? Adressen måste logga in igen.',
    'site.confirmKickAll': 'Tömma hela tjänsten? Alla måste logga in igen.',
    'site.keyExpired': 'nyckeln har gått ut',
    'site.keyEndsIn': 'nyckeln går ut om {time}',
    'site.notSinceStart': 'inte sedan start',
    'bykey.title': 'Per nyckel',
    'bykey.basisBoth':
        'Sedan {product} startade, efter data. För varje nyckel visar den övre stapeln, {down}ned, vad som skickades till dess besökare, och den blekare nedre stapeln, {up}upp, vad de skickade; båda har samma skala.',
    'bykey.basisData': 'Sedan {product} startade, efter skickade data.',
    'bykey.basisRequests': 'Sedan {product} startade, efter tillåtna anrop.',
    'bykey.empty': 'Inget har räknats ännu.',
    'bykey.unattributed': '(ej tillskrivet)',
    'notFound.title': 'Hittades inte',
    'notFound.site': 'Det finns ingen sådan tjänst.',
    'notFound.visitor': 'Adressen finns inte längre på listan: den kastades ut, eller så upphörde dess åtkomst.',
    'notFound.backSites': 'Tillbaka till tjänsterna',
    'notFound.backSite': 'Tillbaka till tjänsten',

    // ---- one visitor ----
    'visitor.title': 'Besökare {ip}',
    'visitor.details': 'Detaljer',
    'visitor.copyIp': 'Kopiera IP',
    'visitor.letInBy': 'Insläppt via',
    'visitor.viaInvite': 'en inbjudan, {b}{label}{/b}',
    'visitor.viaKeyHint': 'en nyckel ({hint})',
    'visitor.viaKey': 'nyckeln {b}{label}{/b}',
    'visitor.signedInAgo': '{when} (för {time} sedan)',
    'visitor.accessEnds': 'Åtkomsten upphör',
    'visitor.accessEndsIn': '{when}, om {time}',
    'visitor.idleNone': 'ingen: bara tiden ovan avslutar åtkomsten',
    'visitor.idleEnds': 'upphör om {time} utan anrop',
    'visitor.itsKey': 'Besökarens nyckel',
    'visitor.events': 'Senaste händelser',
    'visitor.noEvents': 'Inget har registrerats för den här adressen.',
    'visitor.eventsNote':
        'Händelser sparas bara i minnet; de äldsta tas bort, och alla går förlorade när {product} startas om.',

    // ---- the activity feed ----
    'activity.note': {
        one: 'Den senaste säkerhetshändelsen ({count}), nyast först: inloggningar, utloggningar, utkastningar, inbjudningar, felaktiga nycklar och misslyckade admininloggningar. Händelserna sparas bara i minnet: listan rymmer högst 500 och börjar tom när {product} startas om.',
        other: 'De senaste {count} säkerhetshändelserna, nyast först: inloggningar, utloggningar, utkastningar, inbjudningar, felaktiga nycklar och misslyckade admininloggningar. Händelserna sparas bara i minnet: listan rymmer högst 500 och börjar tom när {product} startas om.',
    },
    'activity.empty': 'Inget har hänt sedan {product} startade.',
    'severity.info': 'Info',
    'severity.notice': 'Observera',
    'severity.warning': 'Varning',
    'severity.alert': 'Larm',
    'event.login': '{b}{label}{/b} loggade in på {site} från {ip}',
    'event.aKey': 'En nyckel',
    'event.logout': '{label} loggade ut från {site}',
    'event.aVisitor': 'En besökare',
    'event.kick': '{ip} kastades ut från {site} via adminsidorna',
    'event.anAddress': 'En adress',
    'event.kickAll': 'Alla kastades ut från {site} via adminsidorna',
    'event.inviteCreated': 'Inbjudan {b}{label}{/b} skapades på {site}',
    'event.inviteRedeemed': 'Inbjudan {b}{label}{/b} öppnades på {site} från {ip}',
    'event.inviteReuse': 'Inbjudan {b}{label}{/b} på {site} öppnades från ett annat nätverk, {ip}, och nekades',
    'event.inviteRevoked': 'Inbjudan {b}{label}{/b} på {site} återkallades',
    'event.inviteRelinked': 'En ny länk utfärdades för inbjudan {b}{label}{/b} på {site}',
    'event.failedAttempt': 'Fel nyckel eller kod provades på {site} från {ip}',
    'event.adminLoginFailed': 'Fel adminlösenord provades från {ip}',
    'event.lockout': '{ip} gissade fel för många gånger på {site} och är spärrad från inloggning en stund',
    'event.adminLockout': '{ip} angav för många felaktiga adminlösenord: fler felaktiga besvaras långsamt',
    'event.testAlertOk': 'Testlarm skickat till {host}: OK',
    'event.testAlertFailed': 'Testlarm skickat till {host}: misslyckades',
    'event.times': { one: '({count} gång)', other: '({count} gånger)' },

    // ---- keys ----
    'keys.note':
        'Nycklar visas med etikett, aldrig i sin helhet. Summorna räknas från att {product} startade. En nyckel utan etikett visas som ”nyckel #N” med sina första och sista tecken.',
    'keys.empty':
        'Inga nycklar är kända. De listas när policyn kommer från en konfigurationsfil (CONFIG_FILE) och en tjänst har nycklar.',
    'keys.neverExpires': 'Går aldrig ut',
    'keys.expired': 'Utgången',
    'keys.expiresSoon': 'Går snart ut',
    'keys.valid': 'Giltig',
    'keys.since': 'sedan {when}',
    'keys.until': 'till {when}',

    // ---- invites ----
    'invites.unavailable':
        'Inbjudningar är inte tillgängliga: de kräver att policyn finns i en konfigurationsfil (CONFIG_FILE).',
    'invites.memoryOnly':
        'Inbjudningar sparas bara i minnet och går förlorade när {product} startas om. Ange STATE_FILE för att behålla dem.',
    'invites.noKeys':
        'Den här tjänsten har inga nycklar, så den släpper in alla och har ingen användning för inbjudningar.',
    'invites.placeholder': 'Vem är den till?',
    'invites.linkWorksFor': 'Länken fungerar i',
    'invites.accessLasts': 'Åtkomsten varar i',
    'invites.create': 'Skapa inbjudan',
    'invites.new.title': 'Skapa en inbjudan till tjänsten ”{site}”',
    'invites.hint': 'När du har skapat en inbjudan visas dess länk och en QR-kod en enda gång.',
    'invites.hintPublicUrl':
        'Ange {c}publicUrl{/c} för den här tjänsten i konfigurationsfilen för att få en fullständig länk och QR-kod.',
    'invites.hours': { one: '{count} timme', other: '{count} timmar' },
    'invites.days': { one: '{count} dag', other: '{count} dagar' },
    'invites.newLink': 'Ny länk',
    'invites.newLink.title': 'Ny länk för inbjudan ”{label}”',
    'invites.newLink.warning':
        'En ny länk ersätter den befintliga: länken och QR-koden som du redan har delat slutar fungera.',
    'invites.newLink.facts':
        'För ”{label}” på tjänsten ”{site}”. Den nya länken kan öppnas första gången fram till {until}, precis som den gamla. Åtkomsten varar i {duration}; tidsgräns för inaktivitet: {idle}.',
    'invites.newLink.confirm': 'Skapa ny länk',
    'invites.relinked.title': 'Ny länk skapad',
    'invites.error.notPending':
        'En ny länk kan bara skapas för en inbjudan som fortfarande väntar: inte öppnad, inte utgången och inte återkallad.',
    'invites.minutes': { one: '{count} minut', other: '{count} minuter' },
    'invites.custom': 'Egen tid…',
    'invites.customHint': 'används när ”Egen tid” är vald',
    'invites.customAmount': '{field}: egen tid',
    'invites.customUnit': '{field}: enhet',
    'invites.unit.minutes': 'minuter',
    'invites.unit.hours': 'timmar',
    'invites.unit.days': 'dagar',
    'invites.error.customWhole': '{field}: ange den egna tiden som ett heltal, utan decimaler.',
    'invites.error.customRange': '{field}: en egen tid måste vara mellan {min} och {max}.',
    'invites.error.idleLonger':
        'Tidsgränsen för inaktivitet ({idle}) kan inte vara längre än åtkomsten varar ({access}).',
    'invites.idleDefault': 'tjänstens standard',
    'invites.idleNone': 'ingen (bara åtkomsttiden avslutar den)',
    'invites.none': 'Inga inbjudningar.',
    'invites.badge.pending': 'Väntar',
    'invites.badge.active': 'Används',
    'invites.badge.ended': 'Avslutad',
    'invites.badge.revoked': 'Återkallad',
    'invites.badge.expired': 'Utgången',
    'invites.pendingUntil': 'väntar till {time}',
    'invites.redeemedActive': 'öppnad {at} av {ip}, åtkomsten upphör {ends}',
    'invites.redeemedEnded': 'öppnad {at} av {ip}, åtkomsten upphörde i förtid (inaktiv eller borttagen)',
    'invites.revokedAt': 'återkallad {time}',
    'invites.expiredUnused': 'gick ut {time}, användes aldrig',
    'invites.redeemedExpired': 'öppnad {at} av {ip}, gick ut {ends}',
    'invites.revoke': 'Återkalla',
    'invites.revokeTitle': 'gör så att länken slutar fungera',
    'invites.confirmRevoke':
        'Återkalla den här inbjudan? Länken slutar fungera, och dess IP tas bort om den har använts.',
    'invites.back': 'Tillbaka till inbjudningarna',
    'invites.error.method': 'Inbjudningsanrop med metoden {method}.',
    'invites.error.unavailable':
        'Inbjudningar kräver att policyn finns i en konfigurationsfil (CONFIG_FILE) och är inte tillgängliga här.',
    'invites.error.body': 'Anropets innehåll saknas eller är för stort.',
    'invites.error.token': 'Inbjudningsanrop där token saknas eller är fel.',
    'invites.error.noKeys': 'Inbjudningar kan bara skapas för en tjänst som har nycklar.',
    'invites.error.labelRequired': 'Etiketten måste anges.',
    'invites.error.labelLong': 'Etiketten är längre än {max} tecken.',
    'invites.error.labelControl': 'Etiketten innehåller ett styrtecken eller ett osynligt tecken.',
    'invites.error.times': 'Välj en av de erbjudna tiderna.',
    'invites.error.limit':
        'Tjänsten ”{site}” har redan {max} gällande inbjudningar (som väntar eller används), vilket är gränsen. Återkalla en först.',
    'invites.error.noSuch': 'Det finns ingen sådan inbjudan.',
    'invites.error.notLive': 'Den inbjudan gäller inte längre, så det finns inget att återkalla.',
    'invites.created.title': 'Inbjudan skapad',
    'invites.created.body':
        'För ”{label}” på tjänsten ”{site}”. Länken kan öppnas första gången fram till {until}. När den har öppnats fungerar den bara från det nätverket, i {duration}.',
    'invites.created.once':
        '{b}Länken visas bara en gång.{/b} {product} sparar inte token och kan därför inte visa den igen.',
    'invites.created.qrLabel': 'QR-kod för inbjudningslänken',
    'invites.created.qrCaption':
        'Skanna koden med gästens enhet för att öppna länken där. Det första nätverket som öppnar den är det som får åtkomst.',
    'invites.created.qrRefused':
        'Ingen QR-kod visas: länken är längre än de {max} byte som {product} kan lägga i en sådan. Kopiera länken i stället.',
    'invites.created.noPublicUrl':
        'Den här tjänsten har ingen inställning för {c}publicUrl{/c}, så bara slutet av länken visas, utan QR-kod: lägg det efter tjänstens adress, till exempel {c}https://your.domain{/c} följt av texten ovan.',

    // ---- the Setup page, and what a site's page says of it ----
    'setup.title': 'Proxykonfiguration',
    'setup.pointer':
        'Texten att klistra in i proxyn och knappen ”Kontrollera proxyn” för den här tjänsten finns på {a}sidan Konfiguration{/a}.',
    'setup.intro':
        'För varje tjänst: texten att klistra in i den omvända proxyn och knappen ”Kontrollera proxyn”, som visar om proxyn är rätt kopplad. Kodavsnitten innehåller ingen nyckel, kod eller lösenord: bara tjänstens namn, adressen till {product}, portar och tidsgränser.',
    'setup.once.title': 'Obligatorisk global trafikinställning',
    'setup.global.off':
        'Trafikräkningen är av ({c}TRAFFIC_SYSLOG_PORT{/c} är inte angiven), så proxyn behöver ingen global inställning: bara texten för varje tjänst nedan.',
    'setup.global.lead':
        'Trafikräkningen behöver en rad för hela Nginx Proxy Manager, inte per proxyvärd. Utan den avvisas proxyvärdarna nedan, eftersom formatnamnet är okänt.',
    'setup.global.step.file':
        'Lägg den här raden i filen {file} (i volymen {c}/data{/c}; skapa filen om den inte finns):',
    'setup.global.step.restart': 'Starta om Nginx Proxy Manager.',
    'setup.global.working': 'Trafikmeddelanden kommer fram. Godkända sedan {product} startade: {accepted}.',
    'setup.global.notSeen': 'Inte sett ännu',
    'setup.global.notSeenDetail':
        'Inget trafikmeddelande har kommit sedan {product} startade. Kontrollera att raden nedan är på plats och att Nginx Proxy Manager har startats om, att varje proxyvärd har sin text från den här sidan och att proxyn når {address} via UDP. Öppna sedan en tjänst genom proxyn.',
    'setup.global.ignored':
        'Meddelanden som kom fram men ignorerades: {ignored}. Avsändaren är inte tillåten, eller så är de inte loggrader från nginx; se {a}Trafikräkning på sidan Status{/a}.',
    'setup.once.nginx':
        'Vanlig nginx behöver samma rad i sitt {c}http{/c}-block; texten under ”Vanlig nginx” för varje tjänst nedan innehåller den.',
    'setup.never': 'Aldrig',
    'setup.sinceStart': 'sedan {product} startade',
    'setup.lookedRight': 'Såg rätt ut',
    'setup.lookedWrong': 'Såg fel ut',
    'setup.state.proxyOk': 'Proxyn frågar',
    'setup.state.proxyNever': 'Proxyn har inte frågat',
    'setup.state.proxyWrong': 'Proxyns anrop ser fel ut',
    'setup.state.traffic': 'Trafik kommer fram',
    'setup.state.noTraffic': 'Ingen trafik ännu',
    'setup.check': 'Kontrollera proxyn',
    'setup.checkAgain': 'Kontrollera igen',
    'setup.checkFor': 'Kontrollera proxyn för tjänsten {site}',
    'setup.checkAgainFor': 'Kontrollera igen för tjänsten {site}',
    'setup.checkNote':
        'Visar att den omvända proxyn frågar {product} om den här tjänsten och skickar det som {product} behöver. En länk skapas som fungerar en gång, i {minutes} minuter; att öppna den släpper inte in någon.',
    'setup.started': 'Kontrollen startade {time}.',
    'setup.open':
        'Öppna länken {b}på en telefon som använder mobildata, med Wi-Fi avstängt{/b}, så att anropet kommer utifrån ditt hemnätverk:',
    'setup.noPublicUrl':
        'Den här tjänsten har ingen inställning för {c}publicUrl{/c}, så bara slutet av länken visas: sätt tjänstens adress framför det, till exempel {c}https://your.domain{/c} följt av texten ovan.',
    'setup.expect':
        'Telefonen visar troligen en felsida ("403 Forbidden"). Det är väntat: länken släpper inte in någon, den låter bara {product} se vad proxyn skickar. Den registreras en gång, fungerar till {time} och sparas bara i minnet. Tryck sedan på Uppdatera överst på den här sidan (eller slå på Live).',
    'setup.badge.pass': 'OK',
    'setup.badge.warn': 'Varning',
    'setup.badge.fail': 'Problem',
    'setup.badge.info': 'Notering',
    'setup.badge.wait': 'Väntar',
    'setup.verdict.pass': 'Alla kontroller godkända: proxyn skickar det som {product} behöver för den här tjänsten.',
    'setup.verdict.warn': {
        one: 'Proxyn når {product}, med {count} varning: se nedan.',
        other: 'Proxyn når {product}, med {count} varningar: se nedan.',
    },
    'setup.verdict.fail': { one: '{count} problem hittades.', other: '{count} problem hittades.' },
    'setup.verdict.alsoWarn': { one: 'Dessutom {count} varning.', other: 'Dessutom {count} varningar.' },
    'setup.verdict.below': 'Vid vart och ett står nedan vad som ska ändras.',
    'setup.paste': 'Att klistra in i proxyn',
    'setup.upstreamExplicit':
        'Adressen till {product} i de här kodavsnitten, {address}, kommer från {c}PROXY_UPSTREAM{/c}.',
    'setup.upstream.lead':
        'Kodavsnitten når {product} på {address}. {product} kan inte veta hur din proxy når den, så kontrollera detta:',
    'setup.upstream.host':
        '{host} är namnet på containern med {product} i det Docker-nätverk som den delar med proxyn ({hostname} i exempelfilen för compose).',
    'setup.upstream.port': '{port} är {c}PORT{/c}.',
    'setup.upstream.change':
        'Om proxyn når den via ett annat namn eller en annan adress, ändra det i texten du klistrar in, eller ange {c}PROXY_UPSTREAM{/c} (till exempel {example}) så används det i kodavsnitten.',
    'setup.headerMode':
        'Den här instansen av {product} hämtar sin policy från anropshuvuden, så proxyn behöver också sina {c}proxy_set_header x-nipw-...{/c}-rader i samma {c}location = /__auth{/c}-block. De innehåller dina nycklar och visas därför aldrig här.',
    'setup.npm.intro':
        'Redigera proxyvärden, öppna fliken {b}Advanced{/b} och klistra in detta i ”Custom Nginx Configuration”:',
    'setup.npm.alsoOnce':
        'Dessutom behövs den enda raden för hela Nginx Proxy Manager, {a}överst på den här sidan{/a}.',
    'setup.nginx.summary': 'Vanlig nginx',
    'setup.nginx.intro':
        'För nginx utan Nginx Proxy Manager. Modulen {c}auth_request{/c} krävs (kontrollera med {c}nginx -V{/c}). Kommentarerna anger vilket block varje del hör hemma i.',
    'setup.caddy.summary': 'Caddy (otestat)',
    'setup.caddy.intro':
        'Anpassat från det ursprungliga projektets exempel och ännu inte testat mot den här versionen.',
    'setup.caddy.traffic': 'Trafikräkningen läser bara åtkomstloggen från nginx, så här finns inget för den.',
    'setup.tooMany':
        '{max} kontroller väntar redan, vilket är gränsen. Vänta tills en är klar (de avslutas efter {minutes} minuter) och försök igen.',

    // ---- what the setup checker found ----
    'probe.reached.title': 'Anropet nådde {product}',
    'probe.reached.detail': '{time}, från {browser}.',
    'probe.browser.on': '{browser} på {system}',
    'probe.browser.unknown': 'okänd (ingen User-Agent)',
    'probe.browser.other': 'en annan klient',
    'probe.waiting.title': 'Väntar på att länken ska öppnas',
    'probe.waiting.detail': 'Inget har kommit in ännu. Länken fungerar till {time}.',
    'probe.expired.title': 'Inget anrop med länken nådde {product}',
    'probe.expired.detail':
        'Länken öppnades inte i tid, eller så frågade proxyn aldrig {product} om den. Kontrollera att kodavsnittet är sparat på den proxyvärd som betjänar den här tjänsten, att värden är påslagen och att adressen efter proxy_pass är en där proxyn kan nå {product} (i annat fall står det "host not found" eller "connect() failed" i proxyns fellogg). Kör sedan kontrollen igen.',
    'probe.uri.ok.title': 'X-Original-URI kom fram',
    'probe.uri.ok.detail': '{product} såg adressen som besökaren bad om, och det är där den letar efter en nyckel.',
    'probe.uri.missing.title': 'Ingen X-Original-URI',
    'probe.uri.missing.detail': 'Ett anrop för den här tjänsten nådde {product} {time} utan X-Original-URI.',
    'probe.uri.fix':
        'Lägg till "proxy_set_header X-Original-URI $request_uri;" i blocket "location = /__auth". Utan den kan {product} inte se adressen som besökaren bad om, och ser därför varken den här länken eller någon nyckel.',
    'probe.other.title': 'Proxyn frågar {product} om den här tjänsten',
    'probe.other.detail': {
        one: '{count} anrop för den här tjänsten har nått {product} sedan kontrollen startade, inget med länken. Om länken har öppnats innehåller X-Original-URI inte hela adressen: värdet måste vara $request_uri (inte $uri, som utelämnar allt efter "?").',
        other: '{count} anrop för den här tjänsten har nått {product} sedan kontrollen startade, inget med länken. Om länken har öppnats innehåller X-Original-URI inte hela adressen: värdet måste vara $request_uri (inte $uri, som utelämnar allt efter "?").',
    },
    'probe.site.ok.title': 'Proxyn frågade om den här tjänsten',
    'probe.site.other.title': 'Proxyn frågade om en annan tjänst',
    'probe.site.other.impossible':
        'Anropet nådde {product} som {asked}, vilket inte är ett möjligt tjänstnamn (bara bokstäver och siffror), men det här är tjänsten {site}.',
    'probe.site.other.known':
        'Anropet nådde {product} som {asked}, vilket är tjänsten {other}, men det här är tjänsten {site}.',
    'probe.site.other.unknown':
        'Anropet nådde {product} som {asked}, vilket inte är en tjänst som {product} känner till, men det här är tjänsten {site}.',
    'probe.site.other.fix':
        'Ändra slutet av proxy_pass-raden till {fix}. Som det är nu delar den här proxyvärden den andra tjänstens nycklar och vitlista, eller nekas.',
    'probe.forwarded.missing.title': 'Ingen X-Forwarded-For',
    'probe.forwarded.missing.detail':
        'Proxyn angav inte vem besökaren är, så {product} nekar varje anrop. Lägg till "proxy_set_header X-Forwarded-For $realip_remote_addr;" i blocket "location = /__auth".',
    'probe.forwarded.many.title': {
        one: 'X-Forwarded-For innehöll {count} adress',
        other: 'X-Forwarded-For innehöll {count} adresser',
    },
    'probe.forwarded.many.detail':
        'Värdet var "{shown}". {product} behöver exakt en adress och nekar en lista. Använd "proxy_set_header X-Forwarded-For $realip_remote_addr;", inte $proxy_add_x_forwarded_for, som lägger till adressen efter det som besökaren skickade.',
    'probe.forwarded.invalid.title': 'X-Forwarded-For var inte en IP-adress',
    'probe.forwarded.invalid.detail':
        'Värdet var "{shown}". Använd "proxy_set_header X-Forwarded-For $realip_remote_addr;".',
    'probe.forwarded.one.title': 'X-Forwarded-For var en enda giltig adress',
    'probe.address.proxy.title': 'Adressen var proxyn själv, inte en besökare',
    'probe.address.proxy.detail':
        'X-Forwarded-For var {ip}, som är proxyns egen adress: använd "proxy_set_header X-Forwarded-For $realip_remote_addr;". Om det redan står så öppnades länken från den maskin som proxyn körs på: öppna den i stället från en telefon med mobildata.',
    'probe.address.private.title': 'Adressen var privat',
    'probe.address.private.detail':
        'X-Forwarded-For var {ip}, som inte är en adress på internet. Om länken öppnades från hemnätverket, kör kontrollen igen från en telefon med mobildata (Wi-Fi avstängt). Om den öppnades utifrån döljer något framför proxyn (en router som skriver om adresser, portvidarebefordran i Docker, en annan proxy eller ett CDN) besökarna: de skulle alla dela den här enda adressen, och en inloggning skulle släppa in dem alla. Se först till att proxyn ser den verkliga adressen (nginx: modulen real_ip).',
    'probe.address.public.title': 'Adressen var publik',
    'probe.address.public.detail': '{ip}. Det ska vara telefonens adress, inte ditt hems.',
    'probe.address.countryUnknown': 'okänt land',
    'probe.realip.title': 'real_ip ändrar besökarens adress',
    'probe.realip.detail':
        'Anslutningen kom från {peer}, och nginx real_ip-inställningar gör om den till {claimed}, en adress tagen från en header i begäran. {product} släpper in efter anslutningens adress, så ingen kan välja sin egen med den headern. Om proxyn står bakom ett CDN kommer alla besökare från CDN:et och delar dess adresser: ställ in real_ip bara för det CDN:et, som "Behind a CDN" i dokumentationen om proxyinställningar beskriver. Annars behöver inget ändras.',
    'probe.headers.needed.title': 'Policyhuvuden kom fram',
    'probe.headers.needed.detail': {
        one: '{count} x-nipw-*-huvud följde med anropet, som det här läget kräver. {product} kan inte avgöra härifrån om det var proxyn eller besökaren som satte det.',
        other: '{count} x-nipw-*-huvuden följde med anropet, som det här läget kräver. {product} kan inte avgöra härifrån om det var proxyn eller besökaren som satte dem.',
    },
    'probe.headers.missing.title': 'Inga policyhuvuden kom fram',
    'probe.headers.missing.detail':
        '{product} hämtar här policyn från x-nipw-*-huvuden och inga följde med anropet, så det nekas. Lägg till proxy_set_header-raderna för dem i blocket "location = /__auth".',
    'probe.headers.none.title': 'Inga x-nipw-*-huvuden kom fram',
    'probe.headers.none.detail': 'Policyn kommer från konfigurationsfilen, så inga behövs.',
    'probe.headers.extra.title': 'x-nipw-*-huvuden kom fram',
    'probe.headers.extra.detail': {
        one: '{count} x-nipw-*-huvud följde med anropet. Policyn kommer från konfigurationsfilen, så det ändrar ingenting och kan tas bort från proxyn; om proxyn inte sätter det gjorde besökaren det, och proxyn skickade det vidare. Det är ofarligt här, men skulle med LEGACY_HEADERS låta en besökare skriva sin egen policy.',
        other: '{count} x-nipw-*-huvuden följde med anropet. Policyn kommer från konfigurationsfilen, så de ändrar ingenting och kan tas bort från proxyn; om proxyn inte sätter dem gjorde besökaren det, och proxyn skickade dem vidare. Det är ofarligt här, men skulle med LEGACY_HEADERS låta en besökare skriva sin egen policy.',
    },
    'probe.answer.title': '{product} svarade {status}',
    'probe.answer.allowed':
        'Adressen var redan insläppt (eller så släpper tjänsten in den utan nyckel), så telefonen såg tjänsten. Själva kontrollen släpper inte in någon.',
    'probe.answer.refused':
        'Telefonen såg en felsida, vilket är rätt: kontrollen släpper inte in någon, och en besökare utan nyckel nekas.',
    'problem.noForwarded': 'ingen X-Forwarded-For',
    'problem.proxyOwn': 'X-Forwarded-For var proxyns egen adress',
    'problem.noUri': 'ingen X-Original-URI',

    // ---- status ----
    'status.intro':
        'Hur den här instansen är inställd och om dess delar fungerar. Inget på den här sidan är hemligt: nycklar, hemligheter för engångskoder, lösenord, token och den privata delen av larmadresser visas aldrig.',
    'status.version': 'Version',
    'status.commit': 'Byggd från commit',
    'status.commitUnknown': '(inte angivet: {product} körs från källkod, eller så byggdes avbilden utan {variable})',
    'status.started': 'Startad',
    'status.up': '(igång i {time})',
    'status.checklist': 'Säkerhetschecklista',
    'status.badge.ok': 'OK',
    'status.badge.warn': 'Kontrollera',
    'status.badge.info': 'Notering',
    'status.geoip': 'GeoIP-databas',
    'status.policy': 'Policy',
    'status.policy.source': 'Policyns källa: {source}',
    'status.policy.file': 'konfigurationsfilen {path}',
    'status.policy.secret': 'anropshuvuden med hemligt prefix (HEADER_SECRET)',
    'status.policy.legacy': 'vanliga {c}x-nipw-*{/c}-anropshuvuden (LEGACY_HEADERS)',
    'status.policy.legacyWarning':
        'LEGACY_HEADERS är på: besökare kan själva skicka x-nipw-*-huvuden om inte proxyn rensar bort vart och ett av dem. Gå över till CONFIG_FILE eller HEADER_SECRET.',
    'status.policy.perRequest':
        'Varje tjänsts policy följer med varje anrop, så tjänsterna och deras regler kan inte listas här.',
    'status.policy.secretsNote':
        'Nycklar och hemligheter för engångskoder visas aldrig, varken här eller någon annanstans.',
    'status.site.totp': 'Engångskoder',
    'status.site.countries': 'Länder',
    'status.site.alwaysLetIn': 'Släpps alltid in',
    'status.site.endsAfterIdle': 'Upphör efter inaktivitet',
    'status.site.liveInvites': 'Gällande inbjudningar',
    'status.countries.any': 'alla',
    'status.countries.allowed': 'tillåtna: {list}',
    'status.countries.denied': 'nekade: {list}',
    'status.keys.noneNote': '(alla som klarar de övriga reglerna släpps in)',
    'status.keys.line': '{keys}: {details}',
    'status.keys.count': { one: '{count} nyckel', other: '{count} nycklar' },
    'status.keys.labelled': { one: '{count} med etikett', other: '{count} med etikett' },
    'status.keys.unlabelled': { one: '{count} utan etikett', other: '{count} utan etikett' },
    'status.keys.expiringSoon': { one: '{count} går ut inom 7 dagar', other: '{count} går ut inom 7 dagar' },
    'status.keys.expired': { one: '{count} utgången', other: '{count} utgångna' },
    'status.state': 'Tillståndsfil',
    'status.state.off':
        'Av: vitlistor och inbjudningar sparas bara i minnet och går förlorade när {product} startas om (STATE_FILE är inte angivet).',
    'status.state.path': 'Sökväg',
    'status.state.lastWrite': 'Senaste lyckade skrivning',
    'status.state.size': 'Storlek',
    'status.state.entries': 'Poster i vitlistan',
    'status.state.failing':
        'Den senaste skrivningen misslyckades; {product} försöker igen varje sekund. Loggen anger varför.',
    'site.chartsNote.kept': 'Diagrammen sparas i tillståndsfilen och finns kvar efter en omstart.',
    'visitor.eventsNote.kept': 'Händelser sparas i tillståndsfilen i 90 dagar.',
    'activity.note.kept':
        'Säkerhetshändelser, de senaste först. Högst 500 visas; tillståndsfilen sparar dem i 90 dagar.',
    'activity.empty.kept': 'Inget har hänt ännu.',
    'keys.note.kept':
        'Nycklar visas med etikett, aldrig i sin helhet. Summorna räknas från att trafikhistoriken började. En nyckel utan etikett visas som ”nyckel #N” med sina första och sista tecken.',
    'event.trafficReset': 'Trafikhistoriken och summorna raderades via adminsidorna',
    'status.state.memory': 'i minnet',
    'status.state.schema': 'Schemaversion',
    'status.state.lastFlush': 'Trafik senast sparad',
    'status.state.rows': 'Rader per tabell',
    'status.state.oldest': 'Äldsta trafikdata',
    'status.state.preferences': 'Sparade val',
    'status.state.preferences.browser': 'sparas av varje webbläsare (STATE_FILE är inte satt)',
    'status.state.preferences.unset': 'inte valt',
    'status.state.preferences.follows': 'inte valt (följer webbläsaren)',
    'status.state.preferences.theme': 'Tema: {name}',
    'status.state.preferences.language': 'Språk: {name}',
    'status.state.preferences.live': 'Live: {state}',
    'status.reset.button': 'Nollställ trafikdata',
    'status.reset.note':
        'Raderar trafikhistoriken och summorna efter en extra bekräftelse. Vilka som är insläppta och inbjudningarna behålls.',
    'status.reset.title': 'Nollställa trafikdata?',
    'status.reset.warning':
        'Detta raderar all trafikhistorik och alla summor. Vilka som är insläppta och inbjudningarna behålls.',
    'status.reset.confirm': 'Radera trafikdata',
    'status.reset.cancel': 'Avbryt',
    'status.reset.done': 'Trafikhistoriken och summorna raderades.',
    'status.alerts': 'Larm',
    'status.offUnset': 'Av ({variable} är inte angivet).',
    'status.stateLabel': 'Läge',
    'status.alerts.destination': 'Mål',
    'status.alerts.secretRest': '(resten av adressen är hemlig och visas inte)',
    'status.alerts.lastDelivery': 'Senaste leverans',
    'status.alerts.lastTest': 'Senaste test',
    'status.alerts.nothing': 'inget skickat ännu',
    'status.alerts.delivered': 'Levererat',
    'status.alerts.failed': 'Misslyckades',
    'status.alerts.send': 'Skicka testlarm',
    'status.alerts.sendTo': 'Skicka testlarm till målet {name}',
    'status.alerts.limited':
        'Inget test skickades: ett gick till {host} för mindre än {seconds} sekunder sedan. Vänta en stund och tryck på knappen igen.',
    'status.alerts.testOk': 'Testlarm skickat till {host}: OK. Det bör ha kommit fram nu.',
    'status.alerts.testFailed': 'Testlarm skickat till {host}: misslyckades.',
    'status.alerts.note':
        'Ett test är en riktig avisering, märkt som test, som skickas på samma sätt som alla andra larm; den här sidan väntar upp till 5 sekunder på svaret. Högst ett test per mål var {seconds}:e sekund.',
    'status.traffic': 'Trafikräkning',
    'status.traffic.udp': 'Lyssnar på (UDP)',
    'status.traffic.upload': 'Räkning av uppladdning',
    'status.traffic.uploadOff': '(TRAFFIC_UPLOAD är inte angivet)',
    'status.traffic.accepted': 'Godtagna paket',
    'status.traffic.ignored': 'Ignorerade paket',
    'status.traffic.note':
        'Räknat sedan {product} startade. Ett paket ignoreras när avsändaren inte är tillåten eller när det inte är en av loggraderna från nginx.',
    'status.admin': 'Adminsidor',
    'status.admin.listening': 'Lyssnar på',
    'status.admin.bind': '{host}, port {port}',
    'status.admin.allInterfaces': 'alla gränssnitt',
    'status.admin.theme': 'Standardtema',
    'status.admin.language': 'Standardspråk',
    'status.check.password.title': 'Adminlösenordets längd',
    'status.check.password.ok': 'Adminlösenordet har minst {min} tecken.',
    'status.check.password.short': 'Adminlösenordet är kortare än {min} tecken.',
    'status.check.bind.title': 'Adminsidorna på en loopback-adress eller privat adress',
    'status.check.bind.unknown': 'Adressen som adminsidorna lyssnar på är inte känd.',
    'status.check.bind.wildcard':
        'Adminsidorna lyssnar på alla nätverksgränssnitt (0.0.0.0), port {port}: alla som kan nå den porten får lösenordsfrågan, och lösenordet skickas okrypterat om inte en proxy lägger till TLS. I en container är detta vanligt och i sin ordning så länge porten inte är publicerad, eller bara är publicerad på en loopback-adress eller privat adress (till exempel "127.0.0.1:{port}:{port}"). Utanför en container: sätt ADMIN_HOST till 127.0.0.1 eller till en privat adress.',
    'status.check.bind.private': 'De lyssnar på {host}, en loopback-adress eller privat adress.',
    'status.check.bind.public':
        'De lyssnar på {host}, en publik adress: lösenordsfrågan är öppen mot internet. Sätt ADMIN_HOST till 127.0.0.1 eller till en privat adress.',
    'status.check.bind.localhost': 'De lyssnar på localhost.',
    'status.check.bind.name': 'De lyssnar på namnet ”{host}”; {product} kan inte avgöra om det är en privat adress.',
    'status.check.policy.title': 'Policyns källa är inte äldre anropshuvuden',
    'status.check.policy.file': 'Policyn kommer från en konfigurationsfil, som besökare inte kan påverka.',
    'status.check.policy.secret': 'Policyn kommer från anropshuvuden med hemligt prefix, som besökare inte kan gissa.',
    'status.check.policy.unknown': 'Policyns källa är inte känd.',
    'status.check.state.title': 'Tillståndsfilens behörigheter är 0600',
    'status.check.state.none': 'Ingen tillståndsfil används (STATE_FILE är inte angivet).',
    'status.check.state.unreadable': 'Tillståndsfilen kunde inte undersökas.',
    'status.check.state.ok':
        'Bara den användare som {product} körs som kan läsa filen, som innehåller besökarnas adresser.',
    'status.check.state.wrong':
        'Filen har behörigheterna {mode}. Den innehåller besökarnas adresser och bör därför bara kunna läsas av den användare som {product} körs som (0600). {product} ställer in det vid nästa skrivning.',
    'status.check.alerts.title': 'HTTPS för larmmål',
    'status.check.alerts.off': 'Larm är av.',
    'status.check.alerts.ok': 'Alla larmmål nås över HTTPS.',
    'status.check.alerts.plain': {
        one: '{hosts} nås över okrypterad http, vilket {product} bara godtar för privata adresser och lokala namn. Besökarnas adresser och etiketter skickas okrypterat, så se till att trafiken stannar i ditt eget nätverk.',
        other: '{hosts} nås över okrypterad http, vilket {product} bara godtar för privata adresser och lokala namn. Besökarnas adresser och etiketter skickas okrypterat, så se till att trafiken stannar i ditt eget nätverk.',
    },
    'status.check.lockout.title': 'Spärr efter felaktiga gissningar',
    'status.check.lockout.detail':
        '{limit} felaktiga nycklar, koder eller inbjudningslänkar från en adress inom {minutes} minuter spärrar adressen från inloggning under resten av dessa {minutes} minuter; med IPv6 spärras ett helt /56 eller /48 när flera av dess adresser är spärrade. Många felaktiga försök mot en tjänst från många adresser gör att den bara tittar på ett inloggningsförsök med några sekunders mellanrum. Efter {limit} felaktiga adminlösenord besvaras varje ytterligare felaktigt långsamt; rätt lösenord fungerar alltid. Dessa värden är fasta.',
    'unsaved.title': 'Inte sparat',
    'unsaved.body':
        'Ändringen gäller redan, men kunde inte sparas i tillståndsfilen, så en omstart av {product} skulle ångra den. Loggen anger varför. Gör den igen när sidan Status inte längre säger att den senaste skrivningen misslyckades.',
    'unsaved.continue': 'Fortsätt',
    'unsaved.relink':
        'Den nya länken fungerar nu, men kunde inte sparas i tillståndsfilen: efter en omstart av {product} skulle den gamla länken fungera igen och inte den här. Loggen anger varför.',
};
