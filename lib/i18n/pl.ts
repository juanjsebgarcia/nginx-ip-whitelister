import type { Messages } from './en-GB.ts';

// Polish (pl).
//
// Glossary:
//   service   -> usługa
//   visitor   -> odwiedzający
//   guest     -> gość
//   key       -> klucz
//   invite    -> zaproszenie
//   let in / whitelist -> wpuścić, wpuszczony / biała lista
//   idle      -> bezczynność, bezczynny; "bez aktywności" where it may be a site or a visitor
//   lockout   -> blokada
//   live      -> „Na żywo” (the switch); a live invite is "ważne"
//   proxy     -> proxy; reverse proxy -> odwrotne proxy; proxy host -> host proxy
//   label     -> etykieta
//   policy    -> zasady
//   rules     -> reguły
//   request   -> żądanie
//   snippet   -> fragment
//   traffic accounting -> zliczanie ruchu
//   log in / sign in -> zalogować się, logowanie
//   kick      -> wyrzucić (the visitor has to log in again)
//   revoke    -> unieważnić
//   redeem (an invite) -> otworzyć
//   pending / in use / ended / expired / revoked -> oczekuje / w użyciu / zakończone / wygasło / unieważnione
//   down / up (data to / from the visitors) -> wysłane / odebrane
//   alert     -> alert; destination -> cel
//   admin pages -> panel administratora
//   config file -> plik konfiguracyjny; state file -> plik stanu

// The forms after 1, after 2 to 4, after 5 and more, and after a fraction.
const plural = (one: string, few: string, many: string, other: string) => ({ one, few, many, other });

export const pl: Messages = {
    // ---- the frame of every page ----
    'nav.label': 'Menu główne',
    'nav.overview': 'Przegląd',
    'nav.sites': 'Usługi',
    'nav.keys': 'Klucze',
    'nav.invites': 'Zaproszenia',
    'nav.setup': 'Konfiguracja',
    'nav.activity': 'Zdarzenia',
    'nav.status': 'Status',
    'frame.skip': 'Przejdź do treści',
    'theme.label': 'Motyw',
    'theme.current': 'Motyw: {name}',
    'theme.auto': 'Automatyczny (jak w urządzeniu)',
    'theme.light': 'Jasny',
    'theme.dark': 'Ciemny',
    'theme.contrast': 'Wysoki kontrast',
    'theme.rain': 'Cyfrowy deszcz',
    'theme.hackerman': 'Hackerman',
    'theme.router': 'Router, 2004',
    'theme.console': 'Szara konsola',
    'theme.teletext': 'Telegazeta',
    'language.label': 'Język',
    'language.current': 'Język: {name}',
    'language.current.auto': 'Język: Automatyczny ({name})',
    'language.auto': 'Automatyczny',
    'lock.attention': {
        one: 'Lista kontrolna bezpieczeństwa: {count} pozycja wymaga uwagi',
        few: 'Lista kontrolna bezpieczeństwa: {count} pozycje wymagają uwagi',
        many: 'Lista kontrolna bezpieczeństwa: {count} pozycji wymaga uwagi',
        other: 'Lista kontrolna bezpieczeństwa: {count} pozycji wymaga uwagi',
    },
    'lock.ok': 'Lista kontrolna bezpieczeństwa: brak znanych problemów',
    'toolbar.label': 'Odświeżanie',
    'toolbar.updated': 'Zaktualizowano o {time}',
    'toolbar.refresh': 'Odśwież',
    'toolbar.live': 'Na żywo',
    'toolbar.noNew': 'Nic nowego od załadowania tej strony',
    'toolbar.new': 'Nowa aktywność: strona została właśnie zaktualizowana',
    'toolbar.newClick': 'Nowa aktywność od załadowania tej strony: kliknij, aby odświeżyć',

    // ---- words used in many places ----
    'common.unknown': 'nie wiadomo',
    'common.none': 'brak',
    'common.on': 'wł.',
    'common.off': 'wył.',
    'common.idleTimeout': 'Limit bezczynności',
    'common.copy': 'Kopiuj',
    'common.siteNamed': 'Usługa {name}',
    'common.siteQuoted': 'Usługa „{name}”',
    'col.site': 'Usługa',
    'col.visitor': 'Odwiedzający',
    'col.keys': 'Klucze',
    'col.key': 'Klucz',
    'col.ip': 'IP',
    'col.who': 'Kto',
    'col.country': 'Kraj',
    'col.signedIn': 'Zalogowano',
    'col.timeLeft': 'Pozostało',
    'col.idleLeft': 'Do limitu bezczynności',
    'col.lastSeen': 'Ostatnie żądanie',
    'col.requests': 'Żądania',
    'col.data': 'Dane',
    'col.actions': 'Akcje',
    'col.activeIps': 'Aktywne IP',
    'col.colour': 'Kolor',
    'col.expiry': 'Ważność',
    'col.lastUsed': 'Ostatnie użycie',
    'col.label': 'Etykieta',
    'col.status': 'Status',
    'col.created': 'Utworzono',
    'col.lastProxyRequest': 'Ostatnie żądanie z proxy',
    'col.lastTraffic': 'Ostatni komunikat o ruchu z proxy',
    'data.down': 'wysłane',
    'data.up': 'odebrane',

    // ---- times ----
    'time.justNow': 'przed chwilą',
    'time.ago': '{time} temu',
    'time.under1s': 'poniżej 1 s',
    'time.expired': 'wygasło',
    'time.none': '0 sekund',

    // ---- labels the pages make up for keys and invites ----
    'label.hidden': '(ukryta)',
    'label.none': '(bez etykiety)',
    'label.keyN': 'klucz #{n}',
    'label.invite': '{label} (zaproszenie)',
    'label.inviteHint': '(zaproszenie)',

    // ---- what the script says ----
    'js.confirm': 'Na pewno?',
    'js.copied': 'Skopiowano',
    'js.copyManual': 'Naciśnij Ctrl+C lub przytrzymaj, aby skopiować',
    'js.imIn': 'Jestem w środku.',
    'js.power': 'Zasilanie',

    // ---- charts ----
    'chart.requests24h': 'Żądania, ostatnie 24 godziny',
    'chart.data24h': 'Dane, ostatnie 24 godziny',
    'chart.dataDown24h': 'Dane wysłane, ostatnie 24 godziny',
    'chart.dataUp24h': 'Dane odebrane, ostatnie 24 godziny',
    'chart.summary': 'Ostatnie 24 godziny: łącznie {total}; najbardziej obciążony kwadrans: {peak}',
    'chart.requests': plural('{count} żądanie', '{count} żądania', '{count} żądań', '{count} żądania'),
    'chart.sent': '{amount} wysłano do odwiedzających',
    'chart.received': '{amount} odebrano od odwiedzających',

    // ---- overview ----
    'overview.empty':
        'Żadna usługa nie była jeszcze używana. Usługi pojawią się tutaj, gdy tylko do którejś trafi odwiedzający.',
    'overview.lead': '{visitors} do {sites}.',
    'overview.lead.visitors': plural(
        '{count} odwiedzający jest wpuszczony',
        '{count} odwiedzających jest wpuszczonych',
        '{count} odwiedzających jest wpuszczonych',
        '{count} odwiedzającego jest wpuszczone',
    ),
    // after "do": the genitive
    'overview.lead.sites': plural('{count} usługi', '{count} usług', '{count} usług', '{count} usługi'),
    'stat.visitorsNow': 'Odwiedzający teraz',
    'stat.dataToday': 'Dane dzisiaj',
    'stat.requestsToday': 'Żądania dzisiaj',
    'stat.pendingInvites': 'Oczekujące zaproszenia',
    'stat.latestLogin': 'Ostatnie logowanie',
    'stat.notAvailable': 'niedostępne',
    'stat.noneYet': 'jeszcze brak',

    // ---- the network map ----
    'map.title': 'Mapa sieci',
    'map.empty':
        'Nikt nie jest teraz wpuszczony. Gdy ktoś się zaloguje, pojawi się tutaj z linią do każdej usługi, do której ma dostęp.',
    'map.head.through': 'wpuszczeni przez {product} · teraz: {total}',
    'map.head.via': 'przez {product}',
    'map.noVisitors': 'brak odwiedzających',
    'map.visitors': plural(
        '{count} odwiedzający',
        '{count} odwiedzających',
        '{count} odwiedzających',
        '{count} odwiedzającego',
    ),
    'map.idle': 'bez aktywności',
    'map.idleFor': 'bez aktywności od {time}',
    'map.ending': 'kończy się',
    'map.left': 'pozostało {time}',
    'map.seen': 'ostatnie żądanie {when}',
    'map.state.ending': 'Wkrótce koniec',
    'map.state.idle': 'Bezczynność',
    'map.state.active': 'Aktywny',
    'map.group.idle': plural('{count} bezczynny', '{count} bezczynnych', '{count} bezczynnych', '{count} bezczynnego'),
    'map.group.more': plural('jeszcze {count}', 'jeszcze {count}', 'jeszcze {count}', 'jeszcze {count}'),
    'map.group.show': 'pokaż',
    'map.group.seeSites': 'zobacz Usługi',
    'map.group.idleVisitors': plural(
        '{count} bezczynny odwiedzający',
        '{count} bezczynnych odwiedzających',
        '{count} bezczynnych odwiedzających',
        '{count} bezczynnego odwiedzającego',
    ),
    'map.group.moreVisitors': plural(
        'jeszcze {count} odwiedzający',
        'jeszcze {count} odwiedzających',
        'jeszcze {count} odwiedzających',
        'jeszcze {count} odwiedzającego',
    ),
    'map.group.idleTitle': plural(
        '{count} bezczynny odwiedzający: pokaż go na mapie',
        '{count} bezczynnych odwiedzających: pokaż ich na mapie',
        '{count} bezczynnych odwiedzających: pokaż ich na mapie',
        '{count} bezczynnego odwiedzającego: pokaż ich na mapie',
    ),
    'map.group.moreTitle': plural(
        'Jeszcze {count} odwiedzający, wymieniony na stronach usług',
        'Jeszcze {count} odwiedzających, wymienionych na stronach usług',
        'Jeszcze {count} odwiedzających, wymienionych na stronach usług',
        'Jeszcze {count} odwiedzającego, wymienionych na stronach usług',
    ),
    'map.group.notDrawn': 'Poza mapą',
    'map.group.selectHint': 'Wybierz, aby pokazać ich na mapie.',
    'map.group.fullHint': 'Mapa jest pełna; są wymienieni na stronach swoich usług.',
    'map.siteTitle': 'Usługa {name}, {line}',
    'map.visitorTitle': '{label}, {ip}, dostęp do: {sites}, {line}',
    'map.card.lately': 'Ostatnio',
    'map.card.down': 'Wysłane',
    'map.card.up': 'Odebrane',
    'map.card.seenFrom': 'Urządzenia',
    'map.card.toVisitors': 'Do odwiedzających',
    'map.card.fromVisitors': 'Od odwiedzających',
    'map.card.quiet': 'Cisza',
    'map.card.nobody': 'Nikt nie jest teraz wpuszczony do tej usługi.',
    'map.card.andMore': plural('i jeszcze {count}', 'i jeszcze {count}', 'i jeszcze {count}', 'i jeszcze {count}'),
    'device.tv': 'telewizor',
    'device.phone': 'telefon',
    'device.tablet': 'tablet',
    'device.computer': 'komputer',
    'device.app': 'aplikacja',
    'map.legend': 'Każda linia to jeden odwiedzający wpuszczony do jednej usługi.',
    'map.legend.traffic':
        'Szersza linia przenosi więcej danych, kropki płyną w stronę, w którą idzie większość z nich, a linia przerywana oznacza bezczynność.',
    'map.legend.fold': '{a}Zwiń bezczynnych odwiedzających{/a}.',
    'map.legend.hiddenSites': plural(
        'Jeszcze {count} usługa nie zmieściła się na mapie; wszystkie są na stronie Usługi.',
        'Jeszcze {count} usługi nie zmieściły się na mapie; wszystkie są na stronie Usługi.',
        'Jeszcze {count} usług nie zmieściło się na mapie; wszystkie są na stronie Usługi.',
        'Jeszcze {count} usługi nie zmieściło się na mapie; wszystkie są na stronie Usługi.',
    ),
    'map.words.title': 'Usługi i odwiedzający wpuszczeni do każdej z nich',
    'map.words.visitor': '{who}, {ip}, pozostało: {left}, ostatnie żądanie: {seen}',

    // ---- sites ----
    'sites.empty': 'Żadna usługa nie była jeszcze używana.',
    'crumbs.label': 'Ścieżka nawigacji',
    'site.rulesPerRequest': 'Zasady tej usługi przychodzą z każdym żądaniem, dlatego jej reguły nie są tu pokazane.',
    'site.rules': 'Dostęp trwa najwyżej {fixed} i kończy się po {idle} bez żądania; {keys}.',
    'site.rules.keys': plural('{count} klucz', '{count} klucze', '{count} kluczy', '{count} klucza'),
    'site.activity24h': 'Aktywność, ostatnie 24 godziny',
    'site.chartsNote': 'Wykresy są trzymane w pamięci i zaczynają się od nowa po ponownym uruchomieniu {product}.',
    'site.visitors': 'Odwiedzający',
    'site.nobody': 'Nikt nie jest teraz wpuszczony.',
    'site.you': 'ty',
    'site.kick': 'Wyrzuć',
    'site.kickIp': 'Wyrzuć {ip}',
    'site.kickEveryone': 'Wyrzuć wszystkich',
    'site.confirmKick': 'Wyrzucić {ip}? Trzeba będzie zalogować się ponownie.',
    'site.confirmKickAll': 'Wyczyścić całą usługę? Wszyscy będą musieli zalogować się ponownie.',
    'site.keyExpired': 'klucz wygasł',
    'site.keyEndsIn': 'klucz wygasa za {time}',
    'site.notSinceStart': 'nieużywany od uruchomienia',
    'bykey.title': 'Według klucza',
    'bykey.basisBoth':
        'Od uruchomienia {product}, według ilości danych. Dla każdego klucza górny pasek, {down}wysłane, to dane wysłane do jego odwiedzających, a bledszy dolny pasek, {up}odebrane, to dane wysłane przez nich; oba są w tej samej skali.',
    'bykey.basisData': 'Od uruchomienia {product}, według ilości wysłanych danych.',
    'bykey.basisRequests': 'Od uruchomienia {product}, według liczby dopuszczonych żądań.',
    'bykey.empty': 'Nic jeszcze nie zliczono.',
    'bykey.unattributed': '(bez klucza)',
    'notFound.title': 'Nie znaleziono',
    'notFound.site': 'Nie ma takiej usługi.',
    'notFound.visitor': 'Tego adresu nie ma już na liście: został wyrzucony albo jego dostęp się skończył.',
    'notFound.backSites': 'Wróć do usług',
    'notFound.backSite': 'Wróć do usługi',

    // ---- one visitor ----
    'visitor.title': 'Odwiedzający {ip}',
    'visitor.details': 'Szczegóły',
    'visitor.copyIp': 'Kopiuj IP',
    'visitor.letInBy': 'Sposób wejścia',
    'visitor.viaInvite': 'zaproszenie, {b}{label}{/b}',
    'visitor.viaKeyHint': 'klucz ({hint})',
    'visitor.viaKey': 'klucz {b}{label}{/b}',
    'visitor.signedInAgo': '{when} ({time} temu)',
    'visitor.accessEnds': 'Koniec dostępu',
    'visitor.accessEndsIn': '{when}, za {time}',
    'visitor.idleNone': 'brak: dostęp kończy tylko czas podany wyżej',
    'visitor.idleEnds': 'dostęp skończy się po {time} bez żądania',
    'visitor.itsKey': 'Jego klucz',
    'visitor.events': 'Ostatnie zdarzenia',
    'visitor.noEvents': 'Dla tego adresu nic nie zapisano.',
    'visitor.eventsNote':
        'Zdarzenia są trzymane tylko w pamięci; najstarsze są usuwane, a wszystkie przepadają po ponownym uruchomieniu {product}.',

    // ---- the activity feed ----
    'activity.note': plural(
        'Ostatnie zdarzenia bezpieczeństwa (liczba: {count}), od najnowszych: logowania, wylogowania, wyrzucenia, zaproszenia, błędne klucze i nieudane logowania administratora. Są trzymane tylko w pamięci: lista mieści najwyżej 500 pozycji, a po ponownym uruchomieniu {product} jest pusta.',
        'Ostatnie zdarzenia bezpieczeństwa (liczba: {count}), od najnowszych: logowania, wylogowania, wyrzucenia, zaproszenia, błędne klucze i nieudane logowania administratora. Są trzymane tylko w pamięci: lista mieści najwyżej 500 pozycji, a po ponownym uruchomieniu {product} jest pusta.',
        'Ostatnie zdarzenia bezpieczeństwa (liczba: {count}), od najnowszych: logowania, wylogowania, wyrzucenia, zaproszenia, błędne klucze i nieudane logowania administratora. Są trzymane tylko w pamięci: lista mieści najwyżej 500 pozycji, a po ponownym uruchomieniu {product} jest pusta.',
        'Ostatnie zdarzenia bezpieczeństwa (liczba: {count}), od najnowszych: logowania, wylogowania, wyrzucenia, zaproszenia, błędne klucze i nieudane logowania administratora. Są trzymane tylko w pamięci: lista mieści najwyżej 500 pozycji, a po ponownym uruchomieniu {product} jest pusta.',
    ),
    'activity.empty': 'Od uruchomienia {product} nic się nie wydarzyło.',
    'severity.info': 'Informacja',
    'severity.notice': 'Uwaga',
    'severity.warning': 'Ostrzeżenie',
    'severity.alert': 'Alarm',
    'event.login': '{b}{label}{/b}: logowanie w usłudze {site} z adresu {ip}',
    'event.aKey': 'Klucz',
    'event.logout': '{label}: wylogowanie z usługi {site}',
    'event.aVisitor': 'Odwiedzający',
    'event.kick': '{ip}: wyrzucenie z usługi {site} z panelu administratora',
    'event.anAddress': 'Adres',
    'event.kickAll': 'Wszyscy zostali wyrzuceni z usługi {site} z panelu administratora',
    'event.inviteCreated': 'Zaproszenie {b}{label}{/b} utworzono w usłudze {site}',
    'event.inviteRedeemed': 'Zaproszenie {b}{label}{/b} otwarto w usłudze {site} z adresu {ip}',
    'event.inviteReuse': 'Zaproszenie {b}{label}{/b} w usłudze {site} otwarto z innej sieci, {ip}, i odrzucono',
    'event.inviteRevoked': 'Zaproszenie {b}{label}{/b} w usłudze {site} unieważniono',
    'event.inviteRelinked': 'Wydano nowy link dla zaproszenia {b}{label}{/b} w usłudze {site}',
    'event.failedAttempt': 'Błędny klucz lub kod w usłudze {site} z adresu {ip}',
    'event.adminLoginFailed': 'Błędne hasło administratora z adresu {ip}',
    'event.lockout': '{ip}: zbyt wiele błędnych prób w usłudze {site}, logowanie zablokowane na pewien czas',
    'event.adminLockout':
        '{ip} podał zbyt wiele błędnych haseł administratora: na kolejne błędne odpowiedź przychodzi z opóźnieniem',
    'event.testAlertOk': 'Alert testowy wysłany do {host}: OK',
    'event.testAlertFailed': 'Alert testowy wysłany do {host}: niepowodzenie',
    'event.times': plural('({count} raz)', '({count} razy)', '({count} razy)', '({count} raza)'),

    // ---- keys ----
    'keys.note':
        'Klucze są pokazywane według etykiety, nigdy w całości. Sumy są liczone od uruchomienia {product}. Klucz bez etykiety jest pokazywany jako „klucz #N” z pierwszym i ostatnim znakiem.',
    'keys.empty':
        'Nie są znane żadne klucze. Są wymieniane, gdy zasady pochodzą z pliku konfiguracyjnego (CONFIG_FILE), a usługa ma klucze.',
    'keys.neverExpires': 'Nie wygasa',
    'keys.expired': 'Wygasł',
    'keys.expiresSoon': 'Wkrótce wygaśnie',
    'keys.valid': 'Ważny',
    'keys.since': 'od {when}',
    'keys.until': 'do {when}',

    // ---- invites ----
    'invites.unavailable': 'Zaproszenia są niedostępne: wymagają zasad w pliku konfiguracyjnym (CONFIG_FILE).',
    'invites.memoryOnly':
        'Zaproszenia są trzymane tylko w pamięci i przepadną po ponownym uruchomieniu {product}. Ustaw STATE_FILE, aby je zachować.',
    'invites.noKeys': 'Ta usługa nie ma kluczy, więc wpuszcza każdego i zaproszenia nie są jej potrzebne.',
    'invites.placeholder': 'Dla kogo?',
    'invites.linkWorksFor': 'Ważność linku',
    'invites.accessLasts': 'Czas dostępu',
    'invites.create': 'Utwórz zaproszenie',
    'invites.new.title': 'Utwórz zaproszenie do usługi „{site}”',
    'invites.hint': 'Po utworzeniu zaproszenia jego link i kod QR są pokazywane jeden raz.',
    'invites.hintPublicUrl':
        'Ustaw {c}publicUrl{/c} dla tej usługi w pliku konfiguracyjnym, aby otrzymać pełny link i kod QR.',
    'invites.hours': plural('{count} godzina', '{count} godziny', '{count} godzin', '{count} godziny'),
    'invites.days': plural('{count} dzień', '{count} dni', '{count} dni', '{count} dnia'),
    'invites.newLink': 'Nowy link',
    'invites.newLink.title': 'Nowy link dla zaproszenia „{label}”',
    'invites.newLink.warning': 'Nowy link zastępuje dotychczasowy: udostępniony już link i kod QR przestaną działać.',
    'invites.newLink.facts':
        'Dla „{label}” w usłudze „{site}”. Nowy link można otworzyć po raz pierwszy do {until}, tak jak poprzedni. Czas dostępu: {duration}; limit bezczynności: {idle}.',
    'invites.newLink.confirm': 'Utwórz nowy link',
    'invites.relinked.title': 'Utworzono nowy link',
    'invites.error.notPending':
        'Nowy link można utworzyć tylko dla zaproszenia, które wciąż oczekuje: nieotwartego, niewygasłego i nieunieważnionego.',
    'invites.minutes': { one: '{count} minuta', few: '{count} minuty', many: '{count} minut', other: '{count} minuty' },
    'invites.custom': 'Własny…',
    'invites.customHint': 'używane, gdy wybrano „Własny”',
    'invites.customAmount': '{field}: własny czas',
    'invites.customUnit': '{field}: jednostka',
    'invites.unit.minutes': 'minuty',
    'invites.unit.hours': 'godziny',
    'invites.unit.days': 'dni',
    'invites.error.customWhole': '{field}: podaj własny czas jako liczbę całkowitą, bez części dziesiętnej.',
    'invites.error.customRange': '{field}: własny czas musi mieścić się w zakresie od {min} do {max}.',
    'invites.error.idleLonger': 'Limit bezczynności ({idle}) nie może być dłuższy niż czas dostępu ({access}).',
    'invites.idleDefault': 'domyślny dla usługi',
    'invites.idleNone': 'brak (dostęp kończy tylko czas dostępu)',
    'invites.none': 'Brak zaproszeń.',
    'invites.badge.pending': 'Oczekuje',
    'invites.badge.active': 'W użyciu',
    'invites.badge.ended': 'Zakończone',
    'invites.badge.revoked': 'Unieważnione',
    'invites.badge.expired': 'Wygasło',
    'invites.pendingUntil': 'oczekuje do {time}',
    'invites.redeemedActive': 'otwarte z adresu {ip}, {at}; dostęp kończy się {ends}',
    'invites.redeemedEnded': 'otwarte z adresu {ip}, {at}; dostęp zakończony przed czasem (bezczynność lub usunięcie)',
    'invites.revokedAt': 'unieważnione {time}',
    'invites.expiredUnused': 'wygasło {time}, nieużyte',
    'invites.redeemedExpired': 'otwarte z adresu {ip}, {at}; wygasło {ends}',
    'invites.revoke': 'Unieważnij',
    'invites.revokeTitle': 'ten link przestanie działać',
    'invites.confirmRevoke':
        'Unieważnić to zaproszenie? Jego link przestanie działać, a jego adres IP zostanie usunięty, jeśli zaproszenie było użyte.',
    'invites.back': 'Wróć do zaproszeń',
    'invites.error.method': 'Żądanie zaproszenia z metodą {method}.',
    'invites.error.unavailable':
        'Zaproszenia wymagają zasad w pliku konfiguracyjnym (CONFIG_FILE) i są tu niedostępne.',
    'invites.error.body': 'Brak treści żądania albo jest ona za duża.',
    'invites.error.token': 'Żądanie zaproszenia bez tokenu lub z błędnym tokenem.',
    'invites.error.noKeys': 'Zaproszenia można tworzyć tylko dla usługi, która ma klucze.',
    'invites.error.labelRequired': 'Etykieta jest wymagana.',
    'invites.error.labelLong': 'Etykieta jest dłuższa niż {max} znaki.',
    'invites.error.labelControl': 'Etykieta zawiera znak sterujący lub niewidoczny.',
    'invites.error.times': 'Wybierz jeden z proponowanych czasów.',
    'invites.error.limit':
        'Usługa „{site}” ma już {max} ważnych zaproszeń (oczekujących lub w użyciu), a taki jest limit. Najpierw unieważnij jedno z nich.',
    'invites.error.noSuch': 'Nie ma takiego zaproszenia.',
    'invites.error.notLive': 'To zaproszenie nie jest już ważne, więc nie ma czego unieważniać.',
    'invites.created.title': 'Utworzono zaproszenie',
    'invites.created.body':
        'Dla „{label}” w usłudze „{site}”. Link można otworzyć po raz pierwszy do {until}. Po otwarciu działa tylko z tamtej sieci; czas dostępu: {duration}.',
    'invites.created.once':
        '{b}Ten link jest pokazywany tylko raz.{/b} {product} nie przechowuje tokenu, więc nie może pokazać go ponownie.',
    'invites.created.qrLabel': 'Kod QR linku z zaproszenia',
    'invites.created.qrCaption':
        'Zeskanuj go urządzeniem gościa, aby otworzyć tam link. Dostęp otrzyma ta sieć, z której link zostanie otwarty najpierw.',
    'invites.created.qrRefused':
        'Kod QR nie jest pokazany: link jest za długi, aby {product} zmieścił go w kodzie (limit w bajtach: {max}). Skopiuj link.',
    'invites.created.noPublicUrl':
        'Ta usługa nie ma ustawienia {c}publicUrl{/c}, więc pokazana jest tylko końcówka linku, bez kodu QR: dopisz ją do adresu usługi, na przykład {c}https://your.domain{/c}, a po nim tekst powyżej.',

    // ---- the Setup page, and what a site's page says of it ----
    'setup.title': 'Konfiguracja proxy',
    'setup.pointer':
        'Tekst do wklejenia w proxy i przycisk „Sprawdź konfigurację” dla tej usługi są na {a}stronie Konfiguracja{/a}.',
    'setup.intro':
        'Dla każdej usługi: tekst do wklejenia w odwrotne proxy oraz przycisk „Sprawdź konfigurację”, który pokazuje, czy proxy jest podłączone poprawnie. Fragmenty nie zawierają żadnego klucza, kodu ani hasła: tylko nazwę usługi, adres {product}, porty i limity czasu.',
    'setup.once.title': 'Obowiązkowa globalna konfiguracja ruchu',
    'setup.global.off':
        'Zliczanie ruchu jest wyłączone (nie ustawiono {c}TRAFFIC_SYSLOG_PORT{/c}), więc proxy nie potrzebuje żadnej globalnej konfiguracji: wystarczy tekst każdej usługi poniżej.',
    'setup.global.lead':
        'Zliczanie ruchu wymaga jednego wiersza dla całego Nginx Proxy Manager, a nie dla każdego hosta proxy. Bez niego hosty proxy poniżej są odrzucane, bo nazwa formatu jest nieznana.',
    'setup.global.step.file':
        'Umieść ten wiersz w pliku {file} (w woluminie {c}/data{/c}; utwórz plik, jeśli go nie ma):',
    'setup.global.step.restart': 'Uruchom ponownie Nginx Proxy Manager.',
    'setup.global.working': 'Komunikaty o ruchu docierają. Przyjęte od uruchomienia {product}: {accepted}.',
    'setup.global.notSeen': 'Jeszcze nie widziano',
    'setup.global.notSeenDetail':
        'Od uruchomienia {product} nie dotarł żaden komunikat o ruchu. Sprawdź, czy wiersz poniżej jest na miejscu i czy Nginx Proxy Manager został uruchomiony ponownie, czy każdy host proxy ma swój tekst z tej strony i czy proxy może dotrzeć do {address} przez UDP. Potem otwórz usługę przez proxy.',
    'setup.global.ignored':
        'Komunikaty, które dotarły, ale zostały pominięte: {ignored}. Ich nadawca nie jest dozwolony albo nie są to wiersze dziennika nginx; zobacz {a}Zliczanie ruchu na stronie Status{/a}.',
    'setup.once.nginx':
        'Zwykły nginx wymaga tego samego wiersza w bloku {c}http{/c}; tekst „Zwykły nginx” każdej usługi poniżej już go zawiera.',
    'setup.never': 'Nigdy',
    'setup.sinceStart': 'od uruchomienia {product}',
    'setup.lookedRight': 'Poprawne',
    'setup.lookedWrong': 'Błędne',
    'setup.state.proxyOk': 'Proxy pyta',
    'setup.state.proxyNever': 'Proxy nie pytało',
    'setup.state.proxyWrong': 'Żądanie proxy błędne',
    'setup.state.traffic': 'Ruch dociera',
    'setup.state.noTraffic': 'Jeszcze brak ruchu',
    'setup.check': 'Sprawdź konfigurację',
    'setup.checkAgain': 'Sprawdź ponownie',
    'setup.checkFor': 'Sprawdź konfigurację usługi {site}',
    'setup.checkAgainFor': 'Sprawdź ponownie konfigurację usługi {site}',
    'setup.checkNote':
        'Pokazuje, że odwrotne proxy pyta {product} o tę usługę i przesyła to, czego {product} potrzebuje. Tworzy link, który działa raz, przez {minutes} minut; jego otwarcie nikogo nie wpuszcza.',
    'setup.started': 'Sprawdzanie rozpoczęto o {time}.',
    'setup.open':
        'Otwórz ten link {b}na telefonie korzystającym z danych komórkowych, z wyłączonym Wi-Fi{/b}, aby żądanie przyszło spoza sieci domowej:',
    'setup.noPublicUrl':
        'Ta usługa nie ma ustawienia {c}publicUrl{/c}, więc pokazana jest tylko końcówka linku: wstaw przed nią adres usługi, na przykład {c}https://your.domain{/c}, a po nim tekst powyżej.',
    'setup.expect':
        'Telefon najpewniej pokaże stronę błędu ("403 Forbidden"). Tak ma być: link nikogo nie wpuszcza, pozwala tylko {product} zobaczyć, co przesyła proxy. Jest rejestrowany raz, działa do {time} i jest trzymany tylko w pamięci. Potem naciśnij „Odśwież” u góry tej strony (albo włącz „Na żywo”).',
    'setup.badge.pass': 'OK',
    'setup.badge.warn': 'Ostrzeżenie',
    'setup.badge.fail': 'Problem',
    'setup.badge.info': 'Informacja',
    'setup.badge.wait': 'Oczekiwanie',
    'setup.verdict.pass': 'Wszystkie testy zaliczone: proxy przesyła {product} to, czego potrzeba dla tej usługi.',
    'setup.verdict.warn': plural(
        'Proxy dociera do {product}, ale jest {count} ostrzeżenie: patrz niżej.',
        'Proxy dociera do {product}, ale są {count} ostrzeżenia: patrz niżej.',
        'Proxy dociera do {product}, ale jest {count} ostrzeżeń: patrz niżej.',
        'Proxy dociera do {product}, ale jest {count} ostrzeżenia: patrz niżej.',
    ),
    'setup.verdict.fail': plural(
        'Znaleziono {count} problem.',
        'Znaleziono {count} problemy.',
        'Znaleziono {count} problemów.',
        'Znaleziono {count} problemu.',
    ),
    'setup.verdict.alsoWarn': plural(
        'Do tego {count} ostrzeżenie.',
        'Do tego {count} ostrzeżenia.',
        'Do tego {count} ostrzeżeń.',
        'Do tego {count} ostrzeżenia.',
    ),
    'setup.verdict.below': 'Przy każdej pozycji napisano niżej, co zmienić.',
    'setup.paste': 'Co wkleić w proxy',
    'setup.upstreamExplicit': 'Adres {product} w tych fragmentach, {address}, pochodzi z {c}PROXY_UPSTREAM{/c}.',
    'setup.upstream.lead':
        'Te fragmenty łączą się z {product} pod adresem {address}. {product} nie może wiedzieć, jak proxy do niego dociera, więc sprawdź:',
    'setup.upstream.host':
        '{host} to nazwa kontenera {product} w sieci Docker, którą dzieli on z proxy ({hostname} w przykładowym pliku compose).',
    'setup.upstream.port': '{port} to {c}PORT{/c}.',
    'setup.upstream.change':
        'Jeśli proxy dociera pod inną nazwą lub adresem, zmień to we wklejanym tekście albo ustaw {c}PROXY_UPSTREAM{/c} (na przykład {example}), a fragmenty będą z niego korzystać.',
    'setup.headerMode':
        'Ten {product} bierze zasady z nagłówków żądania, więc proxy potrzebuje też wierszy {c}proxy_set_header x-nipw-...{/c} w tym samym bloku {c}location = /__auth{/c}. Zawierają one klucze, dlatego nigdy nie są tu pokazywane.',
    'setup.npm.intro':
        'Edytuj hosta proxy, otwórz kartę {b}Advanced{/b} i wklej to w polu „Custom Nginx Configuration”:',
    'setup.npm.alsoOnce': 'Potrzebny jest też jeden wiersz dla całego Nginx Proxy Manager, {a}u góry tej strony{/a}.',
    'setup.nginx.summary': 'Zwykły nginx',
    'setup.nginx.intro':
        'Dla nginx bez Nginx Proxy Manager. Wymaga modułu {c}auth_request{/c} (sprawdź poleceniem {c}nginx -V{/c}). Komentarze mówią, do którego bloku należy każda część.',
    'setup.caddy.summary': 'Caddy (nietestowane)',
    'setup.caddy.intro': 'Zaadaptowane z przykładu z pierwotnego projektu i jeszcze nietestowane z tą wersją.',
    'setup.caddy.traffic': 'Zliczanie ruchu czyta tylko dziennik dostępu nginx, więc tutaj nie ma dla niego nic.',
    'setup.tooMany':
        'Czeka już {max} sprawdzeń, a taki jest limit. Poczekaj, aż któreś się zakończy (kończą się po {minutes} minutach), i spróbuj ponownie.',

    // ---- what the setup checker found ----
    'probe.reached.title': 'Żądanie dotarło do {product}',
    'probe.reached.detail': 'O {time}, klient: {browser}.',
    'probe.browser.on': '{browser} w systemie {system}',
    'probe.browser.unknown': 'nieznany (brak User-Agent)',
    'probe.browser.other': 'inny klient',
    'probe.waiting.title': 'Oczekiwanie na otwarcie linku',
    'probe.waiting.detail': 'Nic jeszcze nie dotarło. Link działa do {time}.',
    'probe.expired.title': 'Żadne żądanie z linkiem nie dotarło do {product}',
    'probe.expired.detail':
        'Link nie został otwarty na czas albo proxy nie zapytało o niego {product}. Sprawdź, czy fragment jest zapisany na hoście proxy, który obsługuje tę usługę, czy host jest włączony i czy pod adresem po proxy_pass proxy może połączyć się z {product} (gdy nie może, w jego dzienniku błędów jest "host not found" albo "connect() failed"). Potem uruchom sprawdzanie ponownie.',
    'probe.uri.ok.title': 'X-Original-URI dotarł',
    'probe.uri.ok.detail': '{product} zobaczył adres, o który prosił odwiedzający; to tam szuka klucza.',
    'probe.uri.missing.title': 'Brak X-Original-URI',
    'probe.uri.missing.detail': 'Żądanie dotyczące tej usługi dotarło do {product} o {time} bez X-Original-URI.',
    'probe.uri.fix':
        'Dodaj "proxy_set_header X-Original-URI $request_uri;" w bloku "location = /__auth". Bez tego {product} nie widzi adresu, o który prosił odwiedzający, więc nie widzi ani tego linku, ani żadnego klucza.',
    'probe.other.title': 'Proxy rzeczywiście pyta {product} o tę usługę',
    'probe.other.detail': plural(
        'Od rozpoczęcia sprawdzania do {product} dotarło {count} żądanie dotyczące tej usługi, ale bez linku. Jeśli link został otwarty, X-Original-URI nie przenosi całego adresu: musi to być $request_uri (a nie $uri, które pomija wszystko po "?").',
        'Od rozpoczęcia sprawdzania do {product} dotarły {count} żądania dotyczące tej usługi, ale żadne z linkiem. Jeśli link został otwarty, X-Original-URI nie przenosi całego adresu: musi to być $request_uri (a nie $uri, które pomija wszystko po "?").',
        'Od rozpoczęcia sprawdzania do {product} dotarło {count} żądań dotyczących tej usługi, ale żadne z linkiem. Jeśli link został otwarty, X-Original-URI nie przenosi całego adresu: musi to być $request_uri (a nie $uri, które pomija wszystko po "?").',
        'Od rozpoczęcia sprawdzania do {product} dotarło {count} żądania dotyczącego tej usługi, ale żadne z linkiem. Jeśli link został otwarty, X-Original-URI nie przenosi całego adresu: musi to być $request_uri (a nie $uri, które pomija wszystko po "?").',
    ),
    'probe.site.ok.title': 'Proxy zapytało o tę usługę',
    'probe.site.other.title': 'Proxy zapytało o inną usługę',
    'probe.site.other.impossible':
        'Żądanie dotarło do {product} jako {asked}, co nie jest dopuszczalną nazwą usługi (tylko litery i cyfry), a to jest usługa {site}.',
    'probe.site.other.known':
        'Żądanie dotarło do {product} jako {asked}, czyli dla usługi {other}, a to jest usługa {site}.',
    'probe.site.other.unknown':
        'Żądanie dotarło do {product} jako {asked}, a takiej usługi {product} nie zna; to jest usługa {site}.',
    'probe.site.other.fix':
        'Zmień koniec wiersza proxy_pass na {fix}. W obecnym stanie ten host proxy korzysta z kluczy i białej listy innej usługi albo jest odrzucany.',
    'probe.forwarded.missing.title': 'Brak X-Forwarded-For',
    'probe.forwarded.missing.detail':
        'Proxy nie podało, kim jest odwiedzający, więc {product} odrzuca każde żądanie. Dodaj "proxy_set_header X-Forwarded-For $realip_remote_addr;" w bloku "location = /__auth".',
    'probe.forwarded.many.title': plural(
        'X-Forwarded-For zawierał {count} adres',
        'X-Forwarded-For zawierał {count} adresy',
        'X-Forwarded-For zawierał {count} adresów',
        'X-Forwarded-For zawierał {count} adresu',
    ),
    'probe.forwarded.many.detail':
        'Wartość: "{shown}". {product} potrzebuje dokładnie jednego adresu i odrzuca listę. Użyj "proxy_set_header X-Forwarded-For $realip_remote_addr;", a nie $proxy_add_x_forwarded_for, które dopisuje adres do tego, co przysłał odwiedzający.',
    'probe.forwarded.invalid.title': 'X-Forwarded-For nie był adresem IP',
    'probe.forwarded.invalid.detail':
        'Wartość: "{shown}". Użyj "proxy_set_header X-Forwarded-For $realip_remote_addr;".',
    'probe.forwarded.one.title': 'X-Forwarded-For zawierał jeden poprawny adres',
    'probe.address.proxy.title': 'Adres należał do samego proxy, a nie do odwiedzającego',
    'probe.address.proxy.detail':
        'X-Forwarded-For miał wartość {ip}, czyli własny adres proxy: użyj "proxy_set_header X-Forwarded-For $realip_remote_addr;". Jeśli już tak jest, link otwarto z maszyny, na której działa proxy: otwórz go z telefonu korzystającego z danych komórkowych.',
    'probe.address.private.title': 'Adres był prywatny',
    'probe.address.private.detail':
        'X-Forwarded-For miał wartość {ip}, a to nie jest adres w internecie. Jeśli link otwarto z sieci domowej, uruchom sprawdzanie ponownie z telefonu korzystającego z danych komórkowych (bez Wi-Fi). Jeśli otwarto go z zewnątrz, coś przed proxy (router przepisujący adresy, przekierowanie portów Docker, inne proxy albo CDN) ukrywa odwiedzających: wszyscy mieliby ten jeden adres i jedno logowanie wpuściłoby ich wszystkich. Najpierw spraw, by proxy widziało prawdziwy adres (nginx: moduł real_ip).',
    'probe.address.public.title': 'Adres był publiczny',
    'probe.address.public.detail': '{ip}. To powinien być adres telefonu, a nie sieci domowej.',
    'probe.address.countryUnknown': 'kraj nieznany',
    'probe.realip.title': 'real_ip zmienia adres odwiedzającego',
    'probe.realip.detail':
        'Połączenie przyszło z {peer}, a ustawienia real_ip w nginx zamieniają je na {claimed}, adres wzięty z nagłówka żądania. {product} wpuszcza według adresu połączenia, więc nikt nie może wybrać sobie adresu tym nagłówkiem. Jeśli proxy stoi za CDN, wszyscy odwiedzający przychodzą z CDN i dzielą jego adresy: skonfiguruj real_ip tylko dla tego CDN, jak opisuje „Behind a CDN” w dokumentacji konfiguracji proxy. W przeciwnym razie nic nie trzeba zmieniać.',
    'probe.headers.needed.title': 'Nagłówki zasad dotarły',
    'probe.headers.needed.detail': plural(
        'Z żądaniem przyszedł {count} nagłówek x-nipw-*, tak jak wymaga ten tryb. {product} nie może stąd stwierdzić, czy ustawiło go proxy, czy odwiedzający.',
        'Z żądaniem przyszły {count} nagłówki x-nipw-*, tak jak wymaga ten tryb. {product} nie może stąd stwierdzić, czy ustawiło je proxy, czy odwiedzający.',
        'Z żądaniem przyszło {count} nagłówków x-nipw-*, tak jak wymaga ten tryb. {product} nie może stąd stwierdzić, czy ustawiło je proxy, czy odwiedzający.',
        'Z żądaniem przyszło {count} nagłówka x-nipw-*, tak jak wymaga ten tryb. {product} nie może stąd stwierdzić, czy ustawiło je proxy, czy odwiedzający.',
    ),
    'probe.headers.missing.title': 'Nagłówki zasad nie dotarły',
    'probe.headers.missing.detail':
        '{product} bierze tu zasady z nagłówków x-nipw-*, a z żądaniem nie przyszedł żaden, więc zostało ono odrzucone. Dodaj dla nich wiersze proxy_set_header w bloku "location = /__auth".',
    'probe.headers.none.title': 'Nie dotarły żadne nagłówki x-nipw-*',
    'probe.headers.none.detail': 'Zasady pochodzą z pliku konfiguracyjnego, więc nie są potrzebne.',
    'probe.headers.extra.title': 'Dotarły nagłówki x-nipw-*',
    'probe.headers.extra.detail': plural(
        'Z żądaniem przyszedł {count} nagłówek x-nipw-*. Zasady pochodzą z pliku konfiguracyjnego, więc niczego on nie zmienia i można go usunąć z proxy; jeśli nie ustawia go proxy, przysłał go odwiedzający, a proxy przekazało go dalej. Tutaj jest to nieszkodliwe, ale przy LEGACY_HEADERS pozwoliłoby odwiedzającemu napisać własne zasady.',
        'Z żądaniem przyszły {count} nagłówki x-nipw-*. Zasady pochodzą z pliku konfiguracyjnego, więc niczego one nie zmieniają i można je usunąć z proxy; jeśli nie ustawia ich proxy, przysłał je odwiedzający, a proxy przekazało je dalej. Tutaj jest to nieszkodliwe, ale przy LEGACY_HEADERS pozwoliłoby odwiedzającemu napisać własne zasady.',
        'Z żądaniem przyszło {count} nagłówków x-nipw-*. Zasady pochodzą z pliku konfiguracyjnego, więc niczego one nie zmieniają i można je usunąć z proxy; jeśli nie ustawia ich proxy, przysłał je odwiedzający, a proxy przekazało je dalej. Tutaj jest to nieszkodliwe, ale przy LEGACY_HEADERS pozwoliłoby odwiedzającemu napisać własne zasady.',
        'Z żądaniem przyszło {count} nagłówka x-nipw-*. Zasady pochodzą z pliku konfiguracyjnego, więc niczego one nie zmieniają i można je usunąć z proxy; jeśli nie ustawia ich proxy, przysłał je odwiedzający, a proxy przekazało je dalej. Tutaj jest to nieszkodliwe, ale przy LEGACY_HEADERS pozwoliłoby odwiedzającemu napisać własne zasady.',
    ),
    'probe.answer.title': '{product} odpowiedział: {status}',
    'probe.answer.allowed':
        'Adres był już wpuszczony (albo usługa wpuszcza go bez klucza), więc telefon zobaczył usługę. Samo sprawdzanie nikogo nie wpuszcza.',
    'probe.answer.refused':
        'Telefon zobaczył stronę błędu i tak ma być: sprawdzanie nikogo nie wpuszcza, a odwiedzający bez klucza jest odrzucany.',
    'problem.noForwarded': 'brak X-Forwarded-For',
    'problem.proxyOwn': 'X-Forwarded-For zawierał własny adres proxy',
    'problem.noUri': 'brak X-Original-URI',

    // ---- status ----
    'status.intro':
        'Jak skonfigurowana jest ta instancja i czy jej części działają. Nic na tej stronie nie jest tajne: klucze, sekrety kodów jednorazowych, hasła, tokeny i prywatna część adresów alertów nigdy nie są pokazywane.',
    'status.version': 'Wersja',
    'status.commit': 'Zbudowano z commita',
    'status.commitUnknown': '(nie ustawiono: {product} działa ze źródeł albo obraz zbudowano bez {variable})',
    'status.started': 'Uruchomiono',
    'status.up': '(działa od {time})',
    'status.checklist': 'Lista kontrolna bezpieczeństwa',
    'status.badge.ok': 'OK',
    'status.badge.warn': 'Sprawdź',
    'status.badge.info': 'Informacja',
    'status.geoip': 'Baza GeoIP',
    'status.policy': 'Zasady',
    'status.policy.source': 'Źródło zasad: {source}',
    'status.policy.file': 'plik konfiguracyjny {path}',
    'status.policy.secret': 'nagłówki żądania z tajnym prefiksem (HEADER_SECRET)',
    'status.policy.legacy': 'zwykłe nagłówki żądania {c}x-nipw-*{/c} (LEGACY_HEADERS)',
    'status.policy.legacyWarning':
        'Ustawienie LEGACY_HEADERS jest włączone: odwiedzający mogą sami wysyłać nagłówki x-nipw-*, chyba że proxy usuwa każdy z nich. Przejdź na CONFIG_FILE lub HEADER_SECRET.',
    'status.policy.perRequest':
        'Zasady każdej usługi przychodzą z każdym żądaniem, więc usług i ich reguł nie da się tu wymienić.',
    'status.policy.secretsNote':
        'Klucze i sekrety kodów jednorazowych nigdy nie są pokazywane, ani tu, ani nigdzie indziej.',
    'status.site.totp': 'Kody jednorazowe',
    'status.site.countries': 'Kraje',
    'status.site.alwaysLetIn': 'Zawsze wpuszczani',
    'status.site.endsAfterIdle': 'Koniec po bezczynności',
    'status.site.liveInvites': 'Ważne zaproszenia',
    'status.countries.any': 'dowolne',
    'status.countries.allowed': 'dozwolone: {list}',
    'status.countries.denied': 'zabronione: {list}',
    'status.keys.noneNote': '(wpuszczany jest każdy, kto spełnia pozostałe reguły)',
    'status.keys.line': '{keys}: {details}',
    'status.keys.count': plural('{count} klucz', '{count} klucze', '{count} kluczy', '{count} klucza'),
    'status.keys.labelled': plural(
        '{count} z etykietą',
        '{count} z etykietą',
        '{count} z etykietą',
        '{count} z etykietą',
    ),
    'status.keys.unlabelled': plural(
        '{count} bez etykiety',
        '{count} bez etykiety',
        '{count} bez etykiety',
        '{count} bez etykiety',
    ),
    'status.keys.expiringSoon': plural(
        '{count} wygasa w ciągu 7 dni',
        '{count} wygasają w ciągu 7 dni',
        '{count} wygasa w ciągu 7 dni',
        '{count} wygasa w ciągu 7 dni',
    ),
    'status.keys.expired': plural('{count} wygasł', '{count} wygasły', '{count} wygasło', '{count} wygasło'),
    'status.state': 'Plik stanu',
    'status.state.off':
        'Wyłączony: białe listy i zaproszenia są trzymane tylko w pamięci i przepadają po ponownym uruchomieniu {product} (nie ustawiono STATE_FILE).',
    'status.state.path': 'Ścieżka',
    'status.state.lastWrite': 'Ostatni udany zapis',
    'status.state.size': 'Rozmiar',
    'status.state.entries': 'Wpisy na białej liście',
    'status.state.failing':
        'Ostatni zapis się nie powiódł; {product} ponawia próbę co sekundę. Przyczyna jest w dzienniku.',
    'site.chartsNote.kept': 'Wykresy są zapisywane w pliku stanu i zostają po ponownym uruchomieniu.',
    'visitor.eventsNote.kept': 'Zdarzenia są przechowywane w pliku stanu przez 90 dni.',
    'activity.note.kept':
        'Zdarzenia bezpieczeństwa, od najnowszych. Pokazywanych jest najwyżej 500; plik stanu przechowuje je przez 90 dni.',
    'activity.empty.kept': 'Nic się jeszcze nie wydarzyło.',
    'keys.note.kept':
        'Klucze są pokazywane według etykiety, nigdy w całości. Sumy są liczone od początku historii ruchu. Klucz bez etykiety jest pokazywany jako „klucz #N” z pierwszym i ostatnim znakiem.',
    'event.trafficReset': 'Historię ruchu i sumy usunięto z panelu administratora',
    'status.state.memory': 'w pamięci',
    'status.state.schema': 'Wersja schematu',
    'status.state.lastFlush': 'Ostatni zapis ruchu',
    'status.state.rows': 'Wiersze w tabelach',
    'status.state.oldest': 'Najstarsze dane o ruchu',
    'status.state.preferences': 'Zapamiętane wybory',
    'status.state.preferences.browser': 'przechowywane przez każdą przeglądarkę (STATE_FILE nie jest ustawiony)',
    'status.state.preferences.unset': 'nie wybrano',
    'status.state.preferences.follows': 'nie wybrano (jak w przeglądarce)',
    'status.state.preferences.theme': 'Motyw: {name}',
    'status.state.preferences.language': 'Język: {name}',
    'status.state.preferences.live': 'Na żywo: {state}',
    'status.reset.button': 'Wyzeruj dane o ruchu',
    'status.reset.note':
        'Usuwa historię ruchu i sumy, po dodatkowym potwierdzeniu. Lista wpuszczonych i zaproszenia zostają.',
    'status.reset.title': 'Wyzerować dane o ruchu?',
    'status.reset.warning':
        'Ta operacja usuwa całą historię ruchu i wszystkie sumy. Lista wpuszczonych i zaproszenia zostają.',
    'status.reset.confirm': 'Usuń dane o ruchu',
    'status.reset.cancel': 'Anuluj',
    'status.reset.done': 'Historię ruchu i sumy usunięto.',
    'status.alerts': 'Alerty',
    'status.offUnset': 'Wyłączone (nie ustawiono {variable}).',
    'status.stateLabel': 'Stan',
    'status.alerts.destination': 'Cel',
    'status.alerts.secretRest': '(reszta adresu jest tajna i nie jest pokazywana)',
    'status.alerts.lastDelivery': 'Ostatnie doręczenie',
    'status.alerts.lastTest': 'Ostatni test',
    'status.alerts.nothing': 'nic jeszcze nie wysłano',
    'status.alerts.delivered': 'Doręczono',
    'status.alerts.failed': 'Niepowodzenie',
    'status.alerts.send': 'Wyślij alert testowy',
    'status.alerts.sendTo': 'Wyślij alert testowy, cel: {name}',
    'status.alerts.limited':
        'Nie wysłano testu: poprzedni poszedł do {host} mniej niż {seconds} sekund temu. Poczekaj chwilę i naciśnij przycisk ponownie.',
    'status.alerts.testOk': 'Alert testowy wysłany do {host}: OK. Powinien już dotrzeć.',
    'status.alerts.testFailed': 'Alert testowy wysłany do {host}: niepowodzenie.',
    'status.alerts.note':
        'Test to prawdziwe powiadomienie, oznaczone jako test, wysyłane tak samo jak każdy inny alert; ta strona czeka na odpowiedź do 5 sekund. Najwyżej jeden test na cel co {seconds} sekund.',
    'status.traffic': 'Zliczanie ruchu',
    'status.traffic.udp': 'Nasłuchuje na (UDP)',
    'status.traffic.upload': 'Zliczanie danych odebranych',
    'status.traffic.uploadOff': '(nie ustawiono TRAFFIC_UPLOAD)',
    'status.traffic.accepted': 'Pakiety przyjęte',
    'status.traffic.ignored': 'Pakiety zignorowane',
    'status.traffic.note':
        'Liczone od uruchomienia {product}. Pakiet jest ignorowany, gdy jego nadawca nie jest dozwolony albo gdy nie jest to wiersz dziennika nginx.',
    'status.admin': 'Panel administratora',
    'status.admin.listening': 'Nasłuchuje na',
    'status.admin.bind': '{host}, port {port}',
    'status.admin.allInterfaces': 'wszystkie interfejsy',
    'status.admin.theme': 'Motyw domyślny',
    'status.admin.language': 'Język domyślny',
    'status.check.password.title': 'Długość hasła administratora',
    'status.check.password.ok': 'Hasło administratora ma co najmniej {min} znaków.',
    'status.check.password.short': 'Hasło administratora ma mniej niż {min} znaków.',
    'status.check.bind.title': 'Panel administratora pod adresem pętli zwrotnej lub prywatnym',
    'status.check.bind.unknown': 'Adres, na którym nasłuchuje panel administratora, nie jest znany.',
    'status.check.bind.wildcard':
        'Panel administratora nasłuchuje na wszystkich interfejsach sieciowych (0.0.0.0), port {port}: każdy, kto może dotrzeć do tego portu, zobaczy pytanie o hasło, a hasło jest przesyłane bez szyfrowania, chyba że proxy dodaje TLS. W kontenerze to normalne i w porządku, o ile port nie jest opublikowany albo jest opublikowany tylko pod adresem pętli zwrotnej lub prywatnym (na przykład "127.0.0.1:{port}:{port}"). Poza kontenerem ustaw ADMIN_HOST na 127.0.0.1 lub na adres prywatny.',
    'status.check.bind.private': 'Nasłuchuje na {host}, czyli pod adresem pętli zwrotnej lub prywatnym.',
    'status.check.bind.public':
        'Nasłuchuje na {host}, czyli pod adresem publicznym: pytanie o hasło jest dostępne z internetu. Ustaw ADMIN_HOST na 127.0.0.1 lub na adres prywatny.',
    'status.check.bind.localhost': 'Nasłuchuje na localhost.',
    'status.check.bind.name': 'Nasłuchuje na nazwie „{host}”; {product} nie może stwierdzić, czy to adres prywatny.',
    'status.check.policy.title': 'Źródłem zasad nie są przestarzałe nagłówki',
    'status.check.policy.file': 'Zasady pochodzą z pliku konfiguracyjnego, na który odwiedzający nie mają wpływu.',
    'status.check.policy.secret':
        'Zasady pochodzą z nagłówków żądania z tajnym prefiksem, którego odwiedzający nie mogą odgadnąć.',
    'status.check.policy.unknown': 'Źródło zasad nie jest znane.',
    'status.check.state.title': 'Uprawnienia pliku stanu to 0600',
    'status.check.state.none': 'Plik stanu nie jest używany (nie ustawiono STATE_FILE).',
    'status.check.state.unreadable': 'Nie udało się sprawdzić pliku stanu.',
    'status.check.state.ok':
        'Plik, który zawiera adresy odwiedzających, może czytać tylko użytkownik, jako który działa {product}.',
    'status.check.state.wrong':
        'Plik ma uprawnienia {mode}. Zawiera adresy odwiedzających, więc powinien go czytać tylko użytkownik, jako który działa {product} (0600). {product} ustawi to przy następnym zapisie.',
    'status.check.alerts.title': 'HTTPS dla celów alertów',
    'status.check.alerts.off': 'Alerty są wyłączone.',
    'status.check.alerts.ok': 'Połączenie z każdym celem alertów odbywa się przez HTTPS.',
    'status.check.alerts.plain': plural(
        'Połączenie z {hosts} odbywa się zwykłym http, które {product} akceptuje tylko dla adresów prywatnych i nazw lokalnych. Adresy odwiedzających i etykiety są przesyłane bez szyfrowania, więc upewnij się, że ruch nie opuszcza twojej sieci.',
        'Połączenie z {hosts} odbywa się zwykłym http, które {product} akceptuje tylko dla adresów prywatnych i nazw lokalnych. Adresy odwiedzających i etykiety są przesyłane bez szyfrowania, więc upewnij się, że ruch nie opuszcza twojej sieci.',
        'Połączenie z {hosts} odbywa się zwykłym http, które {product} akceptuje tylko dla adresów prywatnych i nazw lokalnych. Adresy odwiedzających i etykiety są przesyłane bez szyfrowania, więc upewnij się, że ruch nie opuszcza twojej sieci.',
        'Połączenie z {hosts} odbywa się zwykłym http, które {product} akceptuje tylko dla adresów prywatnych i nazw lokalnych. Adresy odwiedzających i etykiety są przesyłane bez szyfrowania, więc upewnij się, że ruch nie opuszcza twojej sieci.',
    ),
    'status.check.lockout.title': 'Blokada po błędnych próbach',
    'status.check.lockout.detail':
        '{limit} błędnych kluczy, kodów lub linków z zaproszenia z jednego adresu w ciągu {minutes} minut blokuje temu adresowi logowanie do końca tych {minutes} minut; w IPv6 blokowana jest cała sieć /56 lub /48, gdy zablokowanych jest kilka jej adresów. Wiele błędnych prób w jednej usłudze z wielu adresów sprawia, że rozpatruje ona tylko jedną próbę logowania co kilka sekund. Po {limit} błędnych hasłach administratora odpowiedź na każde kolejne błędne przychodzi z opóźnieniem; prawidłowe hasło działa zawsze. Te liczby są stałe.',
    'unsaved.title': 'Nie zapisano',
    'unsaved.body':
        'Zmiana działa, ale nie udało się jej zapisać w pliku stanu, więc ponowne uruchomienie {product} by ją cofnęło. Przyczyna jest w dzienniku. Gdy strona Stan przestanie informować, że ostatni zapis się nie powiódł, wykonaj ją ponownie.',
    'unsaved.continue': 'Dalej',
    'unsaved.relink':
        'Nowy link już działa, ale nie udało się go zapisać w pliku stanu: po ponownym uruchomieniu {product} znów działałby stary link, a ten nie. Przyczyna jest w dzienniku.',
};
