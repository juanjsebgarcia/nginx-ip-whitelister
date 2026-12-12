import type { Messages } from './en-GB.ts';

// German (de).
//
// Glossary:
//   service   -> Dienst
//   visitor   -> Besucher
//   key       -> Schlüssel
//   invite    -> Einladung
//   let in / whitelist -> zulassen, zugelassen / Whitelist
//   idle      -> inaktiv, Inaktivität
//   lockout   -> Sperre, gesperrt
//   live      -> Live (the switch); a live invite -> laufende Einladung
//   proxy     -> Proxy, Reverse-Proxy
//   label     -> Bezeichnung
//   policy    -> Richtlinie
//   request   -> Anfrage
//   snippet   -> Snippet
//   traffic accounting -> Datenverkehrszählung
//   setup     -> Einrichtung
//   kick      -> rauswerfen
//   revoke    -> widerrufen
//   redeem    -> einlösen
//   pending / in use / ended / expired / revoked
//             -> offen / in Gebrauch / beendet / abgelaufen / widerrufen
//   login, sign-in -> Anmeldung, anmelden
//   alert     -> Alarm; test alert -> Testalarm; destination -> Ziel
//   admin pages -> Admin-Seiten
//   state file -> Zustandsdatei; config file -> Konfigurationsdatei
//   one-time code -> Einmalcode
//   down / up (data) -> Download / Upload

export const de: Messages = {
    // ---- the frame of every page ----
    'nav.label': 'Hauptmenü',
    'nav.overview': 'Übersicht',
    'nav.sites': 'Dienste',
    'nav.keys': 'Schlüssel',
    'nav.invites': 'Einladungen',
    'nav.setup': 'Einrichtung',
    'nav.activity': 'Aktivität',
    'nav.status': 'Status',
    'frame.skip': 'Zum Inhalt springen',
    'theme.label': 'Design',
    'theme.current': 'Design: {name}',
    'theme.auto': 'Automatisch (wie das Gerät)',
    'theme.light': 'Hell',
    'theme.dark': 'Dunkel',
    'theme.contrast': 'Hoher Kontrast',
    'theme.rain': 'Digitaler Regen',
    'theme.hackerman': 'Hackerman',
    'theme.router': 'Router, 2004',
    'theme.console': 'Konsolengrau',
    'theme.teletext': 'Videotext',
    'language.label': 'Sprache',
    'language.current': 'Sprache: {name}',
    'language.current.auto': 'Sprache: Automatisch ({name})',
    'language.auto': 'Automatisch',
    'lock.attention': {
        one: 'Sicherheits-Checkliste: {count} Punkt braucht Aufmerksamkeit',
        other: 'Sicherheits-Checkliste: {count} Punkte brauchen Aufmerksamkeit',
    },
    'lock.ok': 'Sicherheits-Checkliste: keine bekannten Probleme',
    'toolbar.label': 'Aktualisierung',
    'toolbar.updated': 'Aktualisiert: {time}',
    'toolbar.refresh': 'Aktualisieren',
    'toolbar.live': 'Live',
    'toolbar.noNew': 'Nichts Neues, seit diese Seite geladen wurde',
    'toolbar.new': 'Neue Aktivität: Diese Seite wurde gerade aktualisiert',
    'toolbar.newClick': 'Neue Aktivität, seit diese Seite geladen wurde: zum Aktualisieren klicken',

    // ---- words used in many places ----
    'common.unknown': 'unbekannt',
    'common.none': 'keine',
    'common.on': 'an',
    'common.off': 'aus',
    'common.idleTimeout': 'Inaktivitäts-Timeout',
    'common.copy': 'Kopieren',
    'common.siteNamed': 'Dienst {name}',
    'common.siteQuoted': 'Dienst „{name}“',
    'col.site': 'Dienst',
    'col.visitor': 'Besucher',
    'col.keys': 'Schlüssel',
    'col.key': 'Schlüssel',
    'col.ip': 'IP',
    'col.who': 'Wer',
    'col.country': 'Land',
    'col.signedIn': 'Angemeldet',
    'col.timeLeft': 'Restzeit',
    'col.idleLeft': 'Inaktivitätsfrist',
    'col.lastSeen': 'Zuletzt gesehen',
    'col.requests': 'Anfragen',
    'col.data': 'Daten',
    'col.actions': 'Aktionen',
    'col.activeIps': 'Aktive IPs',
    'col.colour': 'Farbe',
    'col.expiry': 'Ablauf',
    'col.lastUsed': 'Zuletzt genutzt',
    'col.label': 'Bezeichnung',
    'col.status': 'Status',
    'col.created': 'Erstellt',
    'col.lastProxyRequest': 'Letzte Anfrage vom Proxy',
    'col.lastTraffic': 'Letzte Datenverkehrsmeldung vom Proxy',
    'data.down': 'Download',
    'data.up': 'Upload',

    // ---- times ----
    'time.justNow': 'gerade eben',
    'time.ago': 'vor {time}',
    'time.under1s': 'unter 1 s',
    'time.expired': 'abgelaufen',
    'time.none': 'keine Zeit',

    // ---- labels the pages make up for keys and invites ----
    'label.hidden': '(verborgen)',
    'label.none': '(ohne Bezeichnung)',
    'label.keyN': 'Schlüssel #{n}',
    'label.invite': '{label} (Einladung)',
    'label.inviteHint': '(Einladung)',

    // ---- what the script says ----
    'js.confirm': 'Wirklich fortfahren?',
    'js.copied': 'Kopiert',
    'js.copyManual': 'Zum Kopieren Strg+C drücken oder lange tippen',
    'js.imIn': 'Ich bin drin.',
    'js.power': 'Power',

    // ---- charts ----
    'chart.requests24h': 'Anfragen, letzte 24 Stunden',
    'chart.data24h': 'Daten, letzte 24 Stunden',
    'chart.dataDown24h': 'Download, letzte 24 Stunden',
    'chart.dataUp24h': 'Upload, letzte 24 Stunden',
    'chart.summary': 'Letzte 24 Stunden: insgesamt {total}, stärkste Viertelstunde {peak}',
    'chart.requests': { one: '{count} Anfrage', other: '{count} Anfragen' },
    'chart.sent': '{amount} an Besucher gesendet',
    'chart.received': '{amount} von Besuchern empfangen',

    // ---- overview ----
    'overview.empty': 'Noch wurde kein Dienst genutzt. Dienste erscheinen hier, sobald ein Besucher eine erreicht.',
    'overview.lead': '{visitors} für {sites} zugelassen.',
    'overview.lead.visitors': { one: '{count} Besucher ist', other: '{count} Besucher sind' },
    'overview.lead.sites': { one: '{count} Dienst', other: '{count} Dienste' },
    'stat.visitorsNow': 'Besucher jetzt',
    'stat.dataToday': 'Daten heute',
    'stat.requestsToday': 'Anfragen heute',
    'stat.pendingInvites': 'Offene Einladungen',
    'stat.latestLogin': 'Letzte Anmeldung',
    'stat.notAvailable': 'nicht verfügbar',
    'stat.noneYet': 'noch keine',

    // ---- the network map ----
    'map.title': 'Netzwerkkarte',
    'map.empty':
        'Im Moment ist niemand zugelassen. Sobald sich jemand anmeldet, erscheint er hier mit einer Linie zu jedem Dienst, den er erreichen kann.',
    'map.head.through': 'zugelassen über {product} · {total} jetzt',
    'map.head.via': 'über {product}',
    'map.noVisitors': 'keine Besucher',
    'map.visitors': { one: '{count} Besucher', other: '{count} Besucher' },
    'map.idle': 'inaktiv',
    'map.idleFor': 'inaktiv seit {time}',
    'map.ending': 'endet',
    'map.left': 'noch {time}',
    'map.seen': 'gesehen {when}',
    'map.state.ending': 'Endet bald',
    'map.state.idle': 'Inaktiv',
    'map.state.active': 'Aktiv',
    'map.group.idle': { one: '{count} inaktiv', other: '{count} inaktiv' },
    'map.group.more': { one: '{count} weiterer', other: '{count} weitere' },
    'map.group.show': 'anzeigen',
    'map.group.seeSites': 'siehe Dienste',
    'map.group.idleVisitors': { one: '{count} inaktiver Besucher', other: '{count} inaktive Besucher' },
    'map.group.moreVisitors': { one: '{count} weiterer Besucher', other: '{count} weitere Besucher' },
    'map.group.idleTitle': {
        one: '{count} inaktiver Besucher: auf der Karte anzeigen',
        other: '{count} inaktive Besucher: auf der Karte anzeigen',
    },
    'map.group.moreTitle': {
        one: '{count} weiterer Besucher, aufgeführt auf den Seiten der Dienste',
        other: '{count} weitere Besucher, aufgeführt auf den Seiten der Dienste',
    },
    'map.group.notDrawn': 'Nicht eingezeichnet',
    'map.group.selectHint': 'Auswählen, um sie auf der Karte anzuzeigen.',
    'map.group.fullHint': 'Die Karte ist voll; sie sind auf den Seiten ihrer Dienste aufgeführt.',
    'map.siteTitle': 'Dienst {name}, {line}',
    'map.visitorTitle': '{label}, {ip}, zugelassen für {sites}, {line}',
    'map.card.lately': 'Zuletzt',
    'map.card.down': 'Download',
    'map.card.up': 'Upload',
    'map.card.seenFrom': 'Geräte',
    'map.card.toVisitors': 'An Besucher',
    'map.card.fromVisitors': 'Von Besuchern',
    'map.card.quiet': 'Ruhig',
    'map.card.nobody': 'Im Moment ist niemand für diesen Dienst zugelassen.',
    'map.card.andMore': { one: 'und {count} weiterer', other: 'und {count} weitere' },
    'device.tv': 'Fernseher',
    'device.phone': 'Telefon',
    'device.tablet': 'Tablet',
    'device.computer': 'Computer',
    'device.app': 'App',
    'map.legend': 'Jede Linie steht für einen Besucher, der für einen Dienst zugelassen ist.',
    'map.legend.traffic':
        'Eine breitere Linie überträgt mehr Daten, die Punkte wandern in die Richtung, in die das meiste fließt, und eine gestrichelte Linie ist inaktiv.',
    'map.legend.fold': '{a}Inaktive Besucher ausblenden{/a}.',
    'map.legend.hiddenSites': {
        one: '{count} weiterer Dienst passte nicht auf die Karte; alle stehen auf der Seite „Dienste“.',
        other: '{count} weitere Dienste passten nicht auf die Karte; alle stehen auf der Seite „Dienste“.',
    },
    'map.words.title': 'Dienste und die jeweils zugelassenen Besucher',
    'map.words.visitor': '{who}, {ip}, noch {left}, zuletzt gesehen {seen}',

    // ---- sites ----
    'sites.empty': 'Noch wurde kein Dienst genutzt.',
    'crumbs.label': 'Navigationspfad',
    'site.rulesPerRequest':
        'Die Richtlinie dieses Dienstes kommt mit jeder Anfrage mit, daher werden seine Regeln hier nicht angezeigt.',
    'site.rules': 'Der Zugang gilt höchstens {fixed} und endet nach {idle} ohne Anfrage; {keys}.',
    'site.rules.keys': { one: '{count} Schlüssel', other: '{count} Schlüssel' },
    'site.activity24h': 'Aktivität, letzte 24 Stunden',
    'site.chartsNote': 'Diagramme liegen nur im Arbeitsspeicher und beginnen neu, wenn {product} neu startet.',
    'site.visitors': 'Besucher',
    'site.nobody': 'Im Moment ist niemand zugelassen.',
    'site.you': 'eigene IP',
    'site.kick': 'Rauswerfen',
    'site.kickIp': '{ip} rauswerfen',
    'site.kickEveryone': 'Alle rauswerfen',
    'site.confirmKick': '{ip} rauswerfen? Die Adresse muss sich neu anmelden.',
    'site.confirmKickAll': 'Den ganzen Dienst leeren? Alle müssen sich neu anmelden.',
    'site.keyExpired': 'Schlüssel abgelaufen',
    'site.keyEndsIn': 'Schlüssel endet in {time}',
    'site.notSinceStart': 'seit dem Start nicht',
    'bykey.title': 'Nach Schlüssel',
    'bykey.basisBoth':
        'Seit dem Start von {product}, nach Datenmenge. Pro Schlüssel zeigt der obere Balken, {down}Download, was an seine Besucher gesendet wurde, und der hellere untere Balken, {up}Upload, was sie gesendet haben; beide im selben Maßstab.',
    'bykey.basisData': 'Seit dem Start von {product}, nach gesendeten Daten.',
    'bykey.basisRequests': 'Seit dem Start von {product}, nach zugelassenen Anfragen.',
    'bykey.empty': 'Noch nichts gezählt.',
    'bykey.unattributed': '(nicht zugeordnet)',
    'notFound.title': 'Nicht gefunden',
    'notFound.site': 'Diesen Dienst gibt es nicht.',
    'notFound.visitor':
        'Diese Adresse steht nicht mehr auf der Liste: Sie wurde rausgeworfen, oder ihr Zugang ist beendet.',
    'notFound.backSites': 'Zurück zu den Diensten',
    'notFound.backSite': 'Zurück zum Dienst',

    // ---- one visitor ----
    'visitor.title': 'Besucher {ip}',
    'visitor.details': 'Details',
    'visitor.copyIp': 'IP kopieren',
    'visitor.letInBy': 'Zugelassen durch',
    'visitor.viaInvite': 'eine Einladung, {b}{label}{/b}',
    'visitor.viaKeyHint': 'einen Schlüssel ({hint})',
    'visitor.viaKey': 'Schlüssel {b}{label}{/b}',
    'visitor.signedInAgo': '{when} (vor {time})',
    'visitor.accessEnds': 'Zugang endet',
    'visitor.accessEndsIn': '{when}, in {time}',
    'visitor.idleNone': 'aus: nur die Zeit oben beendet den Zugang',
    'visitor.idleEnds': 'endet in {time} ohne Anfrage',
    'visitor.itsKey': 'Zugehöriger Schlüssel',
    'visitor.events': 'Letzte Ereignisse',
    'visitor.noEvents': 'Für diese Adresse wurde nichts aufgezeichnet.',
    'visitor.eventsNote':
        'Ereignisse liegen nur im Arbeitsspeicher; die ältesten werden verworfen, und alle gehen verloren, wenn {product} neu startet.',

    // ---- the activity feed ----
    'activity.note': {
        one: 'Sicherheitsereignisse, neueste zuerst (aktuell {count}): Anmeldungen, Abmeldungen, Rauswürfe, Einladungen, falsche Schlüssel und fehlgeschlagene Admin-Anmeldungen. Sie liegen nur im Arbeitsspeicher: Die Liste fasst höchstens 500 und ist nach einem Neustart von {product} leer.',
        other: 'Sicherheitsereignisse, neueste zuerst (aktuell {count}): Anmeldungen, Abmeldungen, Rauswürfe, Einladungen, falsche Schlüssel und fehlgeschlagene Admin-Anmeldungen. Sie liegen nur im Arbeitsspeicher: Die Liste fasst höchstens 500 und ist nach einem Neustart von {product} leer.',
    },
    'activity.empty': 'Seit dem Start von {product} ist nichts passiert.',
    'severity.info': 'Info',
    'severity.notice': 'Hinweis',
    'severity.warning': 'Warnung',
    'severity.alert': 'Alarm',
    'event.login': '{b}{label}{/b} hat sich bei {site} von {ip} aus angemeldet',
    'event.aKey': 'Ein Schlüssel',
    'event.logout': '{label} hat sich von {site} abgemeldet',
    'event.aVisitor': 'Ein Besucher',
    'event.kick': '{ip} wurde über die Admin-Seiten aus {site} rausgeworfen',
    'event.anAddress': 'Eine Adresse',
    'event.kickAll': 'Alle wurden über die Admin-Seiten aus {site} rausgeworfen',
    'event.inviteCreated': 'Einladung {b}{label}{/b} wurde für {site} erstellt',
    'event.inviteRedeemed': 'Einladung {b}{label}{/b} wurde bei {site} von {ip} aus geöffnet',
    'event.inviteReuse':
        'Einladung {b}{label}{/b} für {site} wurde aus einem anderen Netz, {ip}, geöffnet und abgelehnt',
    'event.inviteRevoked': 'Einladung {b}{label}{/b} für {site} wurde widerrufen',
    'event.inviteRelinked': 'Für die Einladung {b}{label}{/b} für {site} wurde ein neuer Link ausgestellt',
    'event.failedAttempt': 'Bei {site} wurde von {ip} aus ein falscher Schlüssel oder Code versucht',
    'event.adminLoginFailed': 'Von {ip} aus wurde ein falsches Admin-Passwort versucht',
    'event.lockout': '{ip} hat bei {site} zu oft falsch geraten und ist vorübergehend für die Anmeldung gesperrt',
    'event.adminLockout':
        '{ip} hat zu viele falsche Admin-Passwörter eingegeben: weitere falsche werden verzögert beantwortet',
    'event.testAlertOk': 'Testalarm an {host} gesendet: OK',
    'event.testAlertFailed': 'Testalarm an {host} gesendet: fehlgeschlagen',
    'event.times': { one: '({count} Mal)', other: '({count} Mal)' },

    // ---- keys ----
    'keys.note':
        'Schlüssel werden mit ihrer Bezeichnung angezeigt, nie vollständig. Summen zählen seit dem Start von {product}. Ein Schlüssel ohne Bezeichnung erscheint als „Schlüssel #N“ mit seinem ersten und letzten Zeichen.',
    'keys.empty':
        'Es sind keine Schlüssel bekannt. Sie werden aufgeführt, wenn die Richtlinie aus einer Konfigurationsdatei (CONFIG_FILE) kommt und ein Dienst Schlüssel hat.',
    'keys.neverExpires': 'Läuft nie ab',
    'keys.expired': 'Abgelaufen',
    'keys.expiresSoon': 'Läuft bald ab',
    'keys.valid': 'Gültig',
    'keys.since': 'seit {when}',
    'keys.until': 'bis {when}',

    // ---- invites ----
    'invites.unavailable':
        'Einladungen sind nicht verfügbar: Dafür muss die Richtlinie in einer Konfigurationsdatei (CONFIG_FILE) stehen.',
    'invites.memoryOnly':
        'Einladungen liegen nur im Arbeitsspeicher und gehen verloren, wenn {product} neu startet. STATE_FILE setzen, um sie zu behalten.',
    'invites.noKeys': 'Dieser Dienst hat keine Schlüssel, lässt also jeden zu und braucht keine Einladungen.',
    'invites.placeholder': 'Für wen?',
    'invites.linkWorksFor': 'Link gültig für',
    'invites.accessLasts': 'Zugang dauert',
    'invites.create': 'Einladung erstellen',
    'invites.new.title': 'Einladung für den Dienst „{site}“ erstellen',
    'invites.hint': 'Nach dem Erstellen einer Einladung werden ihr Link und ein QR-Code einmalig angezeigt.',
    'invites.hintPublicUrl':
        'Für einen vollständigen Link mit QR-Code in der Konfigurationsdatei {c}publicUrl{/c} für diesen Dienst setzen.',
    'invites.hours': { one: '{count} Stunde', other: '{count} Stunden' },
    'invites.days': { one: '{count} Tag', other: '{count} Tage' },
    'invites.newLink': 'Neuer Link',
    'invites.newLink.title': 'Neuer Link für die Einladung „{label}“',
    'invites.newLink.warning':
        'Ein neuer Link ersetzt den bisherigen: Der bereits weitergegebene Link und QR-Code funktionieren dann nicht mehr.',
    'invites.newLink.facts':
        'Für „{label}“ beim Dienst „{site}“. Der neue Link kann wie der alte bis {until} zum ersten Mal geöffnet werden. Der Zugang dauert {duration}; Inaktivitäts-Timeout: {idle}.',
    'invites.newLink.confirm': 'Neuen Link erstellen',
    'invites.relinked.title': 'Neuer Link erstellt',
    'invites.error.notPending':
        'Einen neuen Link gibt es nur für eine offene Einladung: nicht geöffnet, nicht abgelaufen und nicht widerrufen.',
    'invites.minutes': { one: '{count} Minute', other: '{count} Minuten' },
    'invites.custom': 'Eigene Angabe…',
    'invites.customHint': 'gilt, wenn „Eigene Angabe“ gewählt ist',
    'invites.customAmount': '{field}: eigene Dauer',
    'invites.customUnit': '{field}: Einheit',
    'invites.unit.minutes': 'Minuten',
    'invites.unit.hours': 'Stunden',
    'invites.unit.days': 'Tage',
    'invites.error.customWhole': '{field}: Die eigene Dauer als ganze Zahl angeben, ohne Nachkommastellen.',
    'invites.error.customRange': '{field}: Eine eigene Dauer muss zwischen {min} und {max} liegen.',
    'invites.error.idleLonger':
        'Das Inaktivitäts-Timeout ({idle}) darf nicht länger sein als die Zugangsdauer ({access}).',
    'invites.idleDefault': 'Standard des Dienstes',
    'invites.idleNone': 'aus (nur die Zugangsdauer beendet den Zugang)',
    'invites.none': 'Keine Einladungen.',
    'invites.badge.pending': 'Offen',
    'invites.badge.active': 'In Gebrauch',
    'invites.badge.ended': 'Beendet',
    'invites.badge.revoked': 'Widerrufen',
    'invites.badge.expired': 'Abgelaufen',
    'invites.pendingUntil': 'offen bis {time}',
    'invites.redeemedActive': 'eingelöst von {ip}, {at}; Zugang endet {ends}',
    'invites.redeemedEnded': 'eingelöst von {ip}, {at}; Zugang vorzeitig beendet (inaktiv oder entfernt)',
    'invites.revokedAt': 'widerrufen: {time}',
    'invites.expiredUnused': 'abgelaufen: {time}, nie verwendet',
    'invites.redeemedExpired': 'eingelöst von {ip}, {at}; abgelaufen: {ends}',
    'invites.revoke': 'Widerrufen',
    'invites.revokeTitle': 'diesen Link ungültig machen',
    'invites.confirmRevoke':
        'Diese Einladung widerrufen? Ihr Link funktioniert dann nicht mehr, und ihre IP wird entfernt, falls sie verwendet wurde.',
    'invites.back': 'Zurück zu den Einladungen',
    'invites.error.method': 'Einladungsanfrage mit der Methode {method}.',
    'invites.error.unavailable':
        'Einladungen setzen die Richtlinie in einer Konfigurationsdatei (CONFIG_FILE) voraus und sind hier nicht verfügbar.',
    'invites.error.body': 'Der Inhalt der Anfrage fehlt oder ist zu groß.',
    'invites.error.token': 'Einladungsanfrage mit fehlendem oder falschem Token.',
    'invites.error.noKeys': 'Einladungen sind nur für Dienste mit Schlüsseln möglich.',
    'invites.error.labelRequired': 'Die Bezeichnung ist erforderlich.',
    'invites.error.labelLong': 'Die Bezeichnung ist länger als {max} Zeichen.',
    'invites.error.labelControl': 'Die Bezeichnung enthält ein Steuerzeichen oder ein unsichtbares Zeichen.',
    'invites.error.times': 'Eine der angebotenen Zeiten wählen.',
    'invites.error.limit':
        'Dienst „{site}“ hat bereits {max} laufende Einladungen (offen oder in Gebrauch); das ist die Obergrenze. Zuerst eine widerrufen.',
    'invites.error.noSuch': 'Diese Einladung gibt es nicht.',
    'invites.error.notLive': 'Diese Einladung läuft nicht mehr, es gibt also nichts zu widerrufen.',
    'invites.created.title': 'Einladung erstellt',
    'invites.created.body':
        'Für „{label}“ beim Dienst „{site}“. Der Link kann bis {until} zum ersten Mal geöffnet werden. Danach funktioniert er nur aus diesem Netz, und zwar für {duration}.',
    'invites.created.once':
        '{b}Dieser Link wird nur einmal angezeigt.{/b} {product} speichert das Token nicht und kann ihn daher nicht erneut anzeigen.',
    'invites.created.qrLabel': 'QR-Code des Einladungslinks',
    'invites.created.qrCaption':
        'Mit dem Gerät des Gasts scannen, um den Link dort zu öffnen. Das erste Netz, das ihn öffnet, erhält den Zugang.',
    'invites.created.qrRefused':
        'Es wird kein QR-Code angezeigt: Der Link ist länger als die {max} Bytes, die {product} in einem unterbringen kann. Stattdessen den Link kopieren.',
    'invites.created.noPublicUrl':
        'Für diesen Dienst ist {c}publicUrl{/c} nicht gesetzt, daher wird nur das Ende des Links angezeigt, ohne QR-Code: an die Adresse des Dienstes anhängen, zum Beispiel {c}https://your.domain{/c} gefolgt vom Text oben.',

    // ---- the Setup page, and what a site's page says of it ----
    'setup.title': 'Proxy-Einrichtung',
    'setup.pointer':
        'Der Text zum Einfügen in den Proxy und die Schaltfläche „Einrichtung prüfen“ für diesen Dienst stehen auf der {a}Seite „Einrichtung“{/a}.',
    'setup.intro':
        'Für jeden Dienst: der Text zum Einfügen in den Reverse-Proxy und eine Schaltfläche „Einrichtung prüfen“, die nachweist, ob der Proxy richtig angebunden ist. Die Snippets enthalten weder Schlüssel noch Code oder Passwort: nur den Namen des Dienstes, die Adresse von {product}, Ports und Timeouts.',
    'setup.once.title': 'Erforderliche globale Einrichtung für den Datenverkehr',
    'setup.global.off':
        'Die Datenverkehrszählung ist aus ({c}TRAFFIC_SYSLOG_PORT{/c} ist nicht gesetzt). Der Proxy braucht daher keine globale Einrichtung, nur den Text der einzelnen Dienste unten.',
    'setup.global.lead':
        'Die Datenverkehrszählung braucht eine Zeile für den gesamten Nginx Proxy Manager, nicht pro Proxy-Host. Ohne sie werden die Proxy-Hosts unten abgelehnt, weil der Formatname unbekannt ist.',
    'setup.global.step.file':
        'Diese Zeile in die Datei {file} eintragen (im Volume {c}/data{/c}; die Datei anlegen, falls sie fehlt):',
    'setup.global.step.restart': 'Nginx Proxy Manager neu starten.',
    'setup.global.working': 'Datenverkehrsmeldungen kommen an. Angenommen seit dem Start von {product}: {accepted}.',
    'setup.global.notSeen': 'Noch nicht gesehen',
    'setup.global.notSeenDetail':
        'Seit dem Start von {product} ist keine Datenverkehrsmeldung angekommen. Bitte prüfen, ob die Zeile unten eingetragen ist und Nginx Proxy Manager neu gestartet wurde, ob jeder Proxy-Host seinen Text von dieser Seite enthält und ob der Proxy {address} über UDP erreicht. Danach einen Dienst über den Proxy öffnen.',
    'setup.global.ignored':
        'Meldungen, die ankamen, aber ignoriert wurden: {ignored}. Ihr Absender ist nicht erlaubt, oder es sind keine Logzeilen von nginx; siehe {a}Datenverkehrszählung auf der Seite Status{/a}.',
    'setup.once.nginx':
        'Reines nginx braucht dieselbe Zeile in seinem {c}http{/c}-Block; der Text „Reines nginx“ jedes Dienstes unten enthält sie.',
    'setup.never': 'Nie',
    'setup.sinceStart': 'seit dem Start von {product}',
    'setup.lookedRight': 'Sah richtig aus',
    'setup.lookedWrong': 'Sah falsch aus',
    'setup.state.proxyOk': 'Proxy fragt an',
    'setup.state.proxyNever': 'Proxy hat nicht angefragt',
    'setup.state.proxyWrong': 'Proxy-Anfrage fehlerhaft',
    'setup.state.traffic': 'Datenverkehr kommt an',
    'setup.state.noTraffic': 'Noch kein Datenverkehr',
    'setup.check': 'Einrichtung prüfen',
    'setup.checkAgain': 'Erneut prüfen',
    'setup.checkFor': 'Einrichtung für Dienst {site} prüfen',
    'setup.checkAgainFor': 'Erneut prüfen für Dienst {site}',
    'setup.checkNote':
        'Weist nach, dass der Reverse-Proxy {product} zu diesem Dienst befragt und sendet, was {product} braucht. Dabei entsteht ein Link, der einmal funktioniert, {minutes} Minuten lang; ihn zu öffnen lässt niemanden zu.',
    'setup.started': 'Prüfung gestartet um {time}.',
    'setup.open':
        'Diesen Link {b}auf einem Telefon mit mobilen Daten und ausgeschaltetem Wi-Fi{/b} öffnen, damit die Anfrage von außerhalb des Heimnetzes kommt:',
    'setup.noPublicUrl':
        'Für diesen Dienst ist {c}publicUrl{/c} nicht gesetzt, daher wird nur das Ende des Links angezeigt: die Adresse des Dienstes davorsetzen, zum Beispiel {c}https://your.domain{/c} gefolgt vom Text oben.',
    'setup.expect':
        'Das Telefon zeigt höchstwahrscheinlich eine Fehlerseite ("403 Forbidden"). Das ist zu erwarten: Der Link lässt niemanden zu, er lässt nur {product} sehen, was der Proxy sendet. Er wird einmal aufgezeichnet, funktioniert bis {time} und liegt nur im Arbeitsspeicher. Danach oben auf dieser Seite „Aktualisieren“ drücken (oder „Live“ einschalten).',
    'setup.badge.pass': 'OK',
    'setup.badge.warn': 'Warnung',
    'setup.badge.fail': 'Problem',
    'setup.badge.info': 'Hinweis',
    'setup.badge.wait': 'Wartet',
    'setup.verdict.pass': 'Alle Prüfungen bestanden: Der Proxy sendet {product}, was es für diesen Dienst braucht.',
    'setup.verdict.warn': {
        one: 'Der Proxy erreicht {product}, mit {count} Warnung: siehe unten.',
        other: 'Der Proxy erreicht {product}, mit {count} Warnungen: siehe unten.',
    },
    'setup.verdict.fail': { one: '{count} Problem gefunden.', other: '{count} Probleme gefunden.' },
    'setup.verdict.alsoWarn': { one: 'Außerdem {count} Warnung.', other: 'Außerdem {count} Warnungen.' },
    'setup.verdict.below': 'Bei jedem steht unten, was zu ändern ist.',
    'setup.paste': 'Zum Einfügen in den Proxy',
    'setup.upstreamExplicit':
        'Die Adresse von {product} in diesen Snippets, {address}, stammt aus {c}PROXY_UPSTREAM{/c}.',
    'setup.upstream.lead':
        'Diese Snippets erreichen {product} unter {address}. {product} kann nicht wissen, wie der Proxy es erreicht, daher bitte prüfen:',
    'setup.upstream.host':
        '{host} ist der Name des Containers von {product} im Docker-Netzwerk, das er sich mit dem Proxy teilt ({hostname} in der Beispiel-Compose-Datei).',
    'setup.upstream.port': '{port} ist {c}PORT{/c}.',
    'setup.upstream.change':
        'Falls der Proxy es unter einem anderen Namen oder einer anderen Adresse erreicht, im eingefügten Text ändern oder {c}PROXY_UPSTREAM{/c} setzen (zum Beispiel {example}); dann verwenden diese Snippets den Wert.',
    'setup.headerMode':
        'Dieses {product} bezieht seine Richtlinie aus Anfrage-Headern, daher braucht der Proxy im selben Block {c}location = /__auth{/c} auch seine Zeilen {c}proxy_set_header x-nipw-...{/c}. Sie enthalten die Schlüssel und werden deshalb hier nie angezeigt.',
    'setup.npm.intro':
        'Den Proxy-Host bearbeiten, den Tab {b}Advanced{/b} öffnen und dies in „Custom Nginx Configuration“ einfügen:',
    'setup.npm.alsoOnce':
        'Außerdem ist die eine Zeile für den gesamten Nginx Proxy Manager nötig, {a}oben auf dieser Seite{/a}.',
    'setup.nginx.summary': 'Reines nginx',
    'setup.nginx.intro':
        'Für nginx ohne Nginx Proxy Manager. Benötigt das Modul {c}auth_request{/c} (mit {c}nginx -V{/c} prüfen). Die Kommentare sagen, in welchen Block jeder Teil gehört.',
    'setup.caddy.summary': 'Caddy (ungetestet)',
    'setup.caddy.intro':
        'Aus dem Beispiel des ursprünglichen Projekts übernommen und mit dieser Version noch nicht getestet.',
    'setup.caddy.traffic':
        'Die Datenverkehrszählung liest nur das Zugriffslog von nginx, daher gibt es hier nichts dafür.',
    'setup.tooMany':
        'Es warten bereits {max} Prüfungen; das ist die Obergrenze. Warten, bis eine endet (nach {minutes} Minuten), und erneut versuchen.',

    // ---- what the setup checker found ----
    'probe.reached.title': 'Die Anfrage hat {product} erreicht',
    'probe.reached.detail': 'Um {time}; Client: {browser}.',
    'probe.browser.on': '{browser} unter {system}',
    'probe.browser.unknown': 'unbekannt (kein User-Agent)',
    'probe.browser.other': 'anderer Client',
    'probe.waiting.title': 'Warten auf das Öffnen des Links',
    'probe.waiting.detail': 'Noch ist nichts angekommen. Der Link funktioniert bis {time}.',
    'probe.expired.title': 'Keine Anfrage mit dem Link hat {product} erreicht',
    'probe.expired.detail':
        'Der Link wurde nicht rechtzeitig geöffnet, oder der Proxy hat {product} nie danach gefragt. Prüfen, ob das Snippet auf dem Proxy-Host gespeichert ist, der diesen Dienst ausliefert, ob der Host eingeschaltet ist und ob die Adresse hinter proxy_pass eine ist, unter der der Proxy {product} erreicht (sonst steht in seinem Fehlerlog "host not found" oder "connect() failed"). Dann die Prüfung erneut starten.',
    'probe.uri.ok.title': 'X-Original-URI ist angekommen',
    'probe.uri.ok.detail':
        '{product} hat die Adresse gesehen, die der Besucher angefragt hat; dort sucht es nach einem Schlüssel.',
    'probe.uri.missing.title': 'Kein X-Original-URI',
    'probe.uri.missing.detail': 'Eine Anfrage für diesen Dienst hat {product} um {time} ohne X-Original-URI erreicht.',
    'probe.uri.fix':
        '"proxy_set_header X-Original-URI $request_uri;" im Block "location = /__auth" ergänzen. Ohne diese Zeile sieht {product} die vom Besucher angefragte Adresse nicht, also weder diesen Link noch irgendeinen Schlüssel.',
    'probe.other.title': 'Der Proxy fragt {product} durchaus zu diesem Dienst',
    'probe.other.detail': {
        one: 'Seit Beginn der Prüfung hat {count} Anfrage für diesen Dienst {product} erreicht, keine mit dem Link. Falls der Link geöffnet wurde, enthält X-Original-URI nicht die ganze Adresse: Es muss $request_uri sein (nicht $uri, das alles nach dem "?" weglässt).',
        other: 'Seit Beginn der Prüfung haben {count} Anfragen für diesen Dienst {product} erreicht, keine mit dem Link. Falls der Link geöffnet wurde, enthält X-Original-URI nicht die ganze Adresse: Es muss $request_uri sein (nicht $uri, das alles nach dem "?" weglässt).',
    },
    'probe.site.ok.title': 'Der Proxy hat nach diesem Dienst gefragt',
    'probe.site.other.title': 'Der Proxy hat nach einem anderen Dienst gefragt',
    'probe.site.other.impossible':
        'Die Anfrage hat {product} als {asked} erreicht, was kein möglicher Dienstname ist (nur Buchstaben und Ziffern); dies ist aber der Dienst {site}.',
    'probe.site.other.known':
        'Die Anfrage hat {product} als {asked} erreicht, was der Dienst {other} ist; dies ist aber der Dienst {site}.',
    'probe.site.other.unknown':
        'Die Anfrage hat {product} als {asked} erreicht, was kein Dienst ist, den {product} kennt; dies ist aber der Dienst {site}.',
    'probe.site.other.fix':
        'Das Ende der proxy_pass-Zeile in {fix} ändern. So wie es ist, teilt dieser Proxy-Host Schlüssel und Whitelist des anderen Dienstes oder wird abgelehnt.',
    'probe.forwarded.missing.title': 'Kein X-Forwarded-For',
    'probe.forwarded.missing.detail':
        'Der Proxy hat nicht gesagt, wer der Besucher ist, daher lehnt {product} jede Anfrage ab. "proxy_set_header X-Forwarded-For $realip_remote_addr;" im Block "location = /__auth" ergänzen.',
    'probe.forwarded.many.title': {
        one: 'X-Forwarded-For enthielt {count} Adresse',
        other: 'X-Forwarded-For enthielt {count} Adressen',
    },
    'probe.forwarded.many.detail':
        'Der Wert war "{shown}". {product} braucht genau eine Adresse und lehnt eine Liste ab. "proxy_set_header X-Forwarded-For $realip_remote_addr;" verwenden, nicht $proxy_add_x_forwarded_for, das an das anhängt, was der Besucher gesendet hat.',
    'probe.forwarded.invalid.title': 'X-Forwarded-For war keine IP-Adresse',
    'probe.forwarded.invalid.detail':
        'Der Wert war "{shown}". "proxy_set_header X-Forwarded-For $realip_remote_addr;" verwenden.',
    'probe.forwarded.one.title': 'X-Forwarded-For war genau eine gültige Adresse',
    'probe.address.proxy.title': 'Die Adresse war der Proxy selbst, kein Besucher',
    'probe.address.proxy.detail':
        'X-Forwarded-For war {ip}, die eigene Adresse des Proxys: "proxy_set_header X-Forwarded-For $realip_remote_addr;" verwenden. Steht das dort bereits, wurde der Link auf dem Rechner geöffnet, auf dem der Proxy läuft: stattdessen auf einem Telefon mit mobilen Daten öffnen.',
    'probe.address.private.title': 'Die Adresse war eine private',
    'probe.address.private.detail':
        'X-Forwarded-For war {ip}, also keine Adresse im Internet. Wurde der Link aus dem Heimnetz geöffnet, die Prüfung von einem Telefon mit mobilen Daten (Wi-Fi aus) wiederholen. Wurde er von außen geöffnet, verbirgt etwas vor dem Proxy (ein Router, der Adressen umschreibt, die Portweiterleitung von Docker, ein weiterer Proxy oder ein CDN) die Besucher: Sie würden sich alle diese eine Adresse teilen, und eine einzige Anmeldung würde alle zulassen. Zuerst dafür sorgen, dass der Proxy die echte Adresse sieht (nginx: das Modul real_ip).',
    'probe.address.public.title': 'Die Adresse war eine öffentliche',
    'probe.address.public.detail': '{ip}. Das sollte die Adresse des Telefons sein, nicht die des eigenen Anschlusses.',
    'probe.address.countryUnknown': 'Land unbekannt',
    'probe.realip.title': 'real_ip ändert die Adresse des Besuchers',
    'probe.realip.detail':
        'Die Verbindung kam von {peer}, und die real_ip-Einstellungen von nginx machen daraus {claimed}, eine Adresse aus einem Header der Anfrage. {product} lässt nach der Adresse der Verbindung ein, also kann niemand mit diesem Header seine Adresse wählen. Steht der Proxy hinter einem CDN, kommen alle Besucher vom CDN und teilen sich dessen Adressen: real_ip nur für dieses CDN einrichten, wie es „Behind a CDN“ in der Dokumentation zur Proxy-Einrichtung beschreibt. Sonst ist nichts zu ändern.',
    'probe.headers.needed.title': 'Richtlinien-Header sind angekommen',
    'probe.headers.needed.detail': {
        one: '{count} x-nipw-*-Header kam mit der Anfrage, wie dieser Modus es braucht. {product} kann von hier aus nicht erkennen, ob der Proxy oder der Besucher ihn gesetzt hat.',
        other: '{count} x-nipw-*-Header kamen mit der Anfrage, wie dieser Modus es braucht. {product} kann von hier aus nicht erkennen, ob der Proxy oder der Besucher sie gesetzt hat.',
    },
    'probe.headers.missing.title': 'Keine Richtlinien-Header angekommen',
    'probe.headers.missing.detail':
        '{product} bezieht die Richtlinie hier aus x-nipw-*-Headern, und mit der Anfrage kam keiner, daher wird sie abgelehnt. Die proxy_set_header-Zeilen dafür im Block "location = /__auth" ergänzen.',
    'probe.headers.none.title': 'Keine x-nipw-*-Header angekommen',
    'probe.headers.none.detail': 'Die Richtlinie kommt aus der Konfigurationsdatei, es werden also keine gebraucht.',
    'probe.headers.extra.title': 'x-nipw-*-Header sind angekommen',
    'probe.headers.extra.detail': {
        one: '{count} x-nipw-*-Header kam mit der Anfrage. Die Richtlinie kommt aus der Konfigurationsdatei, er ändert also nichts und kann aus dem Proxy entfernt werden; setzt der Proxy ihn nicht, dann hat der Besucher ihn gesetzt, und der Proxy hat ihn durchgereicht. Hier ist das harmlos; mit LEGACY_HEADERS könnte ein Besucher so seine eigene Richtlinie schreiben.',
        other: '{count} x-nipw-*-Header kamen mit der Anfrage. Die Richtlinie kommt aus der Konfigurationsdatei, sie ändern also nichts und können aus dem Proxy entfernt werden; setzt der Proxy sie nicht, dann hat der Besucher sie gesetzt, und der Proxy hat sie durchgereicht. Hier ist das harmlos; mit LEGACY_HEADERS könnte ein Besucher so seine eigene Richtlinie schreiben.',
    },
    'probe.answer.title': '{product} hat mit {status} geantwortet',
    'probe.answer.allowed':
        'Die Adresse war bereits zugelassen (oder der Dienst lässt sie ohne Schlüssel zu), daher hat das Telefon den Dienst gesehen. Die Prüfung selbst lässt niemanden zu.',
    'probe.answer.refused':
        'Das Telefon hat eine Fehlerseite gesehen, und das ist richtig: Die Prüfung lässt niemanden zu, und ein Besucher ohne Schlüssel wird abgelehnt.',
    'problem.noForwarded': 'kein X-Forwarded-For',
    'problem.proxyOwn': 'X-Forwarded-For war die eigene Adresse des Proxys',
    'problem.noUri': 'kein X-Original-URI',

    // ---- status ----
    'status.intro':
        'Wie diese Instanz eingerichtet ist und ob ihre Teile funktionieren. Nichts auf dieser Seite ist geheim: Schlüssel, Geheimnisse für Einmalcodes, Passwörter, Tokens und der private Teil von Alarmadressen werden nie angezeigt.',
    'status.version': 'Version',
    'status.commit': 'Gebaut aus Commit',
    'status.commitUnknown':
        '(nicht gesetzt: {product} läuft aus dem Quellcode, oder das Image wurde ohne {variable} gebaut)',
    'status.started': 'Gestartet',
    'status.up': '(läuft seit {time})',
    'status.checklist': 'Sicherheits-Checkliste',
    'status.badge.ok': 'OK',
    'status.badge.warn': 'Prüfen',
    'status.badge.info': 'Hinweis',
    'status.geoip': 'GeoIP-Datenbank',
    'status.policy': 'Richtlinie',
    'status.policy.source': 'Quelle der Richtlinie: {source}',
    'status.policy.file': 'Konfigurationsdatei {path}',
    'status.policy.secret': 'Anfrage-Header mit geheimem Präfix (HEADER_SECRET)',
    'status.policy.legacy': 'einfache Anfrage-Header {c}x-nipw-*{/c} (LEGACY_HEADERS)',
    'status.policy.legacyWarning':
        'LEGACY_HEADERS ist an: Besucher können x-nipw-*-Header selbst senden, sofern der Proxy nicht jeden einzelnen entfernt. Auf CONFIG_FILE oder HEADER_SECRET umstellen.',
    'status.policy.perRequest':
        'Die Richtlinie jedes Dienstes kommt mit jeder Anfrage mit, daher lassen sich die Dienste und ihre Regeln hier nicht auflisten.',
    'status.policy.secretsNote':
        'Schlüssel und Geheimnisse für Einmalcodes werden nie angezeigt, weder hier noch anderswo.',
    'status.site.totp': 'Einmalcodes',
    'status.site.countries': 'Länder',
    'status.site.alwaysLetIn': 'Immer zugelassen',
    'status.site.endsAfterIdle': 'Endet nach Inaktivität',
    'status.site.liveInvites': 'Laufende Einladungen',
    'status.countries.any': 'alle',
    'status.countries.allowed': 'erlaubt: {list}',
    'status.countries.denied': 'abgelehnt: {list}',
    'status.keys.noneNote': '(wer die anderen Regeln erfüllt, wird zugelassen)',
    'status.keys.line': '{keys}: {details}',
    'status.keys.count': { one: '{count} Schlüssel', other: '{count} Schlüssel' },
    'status.keys.labelled': { one: '{count} mit Bezeichnung', other: '{count} mit Bezeichnung' },
    'status.keys.unlabelled': { one: '{count} ohne Bezeichnung', other: '{count} ohne Bezeichnung' },
    'status.keys.expiringSoon': {
        one: '{count} läuft binnen 7 Tagen ab',
        other: '{count} laufen binnen 7 Tagen ab',
    },
    'status.keys.expired': { one: '{count} abgelaufen', other: '{count} abgelaufen' },
    'status.state': 'Zustandsdatei',
    'status.state.off':
        'Aus: Whitelists und Einladungen liegen nur im Arbeitsspeicher und gehen verloren, wenn {product} neu startet (STATE_FILE ist nicht gesetzt).',
    'status.state.path': 'Pfad',
    'status.state.lastWrite': 'Letzter erfolgreicher Schreibvorgang',
    'status.state.size': 'Größe',
    'status.state.entries': 'Whitelist-Einträge',
    'status.state.failing':
        'Der letzte Schreibvorgang ist fehlgeschlagen; {product} versucht es jede Sekunde erneut. Im Log steht der Grund.',
    'site.chartsNote.kept': 'Diagramme werden in der Zustandsdatei gespeichert und überstehen einen Neustart.',
    'visitor.eventsNote.kept': 'Ereignisse werden 90 Tage lang in der Zustandsdatei aufbewahrt.',
    'activity.note.kept':
        'Sicherheitsereignisse, die neuesten zuerst. Angezeigt werden höchstens 500; die Zustandsdatei bewahrt sie 90 Tage lang auf.',
    'activity.empty.kept': 'Bisher ist nichts passiert.',
    'keys.note.kept':
        'Schlüssel werden mit ihrer Bezeichnung angezeigt, nie vollständig. Summen zählen seit Beginn des Datenverkehrsverlaufs. Ein Schlüssel ohne Bezeichnung erscheint als „Schlüssel #N“ mit seinem ersten und letzten Zeichen.',
    'event.trafficReset': 'Der Datenverkehrsverlauf und die Summen wurden über die Admin-Seiten gelöscht',
    'status.state.memory': 'im Arbeitsspeicher',
    'status.state.schema': 'Schemaversion',
    'status.state.lastFlush': 'Letzte Speicherung des Datenverkehrs',
    'status.state.rows': 'Zeilen je Tabelle',
    'status.state.oldest': 'Älteste Datenverkehrsdaten',
    'status.state.preferences': 'Gemerkte Auswahl',
    'status.state.preferences.browser': 'von jedem Browser gespeichert (STATE_FILE ist nicht gesetzt)',
    'status.state.preferences.unset': 'nicht gewählt',
    'status.state.preferences.follows': 'nicht gewählt (folgt dem Browser)',
    'status.state.preferences.theme': 'Design: {name}',
    'status.state.preferences.language': 'Sprache: {name}',
    'status.state.preferences.live': 'Live: {state}',
    'status.reset.button': 'Datenverkehrsdaten zurücksetzen',
    'status.reset.note':
        'Löscht nach einer Rückfrage den Datenverkehrsverlauf und die Summen. Wer zugelassen ist und die Einladungen bleiben erhalten.',
    'status.reset.title': 'Datenverkehrsdaten zurücksetzen?',
    'status.reset.warning':
        'Dies löscht den gesamten Datenverkehrsverlauf und alle Summen. Wer zugelassen ist und die Einladungen bleiben erhalten.',
    'status.reset.confirm': 'Datenverkehrsdaten löschen',
    'status.reset.cancel': 'Abbrechen',
    'status.reset.done': 'Der Datenverkehrsverlauf und die Summen wurden gelöscht.',
    'status.alerts': 'Alarme',
    'status.offUnset': 'Aus ({variable} ist nicht gesetzt).',
    'status.stateLabel': 'Zustand',
    'status.alerts.destination': 'Ziel',
    'status.alerts.secretRest': '(der Rest der Adresse ist geheim und wird nicht angezeigt)',
    'status.alerts.lastDelivery': 'Letzte Zustellung',
    'status.alerts.lastTest': 'Letzter Test',
    'status.alerts.nothing': 'noch nichts gesendet',
    'status.alerts.delivered': 'Zugestellt',
    'status.alerts.failed': 'Fehlgeschlagen',
    'status.alerts.send': 'Testalarm senden',
    'status.alerts.sendTo': 'Testalarm an das Ziel {name} senden',
    'status.alerts.limited':
        'Es wurde kein Test gesendet: Vor weniger als {seconds} Sekunden ging einer an {host}. Kurz warten und die Schaltfläche erneut drücken.',
    'status.alerts.testOk': 'Testalarm an {host} gesendet: OK. Er sollte inzwischen angekommen sein.',
    'status.alerts.testFailed': 'Testalarm an {host} gesendet: fehlgeschlagen.',
    'status.alerts.note':
        'Ein Test ist eine echte, als Test markierte Benachrichtigung und wird wie jeder andere Alarm gesendet; diese Seite wartet bis zu 5 Sekunden auf die Antwort. Höchstens ein Test pro Ziel alle {seconds} Sekunden.',
    'status.traffic': 'Datenverkehrszählung',
    'status.traffic.udp': 'Lauscht auf (UDP)',
    'status.traffic.upload': 'Upload-Zählung',
    'status.traffic.uploadOff': '(TRAFFIC_UPLOAD ist nicht gesetzt)',
    'status.traffic.accepted': 'Angenommene Pakete',
    'status.traffic.ignored': 'Ignorierte Pakete',
    'status.traffic.note':
        'Gezählt seit dem Start von {product}. Ein Paket wird ignoriert, wenn sein Absender nicht erlaubt ist oder es keine Logzeile von nginx ist.',
    'status.admin': 'Admin-Seiten',
    'status.admin.listening': 'Lauscht auf',
    'status.admin.bind': '{host}, Port {port}',
    'status.admin.allInterfaces': 'alle Schnittstellen',
    'status.admin.theme': 'Standarddesign',
    'status.admin.language': 'Standardsprache',
    'status.check.password.title': 'Länge des Admin-Passworts',
    'status.check.password.ok': 'Das Admin-Passwort hat mindestens {min} Zeichen.',
    'status.check.password.short': 'Das Admin-Passwort ist kürzer als {min} Zeichen.',
    'status.check.bind.title': 'Admin-Seiten auf einer Loopback- oder privaten Adresse',
    'status.check.bind.unknown': 'Die Adresse, auf der die Admin-Seiten lauschen, ist nicht bekannt.',
    'status.check.bind.wildcard':
        'Die Admin-Seiten lauschen auf allen Netzwerkschnittstellen (0.0.0.0), Port {port}: Wer diesen Port erreicht, bekommt die Passwortabfrage, und das Passwort wird unverschlüsselt gesendet, sofern kein Proxy TLS ergänzt. In einem Container ist das üblich und in Ordnung, solange der Port nicht veröffentlicht ist oder nur auf einer Loopback- oder privaten Adresse veröffentlicht ist (zum Beispiel "127.0.0.1:{port}:{port}"). Außerhalb eines Containers ADMIN_HOST auf 127.0.0.1 oder eine private Adresse setzen.',
    'status.check.bind.private': 'Sie lauschen auf {host}, einer Loopback- oder privaten Adresse.',
    'status.check.bind.public':
        'Sie lauschen auf {host}, einer öffentlichen Adresse: Die Passwortabfrage ist aus dem Internet erreichbar. ADMIN_HOST auf 127.0.0.1 oder eine private Adresse setzen.',
    'status.check.bind.localhost': 'Sie lauschen auf localhost.',
    'status.check.bind.name':
        'Sie lauschen auf dem Namen „{host}“; {product} kann nicht erkennen, ob das eine private Adresse ist.',
    'status.check.policy.title': 'Richtlinie kommt nicht aus Legacy-Headern',
    'status.check.policy.file':
        'Die Richtlinie kommt aus einer Konfigurationsdatei, auf die Besucher keinen Einfluss haben.',
    'status.check.policy.secret':
        'Die Richtlinie kommt aus Anfrage-Headern mit geheimem Präfix, das Besucher nicht erraten können.',
    'status.check.policy.unknown': 'Die Quelle der Richtlinie ist nicht bekannt.',
    'status.check.state.title': 'Zustandsdatei hat die Rechte 0600',
    'status.check.state.none': 'Es wird keine Zustandsdatei verwendet (STATE_FILE ist nicht gesetzt).',
    'status.check.state.unreadable': 'Die Zustandsdatei konnte nicht untersucht werden.',
    'status.check.state.ok':
        'Nur der Benutzer, unter dem {product} läuft, kann die Datei lesen; sie führt Besucheradressen auf.',
    'status.check.state.wrong':
        'Die Datei hat die Rechte {mode}. Sie führt Besucheradressen auf und sollte daher nur für den Benutzer von {product} lesbar sein (0600). {product} setzt das beim nächsten Schreiben.',
    'status.check.alerts.title': 'HTTPS für Alarmziele',
    'status.check.alerts.off': 'Alarme sind aus.',
    'status.check.alerts.ok': 'Jedes Alarmziel wird über HTTPS erreicht.',
    'status.check.alerts.plain': {
        one: '{hosts} wird über einfaches http erreicht, was {product} nur für private Adressen und lokale Namen akzeptiert. Besucheradressen und Bezeichnungen werden unverschlüsselt gesendet; der Datenverkehr sollte also im eigenen Netz bleiben.',
        other: '{hosts} werden über einfaches http erreicht, was {product} nur für private Adressen und lokale Namen akzeptiert. Besucheradressen und Bezeichnungen werden unverschlüsselt gesendet; der Datenverkehr sollte also im eigenen Netz bleiben.',
    },
    'status.check.lockout.title': 'Sperre nach falschen Versuchen',
    'status.check.lockout.detail':
        '{limit} falsche Schlüssel, Codes oder Einladungslinks von einer Adresse innerhalb von {minutes} Minuten sperren sie für den Rest dieser {minutes} Minuten für die Anmeldung; bei IPv6 wird ein ganzes /56 oder /48 gesperrt, sobald mehrere seiner Adressen gesperrt sind. Viele falsche Versuche bei einem Dienst von vielen Adressen führen dazu, dass er nur noch alle paar Sekunden einen Anmeldeversuch prüft. Nach {limit} falschen Admin-Passwörtern wird jedes weitere falsche verzögert beantwortet; das richtige Passwort funktioniert immer. Diese Zahlen sind fest.',
    'unsaved.title': 'Nicht gespeichert',
    'unsaved.body':
        'Die Änderung ist wirksam, konnte aber nicht in der Zustandsdatei gespeichert werden; ein Neustart von {product} würde sie rückgängig machen. Im Log steht der Grund. Sobald die Seite Status nicht mehr meldet, dass der letzte Schreibvorgang fehlgeschlagen ist, führen Sie sie erneut aus.',
    'unsaved.continue': 'Weiter',
    'unsaved.relink':
        'Der neue Link funktioniert jetzt, konnte aber nicht in der Zustandsdatei gespeichert werden: Nach einem Neustart von {product} würde der alte Link wieder funktionieren und dieser nicht. Im Log steht der Grund.',
};
