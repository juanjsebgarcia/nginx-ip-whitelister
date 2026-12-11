import type { Messages } from './en-GB.ts';

// Italian (it).
//
// Glossary:
//   service   -> servizio
//   visitor   -> visitatore
//   key       -> chiave
//   invite    -> invito
//   let in / whitelist -> ammettere, ammesso / whitelist
//   idle      -> inattivo, inattività
//   lockout   -> blocco
//   live      -> In diretta (the switch); a live invite is "attivo"
//   proxy     -> proxy (reverse proxy -> reverse proxy)
//   label     -> etichetta
//   policy    -> policy (la policy)
//   request   -> richiesta
//   snippet   -> frammento
//   traffic accounting -> conteggio del traffico
//   login, sign-in -> login; access -> accesso
//   kick      -> espellere
//   revoke    -> revocare
//   setup     -> configurazione; check -> verifica
//   down / up -> download / upload
//   invite states -> in attesa, in uso, terminato, revocato, scaduto
//   redeemed (an invite) -> aperto

const plural = (one: string, other: string) => ({ one, many: other, other });

export const it: Messages = {
    // ---- the frame of every page ----
    'nav.label': 'Principale',
    'nav.overview': 'Panoramica',
    'nav.sites': 'Servizi',
    'nav.keys': 'Chiavi',
    'nav.invites': 'Inviti',
    'nav.setup': 'Configurazione',
    'nav.activity': 'Attività',
    'nav.status': 'Stato',
    'frame.skip': 'Vai al contenuto',
    'theme.label': 'Tema',
    'theme.current': 'Tema: {name}',
    'theme.auto': 'Automatico (segue il dispositivo)',
    'theme.light': 'Chiaro',
    'theme.dark': 'Scuro',
    'theme.contrast': 'Contrasto elevato',
    'theme.rain': 'Pioggia digitale',
    'theme.hackerman': 'Hackerman',
    'theme.router': 'Router, 2004',
    'theme.console': 'Grigio console',
    'theme.teletext': 'Televideo',
    'language.label': 'Lingua',
    'language.current': 'Lingua: {name}',
    'language.current.auto': 'Lingua: Automatica ({name})',
    'language.auto': 'Automatica',
    'lock.attention': {
        one: 'Lista di controllo della sicurezza: {count} punto richiede attenzione',
        many: 'Lista di controllo della sicurezza: {count} di punti richiedono attenzione',
        other: 'Lista di controllo della sicurezza: {count} punti richiedono attenzione',
    },
    'lock.ok': 'Lista di controllo della sicurezza: nessun problema noto',
    'toolbar.label': 'Aggiornamento',
    'toolbar.updated': 'Aggiornato: {time}',
    'toolbar.refresh': 'Aggiorna',
    'toolbar.live': 'In diretta',
    'toolbar.noNew': 'Nessuna novità da quando la pagina è stata caricata',
    'toolbar.new': 'Nuova attività: la pagina è appena stata aggiornata',
    'toolbar.newClick': 'Nuova attività da quando la pagina è stata caricata: fai clic per aggiornare',

    // ---- words used in many places ----
    'common.unknown': 'sconosciuto',
    'common.none': 'nessuna',
    'common.on': 'attivo',
    'common.off': 'non attivo',
    'common.idleTimeout': 'Scadenza per inattività',
    'common.copy': 'Copia',
    'common.siteNamed': 'Servizio {name}',
    'common.siteQuoted': 'Servizio «{name}»',
    'col.site': 'Servizio',
    'col.visitor': 'Visitatore',
    'col.keys': 'Chiavi',
    'col.key': 'Chiave',
    'col.ip': 'IP',
    'col.who': 'Chi',
    'col.country': 'Paese',
    'col.signedIn': 'Login',
    'col.timeLeft': 'Tempo residuo',
    'col.idleLeft': 'Inattività residua',
    'col.lastSeen': 'Ultima attività',
    'col.requests': 'Richieste',
    'col.data': 'Dati',
    'col.actions': 'Azioni',
    'col.activeIps': 'IP attivi',
    'col.colour': 'Colore',
    'col.expiry': 'Scadenza',
    'col.lastUsed': 'Ultimo utilizzo',
    'col.label': 'Etichetta',
    'col.status': 'Stato',
    'col.created': 'Creazione',
    'col.lastProxyRequest': 'Ultima richiesta dal proxy',
    'col.lastTraffic': 'Ultimo messaggio di traffico dal proxy',
    'data.down': 'download',
    'data.up': 'upload',

    // ---- times ----
    'time.justNow': 'adesso',
    'time.ago': '{time} fa',
    'time.under1s': 'meno di 1 s',
    'time.expired': 'scaduto',
    'time.none': 'nessuna durata',

    // ---- labels the pages make up for keys and invites ----
    'label.hidden': '(nascosta)',
    'label.none': '(senza etichetta)',
    'label.keyN': 'chiave #{n}',
    'label.invite': '{label} (invito)',
    'label.inviteHint': '(invito)',

    // ---- what the script says ----
    'js.confirm': 'Confermi?',
    'js.copied': 'Copiato',
    'js.copyManual': 'Premi Ctrl+C o tieni premuto per copiare',
    'js.imIn': 'Sono dentro.',
    'js.power': 'Alim.',

    // ---- charts ----
    'chart.requests24h': 'Richieste, ultime 24 ore',
    'chart.data24h': 'Dati, ultime 24 ore',
    'chart.dataDown24h': 'Dati in download, ultime 24 ore',
    'chart.dataUp24h': 'Dati in upload, ultime 24 ore',
    'chart.summary': "Ultime 24 ore: {total} in totale; quarto d'ora più intenso: {peak}",
    'chart.requests': plural('{count} richiesta', '{count} richieste'),
    'chart.sent': '{amount} inviati ai visitatori',
    'chart.received': '{amount} ricevuti dai visitatori',

    // ---- overview ----
    'overview.empty':
        'Nessun servizio è stato ancora usato. Un servizio compare qui non appena un visitatore lo raggiunge.',
    'overview.lead': '{visitors} su {sites}.',
    'overview.lead.visitors': plural('{count} visitatore ammesso', '{count} visitatori ammessi'),
    'overview.lead.sites': plural('{count} servizio', '{count} servizi'),
    'stat.visitorsNow': 'Visitatori ora',
    'stat.dataToday': 'Dati oggi',
    'stat.requestsToday': 'Richieste oggi',
    'stat.pendingInvites': 'Inviti in attesa',
    'stat.latestLogin': 'Ultimo login',
    'stat.notAvailable': 'non disponibile',
    'stat.noneYet': 'ancora niente',

    // ---- the network map ----
    'map.title': 'Mappa della rete',
    'map.empty':
        'Al momento nessuno è ammesso. Quando qualcuno effettua il login, compare qui con una linea verso ogni servizio che può raggiungere.',
    'map.head.through': 'ammessi tramite {product} · {total} ora',
    'map.head.via': 'tramite {product}',
    'map.noVisitors': 'nessun visitatore',
    'map.visitors': plural('{count} visitatore', '{count} visitatori'),
    'map.idle': 'inattivo',
    'map.idleFor': 'inattivo da {time}',
    'map.ending': 'in scadenza',
    'map.left': 'ancora {time}',
    'map.seen': 'visto {when}',
    'map.state.ending': 'In scadenza',
    'map.state.idle': 'Inattivo',
    'map.state.active': 'Attivo',
    'map.group.idle': plural('{count} inattivo', '{count} inattivi'),
    'map.group.more': plural('{count} altro', 'altri {count}'),
    'map.group.show': 'mostrali',
    'map.group.seeSites': 'vedi Servizi',
    'map.group.idleVisitors': plural('{count} visitatore inattivo', '{count} visitatori inattivi'),
    'map.group.moreVisitors': plural('{count} altro visitatore', 'altri {count} visitatori'),
    'map.group.idleTitle': plural(
        '{count} visitatore inattivo: mostralo sulla mappa',
        '{count} visitatori inattivi: mostrali sulla mappa',
    ),
    'map.group.moreTitle': plural(
        '{count} altro visitatore, elencato nelle pagine dei servizi',
        'altri {count} visitatori, elencati nelle pagine dei servizi',
    ),
    'map.group.notDrawn': 'Non disegnati',
    'map.group.selectHint': 'Selezionalo per mostrarli sulla mappa.',
    'map.group.fullHint': 'La mappa è piena; sono elencati nelle pagine dei rispettivi servizi.',
    'map.siteTitle': 'Servizio {name}, {line}',
    'map.visitorTitle': '{label}, {ip}, ammesso su {sites}, {line}',
    'map.card.lately': 'Di recente',
    'map.card.down': 'Download',
    'map.card.up': 'Upload',
    'map.card.seenFrom': 'Visto da',
    'map.card.toVisitors': 'Ai visitatori',
    'map.card.fromVisitors': 'Dai visitatori',
    'map.card.quiet': 'Nessun traffico',
    'map.card.nobody': 'Al momento nessuno è ammesso su questo servizio.',
    'map.card.andMore': plural('e {count} altro', 'e altri {count}'),
    'device.tv': 'televisore',
    'device.phone': 'telefono',
    'device.tablet': 'tablet',
    'device.computer': 'computer',
    'device.app': 'app',
    'map.legend': 'Ogni linea è un visitatore ammesso su un servizio.',
    'map.legend.traffic':
        'Una linea più spessa trasporta più dati, i punti scorrono nel verso in cui ne passano di più e una linea tratteggiata è inattiva.',
    'map.legend.fold': '{a}Raggruppa i visitatori inattivi{/a}.',
    'map.legend.hiddenSites': plural(
        '{count} altro servizio non è entrato nella mappa; sono tutti nella pagina Servizi.',
        'Altri {count} servizi non sono entrati nella mappa; sono tutti nella pagina Servizi.',
    ),
    'map.words.title': 'I servizi e i visitatori ammessi su ciascuno',
    'map.words.visitor': '{who}, {ip}, tempo residuo: {left}, ultima attività: {seen}',

    // ---- sites ----
    'sites.empty': 'Nessun servizio è stato ancora usato.',
    'crumbs.label': 'Percorso',
    'site.rulesPerRequest':
        'La policy di questo servizio arriva con ogni richiesta, quindi le sue regole non sono mostrate qui.',
    'site.rules': 'Un accesso dura al massimo {fixed} e termina dopo {idle} senza richieste; {keys}.',
    'site.rules.keys': plural('{count} chiave', '{count} chiavi'),
    'site.activity24h': 'Attività, ultime 24 ore',
    'site.chartsNote': 'I grafici sono tenuti in memoria e ripartono da zero al riavvio di {product}.',
    'site.visitors': 'Visitatori',
    'site.nobody': 'Al momento nessuno è ammesso.',
    'site.you': 'tu',
    'site.kick': 'Espelli',
    'site.kickIp': 'Espelli {ip}',
    'site.kickEveryone': 'Espelli tutti',
    'site.confirmKick': 'Espellere {ip}? Dovrà effettuare di nuovo il login.',
    'site.confirmKickAll': 'Svuotare tutto il servizio? Tutti dovranno effettuare di nuovo il login.',
    'site.keyExpired': 'chiave scaduta',
    'site.keyEndsIn': 'la chiave scade tra {time}',
    'site.notSinceStart': "mai dall'avvio",
    'bykey.title': 'Per chiave',
    'bykey.basisBoth':
        "Dall'avvio di {product}, per quantità di dati. Per ogni chiave la barra superiore, {down}download, è ciò che è stato inviato ai suoi visitatori, e quella inferiore, più chiara, {up}upload, ciò che hanno inviato loro; entrambe sono sulla stessa scala.",
    'bykey.basisData': "Dall'avvio di {product}, per quantità di dati inviati.",
    'bykey.basisRequests': "Dall'avvio di {product}, per numero di richieste ammesse.",
    'bykey.empty': 'Ancora nessun conteggio.',
    'bykey.unattributed': '(non attribuito)',
    'notFound.title': 'Non trovato',
    'notFound.site': 'Questo servizio non esiste.',
    'notFound.visitor': "Questo indirizzo non è più nell'elenco: è stato espulso, oppure il suo accesso è terminato.",
    'notFound.backSites': 'Torna ai servizi',
    'notFound.backSite': 'Torna al servizio',

    // ---- one visitor ----
    'visitor.title': 'Visitatore {ip}',
    'visitor.details': 'Dettagli',
    'visitor.copyIp': 'Copia IP',
    'visitor.letInBy': 'Ammesso tramite',
    'visitor.viaInvite': 'un invito, {b}{label}{/b}',
    'visitor.viaKeyHint': 'una chiave ({hint})',
    'visitor.viaKey': 'la chiave {b}{label}{/b}',
    'visitor.signedInAgo': '{when} ({time} fa)',
    'visitor.accessEnds': "Fine dell'accesso",
    'visitor.accessEndsIn': '{when}, tra {time}',
    'visitor.idleNone': "nessuna: l'accesso termina solo al momento indicato sopra",
    'visitor.idleEnds': "l'accesso termina tra {time} senza richieste",
    'visitor.itsKey': 'La sua chiave',
    'visitor.events': 'Ultimi eventi',
    'visitor.noEvents': 'Non è stato registrato nulla per questo indirizzo.',
    'visitor.eventsNote':
        'Gli eventi sono tenuti solo in memoria; i più vecchi vengono scartati e tutti vanno persi al riavvio di {product}.',

    // ---- the activity feed ----
    'activity.note': plural(
        "L'ultimo evento di sicurezza ({count}): login, logout, espulsioni, inviti, chiavi errate e login di amministrazione falliti. Gli eventi sono tenuti solo in memoria: l'elenco ne contiene al massimo 500 e riparte vuoto al riavvio di {product}.",
        "Gli ultimi {count} eventi di sicurezza, dal più recente: login, logout, espulsioni, inviti, chiavi errate e login di amministrazione falliti. Sono tenuti solo in memoria: l'elenco ne contiene al massimo 500 e riparte vuoto al riavvio di {product}.",
    ),
    'activity.empty': "Non è successo nulla dall'avvio di {product}.",
    'severity.info': 'Info',
    'severity.notice': 'Avviso',
    'severity.warning': 'Attenzione',
    'severity.alert': 'Allarme',
    'event.login': '{b}{label}{/b} ha effettuato il login su {site} da {ip}',
    'event.aKey': 'Una chiave',
    'event.logout': '{label} ha effettuato il logout da {site}',
    'event.aVisitor': 'Un visitatore',
    'event.kick': '{ip}: espulsione dal servizio {site} tramite le pagine di amministrazione',
    'event.anAddress': 'Un indirizzo',
    'event.kickAll': 'Tutti sono stati espulsi dal servizio {site} tramite le pagine di amministrazione',
    'event.inviteCreated': 'Invito {b}{label}{/b} creato su {site}',
    'event.inviteRedeemed': 'Invito {b}{label}{/b} aperto su {site} da {ip}',
    'event.inviteReuse': "Invito {b}{label}{/b} su {site} aperto da un'altra rete, {ip}, e rifiutato",
    'event.inviteRevoked': 'Invito {b}{label}{/b} su {site} revocato',
    'event.inviteRelinked': "Nuovo link emesso per l'invito {b}{label}{/b} su {site}",
    'event.failedAttempt': 'Tentativo con una chiave o un codice errato su {site} da {ip}',
    'event.adminLoginFailed': 'Tentativo con una password di amministrazione errata da {ip}',
    'event.lockout': "{ip} ha fatto troppi tentativi errati su {site} e per un po' non può effettuare il login",
    'event.adminLockout':
        '{ip} ha inserito troppe password di amministrazione errate: alle successive errate si risponde con ritardo',
    'event.testAlertOk': 'Notifica di prova inviata a {host}: OK',
    'event.testAlertFailed': 'Notifica di prova inviata a {host}: non riuscita',
    'event.times': plural('({count} volta)', '({count} volte)'),

    // ---- keys ----
    'keys.note':
        "Le chiavi sono indicate con l'etichetta, mai per intero. I totali contano dall'avvio di {product}. Una chiave senza etichetta è mostrata come «chiave #N» con i suoi primi e ultimi caratteri.",
    'keys.empty':
        'Nessuna chiave nota. Le chiavi sono elencate quando la policy viene da un file di configurazione (CONFIG_FILE) e un servizio ha delle chiavi.',
    'keys.neverExpires': 'Non scade mai',
    'keys.expired': 'Scaduta',
    'keys.expiresSoon': 'Scade a breve',
    'keys.valid': 'Valida',
    'keys.since': 'dal {when}',
    'keys.until': 'fino al {when}',

    // ---- invites ----
    'invites.unavailable':
        'Gli inviti non sono disponibili: richiedono la policy in un file di configurazione (CONFIG_FILE).',
    'invites.memoryOnly':
        'Gli inviti sono tenuti solo in memoria e andranno persi al riavvio di {product}. Imposta STATE_FILE per conservarli.',
    'invites.noKeys': 'Questo servizio non ha chiavi, quindi ammette tutti e non ha bisogno di inviti.',
    'invites.placeholder': 'Per chi è?',
    'invites.linkWorksFor': 'Link valido per',
    'invites.accessLasts': "Durata dell'accesso",
    'invites.create': 'Crea invito',
    'invites.new.title': 'Crea un invito per il servizio «{site}»',
    'invites.hint': 'Dopo la creazione di un invito, il suo link e un codice QR sono mostrati una sola volta.',
    'invites.hintPublicUrl':
        'Imposta {c}publicUrl{/c} per questo servizio nel file di configurazione per avere un link completo e un codice QR.',
    'invites.hours': plural('{count} ora', '{count} ore'),
    'invites.days': plural('{count} giorno', '{count} giorni'),
    'invites.newLink': 'Nuovo link',
    'invites.newLink.title': "Nuovo link per l'invito «{label}»",
    'invites.newLink.warning':
        'Creare un nuovo link sostituisce quello attuale: il link e il codice QR già condivisi smetteranno di funzionare.',
    'invites.newLink.facts':
        "Per «{label}» sul servizio «{site}». Il nuovo link può essere aperto per la prima volta fino a: {until}, come il precedente. L'accesso dura {duration}; scadenza per inattività: {idle}.",
    'invites.newLink.confirm': 'Crea nuovo link',
    'invites.relinked.title': 'Nuovo link creato',
    'invites.error.notPending':
        'Un nuovo link si può creare solo per un invito ancora in attesa: non aperto, non scaduto e non revocato.',
    'invites.minutes': { one: '{count} minuto', many: '{count} minuti', other: '{count} minuti' },
    'invites.custom': 'Personalizzata…',
    'invites.customHint': 'usata se si sceglie «Personalizzata»',
    'invites.customAmount': '{field}: durata personalizzata',
    'invites.customUnit': '{field}: unità',
    'invites.unit.minutes': 'minuti',
    'invites.unit.hours': 'ore',
    'invites.unit.days': 'giorni',
    'invites.error.customWhole': '{field}: indica la durata personalizzata con un numero intero, senza decimali.',
    'invites.error.customRange': '{field}: una durata personalizzata deve essere compresa tra {min} e {max}.',
    'invites.error.idleLonger':
        "La scadenza per inattività ({idle}) non può superare la durata dell'accesso ({access}).",
    'invites.idleDefault': 'valore del servizio',
    'invites.idleNone': "nessuna (conta solo la durata dell'accesso)",
    'invites.none': 'Nessun invito.',
    'invites.badge.pending': 'In attesa',
    'invites.badge.active': 'In uso',
    'invites.badge.ended': 'Terminato',
    'invites.badge.revoked': 'Revocato',
    'invites.badge.expired': 'Scaduto',
    'invites.pendingUntil': 'in attesa fino al {time}',
    'invites.redeemedActive': 'aperto da {ip} il {at}, accesso fino al {ends}',
    'invites.redeemedEnded': 'aperto da {ip} il {at}, accesso terminato in anticipo (inattività o rimozione)',
    'invites.revokedAt': 'revocato il {time}',
    'invites.expiredUnused': 'scaduto il {time}, mai usato',
    'invites.redeemedExpired': 'aperto da {ip} il {at}, scaduto il {ends}',
    'invites.revoke': 'Revoca',
    'invites.revokeTitle': 'disattiva questo link',
    'invites.confirmRevoke':
        'Revocare questo invito? Il suo link smette di funzionare e il suo IP viene rimosso, se è stato usato.',
    'invites.back': 'Torna agli inviti',
    'invites.error.method': 'Richiesta di invito con il metodo {method}.',
    'invites.error.unavailable':
        'Gli inviti richiedono la policy in un file di configurazione (CONFIG_FILE) e qui non sono disponibili.',
    'invites.error.body': 'Il corpo della richiesta manca o è troppo grande.',
    'invites.error.token': 'Richiesta di invito con un token mancante o errato.',
    'invites.error.noKeys': 'Gli inviti si possono creare solo per un servizio che ha delle chiavi.',
    'invites.error.labelRequired': "L'etichetta è obbligatoria.",
    'invites.error.labelLong': "L'etichetta supera i {max} caratteri.",
    'invites.error.labelControl': "L'etichetta contiene un carattere di controllo o invisibile.",
    'invites.error.times': 'Scegli una delle durate proposte.',
    'invites.error.limit':
        'Il servizio «{site}» ha già {max} inviti attivi (in attesa o in uso), che è il limite. Revocane prima uno.',
    'invites.error.noSuch': 'Questo invito non esiste.',
    'invites.error.notLive': "Questo invito non è più attivo, quindi non c'è nulla da revocare.",
    'invites.created.title': 'Invito creato',
    'invites.created.body':
        'Per «{label}» sul servizio «{site}». Il link può essere aperto per la prima volta fino al {until}. Una volta aperto, funziona solo da quella rete, per {duration}.',
    'invites.created.once':
        '{b}Questo link è mostrato una sola volta.{/b} {product} non conserva il token, quindi non può mostrarlo di nuovo.',
    'invites.created.qrLabel': 'Codice QR del link di invito',
    'invites.created.qrCaption':
        "Inquadralo con il dispositivo dell'ospite per aprire lì il link. La prima rete che lo apre è quella che ottiene l'accesso.",
    'invites.created.qrRefused':
        'Nessun codice QR: il link supera i {max} byte che {product} può inserirvi. Copia invece il link.',
    'invites.created.noPublicUrl':
        "Questo servizio non ha l'impostazione {c}publicUrl{/c}, quindi è mostrata solo la parte finale del link, senza codice QR: aggiungila all'indirizzo del servizio, ad esempio {c}https://your.domain{/c} seguito dal testo qui sopra.",

    // ---- the Setup page, and what a site's page says of it ----
    'setup.title': 'Configurazione del proxy',
    'setup.pointer':
        'Il testo da incollare nel proxy e il pulsante «Verifica configurazione» di questo servizio sono nella {a}pagina Configurazione{/a}.',
    'setup.intro':
        "Per ogni servizio: il testo da incollare nel reverse proxy e un pulsante «Verifica configurazione» che dimostra se il proxy è collegato correttamente. I frammenti non contengono chiavi, codici o password: solo il nome del servizio, l'indirizzo di {product}, porte e timeout.",
    'setup.once.title': 'Configurazione globale obbligatoria per il traffico',
    'setup.global.off':
        'Il conteggio del traffico è disattivato ({c}TRAFFIC_SYSLOG_PORT{/c} non è impostato), quindi al proxy non serve alcuna configurazione globale: solo il testo di ciascun servizio qui sotto.',
    'setup.global.lead':
        'Il conteggio del traffico richiede una riga per tutto Nginx Proxy Manager, non per ogni proxy host. Senza di essa i proxy host qui sotto vengono rifiutati, perché il nome del formato è sconosciuto.',
    'setup.global.step.file':
        'Metti questa riga nel file {file} (nel volume {c}/data{/c}; crea il file se non esiste):',
    'setup.global.step.restart': 'Riavvia Nginx Proxy Manager.',
    'setup.global.working': "I messaggi di traffico stanno arrivando. Accettati dall'avvio di {product}: {accepted}.",
    'setup.global.notSeen': 'Non ancora visto',
    'setup.global.notSeenDetail':
        "Dall'avvio di {product} non è arrivato alcun messaggio di traffico. Controlla che la riga qui sotto sia al suo posto e che Nginx Proxy Manager sia stato riavviato, che ogni proxy host abbia il suo testo di questa pagina e che il proxy raggiunga {address} via UDP. Poi apri un servizio attraverso il proxy.",
    'setup.global.ignored':
        'Messaggi arrivati ma ignorati: {ignored}. Il mittente non è consentito, oppure non sono righe di log di nginx; vedi {a}Conteggio del traffico nella pagina Stato{/a}.',
    'setup.once.nginx':
        'Con il solo nginx serve la stessa riga nel blocco {c}http{/c}; il testo «Solo nginx» di ogni servizio, più sotto, la include.',
    'setup.never': 'Mai',
    'setup.sinceStart': "dall'avvio di {product}",
    'setup.lookedRight': 'Sembrava corretta',
    'setup.lookedWrong': 'Sembrava errata',
    'setup.state.proxyOk': 'Il proxy interroga',
    'setup.state.proxyNever': 'Il proxy non ha chiesto',
    'setup.state.proxyWrong': 'Richiesta del proxy errata',
    'setup.state.traffic': 'Il traffico arriva',
    'setup.state.noTraffic': 'Ancora nessun traffico',
    'setup.check': 'Verifica configurazione',
    'setup.checkAgain': 'Verifica di nuovo',
    'setup.checkFor': 'Verifica la configurazione del servizio {site}',
    'setup.checkAgainFor': 'Verifica di nuovo il servizio {site}',
    'setup.checkNote':
        'Dimostra che il reverse proxy interpella {product} per questo servizio e gli invia ciò che serve. Crea un link che funziona una volta sola, per {minutes} minuti; aprirlo non fa ammettere nessuno.',
    'setup.started': 'Verifica avviata alle {time}.',
    'setup.open':
        'Apri questo link {b}da un telefono che usa la rete dati mobile, con il Wi-Fi spento{/b}, in modo che la richiesta arrivi da fuori della tua rete di casa:',
    'setup.noPublicUrl':
        "Questo servizio non ha l'impostazione {c}publicUrl{/c}, quindi è mostrata solo la parte finale del link: mettile davanti l'indirizzo del servizio, ad esempio {c}https://your.domain{/c} seguito dal testo qui sopra.",
    'setup.expect':
        'Il telefono mostrerà molto probabilmente una pagina di errore ("403 Forbidden"). È normale: il link non fa ammettere nessuno, permette solo a {product} di vedere che cosa invia il proxy. Viene registrato una volta sola, funziona fino alle {time} ed è tenuto solo in memoria. Poi premi Aggiorna in cima a questa pagina (oppure attiva In diretta).',
    'setup.badge.pass': 'OK',
    'setup.badge.warn': 'Attenzione',
    'setup.badge.fail': 'Problema',
    'setup.badge.info': 'Nota',
    'setup.badge.wait': 'In attesa',
    'setup.verdict.pass': 'Tutti i controlli superati: il proxy invia a {product} ciò che serve per questo servizio.',
    'setup.verdict.warn': plural(
        'Il proxy raggiunge {product}, con {count} avvertimento: vedi sotto.',
        'Il proxy raggiunge {product}, con {count} avvertimenti: vedi sotto.',
    ),
    'setup.verdict.fail': plural('{count} problema trovato.', '{count} problemi trovati.'),
    'setup.verdict.alsoWarn': plural('Inoltre {count} avvertimento.', 'Inoltre {count} avvertimenti.'),
    'setup.verdict.below': 'Per ciascuno, sotto è indicato che cosa cambiare.',
    'setup.paste': 'Che cosa incollare nel proxy',
    'setup.upstreamExplicit':
        "L'indirizzo di {product} in questi frammenti, {address}, viene da {c}PROXY_UPSTREAM{/c}.",
    'setup.upstream.lead':
        "Questi frammenti raggiungono {product} all'indirizzo {address}. {product} non può sapere come il tuo proxy lo raggiunge, quindi controlla:",
    'setup.upstream.host':
        '{host} è il nome del container di {product} nella rete Docker che condivide con il proxy ({hostname} nel file compose di esempio).',
    'setup.upstream.port': '{port} è {c}PORT{/c}.',
    'setup.upstream.change':
        'Se il proxy lo raggiunge con un altro nome o indirizzo, cambialo nel testo che incolli, oppure imposta {c}PROXY_UPSTREAM{/c} (ad esempio {example}) e questi frammenti lo useranno.',
    'setup.headerMode':
        'Questo {product} prende la policy dalle intestazioni delle richieste, quindi al proxy servono anche le sue righe {c}proxy_set_header x-nipw-...{/c} nello stesso blocco {c}location = /__auth{/c}. Contengono le tue chiavi, quindi qui non sono mai mostrate.',
    'setup.npm.intro':
        'Modifica il proxy host, apri la scheda {b}Advanced{/b} e incolla questo in «Custom Nginx Configuration»:',
    'setup.npm.alsoOnce': 'Serve anche la riga unica per tutto Nginx Proxy Manager, {a}in cima a questa pagina{/a}.',
    'setup.nginx.summary': 'Solo nginx',
    'setup.nginx.intro':
        'Per nginx senza Nginx Proxy Manager. Richiede il modulo {c}auth_request{/c} (controlla con {c}nginx -V{/c}). I commenti indicano in quale blocco va ogni parte.',
    'setup.caddy.summary': 'Caddy (non testato)',
    'setup.caddy.intro': "Adattato dall'esempio del progetto originale e non ancora testato con questa versione.",
    'setup.caddy.traffic':
        'Il conteggio del traffico legge solo il log di accesso di nginx, quindi qui non ha nulla da leggere.',
    'setup.tooMany':
        'Ci sono già {max} verifiche in attesa, che è il limite. Aspetta che una finisca (terminano dopo {minutes} minuti) e riprova.',

    // ---- what the setup checker found ----
    'probe.reached.title': 'La richiesta è arrivata a {product}',
    'probe.reached.detail': 'Alle {time}, da {browser}.',
    'probe.browser.on': '{browser} su {system}',
    'probe.browser.unknown': 'un client sconosciuto (nessun User-Agent)',
    'probe.browser.other': 'un altro client',
    'probe.waiting.title': "In attesa dell'apertura del link",
    'probe.waiting.detail': 'Non è ancora arrivato nulla. Il link funziona fino alle {time}.',
    'probe.expired.title': 'Nessuna richiesta con il link è arrivata a {product}',
    'probe.expired.detail':
        'Il link non è stato aperto in tempo, oppure il proxy non ha mai interpellato {product} al riguardo. Controlla che il frammento sia salvato nel proxy host che serve questo servizio, che l\'host sia attivo e che l\'indirizzo dopo proxy_pass sia uno a cui il proxy può raggiungere {product} (in caso contrario il suo log degli errori riporta "host not found" o "connect() failed"). Poi ripeti la verifica.',
    'probe.uri.ok.title': 'X-Original-URI è arrivato',
    'probe.uri.ok.detail': "{product} ha visto l'indirizzo chiesto dal visitatore, che è dove cerca una chiave.",
    'probe.uri.missing.title': 'Nessun X-Original-URI',
    'probe.uri.missing.detail':
        'Una richiesta per questo servizio è arrivata a {product} alle {time} senza X-Original-URI.',
    'probe.uri.fix':
        'Aggiungi "proxy_set_header X-Original-URI $request_uri;" nel blocco "location = /__auth". Senza, {product} non può vedere l\'indirizzo chiesto dal visitatore, quindi non vede né questo link né alcuna chiave.',
    'probe.other.title': 'Il proxy interpella effettivamente {product} per questo servizio',
    'probe.other.detail': plural(
        'Dall\'inizio della verifica è arrivata a {product} {count} richiesta per questo servizio, ma nessuna con il link. Se il link è stato aperto, X-Original-URI non contiene l\'indirizzo intero: deve essere $request_uri (non $uri, che tralascia tutto ciò che segue il "?").',
        'Dall\'inizio della verifica sono arrivate a {product} {count} richieste per questo servizio, ma nessuna con il link. Se il link è stato aperto, X-Original-URI non contiene l\'indirizzo intero: deve essere $request_uri (non $uri, che tralascia tutto ciò che segue il "?").',
    ),
    'probe.site.ok.title': 'Il proxy ha chiesto questo servizio',
    'probe.site.other.title': 'Il proxy ha chiesto un altro servizio',
    'probe.site.other.impossible':
        'La richiesta è arrivata a {product} come {asked}, che non è un nome di servizio possibile (solo lettere e cifre), mentre questo è il servizio {site}.',
    'probe.site.other.known':
        'La richiesta è arrivata a {product} come {asked}, che è il servizio {other}, mentre questo è il servizio {site}.',
    'probe.site.other.unknown':
        'La richiesta è arrivata a {product} come {asked}, che non è un servizio noto a {product}, mentre questo è il servizio {site}.',
    'probe.site.other.fix':
        "Cambia la fine della riga proxy_pass in {fix}. Così com'è, questo proxy host condivide le chiavi e la whitelist dell'altro servizio, oppure viene rifiutato.",
    'probe.forwarded.missing.title': 'Nessun X-Forwarded-For',
    'probe.forwarded.missing.detail':
        'Il proxy non ha indicato chi è il visitatore, quindi {product} rifiuta ogni richiesta. Aggiungi "proxy_set_header X-Forwarded-For $realip_remote_addr;" nel blocco "location = /__auth".',
    'probe.forwarded.many.title': plural(
        'X-Forwarded-For conteneva {count} indirizzo',
        'X-Forwarded-For conteneva {count} indirizzi',
    ),
    'probe.forwarded.many.detail':
        'Era "{shown}". A {product} serve esattamente un indirizzo e rifiuta un elenco. Usa "proxy_set_header X-Forwarded-For $realip_remote_addr;", non $proxy_add_x_forwarded_for, che aggiunge l\'indirizzo a ciò che ha inviato il visitatore.',
    'probe.forwarded.invalid.title': 'X-Forwarded-For non era un indirizzo IP',
    'probe.forwarded.invalid.detail': 'Era "{shown}". Usa "proxy_set_header X-Forwarded-For $realip_remote_addr;".',
    'probe.forwarded.one.title': 'X-Forwarded-For conteneva un solo indirizzo valido',
    'probe.address.proxy.title': "L'indirizzo era quello del proxy, non di un visitatore",
    'probe.address.proxy.detail':
        'X-Forwarded-For era {ip}, che è l\'indirizzo del tuo stesso proxy: usa "proxy_set_header X-Forwarded-For $realip_remote_addr;". Se è già così, il link è stato aperto dalla macchina su cui gira il proxy: aprilo invece da un telefono con la rete dati mobile.',
    'probe.address.private.title': "L'indirizzo era privato",
    'probe.address.private.detail':
        "X-Forwarded-For era {ip}, che non è un indirizzo su Internet. Se il link è stato aperto dalla rete di casa, ripeti la verifica da un telefono con la rete dati mobile (Wi-Fi spento). Se è stato aperto da fuori, qualcosa davanti al proxy (un router che riscrive gli indirizzi, l'inoltro delle porte di Docker, un altro proxy o una CDN) nasconde i visitatori: condividerebbero tutti questo unico indirizzo e un solo login li farebbe ammettere tutti. Fai prima in modo che il proxy veda l'indirizzo reale (nginx: il modulo real_ip).",
    'probe.address.public.title': "L'indirizzo era pubblico",
    'probe.address.public.detail': "{ip}. Dovrebbe essere l'indirizzo del telefono, non quello di casa tua.",
    'probe.address.countryUnknown': 'paese sconosciuto',
    'probe.realip.title': "real_ip cambia l'indirizzo del visitatore",
    'probe.realip.detail':
        "La connessione arrivava da {peer}, e le impostazioni real_ip di nginx la trasformano in {claimed}, un indirizzo preso da un'intestazione della richiesta. {product} ammette in base all'indirizzo della connessione, quindi nessuno può scegliere il proprio con quell'intestazione. Se il proxy è dietro una CDN, tutti i visitatori arrivano dalla CDN e ne condividono gli indirizzi: configura real_ip solo per quella CDN, come descrive \"Behind a CDN\" nella documentazione sulla configurazione del proxy. Altrimenti non serve cambiare nulla.",
    'probe.headers.needed.title': 'Le intestazioni della policy sono arrivate',
    'probe.headers.needed.detail': plural(
        "Con la richiesta è arrivata {count} intestazione x-nipw-*, come richiede questa modalità. Da qui {product} non può sapere se l'ha impostata il proxy o il visitatore.",
        'Con la richiesta sono arrivate {count} intestazioni x-nipw-*, come richiede questa modalità. Da qui {product} non può sapere se le ha impostate il proxy o il visitatore.',
    ),
    'probe.headers.missing.title': 'Non è arrivata nessuna intestazione della policy',
    'probe.headers.missing.detail':
        'Qui {product} prende la policy dalle intestazioni x-nipw-* e con la richiesta non ne è arrivata nessuna, quindi viene rifiutata. Aggiungi le relative righe proxy_set_header nel blocco "location = /__auth".',
    'probe.headers.none.title': 'Non è arrivata nessuna intestazione x-nipw-*',
    'probe.headers.none.detail': 'La policy viene dal file di configurazione, quindi non ne servono.',
    'probe.headers.extra.title': 'Sono arrivate intestazioni x-nipw-*',
    'probe.headers.extra.detail': plural(
        "Con la richiesta è arrivata {count} intestazione x-nipw-*. La policy viene dal file di configurazione, quindi non cambia nulla e si può togliere dal proxy; se non è il proxy a impostarla, l'ha inviata il visitatore e il proxy l'ha inoltrata. Qui è innocuo, ma con LEGACY_HEADERS permetterebbe a un visitatore di scriversi la propria policy.",
        'Con la richiesta sono arrivate {count} intestazioni x-nipw-*. La policy viene dal file di configurazione, quindi non cambiano nulla e si possono togliere dal proxy; se non è il proxy a impostarle, le ha inviate il visitatore e il proxy le ha inoltrate. Qui è innocuo, ma con LEGACY_HEADERS permetterebbe a un visitatore di scriversi la propria policy.',
    ),
    'probe.answer.title': '{product} ha risposto {status}',
    'probe.answer.allowed':
        "L'indirizzo era già ammesso (oppure il servizio lo ammette senza chiave), quindi il telefono ha visto il servizio. La verifica in sé non fa ammettere nessuno.",
    'probe.answer.refused':
        'Il telefono ha visto una pagina di errore, ed è giusto così: la verifica non fa ammettere nessuno e un visitatore senza chiave viene rifiutato.',
    'problem.noForwarded': 'nessun X-Forwarded-For',
    'problem.proxyOwn': "X-Forwarded-For era l'indirizzo del proxy stesso",
    'problem.noUri': 'nessun X-Original-URI',

    // ---- status ----
    'status.intro':
        "Come è configurata questa istanza e se le sue parti funzionano. In questa pagina non c'è nulla di segreto: chiavi, segreti dei codici monouso, password, token e la parte privata degli indirizzi di notifica non sono mai mostrati.",
    'status.version': 'Versione',
    'status.commit': 'Compilato dal commit',
    'status.commitUnknown':
        "(non impostato: {product} è in esecuzione dai sorgenti, oppure l'immagine è stata creata senza {variable})",
    'status.started': 'Avvio',
    'status.up': '(attivo da {time})',
    'status.checklist': 'Controlli di sicurezza',
    'status.badge.ok': 'OK',
    'status.badge.warn': 'Da verificare',
    'status.badge.info': 'Nota',
    'status.geoip': 'Database GeoIP',
    'status.policy': 'Policy',
    'status.policy.source': 'Origine della policy: {source}',
    'status.policy.file': 'file di configurazione {path}',
    'status.policy.secret': 'intestazioni di richiesta con un prefisso segreto (HEADER_SECRET)',
    'status.policy.legacy': 'intestazioni di richiesta {c}x-nipw-*{/c} semplici (LEGACY_HEADERS)',
    'status.policy.legacyWarning':
        'LEGACY_HEADERS è attivo: i visitatori possono inviare da sé le intestazioni x-nipw-*, a meno che il proxy non le cancelli tutte, nessuna esclusa. Passa a CONFIG_FILE o a HEADER_SECRET.',
    'status.policy.perRequest':
        'La policy di ogni servizio arriva con ogni richiesta, quindi i servizi e le loro regole non si possono elencare qui.',
    'status.policy.secretsNote': 'Le chiavi e i segreti dei codici monouso non sono mai mostrati, né qui né altrove.',
    'status.site.totp': 'Codice monouso',
    'status.site.countries': 'Paesi',
    'status.site.alwaysLetIn': 'Eccezioni sempre ammesse',
    'status.site.endsAfterIdle': 'Fine dopo inattività',
    'status.site.liveInvites': 'Inviti attivi',
    'status.countries.any': 'tutti',
    'status.countries.allowed': 'consentiti: {list}',
    'status.countries.denied': 'negati: {list}',
    'status.keys.noneNote': '(chiunque rispetti le altre regole è ammesso)',
    'status.keys.line': '{keys}: {details}',
    'status.keys.count': plural('{count} chiave', '{count} chiavi'),
    'status.keys.labelled': plural('{count} con etichetta', '{count} con etichetta'),
    'status.keys.unlabelled': plural('{count} senza etichetta', '{count} senza etichetta'),
    'status.keys.expiringSoon': plural('{count} scade entro 7 giorni', '{count} scadono entro 7 giorni'),
    'status.keys.expired': plural('{count} scaduta', '{count} scadute'),
    'status.state': 'File di stato',
    'status.state.off':
        'Non attivo: le whitelist e gli inviti sono tenuti solo in memoria e vanno persi al riavvio di {product} (STATE_FILE non è impostato).',
    'status.state.path': 'Percorso',
    'status.state.lastWrite': 'Ultima scrittura riuscita',
    'status.state.size': 'Dimensione',
    'status.state.entries': 'Voci della whitelist',
    'status.state.failing':
        "L'ultima scrittura non è riuscita; {product} riprova ogni secondo. Il log ne indica il motivo.",
    'site.chartsNote.kept': 'I grafici sono conservati nel file di stato e sopravvivono a un riavvio.',
    'visitor.eventsNote.kept': 'Gli eventi sono conservati nel file di stato per 90 giorni.',
    'activity.note.kept':
        'Eventi di sicurezza, dal più recente. Ne sono mostrati al massimo 500; il file di stato li conserva per 90 giorni.',
    'activity.empty.kept': 'Non è ancora successo nulla.',
    'keys.note.kept':
        "Le chiavi sono indicate con l'etichetta, mai per intero. I totali contano dall'inizio della cronologia del traffico. Una chiave senza etichetta è mostrata come «chiave #N» con i suoi primi e ultimi caratteri.",
    'event.trafficReset':
        'La cronologia del traffico e i totali sono stati eliminati tramite le pagine di amministrazione',
    'status.state.memory': 'in memoria',
    'status.state.schema': 'Versione dello schema',
    'status.state.lastFlush': 'Ultimo salvataggio del traffico',
    'status.state.rows': 'Righe per tabella',
    'status.state.oldest': 'Dati di traffico più vecchi',
    'status.state.preferences': 'Scelte ricordate',
    'status.state.preferences.browser': 'conservate da ciascun browser (STATE_FILE non è impostato)',
    'status.state.preferences.unset': 'non scelto',
    'status.state.preferences.follows': 'non scelta (segue il browser)',
    'status.state.preferences.theme': 'Tema: {name}',
    'status.state.preferences.language': 'Lingua: {name}',
    'status.state.preferences.live': 'In diretta: {state}',
    'status.reset.button': 'Azzera i dati di traffico',
    'status.reset.note':
        'Elimina la cronologia del traffico e i totali, dopo una conferma. Chi è ammesso e gli inviti restano.',
    'status.reset.title': 'Azzerare i dati di traffico?',
    'status.reset.warning':
        'Questa operazione elimina tutta la cronologia del traffico e i totali. Chi è ammesso e gli inviti restano.',
    'status.reset.confirm': 'Elimina i dati di traffico',
    'status.reset.cancel': 'Annulla',
    'status.reset.done': 'La cronologia del traffico e i totali sono stati eliminati.',
    'status.alerts': 'Notifiche',
    'status.offUnset': 'Non attivo ({variable} non è impostato).',
    'status.stateLabel': 'Stato',
    'status.alerts.destination': 'Destinazione',
    'status.alerts.secretRest': "(il resto dell'indirizzo è segreto e non è mostrato)",
    'status.alerts.lastDelivery': 'Ultimo invio',
    'status.alerts.lastTest': 'Ultima prova',
    'status.alerts.nothing': 'ancora nessun invio',
    'status.alerts.delivered': 'Consegnato',
    'status.alerts.failed': 'Non riuscito',
    'status.alerts.send': 'Invia notifica di prova',
    'status.alerts.sendTo': 'Invia una notifica di prova alla destinazione {name}',
    'status.alerts.limited':
        'Nessuna prova inviata: ne è partita una verso {host} meno di {seconds} secondi fa. Aspetta un momento e premi di nuovo il pulsante.',
    'status.alerts.testOk': 'Notifica di prova inviata a {host}: OK. Dovrebbe essere già arrivata.',
    'status.alerts.testFailed': 'Notifica di prova inviata a {host}: non riuscita.',
    'status.alerts.note':
        'Una prova è una notifica vera, contrassegnata come prova e inviata come tutte le altre; questa pagina attende la risposta fino a 5 secondi. Al massimo una prova per destinazione ogni {seconds} secondi.',
    'status.traffic': 'Conteggio del traffico',
    'status.traffic.udp': 'In ascolto su (UDP)',
    'status.traffic.upload': 'Conteggio upload',
    'status.traffic.uploadOff': '(TRAFFIC_UPLOAD non è impostato)',
    'status.traffic.accepted': 'Pacchetti accettati',
    'status.traffic.ignored': 'Pacchetti ignorati',
    'status.traffic.note':
        "Contati dall'avvio di {product}. Un pacchetto è ignorato quando il mittente non è consentito o quando non è una riga di log di nginx.",
    'status.admin': 'Pagine di amministrazione',
    'status.admin.listening': 'In ascolto su',
    'status.admin.bind': '{host}, porta {port}',
    'status.admin.allInterfaces': 'tutte le interfacce',
    'status.admin.theme': 'Tema predefinito',
    'status.admin.language': 'Lingua predefinita',
    'status.check.password.title': 'Lunghezza della password di amministrazione',
    'status.check.password.ok': 'La password di amministrazione ha almeno {min} caratteri.',
    'status.check.password.short': 'La password di amministrazione ha meno di {min} caratteri.',
    'status.check.bind.title': 'Pagine di amministrazione su un indirizzo di loopback o privato',
    'status.check.bind.unknown': "L'indirizzo su cui sono in ascolto le pagine di amministrazione non è noto.",
    'status.check.bind.wildcard':
        'Le pagine di amministrazione sono in ascolto su tutte le interfacce di rete (0.0.0.0), porta {port}: chiunque raggiunga quella porta riceve la richiesta della password, e la password viaggia in chiaro a meno che un proxy non aggiunga TLS. In un container è normale e va bene, purché la porta non sia pubblicata, o lo sia solo su un indirizzo di loopback o privato (ad esempio "127.0.0.1:{port}:{port}"). Fuori da un container, imposta ADMIN_HOST su 127.0.0.1 o su un indirizzo privato.',
    'status.check.bind.private': 'Sono in ascolto su {host}, un indirizzo di loopback o privato.',
    'status.check.bind.public':
        'Sono in ascolto su {host}, un indirizzo pubblico: la richiesta della password è esposta a Internet. Imposta ADMIN_HOST su 127.0.0.1 o su un indirizzo privato.',
    'status.check.bind.localhost': 'Sono in ascolto su localhost.',
    'status.check.bind.name':
        'Sono in ascolto sul nome «{host}»; {product} non può sapere se corrisponde a un indirizzo privato.',
    'status.check.policy.title': 'La policy non viene da intestazioni semplici',
    'status.check.policy.file':
        'La policy viene da un file di configurazione, su cui i visitatori non possono influire.',
    'status.check.policy.secret':
        'La policy viene da intestazioni di richiesta con un prefisso segreto, che i visitatori non possono indovinare.',
    'status.check.policy.unknown': "L'origine della policy non è nota.",
    'status.check.state.title': 'Permessi 0600 sul file di stato',
    'status.check.state.none': 'Non è in uso alcun file di stato (STATE_FILE non è impostato).',
    'status.check.state.unreadable': 'Non è stato possibile esaminare il file di stato.',
    'status.check.state.ok':
        "Solo l'utente con cui gira {product} può leggere il file, che elenca gli indirizzi dei visitatori.",
    'status.check.state.wrong':
        "Il file ha i permessi {mode}. Elenca gli indirizzi dei visitatori, quindi dovrebbe essere leggibile solo dall'utente di {product} (0600). {product} li corregge alla prossima scrittura.",
    'status.check.alerts.title': 'HTTPS per le destinazioni delle notifiche',
    'status.check.alerts.off': 'Le notifiche non sono attive.',
    'status.check.alerts.ok': 'Tutte le destinazioni delle notifiche sono raggiunte tramite HTTPS.',
    'status.check.alerts.plain': plural(
        'La connessione a {hosts} avviene in http semplice, che {product} accetta solo per indirizzi privati e nomi locali. Gli indirizzi e le etichette dei visitatori viaggiano in chiaro, quindi assicurati che il traffico resti nella tua rete.',
        'Le connessioni a {hosts} avvengono in http semplice, che {product} accetta solo per indirizzi privati e nomi locali. Gli indirizzi e le etichette dei visitatori viaggiano in chiaro, quindi assicurati che il traffico resti nella tua rete.',
    ),
    'status.check.lockout.title': 'Blocco dopo tentativi errati',
    'status.check.lockout.detail':
        '{limit} chiavi, codici o link di invito errati da uno stesso indirizzo in {minutes} minuti gli impediscono il login per il resto di quei {minutes} minuti; con IPv6 si blocca un intero /56 o /48 quando lo sono già diversi suoi indirizzi. Molti tentativi errati su un servizio da molti indirizzi fanno sì che esamini un solo tentativo di login ogni pochi secondi. Dopo {limit} password di amministrazione errate, a ogni ulteriore password errata si risponde con ritardo; la password giusta funziona sempre. Questi valori sono fissi.',
    'unsaved.title': 'Non salvato',
    'unsaved.body':
        "La modifica è attiva, ma non è stato possibile salvarla nel file di stato, quindi un riavvio di {product} la annullerebbe. Il log ne indica il motivo. Quando la pagina Stato non segnala più che l'ultima scrittura non è riuscita, ripetila.",
    'unsaved.continue': 'Continua',
    'unsaved.relink':
        'Il nuovo link funziona già, ma non è stato possibile salvarlo nel file di stato: dopo un riavvio di {product} tornerebbe a funzionare il link vecchio e non questo. Il log ne indica il motivo.',
};
