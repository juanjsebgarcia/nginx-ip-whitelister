import type { Messages } from './en-GB.ts';

// Finnish (fi).
//
// Inserted values (names, addresses, times, counted phrases) are kept in their
// basic form: they stand after a colon, after an inflected head noun
// ("palvelulle {site}", "palvelun {product} kautta") or as the subject.
//
// Glossary:
//   service   -> palvelu
//   visitor   -> kävijä
//   key       -> avain
//   invite    -> kutsu
//   let in / whitelist -> päästää sisään / sallittujen lista
//   idle      -> jouten (idle timeout: joutoaikaraja)
//   lockout   -> lukitus
//   live      -> Live (the switch); a live invite is "voimassa oleva"
//   proxy     -> välityspalvelin (reverse proxy: käänteinen välityspalvelin)
//   proxy host -> Proxy Host -kohde (the name Nginx Proxy Manager shows)
//   label     -> nimi (labelled: nimetty, unlabelled: nimetön)
//   policy    -> käytäntö
//   request   -> pyyntö
//   header    -> otsake
//   token     -> tunniste
//   snippet   -> katkelma
//   traffic accounting -> liikennelaskenta
//   kick      -> potkaista ulos
//   revoke    -> perua
//   pending / in use / ended / expired / revoked
//             -> odottaa / käytössä / päättynyt / vanhentunut / peruttu
//   redeemed  -> lunastettu
//   log in    -> kirjautua
//   setup     -> määritys (check: tarkistus)
//   alert     -> hälytys (destination: kohde)
//   state file -> tilatiedosto
//   config file -> asetustiedosto
//   admin pages -> hallintasivut

export const fi: Messages = {
    // ---- the frame of every page ----
    'nav.label': 'Päävalikko',
    'nav.overview': 'Yleiskuva',
    'nav.sites': 'Palvelut',
    'nav.keys': 'Avaimet',
    'nav.invites': 'Kutsut',
    'nav.setup': 'Määritys',
    'nav.activity': 'Tapahtumat',
    'nav.status': 'Tila',
    'frame.skip': 'Siirry sisältöön',
    'theme.label': 'Teema',
    'theme.current': 'Teema: {name}',
    'theme.auto': 'Automaattinen (laitteen mukaan)',
    'theme.light': 'Vaalea',
    'theme.dark': 'Tumma',
    'theme.contrast': 'Suuri kontrasti',
    'theme.rain': 'Digisade',
    'theme.hackerman': 'Hackerman',
    'theme.router': 'Reititin, 2004',
    'theme.console': 'Konsolinharmaa',
    'theme.teletext': 'Teksti-TV',
    'language.label': 'Kieli',
    'language.current': 'Kieli: {name}',
    'language.current.auto': 'Kieli: Automaattinen ({name})',
    'language.auto': 'Automaattinen',
    'lock.attention': {
        one: 'Tietoturvan tarkistuslista: {count} kohta vaatii huomiota',
        other: 'Tietoturvan tarkistuslista: {count} kohtaa vaatii huomiota',
    },
    'lock.ok': 'Tietoturvan tarkistuslista: ei tunnettuja ongelmia',
    'toolbar.label': 'Päivitys',
    'toolbar.updated': 'Päivitetty {time}',
    'toolbar.refresh': 'Päivitä',
    'toolbar.live': 'Live',
    'toolbar.noNew': 'Ei mitään uutta sivun lataamisen jälkeen',
    'toolbar.new': 'Uutta toimintaa: tämä sivu päivitettiin juuri',
    'toolbar.newClick': 'Uutta toimintaa sivun lataamisen jälkeen: päivitä napsauttamalla',

    // ---- words used in many places ----
    'common.unknown': 'tuntematon',
    'common.none': 'ei ole',
    'common.on': 'päällä',
    'common.off': 'pois',
    'common.idleTimeout': 'Joutoaikaraja',
    'common.copy': 'Kopioi',
    'common.siteNamed': 'Palvelu {name}',
    'common.siteQuoted': 'Palvelu ”{name}”',
    'col.site': 'Palvelu',
    'col.visitor': 'Kävijä',
    'col.keys': 'Avaimet',
    'col.key': 'Avain',
    'col.ip': 'IP',
    'col.who': 'Kuka',
    'col.country': 'Maa',
    'col.signedIn': 'Kirjautui',
    'col.timeLeft': 'Jäljellä',
    'col.idleLeft': 'Joutoaikaa',
    'col.lastSeen': 'Nähty',
    'col.requests': 'Pyynnöt',
    'col.data': 'Data',
    'col.actions': 'Toiminnot',
    'col.activeIps': 'Aktiiviset IP:t',
    'col.colour': 'Väri',
    'col.expiry': 'Vanhenee',
    'col.lastUsed': 'Käytetty',
    'col.label': 'Nimi',
    'col.status': 'Tila',
    'col.created': 'Luotu',
    'col.lastProxyRequest': 'Viimeisin pyyntö välityspalvelimelta',
    'col.lastTraffic': 'Viimeisin liikenneviesti välityspalvelimelta',
    'data.down': 'alas',
    'data.up': 'ylös',

    // ---- times ----
    'time.justNow': 'juuri äsken',
    'time.ago': '{time} sitten',
    'time.under1s': 'alle 1 s',
    'time.expired': 'vanhentunut',
    'time.none': 'ei lainkaan',

    // ---- labels the pages make up for keys and invites ----
    'label.hidden': '(piilotettu)',
    'label.none': '(ei nimeä)',
    'label.keyN': 'avain #{n}',
    'label.invite': '{label} (kutsu)',
    'label.inviteHint': '(kutsu)',

    // ---- what the script says ----
    'js.confirm': 'Oletko varma?',
    'js.copied': 'Kopioitu',
    'js.copyManual': 'Kopioi painamalla Ctrl+C tai pitkällä painalluksella',
    'js.imIn': 'Olen sisällä.',
    'js.power': 'Virta',

    // ---- charts ----
    'chart.requests24h': 'Pyynnöt, viimeiset 24 tuntia',
    'chart.data24h': 'Data, viimeiset 24 tuntia',
    'chart.dataDown24h': 'Data alas, viimeiset 24 tuntia',
    'chart.dataUp24h': 'Data ylös, viimeiset 24 tuntia',
    'chart.summary': 'Viimeiset 24 tuntia: yhteensä {total}, vilkkain vartti: {peak}',
    'chart.requests': { one: '{count} pyyntö', other: '{count} pyyntöä' },
    'chart.sent': '{amount} lähetetty kävijöille',
    'chart.received': '{amount} vastaanotettu kävijöiltä',

    // ---- overview ----
    'overview.empty':
        'Yhtään palvelua ei ole vielä käytetty. Palvelut ilmestyvät tähän heti, kun kävijä saapuu jollekin niistä.',
    'overview.lead': '{visitors} {sites}.',
    'overview.lead.visitors': {
        one: '{count} kävijä on päästetty sisään',
        other: '{count} kävijää on päästetty sisään',
    },
    'overview.lead.sites': { one: '{count} palveluun', other: '{count} palveluun' },
    'stat.visitorsNow': 'Kävijöitä nyt',
    'stat.dataToday': 'Data tänään',
    'stat.requestsToday': 'Pyynnöt tänään',
    'stat.pendingInvites': 'Odottavat kutsut',
    'stat.latestLogin': 'Viimeisin kirjautuminen',
    'stat.notAvailable': 'ei saatavilla',
    'stat.noneYet': 'ei vielä',

    // ---- the network map ----
    'map.title': 'Verkkokartta',
    'map.empty':
        'Ketään ei ole juuri nyt päästetty sisään. Kun joku kirjautuu, hänet piirretään tähän, ja viiva yhdistää hänet jokaiseen palveluun, johon hän pääsee.',
    'map.head.through': 'sisään palvelun {product} kautta · nyt {total}',
    'map.head.via': 'palvelun {product} kautta',
    'map.noVisitors': 'ei kävijöitä',
    'map.visitors': { one: '{count} kävijä', other: '{count} kävijää' },
    'map.idle': 'jouten',
    'map.idleFor': 'jouten {time}',
    'map.ending': 'päättymässä',
    'map.left': '{time} jäljellä',
    'map.seen': 'nähty {when}',
    'map.state.ending': 'Päättyy pian',
    'map.state.idle': 'Jouten',
    'map.state.active': 'Aktiivinen',
    'map.group.idle': { one: '{count} jouten', other: '{count} jouten' },
    'map.group.more': { one: '{count} muu', other: '{count} muuta' },
    'map.group.show': 'näytä',
    'map.group.seeSites': 'katso Palvelut',
    'map.group.idleVisitors': { one: '{count} kävijä jouten', other: '{count} kävijää jouten' },
    'map.group.moreVisitors': { one: '{count} muu kävijä', other: '{count} muuta kävijää' },
    'map.group.idleTitle': {
        one: '{count} kävijä jouten: näytä kartalla',
        other: '{count} kävijää jouten: näytä kartalla',
    },
    'map.group.moreTitle': {
        one: '{count} muu kävijä, lueteltu palvelujen sivuilla',
        other: '{count} muuta kävijää, lueteltu palvelujen sivuilla',
    },
    'map.group.notDrawn': 'Ei piirretty',
    'map.group.selectHint': 'Valitse se, niin heidät näytetään kartalla.',
    'map.group.fullHint': 'Kartta on täynnä; heidät on lueteltu palvelujensa sivuilla.',
    'map.siteTitle': 'Palvelu {name}, {line}',
    'map.visitorTitle': '{label}, {ip}, pääsy: {sites}, {line}',
    'map.card.lately': 'Viime aikoina',
    'map.card.down': 'Alas',
    'map.card.up': 'Ylös',
    'map.card.seenFrom': 'Laitteet',
    'map.card.toVisitors': 'Kävijöille',
    'map.card.fromVisitors': 'Kävijöiltä',
    'map.card.quiet': 'Hiljaista',
    'map.card.nobody': 'Tähän palveluun ei ole juuri nyt päästetty ketään.',
    'map.card.andMore': { one: 'ja {count} muu', other: 'ja {count} muuta' },
    'device.tv': 'televisio',
    'device.phone': 'puhelin',
    'device.tablet': 'tabletti',
    'device.computer': 'tietokone',
    'device.app': 'sovellus',
    'map.legend': 'Jokainen viiva on yksi kävijä, joka on päästetty yhteen palveluun.',
    'map.legend.traffic':
        'Leveämpi viiva kuljettaa enemmän dataa, pisteet liikkuvat siihen suuntaan, johon suurin osa datasta kulkee, ja katkoviiva on jouten.',
    'map.legend.fold': '{a}Niputa jouten olevat kävijät{/a}.',
    'map.legend.hiddenSites': {
        one: '{count} muu palvelu ei mahtunut kartalle; kaikki ovat Palvelut-sivulla.',
        other: '{count} muuta palvelua ei mahtunut kartalle; kaikki ovat Palvelut-sivulla.',
    },
    'map.words.title': 'Palvelut ja kuhunkin sisään päästetyt kävijät',
    'map.words.visitor': '{who}, {ip}, jäljellä {left}, viimeksi nähty {seen}',

    // ---- sites ----
    'sites.empty': 'Yhtään palvelua ei ole vielä käytetty.',
    'crumbs.label': 'Murupolku',
    'site.rulesPerRequest':
        'Tämän palvelun käytäntö tulee jokaisen pyynnön mukana, joten sen sääntöjä ei näytetä tässä.',
    'site.rules': 'Pääsy kestää enintään {fixed}; joutoaikaraja: {idle}; {keys}.',
    'site.rules.keys': { one: '{count} avain', other: '{count} avainta' },
    'site.activity24h': 'Toiminta, viimeiset 24 tuntia',
    'site.chartsNote': 'Kaaviot säilytetään vain muistissa, ja ne alkavat alusta, kun {product} käynnistyy uudelleen.',
    'site.visitors': 'Kävijät',
    'site.nobody': 'Ketään ei ole juuri nyt päästetty sisään.',
    'site.you': 'sinä',
    'site.kick': 'Potkaise',
    'site.kickIp': 'Potkaise {ip}',
    'site.kickEveryone': 'Potkaise kaikki',
    'site.confirmKick': 'Potkaistaanko {ip} ulos? Sen on kirjauduttava uudelleen.',
    'site.confirmKickAll': 'Tyhjennetäänkö koko palvelu? Kaikkien on kirjauduttava uudelleen.',
    'site.keyExpired': 'avain vanhentunut',
    'site.keyEndsIn': 'avainta jäljellä {time}',
    'site.notSinceStart': 'ei käynnistyksen jälkeen',
    'bykey.title': 'Avaimittain',
    'bykey.basisBoth':
        'Siitä lähtien, kun {product} käynnistyi, datamäärän mukaan. Kunkin avaimen ylempi palkki, {down}alas, on sen kävijöille lähetetty data ja vaaleampi alempi palkki, {up}ylös, heidän lähettämänsä data; molemmissa on sama asteikko.',
    'bykey.basisData': 'Siitä lähtien, kun {product} käynnistyi, lähetetyn datan mukaan.',
    'bykey.basisRequests': 'Siitä lähtien, kun {product} käynnistyi, sallittujen pyyntöjen mukaan.',
    'bykey.empty': 'Mitään ei ole vielä laskettu.',
    'bykey.unattributed': '(kohdistamaton)',
    'notFound.title': 'Ei löytynyt',
    'notFound.site': 'Tällaista palvelua ei ole.',
    'notFound.visitor': 'Osoite ei ole enää listalla: se potkaistiin ulos, tai sen pääsy päättyi.',
    'notFound.backSites': 'Takaisin palveluihin',
    'notFound.backSite': 'Takaisin palveluun',

    // ---- one visitor ----
    'visitor.title': 'Kävijä {ip}',
    'visitor.details': 'Tiedot',
    'visitor.copyIp': 'Kopioi IP',
    'visitor.letInBy': 'Sisään päästi',
    'visitor.viaInvite': 'kutsu, {b}{label}{/b}',
    'visitor.viaKeyHint': 'avain ({hint})',
    'visitor.viaKey': 'avain {b}{label}{/b}',
    'visitor.signedInAgo': '{when} ({time} sitten)',
    'visitor.accessEnds': 'Pääsy päättyy',
    'visitor.accessEndsIn': '{when}, jäljellä {time}',
    'visitor.idleNone': 'ei ole: pääsyn päättää vain yllä oleva aika',
    'visitor.idleEnds': 'jäljellä {time}, jos pyyntöjä ei tule',
    'visitor.itsKey': 'Sen avain',
    'visitor.events': 'Viimeisimmät tapahtumat',
    'visitor.noEvents': 'Tästä osoitteesta ei ole kirjattu mitään.',
    'visitor.eventsNote':
        'Tapahtumat säilytetään vain muistissa; vanhimmat pudotetaan pois, ja kaikki katoavat, kun {product} käynnistyy uudelleen.',

    // ---- the activity feed ----
    'activity.note': {
        one: 'Viimeisin tietoturvatapahtuma ({count}), uusin ensin: kirjautumiset, uloskirjautumiset, ulospotkaisut, kutsut, väärät avaimet ja epäonnistuneet hallintakirjautumiset. Tapahtumat säilytetään vain muistissa: listalle mahtuu enintään 500, ja se on tyhjä, kun {product} käynnistyy uudelleen.',
        other: 'Viimeisimmät {count} tietoturvatapahtumaa, uusin ensin: kirjautumiset, uloskirjautumiset, ulospotkaisut, kutsut, väärät avaimet ja epäonnistuneet hallintakirjautumiset. Tapahtumat säilytetään vain muistissa: listalle mahtuu enintään 500, ja se on tyhjä, kun {product} käynnistyy uudelleen.',
    },
    'activity.empty': 'Mitään ei ole tapahtunut sen jälkeen, kun {product} käynnistyi.',
    'severity.info': 'Tieto',
    'severity.notice': 'Huomio',
    'severity.warning': 'Varoitus',
    'severity.alert': 'Hälytys',
    'event.login': '{b}{label}{/b} kirjautui palveluun {site} osoitteesta {ip}',
    'event.aKey': 'Avain',
    'event.logout': '{label} kirjautui ulos palvelusta {site}',
    'event.aVisitor': 'Kävijä',
    'event.kick': '{ip} potkaistiin ulos palvelusta {site} hallintasivujen kautta',
    'event.anAddress': 'Osoite',
    'event.kickAll': 'Kaikki potkaistiin ulos palvelusta {site} hallintasivujen kautta',
    'event.inviteCreated': 'Kutsu {b}{label}{/b} luotiin palveluun {site}',
    'event.inviteRedeemed': 'Kutsu {b}{label}{/b} avattiin palvelussa {site} osoitteesta {ip}',
    'event.inviteReuse':
        'Kutsu {b}{label}{/b} palvelussa {site} yritettiin avata toisesta verkosta ({ip}), ja se evättiin',
    'event.inviteRevoked': 'Kutsu {b}{label}{/b} palvelussa {site} peruttiin',
    'event.inviteRelinked': 'Kutsulle {b}{label}{/b} luotiin uusi linkki palveluun {site}',
    'event.failedAttempt': 'Palvelussa {site} kokeiltiin väärää avainta tai koodia osoitteesta {ip}',
    'event.adminLoginFailed': 'Väärää hallintasalasanaa kokeiltiin osoitteesta {ip}',
    'event.lockout':
        '{ip} arvasi liian monta kertaa väärin palvelussa {site}, ja sen kirjautuminen on lukittu joksikin aikaa',
    'event.adminLockout': '{ip} antoi liian monta väärää hallintasalasanaa: seuraaviin vääriin vastataan hitaasti',
    'event.testAlertOk': 'Testihälytys lähetetty kohteeseen {host}: OK',
    'event.testAlertFailed': 'Testihälytys lähetetty kohteeseen {host}: epäonnistui',
    'event.times': { one: '({count} kerta)', other: '({count} kertaa)' },

    // ---- keys ----
    'keys.note':
        'Avaimet näytetään nimellä, ei koskaan kokonaan. Summat lasketaan siitä lähtien, kun {product} käynnistyi. Nimetön avain näytetään muodossa ”avain #N” sekä ensimmäiset ja viimeiset merkkinsä.',
    'keys.empty':
        'Avaimia ei ole tiedossa. Ne luetellaan, kun käytäntö tulee asetustiedostosta (CONFIG_FILE) ja palvelulla on avaimia.',
    'keys.neverExpires': 'Ei vanhene',
    'keys.expired': 'Vanhentunut',
    'keys.expiresSoon': 'Vanhenee pian',
    'keys.valid': 'Voimassa',
    'keys.since': 'alkaen {when}',
    'keys.until': 'päättyy {when}',

    // ---- invites ----
    'invites.unavailable':
        'Kutsut eivät ole käytettävissä: ne vaativat, että käytäntö on asetustiedostossa (CONFIG_FILE).',
    'invites.memoryOnly':
        'Kutsut säilytetään vain muistissa, ja ne katoavat, kun {product} käynnistyy uudelleen. Aseta STATE_FILE, jotta ne säilyvät.',
    'invites.noKeys': 'Tällä palvelulla ei ole avaimia, joten se päästää kaikki sisään eikä tarvitse kutsuja.',
    'invites.placeholder': 'Kenelle kutsu on?',
    'invites.linkWorksFor': 'Linkin voimassaolo',
    'invites.accessLasts': 'Pääsyn kesto',
    'invites.create': 'Luo kutsu',
    'invites.new.title': 'Luo kutsu palveluun ”{site}”',
    'invites.hint': 'Kun luot kutsun, sen linkki ja QR-koodi näytetään kerran.',
    'invites.hintPublicUrl':
        'Aseta tälle palvelulle asetustiedostossa {c}publicUrl{/c}, niin saat koko linkin ja QR-koodin.',
    'invites.hours': { one: '{count} tunti', other: '{count} tuntia' },
    'invites.days': { one: '{count} päivä', other: '{count} päivää' },
    'invites.newLink': 'Uusi linkki',
    'invites.newLink.title': 'Uusi linkki kutsulle ”{label}”',
    'invites.newLink.warning': 'Uusi linkki korvaa nykyisen: jo jakamasi linkki ja QR-koodi lakkaavat toimimasta.',
    'invites.newLink.facts':
        'Kutsu ”{label}” palveluun ”{site}”. Uuden linkin voi avata ensimmäisen kerran {until} asti, kuten vanhankin. Pääsyn kesto: {duration}; joutoaikaraja: {idle}.',
    'invites.newLink.confirm': 'Luo uusi linkki',
    'invites.relinked.title': 'Uusi linkki luotu',
    'invites.error.notPending':
        'Uuden linkin voi luoda vain kutsulle, joka odottaa vielä: sitä ei ole avattu, se ei ole vanhentunut eikä sitä ole peruttu.',
    'invites.minutes': { one: '{count} minuutti', other: '{count} minuuttia' },
    'invites.custom': 'Oma aika…',
    'invites.customHint': 'käytössä, kun valittuna on Oma aika',
    'invites.customAmount': '{field}: oma aika',
    'invites.customUnit': '{field}: yksikkö',
    'invites.unit.minutes': 'minuuttia',
    'invites.unit.hours': 'tuntia',
    'invites.unit.days': 'päivää',
    'invites.error.customWhole': '{field}: anna oma aika kokonaislukuna, ilman desimaaleja.',
    'invites.error.customRange': '{field}: oman ajan on oltava vähintään {min} ja enintään {max}.',
    'invites.error.idleLonger': 'Joutoaikaraja ({idle}) ei voi olla pidempi kuin pääsyn kesto ({access}).',
    'invites.idleDefault': 'palvelun oletus',
    'invites.idleNone': 'ei ole (vain pääsyn kesto päättää sen)',
    'invites.none': 'Ei kutsuja.',
    'invites.badge.pending': 'Odottaa',
    'invites.badge.active': 'Käytössä',
    'invites.badge.ended': 'Päättynyt',
    'invites.badge.revoked': 'Peruttu',
    'invites.badge.expired': 'Vanhentunut',
    'invites.pendingUntil': 'odottaa, vanhenee {time}',
    'invites.redeemedActive': 'lunastettu osoitteesta {ip} {at}, pääsy päättyy {ends}',
    'invites.redeemedEnded': 'lunastettu osoitteesta {ip} {at}, pääsy päättyi ennenaikaisesti (jouten tai poistettu)',
    'invites.revokedAt': 'peruttu {time}',
    'invites.expiredUnused': 'vanhentui {time}, ei koskaan käytetty',
    'invites.redeemedExpired': 'lunastettu osoitteesta {ip} {at}, vanhentui {ends}',
    'invites.revoke': 'Peru',
    'invites.revokeTitle': 'lakkauta tämän linkin toiminta',
    'invites.confirmRevoke':
        'Perutaanko tämä kutsu? Sen linkki lakkaa toimimasta, ja sen IP poistetaan, jos kutsu oli käytetty.',
    'invites.back': 'Takaisin kutsuihin',
    'invites.error.method': 'Kutsupyyntö, jonka metodi on {method}.',
    'invites.error.unavailable':
        'Kutsut vaativat, että käytäntö on asetustiedostossa (CONFIG_FILE), eivätkä ne ole käytettävissä täällä.',
    'invites.error.body': 'Pyynnön runko puuttuu tai on liian suuri.',
    'invites.error.token': 'Kutsupyyntö, jonka tunniste puuttuu tai on väärä.',
    'invites.error.noKeys': 'Kutsuja voi tehdä vain palveluun, jolla on avaimia.',
    'invites.error.labelRequired': 'Nimi on pakollinen.',
    'invites.error.labelLong': 'Nimi on pidempi kuin {max} merkkiä.',
    'invites.error.labelControl': 'Nimessä on ohjausmerkki tai näkymätön merkki.',
    'invites.error.times': 'Valitse jokin tarjotuista ajoista.',
    'invites.error.limit':
        'Palvelulla ”{site}” on jo {max} voimassa olevaa kutsua (odottavia tai käytössä olevia), mikä on yläraja. Peru ensin yksi.',
    'invites.error.noSuch': 'Tällaista kutsua ei ole.',
    'invites.error.notLive': 'Kutsu ei ole enää voimassa, joten peruttavaa ei ole.',
    'invites.created.title': 'Kutsu luotu',
    'invites.created.body':
        'Kutsu ”{label}” palveluun ”{site}”. Linkin voi avata ensimmäisen kerran viimeistään {until}. Avaamisen jälkeen se toimii vain siitä verkosta. Pääsyn kesto: {duration}.',
    'invites.created.once':
        '{b}Tämä linkki näytetään vain kerran.{/b} {product} ei säilytä tunnistetta, joten se ei voi näyttää linkkiä uudelleen.',
    'invites.created.qrLabel': 'Kutsulinkin QR-koodi',
    'invites.created.qrCaption':
        'Skannaa tämä vieraan laitteella, niin linkki avautuu siinä. Pääsyn saa se verkko, joka avaa linkin ensimmäisenä.',
    'invites.created.qrRefused':
        'QR-koodia ei näytetä: linkki on pidempi kuin {max} tavua, eikä {product} saa pidempää mahtumaan koodiin. Kopioi linkki sen sijaan.',
    'invites.created.noPublicUrl':
        'Tällä palvelulla ei ole {c}publicUrl{/c}-asetusta, joten linkistä näytetään vain loppuosa ilman QR-koodia: lisää se palvelun osoitteen perään, esimerkiksi {c}https://your.domain{/c} ja sen jälkeen yllä oleva teksti.',

    // ---- the Setup page, and what a site's page says of it ----
    'setup.title': 'Välityspalvelimen määritys',
    'setup.pointer':
        'Välityspalvelimeen liitettävä teksti ja tämän palvelun Tarkista määritys -painike ovat {a}Määritys-sivulla{/a}.',
    'setup.intro':
        'Jokaiselle palvelulle: käänteiseen välityspalvelimeen liitettävä teksti ja Tarkista määritys -painike, joka osoittaa, onko välityspalvelin kytketty oikein. Katkelmissa ei ole avaimia, koodeja eikä salasanoja: vain palvelun nimi, osoite, josta {product} löytyy, portit ja aikakatkaisut.',
    'setup.once.title': 'Pakollinen yleinen liikenneasetus',
    'setup.global.off':
        'Liikennelaskenta on pois päältä ({c}TRAFFIC_SYSLOG_PORT{/c} ei ole asetettu), joten välityspalvelin ei tarvitse yleistä asetusta: vain kunkin palvelun tekstin alta.',
    'setup.global.lead':
        'Liikennelaskenta tarvitsee yhden rivin koko Nginx Proxy Manager -asennukselle, ei jokaiselle Proxy Host -kohteelle erikseen. Ilman sitä alla olevat Proxy Host -kohteet hylätään, koska muodon nimi on tuntematon.',
    'setup.global.step.file':
        'Lisää tämä rivi tiedostoon {file} ({c}/data{/c}-taltiossa; luo tiedosto, jos sitä ei ole):',
    'setup.global.step.restart': 'Käynnistä Nginx Proxy Manager uudelleen.',
    'setup.global.working': 'Liikenneviestejä saapuu. Hyväksytty sen jälkeen, kun {product} käynnistyi: {accepted}.',
    'setup.global.notSeen': 'Ei vielä havaittu',
    'setup.global.notSeenDetail':
        'Yhtään liikenneviestiä ei ole saapunut sen jälkeen, kun {product} käynnistyi. Tarkista, että alla oleva rivi on paikallaan ja Nginx Proxy Manager on käynnistetty uudelleen, että jokaisessa Proxy Host -kohteessa on sen teksti tältä sivulta ja että välityspalvelin tavoittaa osoitteen {address} UDP:llä. Avaa sitten jokin palvelu välityspalvelimen kautta.',
    'setup.global.ignored':
        'Saapuneita mutta ohitettuja viestejä: {ignored}. Lähettäjää ei ole sallittu, tai ne eivät ole nginxin lokirivejä; katso {a}Liikennelaskenta Tila-sivulla{/a}.',
    'setup.once.nginx':
        'Pelkkä nginx tarvitsee saman rivin {c}http{/c}-lohkoonsa; kunkin palvelun Pelkkä nginx -teksti alla sisältää sen.',
    'setup.never': 'Ei koskaan',
    'setup.sinceStart': 'sen jälkeen, kun {product} käynnistyi',
    'setup.lookedRight': 'Näytti oikealta',
    'setup.lookedWrong': 'Näytti väärältä',
    'setup.state.proxyOk': 'Välityspalvelin kysyy',
    'setup.state.proxyNever': 'Välityspalvelin ei ole kysynyt',
    'setup.state.proxyWrong': 'Välityspalvelimen pyynnössä vikaa',
    'setup.state.traffic': 'Liikennettä saapuu',
    'setup.state.noTraffic': 'Ei vielä liikennettä',
    'setup.check': 'Tarkista määritys',
    'setup.checkAgain': 'Tarkista uudelleen',
    'setup.checkFor': 'Tarkista määritys: palvelu {site}',
    'setup.checkAgainFor': 'Tarkista uudelleen: palvelu {site}',
    'setup.checkNote':
        'Osoittaa, että {product} saa käänteiseltä välityspalvelimelta kyselyn tästä palvelusta ja kaikki tarvitsemansa tiedot. Tarkistus luo linkin, joka toimii kerran, {minutes} minuutin ajan; sen avaaminen ei päästä ketään sisään.',
    'setup.started': 'Tarkistus aloitettu {time}.',
    'setup.open':
        'Avaa tämä linkki {b}puhelimella, joka käyttää mobiilidataa ja jonka Wi-Fi on pois päältä{/b}, jotta pyyntö tulee kotiverkkosi ulkopuolelta:',
    'setup.noPublicUrl':
        'Tällä palvelulla ei ole {c}publicUrl{/c}-asetusta, joten linkistä näytetään vain loppuosa: lisää palvelun osoite sen eteen, esimerkiksi {c}https://your.domain{/c} ja sen jälkeen yllä oleva teksti.',
    'setup.expect':
        'Puhelin näyttää todennäköisesti virhesivun ("403 Forbidden"). Se on odotettua: linkki ei päästä ketään sisään, vaan sen avulla {product} näkee, mitä välityspalvelin lähettää. Linkki kirjataan kerran, sen voimassaolo päättyy {time}, ja se säilyy vain muistissa. Paina sen jälkeen tämän sivun yläreunasta Päivitä (tai kytke Live päälle).',
    'setup.badge.pass': 'OK',
    'setup.badge.warn': 'Varoitus',
    'setup.badge.fail': 'Ongelma',
    'setup.badge.info': 'Huomautus',
    'setup.badge.wait': 'Odottaa',
    'setup.verdict.pass':
        'Kaikki tarkistukset läpäisty: {product} saa välityspalvelimelta kaiken, mitä se tarvitsee tätä palvelua varten.',
    'setup.verdict.warn': {
        one: 'Välityspalvelin tavoittaa palvelun {product}, mutta varoituksia on {count}: katso alla.',
        other: 'Välityspalvelin tavoittaa palvelun {product}, mutta varoituksia on {count}: katso alla.',
    },
    'setup.verdict.fail': { one: '{count} ongelma löytyi.', other: '{count} ongelmaa löytyi.' },
    'setup.verdict.alsoWarn': { one: 'Lisäksi {count} varoitus.', other: 'Lisäksi {count} varoitusta.' },
    'setup.verdict.below': 'Kunkin kohdalla kerrotaan alla, mitä pitää muuttaa.',
    'setup.paste': 'Välityspalvelimeen liitettävä teksti',
    'setup.upstreamExplicit':
        'Näissä katkelmissa {product} on osoitteessa {address}, joka tulee asetuksesta {c}PROXY_UPSTREAM{/c}.',
    'setup.upstream.lead':
        'Nämä katkelmat tavoittavat kohteen {product} osoitteesta {address}. {product} ei voi tietää, miten välityspalvelimesi tavoittaa sen, joten tarkista:',
    'setup.upstream.host':
        '{host} on sen kontin nimi, jossa {product} toimii Docker-verkossa, jonka se jakaa välityspalvelimen kanssa (esimerkin compose-tiedostossa {hostname}).',
    'setup.upstream.port': '{port} on {c}PORT{/c}.',
    'setup.upstream.change':
        'Jos välityspalvelin tavoittaa sen toisella nimellä tai osoitteella, muuta se liitettävään tekstiin tai aseta {c}PROXY_UPSTREAM{/c} (esimerkiksi {example}), niin katkelmat käyttävät sitä.',
    'setup.headerMode':
        'Tämä {product} ottaa käytäntönsä pyynnön otsakkeista, joten välityspalvelin tarvitsee myös {c}proxy_set_header x-nipw-...{/c}-rivinsä samaan {c}location = /__auth{/c}-lohkoon. Niissä on avaimesi, joten niitä ei koskaan näytetä tässä.',
    'setup.npm.intro':
        'Muokkaa Proxy Host -kohdetta, avaa sen {b}Advanced{/b}-välilehti ja liitä tämä kenttään ”Custom Nginx Configuration”:',
    'setup.npm.alsoOnce':
        'Lisäksi tarvitaan yksi rivi koko Nginx Proxy Manager -asennukselle, {a}tämän sivun alussa{/a}.',
    'setup.nginx.summary': 'Pelkkä nginx',
    'setup.nginx.intro':
        'Kun nginx on käytössä ilman Nginx Proxy Manager -ohjelmaa. Tarvitaan {c}auth_request{/c}-moduuli (tarkista komennolla {c}nginx -V{/c}). Kommentit kertovat, mihin lohkoon kukin osa kuuluu.',
    'setup.caddy.summary': 'Caddy (testaamaton)',
    'setup.caddy.intro': 'Mukailtu alkuperäisen projektin esimerkistä, eikä sitä ole vielä testattu tällä versiolla.',
    'setup.caddy.traffic': 'Liikennelaskenta lukee vain nginx-palvelimen käyttölokia, joten sille ei ole tässä mitään.',
    'setup.tooMany':
        'Jo {max} tarkistusta odottaa, mikä on yläraja. Odota, että jokin niistä päättyy (ne päättyvät {minutes} minuutin kuluttua), ja yritä uudelleen.',

    // ---- what the setup checker found ----
    'probe.reached.title': '{product} sai pyynnön',
    'probe.reached.detail': '{time}, lähettäjä: {browser}.',
    'probe.browser.on': '{browser}, {system}',
    'probe.browser.unknown': 'tuntematon (ei User-Agent-otsaketta)',
    'probe.browser.other': 'muu asiakasohjelma',
    'probe.waiting.title': 'Odotetaan linkin avaamista',
    'probe.waiting.detail': 'Mitään ei ole vielä saapunut. Linkin voimassaolo päättyy {time}.',
    'probe.expired.title': '{product} ei saanut yhtään pyyntöä, jossa linkki olisi ollut',
    'probe.expired.detail':
        'Linkkiä ei avattu ajoissa, tai {product} ei koskaan saanut siitä kyselyä välityspalvelimelta. Tarkista, että katkelma on tallennettu siihen Proxy Host -kohteeseen, joka palvelee tätä palvelua, että kohde on päällä ja että proxy_pass-sanan jälkeinen osoite on sellainen, josta välityspalvelin tavoittaa palvelun {product} (muuten sen virhelokissa lukee "host not found" tai "connect() failed"). Aja sitten tarkistus uudelleen.',
    'probe.uri.ok.title': 'X-Original-URI saapui',
    'probe.uri.ok.detail': '{product} näki osoitteen, jota kävijä pyysi; siitä se etsii avainta.',
    'probe.uri.missing.title': 'Ei X-Original-URI-otsaketta',
    'probe.uri.missing.detail':
        '{product} sai tätä palvelua koskevan pyynnön ilman X-Original-URI-otsaketta. Ajankohta: {time}.',
    'probe.uri.fix':
        'Lisää "proxy_set_header X-Original-URI $request_uri;" lohkoon "location = /__auth". Ilman sitä {product} ei näe osoitetta, jota kävijä pyysi, joten se ei näe tätä linkkiä eikä yhtäkään avainta.',
    'probe.other.title': '{product} saa välityspalvelimelta kyselyjä tästä palvelusta',
    'probe.other.detail': {
        one: '{product} on saanut tarkistuksen alettua {count} tätä palvelua koskevan pyynnön, mutta ei yhtään linkin kanssa. Jos linkki on avattu, X-Original-URI ei sisällä koko osoitetta: arvon on oltava $request_uri (ei $uri, josta puuttuu kaikki merkin "?" jälkeinen).',
        other: '{product} on saanut tarkistuksen alettua {count} tätä palvelua koskevaa pyyntöä, mutta ei yhtään linkin kanssa. Jos linkki on avattu, X-Original-URI ei sisällä koko osoitetta: arvon on oltava $request_uri (ei $uri, josta puuttuu kaikki merkin "?" jälkeinen).',
    },
    'probe.site.ok.title': 'Välityspalvelin kysyi tästä palvelusta',
    'probe.site.other.title': 'Välityspalvelin kysyi toisesta palvelusta',
    'probe.site.other.impossible':
        '{product} sai pyynnön muodossa {asked}, mikä ei ole mahdollinen palvelun nimi (vain kirjaimia ja numeroita), mutta tämä on palvelu {site}.',
    'probe.site.other.known':
        '{product} sai pyynnön muodossa {asked}, mikä tarkoittaa palvelua {other}, mutta tämä on palvelu {site}.',
    'probe.site.other.unknown':
        '{product} sai pyynnön muodossa {asked}, mutta se ei tunne sellaista palvelua; tämä on palvelu {site}.',
    'probe.site.other.fix':
        'Muuta proxy_pass-rivin lopuksi {fix}. Nykyisellään tämä Proxy Host -kohde jakaa toisen palvelun avaimet ja sallittujen listan, tai se hylätään.',
    'probe.forwarded.missing.title': 'Ei X-Forwarded-For-otsaketta',
    'probe.forwarded.missing.detail':
        'Välityspalvelin ei kertonut, kuka kävijä on, joten {product} hylkää jokaisen pyynnön. Lisää "proxy_set_header X-Forwarded-For $realip_remote_addr;" lohkoon "location = /__auth".',
    'probe.forwarded.many.title': {
        one: 'X-Forwarded-For sisälsi {count} osoitteen',
        other: 'X-Forwarded-For sisälsi {count} osoitetta',
    },
    'probe.forwarded.many.detail':
        'Arvo oli "{shown}". {product} tarvitsee täsmälleen yhden osoitteen ja hylkää listan. Käytä riviä "proxy_set_header X-Forwarded-For $realip_remote_addr;", älä muuttujaa $proxy_add_x_forwarded_for, joka lisää osoitteen kävijän lähettämän arvon perään.',
    'probe.forwarded.invalid.title': 'X-Forwarded-For ei ollut IP-osoite',
    'probe.forwarded.invalid.detail':
        'Arvo oli "{shown}". Käytä riviä "proxy_set_header X-Forwarded-For $realip_remote_addr;".',
    'probe.forwarded.one.title': 'X-Forwarded-For oli yksi kelvollinen osoite',
    'probe.address.proxy.title': 'Osoite oli välityspalvelin itse, ei kävijä',
    'probe.address.proxy.detail':
        'X-Forwarded-For oli {ip}, joka on välityspalvelimesi oma osoite: käytä riviä "proxy_set_header X-Forwarded-For $realip_remote_addr;". Jos se on jo käytössä, linkki avattiin koneelta, jolla välityspalvelin toimii: avaa se sen sijaan puhelimella mobiilidatan kautta.',
    'probe.address.private.title': 'Osoite oli yksityinen',
    'probe.address.private.detail':
        'X-Forwarded-For oli {ip}, joka ei ole internetin osoite. Jos linkki avattiin kotiverkosta, aja tarkistus uudelleen puhelimella mobiilidatan kautta (Wi-Fi pois päältä). Jos se avattiin ulkopuolelta, jokin välityspalvelimen edessä (osoitteita uudelleenkirjoittava reititin, Docker-porttiohjaus, toinen välityspalvelin tai CDN) piilottaa kävijät: he kaikki jakaisivat tämän yhden osoitteen, ja yksi kirjautuminen päästäisi heidät kaikki sisään. Huolehdi ensin siitä, että välityspalvelin näkee oikean osoitteen (nginx: real_ip-moduuli).',
    'probe.address.public.title': 'Osoite oli julkinen',
    'probe.address.public.detail': '{ip}. Sen pitäisi olla puhelimen osoite, ei kotisi.',
    'probe.address.countryUnknown': 'maa tuntematon',
    'probe.realip.title': 'real_ip muuttaa vierailijan osoitteen',
    'probe.realip.detail':
        'Yhteys tuli osoitteesta {peer}, ja nginxin real_ip-asetukset muuttavat sen osoitteeksi {claimed}, joka on otettu pyynnön otsakkeesta. {product} päästää sisään yhteyden osoitteen perusteella, joten kukaan ei voi valita osoitettaan sillä otsakkeella. Jos välityspalvelin on CDN:n takana, kaikki vierailijat tulevat CDN:stä ja jakavat sen osoitteet: määritä real_ip vain sille CDN:lle, kuten välityspalvelimen asetusohjeiden kohta "Behind a CDN" kertoo. Muuten mitään ei tarvitse muuttaa.',
    'probe.headers.needed.title': 'Käytäntöotsakkeet saapuivat',
    'probe.headers.needed.detail': {
        one: 'Pyynnön mukana tuli {count} x-nipw-*-otsake, kuten tämä tila vaatii. {product} ei pysty täältä päättelemään, asettiko sen välityspalvelin vai kävijä.',
        other: 'Pyynnön mukana tuli {count} x-nipw-*-otsaketta, kuten tämä tila vaatii. {product} ei pysty täältä päättelemään, asettiko ne välityspalvelin vai kävijä.',
    },
    'probe.headers.missing.title': 'Käytäntöotsakkeita ei saapunut',
    'probe.headers.missing.detail':
        '{product} ottaa käytännön täällä x-nipw-*-otsakkeista, eikä pyynnön mukana tullut yhtään, joten pyyntö hylätään. Lisää niiden proxy_set_header-rivit lohkoon "location = /__auth".',
    'probe.headers.none.title': 'x-nipw-*-otsakkeita ei saapunut',
    'probe.headers.none.detail': 'Käytäntö tulee asetustiedostosta, joten niitä ei tarvita.',
    'probe.headers.extra.title': 'x-nipw-*-otsakkeita saapui',
    'probe.headers.extra.detail': {
        one: 'Pyynnön mukana tuli {count} x-nipw-*-otsake. Käytäntö tulee asetustiedostosta, joten otsake ei muuta mitään ja sen voi poistaa välityspalvelimesta; jos välityspalvelin ei aseta sitä, sen lähetti kävijä, ja välityspalvelin välitti sen eteenpäin. Täällä se on harmitonta, mutta LEGACY_HEADERS-tilassa kävijä voisi näin kirjoittaa oman käytäntönsä.',
        other: 'Pyynnön mukana tuli {count} x-nipw-*-otsaketta. Käytäntö tulee asetustiedostosta, joten otsakkeet eivät muuta mitään ja ne voi poistaa välityspalvelimesta; jos välityspalvelin ei aseta niitä, ne lähetti kävijä, ja välityspalvelin välitti ne eteenpäin. Täällä se on harmitonta, mutta LEGACY_HEADERS-tilassa kävijä voisi näin kirjoittaa oman käytäntönsä.',
    },
    'probe.answer.title': '{product} vastasi {status}',
    'probe.answer.allowed':
        'Osoite oli jo päästetty sisään (tai palvelu päästää sen sisään ilman avainta), joten puhelin näki palvelun. Itse tarkistus ei päästä ketään sisään.',
    'probe.answer.refused':
        'Puhelin näki virhesivun, kuten pitääkin: tarkistus ei päästä ketään sisään, ja avaimeton kävijä hylätään.',
    'problem.noForwarded': 'ei X-Forwarded-For-otsaketta',
    'problem.proxyOwn': 'X-Forwarded-For oli välityspalvelimen oma osoite',
    'problem.noUri': 'ei X-Original-URI-otsaketta',

    // ---- status ----
    'status.intro':
        'Miten tämä asennus on määritetty ja toimivatko sen osat. Mikään tällä sivulla ei ole salaista: avaimia, kertakäyttökoodien salaisuuksia, salasanoja, tunnisteita ja hälytysosoitteiden yksityistä osaa ei koskaan näytetä.',
    'status.version': 'Versio',
    'status.commit': 'Koottu commitista',
    'status.commitUnknown':
        '(ei asetettu: {product} toimii lähdekoodista, tai levykuva koottiin ilman {variable}-asetusta)',
    'status.started': 'Käynnistetty',
    'status.up': '(käynnissä {time})',
    'status.checklist': 'Tietoturvan tarkistuslista',
    'status.badge.ok': 'OK',
    'status.badge.warn': 'Tarkista',
    'status.badge.info': 'Huomautus',
    'status.geoip': 'GeoIP-tietokanta',
    'status.policy': 'Käytäntö',
    'status.policy.source': 'Käytännön lähde: {source}',
    'status.policy.file': 'asetustiedosto {path}',
    'status.policy.secret': 'pyynnön otsakkeet, joissa on salainen etuliite (HEADER_SECRET)',
    'status.policy.legacy': 'tavalliset {c}x-nipw-*{/c}-pyyntöotsakkeet (LEGACY_HEADERS)',
    'status.policy.legacyWarning':
        'LEGACY_HEADERS on päällä: kävijät voivat lähettää x-nipw-*-otsakkeita itse, ellei välityspalvelin poista niistä jokaista. Ota sen tilalle CONFIG_FILE tai HEADER_SECRET.',
    'status.policy.perRequest':
        'Kunkin palvelun käytäntö tulee jokaisen pyynnön mukana, joten palveluja ja niiden sääntöjä ei voi luetella tässä.',
    'status.policy.secretsNote':
        'Avaimia ja kertakäyttökoodien salaisuuksia ei näytetä koskaan, ei täällä eikä muualla.',
    'status.site.totp': 'Kertakäyttökoodit',
    'status.site.countries': 'Maat',
    'status.site.alwaysLetIn': 'Aina sisään',
    'status.site.endsAfterIdle': 'Päättyy joutoajan jälkeen',
    'status.site.liveInvites': 'Voimassa olevat kutsut',
    'status.countries.any': 'kaikki',
    'status.countries.allowed': 'sallitut: {list}',
    'status.countries.denied': 'estetyt: {list}',
    'status.keys.noneNote': '(kaikki, jotka läpäisevät muut säännöt, päästetään sisään)',
    'status.keys.line': '{keys}: {details}',
    'status.keys.count': { one: '{count} avain', other: '{count} avainta' },
    'status.keys.labelled': { one: '{count} nimetty', other: '{count} nimettyä' },
    'status.keys.unlabelled': { one: '{count} nimetön', other: '{count} nimetöntä' },
    'status.keys.expiringSoon': {
        one: '{count} vanhenee 7 päivän kuluessa',
        other: '{count} vanhenee 7 päivän kuluessa',
    },
    'status.keys.expired': { one: '{count} vanhentunut', other: '{count} vanhentunutta' },
    'status.state': 'Tilatiedosto',
    'status.state.off':
        'Pois: sallittujen listat ja kutsut säilytetään vain muistissa, ja ne katoavat, kun {product} käynnistyy uudelleen (STATE_FILE ei ole asetettu).',
    'status.state.path': 'Polku',
    'status.state.lastWrite': 'Viimeisin onnistunut kirjoitus',
    'status.state.size': 'Koko',
    'status.state.entries': 'Sallittujen listan merkinnät',
    'status.state.failing':
        'Viimeisin kirjoitus epäonnistui; {product} yrittää uudelleen sekunnin välein. Syy näkyy lokista.',
    'site.chartsNote.kept': 'Kaaviot tallennetaan tilatiedostoon, ja ne säilyvät uudelleenkäynnistyksen yli.',
    'visitor.eventsNote.kept': 'Tapahtumat säilytetään tilatiedostossa 90 päivää.',
    'activity.note.kept':
        'Tietoturvatapahtumat, uusimmat ensin. Näytetään enintään 500; tilatiedosto säilyttää ne 90 päivää.',
    'activity.empty.kept': 'Mitään ei ole vielä tapahtunut.',
    'keys.note.kept':
        'Avaimet näytetään nimellä, ei koskaan kokonaan. Summat lasketaan liikennehistorian alusta lähtien. Nimetön avain näytetään muodossa ”avain #N” sekä ensimmäiset ja viimeiset merkkinsä.',
    'event.trafficReset': 'Liikennehistoria ja summat poistettiin hallintasivujen kautta',
    'status.state.memory': 'muistissa',
    'status.state.schema': 'Skeemaversio',
    'status.state.lastFlush': 'Liikenne tallennettu viimeksi',
    'status.state.rows': 'Rivejä taulua kohti',
    'status.state.oldest': 'Vanhimmat liikennetiedot',
    'status.state.preferences': 'Muistetut valinnat',
    'status.state.preferences.browser': 'kukin selain säilyttää ne (STATE_FILE ei ole asetettu)',
    'status.state.preferences.unset': 'ei valittu',
    'status.state.preferences.follows': 'ei valittu (selaimen mukaan)',
    'status.state.preferences.theme': 'Teema: {name}',
    'status.state.preferences.language': 'Kieli: {name}',
    'status.state.preferences.live': 'Live: {state}',
    'status.reset.button': 'Nollaa liikennetiedot',
    'status.reset.note':
        'Poistaa liikennehistorian ja summat, kun olet vahvistanut sen vielä kerran. Sisään päästetyt ja kutsut säilyvät.',
    'status.reset.title': 'Nollataanko liikennetiedot?',
    'status.reset.warning':
        'Tämä poistaa koko liikennehistorian ja kaikki summat. Sisään päästetyt ja kutsut säilyvät.',
    'status.reset.confirm': 'Poista liikennetiedot',
    'status.reset.cancel': 'Peruuta',
    'status.reset.done': 'Liikennehistoria ja summat poistettiin.',
    'status.alerts': 'Hälytykset',
    'status.offUnset': 'Pois ({variable} ei ole asetettu).',
    'status.stateLabel': 'Tila',
    'status.alerts.destination': 'Kohde',
    'status.alerts.secretRest': '(osoitteen loppuosa on salainen, eikä sitä näytetä)',
    'status.alerts.lastDelivery': 'Viimeisin toimitus',
    'status.alerts.lastTest': 'Viimeisin testi',
    'status.alerts.nothing': 'mitään ei ole vielä lähetetty',
    'status.alerts.delivered': 'Toimitettu',
    'status.alerts.failed': 'Epäonnistui',
    'status.alerts.send': 'Lähetä testihälytys',
    'status.alerts.sendTo': 'Lähetä testihälytys kohteeseen {name}',
    'status.alerts.limited':
        'Testiä ei lähetetty: edellinen lähti kohteeseen {host} alle {seconds} sekuntia sitten. Odota hetki ja paina painiketta uudelleen.',
    'status.alerts.testOk': 'Testihälytys lähetetty kohteeseen {host}: OK. Sen pitäisi olla jo perillä.',
    'status.alerts.testFailed': 'Testihälytys lähetetty kohteeseen {host}: epäonnistui.',
    'status.alerts.note':
        'Testi on oikea, testiksi merkitty ilmoitus, joka lähetetään samalla tavalla kuin muutkin hälytykset; tämä sivu odottaa vastausta enintään 5 sekuntia. Enintään yksi testi kohdetta kohti {seconds} sekunnin välein.',
    'status.traffic': 'Liikennelaskenta',
    'status.traffic.udp': 'Kuuntelee (UDP)',
    'status.traffic.upload': 'Lähetetyn datan laskenta',
    'status.traffic.uploadOff': '(TRAFFIC_UPLOAD ei ole asetettu)',
    'status.traffic.accepted': 'Hyväksytyt paketit',
    'status.traffic.ignored': 'Ohitetut paketit',
    'status.traffic.note':
        'Laskettu siitä lähtien, kun {product} käynnistyi. Paketti ohitetaan, kun sen lähettäjä ei ole sallittu tai se ei ole nginx-lokirivi.',
    'status.admin': 'Hallintasivut',
    'status.admin.listening': 'Kuuntelee',
    'status.admin.bind': '{host}, portti {port}',
    'status.admin.allInterfaces': 'kaikki liitännät',
    'status.admin.theme': 'Oletusteema',
    'status.admin.language': 'Oletuskieli',
    'status.check.password.title': 'Hallintasalasanan pituus',
    'status.check.password.ok': 'Hallintasalasanassa on vähintään {min} merkkiä.',
    'status.check.password.short': 'Hallintasalasana on lyhyempi kuin {min} merkkiä.',
    'status.check.bind.title': 'Hallintasivut loopback- tai yksityisosoitteessa',
    'status.check.bind.unknown': 'Osoite, jota hallintasivut kuuntelevat, ei ole tiedossa.',
    'status.check.bind.wildcard':
        'Hallintasivut kuuntelevat kaikkia verkkoliitäntöjä (0.0.0.0), portti {port}: kuka tahansa, joka tavoittaa portin, saa salasanakyselyn, ja salasana lähetetään salaamattomana, ellei välityspalvelin lisää TLS-salausta. Kontissa tämä on tavallista ja kunnossa, kunhan porttia ei ole julkaistu tai se on julkaistu vain loopback- tai yksityisosoitteessa (esimerkiksi "127.0.0.1:{port}:{port}"). Kontin ulkopuolella aseta ADMIN_HOST arvoon 127.0.0.1 tai yksityisosoitteeseen.',
    'status.check.bind.private': 'Ne kuuntelevat osoitetta {host}, joka on loopback- tai yksityisosoite.',
    'status.check.bind.public':
        'Ne kuuntelevat osoitetta {host}, joka on julkinen: salasanakysely on avoinna internetiin. Aseta ADMIN_HOST arvoon 127.0.0.1 tai yksityisosoitteeseen.',
    'status.check.bind.localhost': 'Ne kuuntelevat localhost-osoitetta.',
    'status.check.bind.name': 'Ne kuuntelevat nimeä ”{host}”; {product} ei pysty päättelemään, onko se yksityisosoite.',
    'status.check.policy.title': 'Käytännön lähde ei ole vanhan tyylin otsakkeet',
    'status.check.policy.file': 'Käytäntö tulee asetustiedostosta, johon kävijät eivät voi vaikuttaa.',
    'status.check.policy.secret':
        'Käytäntö tulee pyynnön otsakkeista, joissa on salainen etuliite, jota kävijät eivät voi arvata.',
    'status.check.policy.unknown': 'Käytännön lähde ei ole tiedossa.',
    'status.check.state.title': 'Tilatiedoston oikeudet ovat 0600',
    'status.check.state.none': 'Tilatiedostoa ei käytetä (STATE_FILE ei ole asetettu).',
    'status.check.state.unreadable': 'Tilatiedostoa ei voitu tutkia.',
    'status.check.state.ok':
        'Tiedoston, jossa luetellaan kävijöiden osoitteet, voi lukea vain käyttäjä, jona {product} toimii.',
    'status.check.state.wrong':
        'Tiedoston oikeudet ovat {mode}. Siinä luetellaan kävijöiden osoitteet, joten sen pitäisi olla vain sen käyttäjän luettavissa, jona {product} toimii (0600). {product} asettaa oikeudet seuraavalla kirjoituskerralla.',
    'status.check.alerts.title': 'HTTPS hälytysten kohteissa',
    'status.check.alerts.off': 'Hälytykset ovat pois päältä.',
    'status.check.alerts.ok': 'Jokaiseen hälytysten kohteeseen otetaan yhteys HTTPS-yhteydellä.',
    'status.check.alerts.plain': {
        one: 'Salaamaton http on käytössä: {hosts}. {product} hyväksyy sen vain yksityisosoitteille ja paikallisille nimille. Kävijöiden osoitteet sekä avainten ja kutsujen nimet lähetetään salaamattomina, joten varmista, että liikenne pysyy omassa verkossasi.',
        other: 'Salaamaton http on käytössä: {hosts}. {product} hyväksyy sen vain yksityisosoitteille ja paikallisille nimille. Kävijöiden osoitteet sekä avainten ja kutsujen nimet lähetetään salaamattomina, joten varmista, että liikenne pysyy omassa verkossasi.',
    },
    'status.check.lockout.title': 'Lukitus väärien arvausten jälkeen',
    'status.check.lockout.detail':
        '{limit} väärää avainta, koodia tai kutsulinkkiä samasta osoitteesta {minutes} minuutin sisällä lukitsee osoitteen kirjautumisen näiden {minutes} minuutin loppuajaksi; IPv6:lla koko /56 tai /48 lukitaan, kun useampi sen osoitteista on lukittu. Monta väärää yritystä samaan palveluun monesta osoitteesta saa palvelun käsittelemään vain yhden kirjautumisyrityksen muutaman sekunnin välein. {limit} väärän hallintasalasanan jälkeen jokaiseen seuraavaan väärään vastataan hitaasti; oikea salasana toimii aina. Nämä luvut ovat kiinteitä.',
    'unsaved.title': 'Ei tallennettu',
    'unsaved.body':
        'Muutos on voimassa, mutta sitä ei voitu tallentaa tilatiedostoon, joten jos {product} käynnistetään uudelleen, muutos kumoutuu. Syy näkyy lokista. Kun Tila-sivu ei enää kerro viimeisimmän kirjoituksen epäonnistuneen, tee muutos uudelleen.',
    'unsaved.continue': 'Jatka',
    'unsaved.relink':
        'Uusi linkki toimii nyt, mutta sitä ei voitu tallentaa tilatiedostoon: jos {product} käynnistetään uudelleen, vanha linkki toimii taas ja tämä ei. Syy näkyy lokista.',
};
