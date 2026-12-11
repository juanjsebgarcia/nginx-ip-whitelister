import type { Messages } from './en-GB.ts';

// French (fr), as written in France.
//
// Glossary:
//   service   -> service
//   visitor   -> visiteur
//   key       -> clé
//   invite    -> invitation
//   let in / whitelist -> autoriser, autorisé / liste blanche
//   idle      -> inactif, inactivité
//   lockout   -> blocage
//   live      -> En direct (the switch); a live invite is "active"
//   proxy     -> proxy (reverse proxy -> proxy inverse)
//   label     -> libellé
//   policy    -> politique
//   request   -> requête
//   snippet   -> extrait
//   traffic accounting -> comptage du trafic
//   login, sign-in -> connexion; access -> accès
//   kick      -> expulser
//   revoke    -> révoquer
//   setup     -> configuration; check -> vérification
//   down / up -> descendant / montant
//   invite states -> en attente, en cours, terminée, révoquée, expirée
//   redeemed (an invite) -> ouverte
//
// A space before ":", ";", "?" and inside « » is a no-break space.

const plural = (one: string, other: string) => ({ one, many: other, other });

export const fr: Messages = {
    // ---- the frame of every page ----
    'nav.label': 'Principale',
    'nav.overview': 'Aperçu',
    'nav.sites': 'Services',
    'nav.keys': 'Clés',
    'nav.invites': 'Invitations',
    'nav.setup': 'Configuration',
    'nav.activity': 'Activité',
    'nav.status': 'Statut',
    'frame.skip': 'Aller au contenu',
    'theme.label': 'Thème',
    'theme.current': 'Thème : {name}',
    'theme.auto': "Automatique (selon l'appareil)",
    'theme.light': 'Clair',
    'theme.dark': 'Sombre',
    'theme.contrast': 'Contraste élevé',
    'theme.rain': 'Pluie numérique',
    'theme.hackerman': 'Hackerman',
    'theme.router': 'Routeur, 2004',
    'theme.console': 'Gris console',
    'theme.teletext': 'Télétexte',
    'language.label': 'Langue',
    'language.current': 'Langue : {name}',
    'language.current.auto': 'Langue : Automatique ({name})',
    'language.auto': 'Automatique',
    'lock.attention': {
        one: 'Liste de contrôle de sécurité : {count} point à vérifier',
        many: 'Liste de contrôle de sécurité : {count} de points à vérifier',
        other: 'Liste de contrôle de sécurité : {count} points à vérifier',
    },
    'lock.ok': 'Liste de contrôle de sécurité : aucun problème connu',
    'toolbar.label': 'Actualisation',
    'toolbar.updated': 'Mise à jour : {time}',
    'toolbar.refresh': 'Actualiser',
    'toolbar.live': 'En direct',
    'toolbar.noNew': 'Rien de nouveau depuis le chargement de cette page',
    'toolbar.new': "Nouvelle activité : cette page vient d'être mise à jour",
    'toolbar.newClick': 'Nouvelle activité depuis le chargement de cette page : cliquez pour actualiser',

    // ---- words used in many places ----
    'common.unknown': 'inconnu',
    'common.none': 'aucune',
    'common.on': 'activé',
    'common.off': 'désactivé',
    'common.idleTimeout': "Limite d'inactivité",
    'common.copy': 'Copier',
    'common.siteNamed': 'Service {name}',
    'common.siteQuoted': 'Service « {name} »',
    'col.site': 'Service',
    'col.visitor': 'Visiteur',
    'col.keys': 'Clés',
    'col.key': 'Clé',
    'col.ip': 'IP',
    'col.who': 'Qui',
    'col.country': 'Pays',
    'col.signedIn': 'Connexion',
    'col.timeLeft': 'Temps restant',
    'col.idleLeft': 'Inactivité restante',
    'col.lastSeen': 'Dernière activité',
    'col.requests': 'Requêtes',
    'col.data': 'Données',
    'col.actions': 'Actions',
    'col.activeIps': 'IP actives',
    'col.colour': 'Couleur',
    'col.expiry': 'Expiration',
    'col.lastUsed': 'Dernière utilisation',
    'col.label': 'Libellé',
    'col.status': 'Statut',
    'col.created': 'Création',
    'col.lastProxyRequest': 'Dernière requête du proxy',
    'col.lastTraffic': 'Dernier message de trafic du proxy',
    'data.down': 'descendant',
    'data.up': 'montant',

    // ---- times ----
    'time.justNow': "à l'instant",
    'time.ago': 'il y a {time}',
    'time.under1s': 'moins de 1 s',
    'time.expired': 'expiré',
    'time.none': 'aucune durée',

    // ---- labels the pages make up for keys and invites ----
    'label.hidden': '(masqué)',
    'label.none': '(sans libellé)',
    'label.keyN': 'clé #{n}',
    'label.invite': '{label} (invitation)',
    'label.inviteHint': '(invitation)',

    // ---- what the script says ----
    'js.confirm': 'Confirmer ?',
    'js.copied': 'Copié',
    'js.copyManual': 'Appuyez sur Ctrl+C ou faites un appui long pour copier',
    'js.imIn': 'Je suis dedans.',
    'js.power': 'Alim.',

    // ---- charts ----
    'chart.requests24h': 'Requêtes, dernières 24 heures',
    'chart.data24h': 'Données, dernières 24 heures',
    'chart.dataDown24h': 'Données descendantes, dernières 24 heures',
    'chart.dataUp24h': 'Données montantes, dernières 24 heures',
    'chart.summary': "Dernières 24 heures : {total} au total ; quart d'heure le plus chargé : {peak}",
    'chart.requests': plural('{count} requête', '{count} requêtes'),
    'chart.sent': '{amount} envoyés aux visiteurs',
    'chart.received': '{amount} reçus des visiteurs',

    // ---- overview ----
    'overview.empty': "Aucun service n'a encore été utilisé. Un service apparaît ici dès qu'un visiteur y accède.",
    'overview.lead': '{visitors} sur {sites}.',
    'overview.lead.visitors': plural('{count} visiteur autorisé', '{count} visiteurs autorisés'),
    'overview.lead.sites': plural('{count} service', '{count} services'),
    'stat.visitorsNow': 'Visiteurs en ce moment',
    'stat.dataToday': "Données aujourd'hui",
    'stat.requestsToday': "Requêtes aujourd'hui",
    'stat.pendingInvites': 'Invitations en attente',
    'stat.latestLogin': 'Dernière connexion',
    'stat.notAvailable': 'non disponible',
    'stat.noneYet': "aucune pour l'instant",

    // ---- the network map ----
    'map.title': 'Carte du réseau',
    'map.empty':
        "Personne n'est autorisé en ce moment. Dès que quelqu'un se connecte, il apparaît ici, relié par un trait à chaque service auquel il a accès.",
    'map.head.through': 'autorisés via {product} · {total} en ce moment',
    'map.head.via': 'via {product}',
    'map.noVisitors': 'aucun visiteur',
    'map.visitors': plural('{count} visiteur', '{count} visiteurs'),
    'map.idle': 'inactif',
    'map.idleFor': 'inactif depuis {time}',
    'map.ending': 'se termine',
    'map.left': 'reste {time}',
    'map.seen': 'vu {when}',
    'map.state.ending': 'Bientôt terminé',
    'map.state.idle': 'Inactif',
    'map.state.active': 'Actif',
    'map.group.idle': plural('{count} inactif', '{count} inactifs'),
    'map.group.more': plural('{count} autre', '{count} autres'),
    'map.group.show': 'les afficher',
    'map.group.seeSites': 'voir Services',
    'map.group.idleVisitors': plural('{count} visiteur inactif', '{count} visiteurs inactifs'),
    'map.group.moreVisitors': plural('{count} autre visiteur', '{count} autres visiteurs'),
    'map.group.idleTitle': plural(
        '{count} visiteur inactif : les afficher sur la carte',
        '{count} visiteurs inactifs : les afficher sur la carte',
    ),
    'map.group.moreTitle': plural(
        '{count} autre visiteur, listé sur les pages des services',
        '{count} autres visiteurs, listés sur les pages des services',
    ),
    'map.group.notDrawn': 'Non dessinés',
    'map.group.selectHint': 'Sélectionnez-le pour les afficher sur la carte.',
    'map.group.fullHint': 'La carte est pleine ; ils sont listés sur les pages de leurs services.',
    'map.siteTitle': 'Service {name}, {line}',
    'map.visitorTitle': '{label}, {ip}, autorisé sur {sites}, {line}',
    'map.card.lately': 'Récemment',
    'map.card.down': 'Descendant',
    'map.card.up': 'Montant',
    'map.card.seenFrom': 'Vu depuis',
    'map.card.toVisitors': 'Vers les visiteurs',
    'map.card.fromVisitors': 'Depuis les visiteurs',
    'map.card.quiet': 'Calme',
    'map.card.nobody': "Personne n'est autorisé sur ce service en ce moment.",
    'map.card.andMore': plural('et {count} autre', 'et {count} autres'),
    'device.tv': 'téléviseur',
    'device.phone': 'téléphone',
    'device.tablet': 'tablette',
    'device.computer': 'ordinateur',
    'device.app': 'application',
    'map.legend': 'Chaque trait représente un visiteur autorisé sur un service.',
    'map.legend.traffic':
        'Un trait plus épais transporte plus de données, les points se déplacent dans le sens où il en passe le plus, et un trait en pointillés est inactif.',
    'map.legend.fold': '{a}Replier les visiteurs inactifs{/a}.',
    'map.legend.hiddenSites': plural(
        "{count} autre service n'a pas trouvé place sur la carte ; tous figurent sur la page Services.",
        "{count} autres services n'ont pas trouvé place sur la carte ; tous figurent sur la page Services.",
    ),
    'map.words.title': 'Les services et les visiteurs autorisés sur chacun',
    'map.words.visitor': '{who}, {ip}, temps restant : {left}, dernière activité : {seen}',

    // ---- services ----
    'sites.empty': "Aucun service n'a encore été utilisé.",
    'crumbs.label': "Fil d'Ariane",
    'site.rulesPerRequest':
        'La politique de ce service arrive avec chaque requête ; ses règles ne sont donc pas affichées ici.',
    'site.rules': 'Un accès dure {fixed} au plus et prend fin après {idle} sans requête ; {keys}.',
    'site.rules.keys': plural('{count} clé', '{count} clés'),
    'site.activity24h': 'Activité, dernières 24 heures',
    'site.chartsNote': 'Les graphiques sont gardés en mémoire et repartent de zéro au redémarrage de {product}.',
    'site.visitors': 'Visiteurs',
    'site.nobody': "Personne n'est autorisé en ce moment.",
    'site.you': 'vous',
    'site.kick': 'Expulser',
    'site.kickIp': 'Expulser {ip}',
    'site.kickEveryone': 'Expulser tout le monde',
    'site.confirmKick': 'Expulser {ip} ? Cette adresse devra se reconnecter.',
    'site.confirmKickAll': 'Vider tout ce service ? Tout le monde devra se reconnecter.',
    'site.keyExpired': 'clé expirée',
    'site.keyEndsIn': 'la clé expire dans {time}',
    'site.notSinceStart': 'pas depuis le démarrage',
    'bykey.title': 'Par clé',
    'bykey.basisBoth':
        "Depuis le démarrage de {product}, par volume de données. Pour chaque clé, la barre du haut, {down}descendant, correspond à ce qui a été envoyé à ses visiteurs, et la barre du bas, plus pâle, {up}montant, à ce qu'ils ont envoyé ; les deux sont à la même échelle.",
    'bykey.basisData': 'Depuis le démarrage de {product}, par volume de données envoyées.',
    'bykey.basisRequests': 'Depuis le démarrage de {product}, par nombre de requêtes autorisées.',
    'bykey.empty': "Rien n'a encore été compté.",
    'bykey.unattributed': '(non attribué)',
    'notFound.title': 'Introuvable',
    'notFound.site': "Ce service n'existe pas.",
    'notFound.visitor': "Cette adresse n'est plus dans la liste : elle a été expulsée, ou son accès a pris fin.",
    'notFound.backSites': 'Retour aux services',
    'notFound.backSite': 'Retour au service',

    // ---- one visitor ----
    'visitor.title': 'Visiteur {ip}',
    'visitor.details': 'Détails',
    'visitor.copyIp': "Copier l'IP",
    'visitor.letInBy': 'Autorisé par',
    'visitor.viaInvite': 'une invitation, {b}{label}{/b}',
    'visitor.viaKeyHint': 'une clé ({hint})',
    'visitor.viaKey': 'la clé {b}{label}{/b}',
    'visitor.signedInAgo': '{when} (il y a {time})',
    'visitor.accessEnds': "Fin de l'accès",
    'visitor.accessEndsIn': '{when}, dans {time}',
    'visitor.idleNone': 'aucune : seule la durée ci-dessus y met fin',
    'visitor.idleEnds': "l'accès prend fin dans {time} sans requête",
    'visitor.itsKey': 'Sa clé',
    'visitor.events': 'Derniers événements',
    'visitor.noEvents': "Rien n'a été enregistré pour cette adresse.",
    'visitor.eventsNote':
        "Les événements ne sont gardés qu'en mémoire ; les plus anciens sont supprimés, et tous sont perdus au redémarrage de {product}.",

    // ---- the activity feed ----
    'activity.note': plural(
        "Le dernier événement de sécurité ({count}) : connexions, déconnexions, expulsions, invitations, clés erronées et échecs de connexion à l'administration. Les événements ne sont gardés qu'en mémoire : la liste en contient 500 au plus et repart vide au redémarrage de {product}.",
        "Les {count} derniers événements de sécurité, du plus récent au plus ancien : connexions, déconnexions, expulsions, invitations, clés erronées et échecs de connexion à l'administration. Ils ne sont gardés qu'en mémoire : la liste en contient 500 au plus et repart vide au redémarrage de {product}.",
    ),
    'activity.empty': "Il ne s'est rien passé depuis le démarrage de {product}.",
    'severity.info': 'Info',
    'severity.notice': 'Avis',
    'severity.warning': 'Avertissement',
    'severity.alert': 'Alerte',
    'event.login': '{b}{label}{/b} a ouvert une session sur {site} depuis {ip}',
    'event.aKey': 'Une clé',
    'event.logout': '{label} a fermé sa session sur {site}',
    'event.aVisitor': 'Un visiteur',
    'event.kick': "{ip} : expulsion du service {site} depuis les pages d'administration",
    'event.anAddress': 'Une adresse',
    'event.kickAll': "Tout le monde a été expulsé du service {site} depuis les pages d'administration",
    'event.inviteCreated': 'Invitation {b}{label}{/b} créée sur {site}',
    'event.inviteRedeemed': 'Invitation {b}{label}{/b} ouverte sur {site} depuis {ip}',
    'event.inviteReuse': 'Invitation {b}{label}{/b} sur {site} ouverte depuis un autre réseau, {ip}, et refusée',
    'event.inviteRevoked': 'Invitation {b}{label}{/b} sur {site} révoquée',
    'event.inviteRelinked': "Nouveau lien émis pour l'invitation {b}{label}{/b} sur {site}",
    'event.failedAttempt': 'Une clé ou un code erroné a été essayé sur {site} depuis {ip}',
    'event.adminLoginFailed': "Un mot de passe d'administration erroné a été essayé depuis {ip}",
    'event.lockout':
        '{ip} a fait trop de tentatives erronées sur {site} et ne peut plus se connecter pendant un moment',
    'event.adminLockout':
        "{ip} a saisi trop de mots de passe d'administration erronés : les suivants erronés sont répondus avec un délai",
    'event.testAlertOk': 'Alerte de test envoyée à {host} : OK',
    'event.testAlertFailed': 'Alerte de test envoyée à {host} : échec',
    'event.times': plural('({count} fois)', '({count} fois)'),

    // ---- keys ----
    'keys.note':
        'Les clés sont désignées par leur libellé, jamais affichées en entier. Les totaux comptent depuis le démarrage de {product}. Une clé sans libellé est affichée sous la forme « clé #N », avec ses premiers et derniers caractères.',
    'keys.empty':
        "Aucune clé n'est connue. Les clés sont listées quand la politique vient d'un fichier de configuration (CONFIG_FILE) et qu'un service a des clés.",
    'keys.neverExpires': "N'expire jamais",
    'keys.expired': 'Expirée',
    'keys.expiresSoon': 'Expire bientôt',
    'keys.valid': 'Valide',
    'keys.since': 'depuis le {when}',
    'keys.until': "jusqu'au {when}",

    // ---- invites ----
    'invites.unavailable':
        'Les invitations ne sont pas disponibles : il faut que la politique soit dans un fichier de configuration (CONFIG_FILE).',
    'invites.memoryOnly':
        "Les invitations ne sont gardées qu'en mémoire et seront perdues au redémarrage de {product}. Définissez STATE_FILE pour les conserver.",
    'invites.noKeys': "Ce service n'a pas de clé : il autorise tout le monde et n'a pas besoin d'invitations.",
    'invites.placeholder': 'Pour qui ?',
    'invites.linkWorksFor': 'Lien valable pendant',
    'invites.accessLasts': "Durée de l'accès",
    'invites.create': "Créer l'invitation",
    'invites.new.title': 'Créer une invitation pour le service « {site} »',
    'invites.hint': "Après la création d'une invitation, son lien et un code QR sont affichés une seule fois.",
    'invites.hintPublicUrl':
        'Définissez {c}publicUrl{/c} pour ce service dans le fichier de configuration pour obtenir un lien complet et un code QR.',
    'invites.hours': plural('{count} heure', '{count} heures'),
    'invites.days': plural('{count} jour', '{count} jours'),
    'invites.newLink': 'Nouveau lien',
    'invites.newLink.title': "Nouveau lien pour l'invitation « {label} »",
    'invites.newLink.warning':
        "Créer un nouveau lien remplace l'actuel : le lien et le code QR déjà partagés cesseront de fonctionner.",
    'invites.newLink.facts':
        "Pour « {label} » sur le service « {site} ». Le nouveau lien peut être ouvert pour la première fois jusqu'au {until}, comme l'ancien. L'accès dure {duration} ; limite d'inactivité : {idle}.",
    'invites.newLink.confirm': 'Créer le nouveau lien',
    'invites.relinked.title': 'Nouveau lien créé',
    'invites.error.notPending':
        'Un nouveau lien ne peut être créé que pour une invitation encore en attente : ni ouverte, ni expirée, ni révoquée.',
    'invites.minutes': { one: '{count} minute', many: '{count} minutes', other: '{count} minutes' },
    'invites.custom': 'Personnalisé…',
    'invites.customHint': 'utilisé si « Personnalisé » est choisi',
    'invites.customAmount': '{field} : durée personnalisée',
    'invites.customUnit': '{field} : unité',
    'invites.unit.minutes': 'minutes',
    'invites.unit.hours': 'heures',
    'invites.unit.days': 'jours',
    'invites.error.customWhole': '{field} : indiquez la durée personnalisée par un nombre entier, sans décimales.',
    'invites.error.customRange': '{field} : une durée personnalisée doit être comprise entre {min} et {max}.',
    'invites.error.idleLonger': "La limite d'inactivité ({idle}) ne peut pas dépasser la durée de l'accès ({access}).",
    'invites.idleDefault': 'valeur du service',
    'invites.idleNone': "aucune (seule la durée de l'accès y met fin)",
    'invites.none': 'Aucune invitation.',
    'invites.badge.pending': 'En attente',
    'invites.badge.active': 'En cours',
    'invites.badge.ended': 'Terminée',
    'invites.badge.revoked': 'Révoquée',
    'invites.badge.expired': 'Expirée',
    'invites.pendingUntil': "en attente jusqu'au {time}",
    'invites.redeemedActive': "ouverte par {ip} le {at}, accès jusqu'au {ends}",
    'invites.redeemedEnded': 'ouverte par {ip} le {at}, accès terminé plus tôt (inactivité ou expulsion)',
    'invites.revokedAt': 'révoquée le {time}',
    'invites.expiredUnused': 'expirée le {time}, jamais utilisée',
    'invites.redeemedExpired': 'ouverte par {ip} le {at}, expirée le {ends}',
    'invites.revoke': 'Révoquer',
    'invites.revokeTitle': 'désactiver ce lien',
    'invites.confirmRevoke':
        'Révoquer cette invitation ? Son lien cesse de fonctionner, et son IP est retirée si elle a été utilisée.',
    'invites.back': 'Retour aux invitations',
    'invites.error.method': "Requête d'invitation avec la méthode {method}.",
    'invites.error.unavailable':
        'Les invitations nécessitent la politique dans un fichier de configuration (CONFIG_FILE) et ne sont pas disponibles ici.',
    'invites.error.body': 'Le corps de la requête est absent ou trop volumineux.',
    'invites.error.token': "Requête d'invitation avec un jeton absent ou erroné.",
    'invites.error.noKeys': 'Une invitation ne peut être créée que pour un service qui a des clés.',
    'invites.error.labelRequired': 'Le libellé est obligatoire.',
    'invites.error.labelLong': 'Le libellé dépasse {max} caractères.',
    'invites.error.labelControl': 'Le libellé contient un caractère de contrôle ou invisible.',
    'invites.error.times': 'Choisissez une des durées proposées.',
    'invites.error.limit':
        "Le service « {site} » a déjà {max} invitations actives (en attente ou en cours), ce qui est la limite. Révoquez-en une d'abord.",
    'invites.error.noSuch': "Cette invitation n'existe pas.",
    'invites.error.notLive': "Cette invitation n'est plus active : il n'y a rien à révoquer.",
    'invites.created.title': 'Invitation créée',
    'invites.created.body':
        "Pour « {label} » sur le service « {site} ». Le lien peut être ouvert pour la première fois jusqu'au {until}. Une fois ouvert, il ne fonctionne que depuis ce réseau, pendant {duration}.",
    'invites.created.once':
        "{b}Ce lien n'est affiché qu'une seule fois.{/b} {product} ne conserve pas le jeton et ne peut donc pas l'afficher de nouveau.",
    'invites.created.qrLabel': "Code QR du lien d'invitation",
    'invites.created.qrCaption':
        "Scannez ce code avec l'appareil de l'invité pour y ouvrir le lien. Le premier réseau qui l'ouvre est celui qui obtient l'accès.",
    'invites.created.qrRefused':
        "Aucun code QR n'est affiché : le lien dépasse les {max} octets que {product} peut y mettre. Copiez plutôt le lien.",
    'invites.created.noPublicUrl':
        "Ce service n'a pas de réglage {c}publicUrl{/c} : seule la fin du lien est affichée, sans code QR. Ajoutez-la à l'adresse du service, par exemple {c}https://your.domain{/c} suivi du texte ci-dessus.",

    // ---- the Setup page, and what a service's page says of it ----
    'setup.title': 'Configuration du proxy',
    'setup.pointer':
        'Le texte à coller dans le proxy et le bouton « Vérifier la configuration » de ce service se trouvent sur la {a}page Configuration{/a}.',
    'setup.intro':
        "Pour chaque service : le texte à coller dans le proxy inverse, et un bouton « Vérifier la configuration » qui prouve si le proxy est correctement configuré. Les extraits ne contiennent ni clé, ni code, ni mot de passe : seulement le nom du service, l'adresse de {product}, des ports et des délais.",
    'setup.once.title': 'Réglage global obligatoire pour le trafic',
    'setup.global.off':
        "Le comptage du trafic est désactivé ({c}TRAFFIC_SYSLOG_PORT{/c} n'est pas défini) : le proxy n'a donc besoin d'aucun réglage global, seulement du texte de chaque service ci-dessous.",
    'setup.global.lead':
        "Le comptage du trafic a besoin d'une ligne pour tout Nginx Proxy Manager, et non pour chaque hôte proxy. Sans elle, les hôtes proxy ci-dessous sont refusés, car le nom du format est inconnu.",
    'setup.global.step.file':
        "Mettez cette ligne dans le fichier {file} (dans le volume {c}/data{/c} ; créez le fichier s'il n'existe pas) :",
    'setup.global.step.restart': 'Redémarrez Nginx Proxy Manager.',
    'setup.global.working': 'Les messages de trafic arrivent. Acceptés depuis le démarrage de {product} : {accepted}.',
    'setup.global.notSeen': 'Pas encore vu',
    'setup.global.notSeenDetail':
        "Aucun message de trafic n'est arrivé depuis le démarrage de {product}. Vérifiez que la ligne ci-dessous est en place et que Nginx Proxy Manager a été redémarré, que chaque hôte proxy contient son texte de cette page et que le proxy peut joindre {address} en UDP. Ouvrez ensuite un service à travers le proxy.",
    'setup.global.ignored':
        "Messages arrivés mais ignorés : {ignored}. Leur expéditeur n'est pas autorisé, ou ce ne sont pas des lignes de journal de nginx ; voir {a}Comptage du trafic sur la page Statut{/a}.",
    'setup.once.nginx':
        'nginx seul a besoin de la même ligne dans son bloc {c}http{/c} ; le texte « nginx seul » de chaque service, plus bas, la contient.',
    'setup.never': 'Jamais',
    'setup.sinceStart': 'depuis le démarrage de {product}',
    'setup.lookedRight': 'Semblait correcte',
    'setup.lookedWrong': 'Semblait incorrecte',
    'setup.state.proxyOk': 'Le proxy interroge',
    'setup.state.proxyNever': "Le proxy n'a rien demandé",
    'setup.state.proxyWrong': 'Requête du proxy incorrecte',
    'setup.state.traffic': 'Le trafic arrive',
    'setup.state.noTraffic': 'Pas encore de trafic',
    'setup.check': 'Vérifier la configuration',
    'setup.checkAgain': 'Vérifier à nouveau',
    'setup.checkFor': 'Vérifier la configuration du service {site}',
    'setup.checkAgainFor': 'Vérifier à nouveau le service {site}',
    'setup.checkNote':
        "Prouve que le proxy inverse interroge {product} pour ce service et lui envoie ce dont {product} a besoin. La vérification crée un lien qui fonctionne une seule fois, pendant {minutes} minutes ; l'ouvrir n'autorise personne.",
    'setup.started': 'Vérification lancée à {time}.',
    'setup.open':
        "Ouvrez ce lien {b}sur un téléphone en données mobiles, Wi-Fi désactivé{/b}, pour que la requête vienne de l'extérieur de votre réseau domestique :",
    'setup.noPublicUrl':
        "Ce service n'a pas de réglage {c}publicUrl{/c} : seule la fin du lien est affichée. Faites-la précéder de l'adresse du service, par exemple {c}https://your.domain{/c} suivi du texte ci-dessus.",
    'setup.expect':
        "Le téléphone affichera très probablement une page d'erreur (\"403 Forbidden\"). C'est normal : le lien n'autorise personne, il permet seulement à {product} de voir ce que le proxy envoie. Il est enregistré une seule fois, fonctionne jusqu'à {time} et n'est gardé qu'en mémoire. Appuyez ensuite sur Actualiser en haut de cette page (ou activez En direct).",
    'setup.badge.pass': 'OK',
    'setup.badge.warn': 'Avertissement',
    'setup.badge.fail': 'Problème',
    'setup.badge.info': 'Remarque',
    'setup.badge.wait': 'En attente',
    'setup.verdict.pass':
        'Toutes les vérifications sont réussies : le proxy envoie à {product} ce dont il a besoin pour ce service.',
    'setup.verdict.warn': plural(
        'Le proxy atteint {product}, avec {count} avertissement : voir ci-dessous.',
        'Le proxy atteint {product}, avec {count} avertissements : voir ci-dessous.',
    ),
    'setup.verdict.fail': plural('{count} problème trouvé.', '{count} problèmes trouvés.'),
    'setup.verdict.alsoWarn': plural('Et {count} avertissement.', 'Et {count} avertissements.'),
    'setup.verdict.below': "Chacun indique ci-dessous ce qu'il faut changer.",
    'setup.paste': 'À coller dans le proxy',
    'setup.upstreamExplicit': "L'adresse de {product} dans ces extraits, {address}, vient de {c}PROXY_UPSTREAM{/c}.",
    'setup.upstream.lead':
        "Ces extraits joignent {product} à l'adresse {address}. {product} ne peut pas savoir comment votre proxy le joint ; vérifiez donc ceci :",
    'setup.upstream.host':
        "{host} est le nom du conteneur de {product} sur le réseau Docker qu'il partage avec le proxy ({hostname} dans le fichier compose d'exemple).",
    'setup.upstream.port': '{port} est {c}PORT{/c}.',
    'setup.upstream.change':
        "Si le proxy le joint par un autre nom ou une autre adresse, changez-le dans le texte que vous collez, ou définissez {c}PROXY_UPSTREAM{/c} (par exemple {example}) et ces extraits l'utiliseront.",
    'setup.headerMode':
        'Ce {product} prend sa politique dans les en-têtes des requêtes : le proxy a donc aussi besoin de ses lignes {c}proxy_set_header x-nipw-...{/c} dans le même bloc {c}location = /__auth{/c}. Elles contiennent vos clés et ne sont donc jamais affichées ici.',
    'setup.npm.intro':
        "Modifiez l'hôte proxy, ouvrez son onglet {b}Advanced{/b} et collez ceci dans « Custom Nginx Configuration » :",
    'setup.npm.alsoOnce': 'Il faut aussi la ligne unique pour tout Nginx Proxy Manager, {a}en haut de cette page{/a}.',
    'setup.nginx.summary': 'nginx seul',
    'setup.nginx.intro':
        'Pour nginx sans Nginx Proxy Manager. Le module {c}auth_request{/c} est nécessaire (vérifiez avec {c}nginx -V{/c}). Les commentaires indiquent dans quel bloc va chaque partie.',
    'setup.caddy.summary': 'Caddy (non testé)',
    'setup.caddy.intro': "Adapté de l'exemple du projet d'origine et pas encore testé avec cette version.",
    'setup.caddy.traffic':
        "Le comptage du trafic ne lit que le journal d'accès de nginx : il n'y a donc rien pour lui ici.",
    'setup.tooMany':
        "{max} vérifications sont déjà en attente, ce qui est la limite. Attendez que l'une d'elles se termine (elles prennent fin après {minutes} minutes) et réessayez.",

    // ---- what the setup checker found ----
    'probe.reached.title': 'La requête est arrivée à {product}',
    'probe.reached.detail': 'À {time}, depuis {browser}.',
    'probe.browser.on': '{browser} sur {system}',
    'probe.browser.unknown': 'un client inconnu (pas de User-Agent)',
    'probe.browser.other': 'un autre client',
    'probe.waiting.title': "En attente de l'ouverture du lien",
    'probe.waiting.detail': "Rien n'est encore arrivé. Le lien fonctionne jusqu'à {time}.",
    'probe.expired.title': "Aucune requête contenant le lien n'est arrivée à {product}",
    'probe.expired.detail':
        "Le lien n'a pas été ouvert à temps, ou le proxy n'a jamais interrogé {product} à son sujet. Vérifiez que l'extrait est enregistré sur l'hôte proxy qui sert ce service, que cet hôte est activé, et que l'adresse après proxy_pass permet bien au proxy de joindre {product} (sinon, son journal d'erreurs indique \"host not found\" ou \"connect() failed\"). Relancez ensuite la vérification.",
    'probe.uri.ok.title': 'X-Original-URI est arrivé',
    'probe.uri.ok.detail': "{product} a vu l'adresse demandée par le visiteur, là où il cherche une clé.",
    'probe.uri.missing.title': 'Pas de X-Original-URI',
    'probe.uri.missing.detail': 'Une requête pour ce service est arrivée à {product} à {time} sans X-Original-URI.',
    'probe.uri.fix':
        'Ajoutez "proxy_set_header X-Original-URI $request_uri;" dans le bloc "location = /__auth". Sans cela, {product} ne voit pas l\'adresse demandée par le visiteur, donc ni ce lien ni aucune clé.',
    'probe.other.title': 'Le proxy interroge bien {product} pour ce service',
    'probe.other.detail': plural(
        '{count} requête pour ce service est arrivée à {product} depuis le début de la vérification, mais aucune avec le lien. Si le lien a été ouvert, X-Original-URI ne transporte pas l\'adresse entière : il faut $request_uri (et non $uri, qui omet tout ce qui suit le "?").',
        '{count} requêtes pour ce service sont arrivées à {product} depuis le début de la vérification, mais aucune avec le lien. Si le lien a été ouvert, X-Original-URI ne transporte pas l\'adresse entière : il faut $request_uri (et non $uri, qui omet tout ce qui suit le "?").',
    ),
    'probe.site.ok.title': 'Le proxy a demandé ce service',
    'probe.site.other.title': 'Le proxy a demandé un autre service',
    'probe.site.other.impossible':
        "La requête est arrivée à {product} sous la forme {asked}, qui n'est pas un nom de service possible (lettres et chiffres uniquement), alors qu'il s'agit ici du service {site}.",
    'probe.site.other.known':
        "La requête est arrivée à {product} sous la forme {asked}, qui désigne le service {other}, alors qu'il s'agit ici du service {site}.",
    'probe.site.other.unknown':
        "La requête est arrivée à {product} sous la forme {asked}, qui n'est pas un service connu de {product}, alors qu'il s'agit ici du service {site}.",
    'probe.site.other.fix':
        "Remplacez la fin de la ligne proxy_pass par {fix}. En l'état, cet hôte proxy partage les clés et la liste blanche de l'autre service, ou est refusé.",
    'probe.forwarded.missing.title': 'Pas de X-Forwarded-For',
    'probe.forwarded.missing.detail':
        'Le proxy n\'a pas indiqué qui est le visiteur : {product} refuse donc toutes les requêtes. Ajoutez "proxy_set_header X-Forwarded-For $realip_remote_addr;" dans le bloc "location = /__auth".',
    'probe.forwarded.many.title': plural(
        'X-Forwarded-For contenait {count} adresse',
        'X-Forwarded-For contenait {count} adresses',
    ),
    'probe.forwarded.many.detail':
        'Sa valeur était "{shown}". {product} a besoin d\'une seule adresse et refuse une liste. Utilisez "proxy_set_header X-Forwarded-For $realip_remote_addr;", et non $proxy_add_x_forwarded_for, qui ajoute l\'adresse à ce que le visiteur a envoyé.',
    'probe.forwarded.invalid.title': "X-Forwarded-For n'était pas une adresse IP",
    'probe.forwarded.invalid.detail':
        'Sa valeur était "{shown}". Utilisez "proxy_set_header X-Forwarded-For $realip_remote_addr;".',
    'probe.forwarded.one.title': 'X-Forwarded-For contenait une seule adresse valide',
    'probe.address.proxy.title': "L'adresse était celle du proxy, pas celle d'un visiteur",
    'probe.address.proxy.detail':
        'X-Forwarded-For valait {ip}, qui est l\'adresse de votre proxy lui-même : utilisez "proxy_set_header X-Forwarded-For $realip_remote_addr;". Si c\'est déjà le cas, le lien a été ouvert depuis la machine où tourne le proxy : ouvrez-le plutôt depuis un téléphone en données mobiles.',
    'probe.address.private.title': "L'adresse était une adresse privée",
    'probe.address.private.detail':
        "X-Forwarded-For valait {ip}, qui n'est pas une adresse sur Internet. Si le lien a été ouvert depuis le réseau domestique, relancez la vérification depuis un téléphone en données mobiles (Wi-Fi désactivé). S'il a été ouvert de l'extérieur, quelque chose devant le proxy (un routeur qui réécrit les adresses, la redirection de ports de Docker, un autre proxy ou un CDN) masque les visiteurs : ils partageraient tous cette même adresse, et une seule connexion les autoriserait tous. Faites d'abord en sorte que le proxy voie la véritable adresse (nginx : le module real_ip).",
    'probe.address.public.title': "L'adresse était une adresse publique",
    'probe.address.public.detail': "{ip}. Ce doit être l'adresse du téléphone, pas celle de votre domicile.",
    'probe.address.countryUnknown': 'pays inconnu',
    'probe.realip.title': "real_ip modifie l'adresse du visiteur",
    'probe.realip.detail':
        "La connexion venait de {peer}, et les réglages real_ip de nginx la transforment en {claimed}, une adresse prise dans un en-tête de la requête. {product} admet selon l'adresse de la connexion, donc personne ne peut choisir la sienne avec cet en-tête. Si le proxy est derrière un CDN, tous les visiteurs arrivent par le CDN et partagent ses adresses : configurez real_ip pour ce CDN seul, comme le décrit « Behind a CDN » dans la documentation de configuration du proxy. Sinon, rien n'est à changer.",
    'probe.headers.needed.title': 'Les en-têtes de politique sont arrivés',
    'probe.headers.needed.detail': plural(
        "{count} en-tête x-nipw-* accompagnait la requête, comme ce mode l'exige. {product} ne peut pas savoir d'ici si c'est le proxy ou le visiteur qui l'a défini.",
        "{count} en-têtes x-nipw-* accompagnaient la requête, comme ce mode l'exige. {product} ne peut pas savoir d'ici si c'est le proxy ou le visiteur qui les a définis.",
    ),
    'probe.headers.missing.title': "Aucun en-tête de politique n'est arrivé",
    'probe.headers.missing.detail':
        'Ici, {product} prend la politique dans les en-têtes x-nipw-* et aucun n\'accompagnait la requête : elle est donc refusée. Ajoutez les lignes proxy_set_header correspondantes dans le bloc "location = /__auth".',
    'probe.headers.none.title': "Aucun en-tête x-nipw-* n'est arrivé",
    'probe.headers.none.detail': "La politique vient du fichier de configuration : aucun n'est nécessaire.",
    'probe.headers.extra.title': 'Des en-têtes x-nipw-* sont arrivés',
    'probe.headers.extra.detail': plural(
        "{count} en-tête x-nipw-* accompagnait la requête. La politique vient du fichier de configuration : il ne change donc rien et peut être retiré du proxy ; si le proxy ne le définit pas, c'est le visiteur qui l'a envoyé, et le proxy l'a transmis. C'est sans conséquence ici, mais avec LEGACY_HEADERS cela permettrait à un visiteur d'écrire sa propre politique.",
        "{count} en-têtes x-nipw-* accompagnaient la requête. La politique vient du fichier de configuration : ils ne changent donc rien et peuvent être retirés du proxy ; si le proxy ne les définit pas, c'est le visiteur qui les a envoyés, et le proxy les a transmis. C'est sans conséquence ici, mais avec LEGACY_HEADERS cela permettrait à un visiteur d'écrire sa propre politique.",
    ),
    'probe.answer.title': '{product} a répondu {status}',
    'probe.answer.allowed':
        "L'adresse était déjà autorisée (ou le service l'autorise sans clé) : le téléphone a donc vu le service. La vérification elle-même n'autorise personne.",
    'probe.answer.refused':
        "Le téléphone a vu une page d'erreur, ce qui est correct : la vérification n'autorise personne, et un visiteur sans clé est refusé.",
    'problem.noForwarded': 'pas de X-Forwarded-For',
    'problem.proxyOwn': "X-Forwarded-For était l'adresse du proxy lui-même",
    'problem.noUri': 'pas de X-Original-URI',

    // ---- status ----
    'status.intro':
        "Comment cette instance est configurée, et si ses composants fonctionnent. Rien sur cette page n'est secret : les clés, les secrets des codes à usage unique, les mots de passe, les jetons et la partie privée des adresses d'alerte ne sont jamais affichés.",
    'status.version': 'Version',
    'status.commit': 'Construit à partir du commit',
    'status.commitUnknown':
        "(non défini : {product} tourne à partir des sources, ou l'image a été construite sans {variable})",
    'status.started': 'Démarrage',
    'status.up': '(en service depuis {time})',
    'status.checklist': 'Points de sécurité',
    'status.badge.ok': 'OK',
    'status.badge.warn': 'À vérifier',
    'status.badge.info': 'Remarque',
    'status.geoip': 'Base de données GeoIP',
    'status.policy': 'Politique',
    'status.policy.source': 'Source de la politique : {source}',
    'status.policy.file': 'fichier de configuration {path}',
    'status.policy.secret': 'en-têtes de requête avec un préfixe secret (HEADER_SECRET)',
    'status.policy.legacy': 'en-têtes de requête {c}x-nipw-*{/c} simples (LEGACY_HEADERS)',
    'status.policy.legacyWarning':
        'LEGACY_HEADERS est activé : les visiteurs peuvent envoyer eux-mêmes des en-têtes x-nipw-*, sauf si le proxy les efface tous sans exception. Passez à CONFIG_FILE ou à HEADER_SECRET.',
    'status.policy.perRequest':
        'La politique de chaque service arrive avec chaque requête : les services et leurs règles ne peuvent donc pas être listés ici.',
    'status.policy.secretsNote':
        'Les clés et les secrets des codes à usage unique ne sont jamais affichés, ni ici ni ailleurs.',
    'status.site.totp': 'Code à usage unique',
    'status.site.countries': 'Pays',
    'status.site.alwaysLetIn': 'Adresses toujours autorisées',
    'status.site.endsAfterIdle': 'Fin après inactivité',
    'status.site.liveInvites': 'Invitations actives',
    'status.countries.any': 'tous',
    'status.countries.allowed': 'autorisés : {list}',
    'status.countries.denied': 'refusés : {list}',
    'status.keys.noneNote': '(toute personne qui satisfait aux autres règles est autorisée)',
    'status.keys.line': '{keys} : {details}',
    'status.keys.count': plural('{count} clé', '{count} clés'),
    'status.keys.labelled': plural('{count} avec libellé', '{count} avec libellé'),
    'status.keys.unlabelled': plural('{count} sans libellé', '{count} sans libellé'),
    'status.keys.expiringSoon': plural('{count} expire dans les 7 jours', '{count} expirent dans les 7 jours'),
    'status.keys.expired': plural('{count} expirée', '{count} expirées'),
    'status.state': "Fichier d'état",
    'status.state.off':
        "Désactivé : les listes blanches et les invitations ne sont gardées qu'en mémoire et sont perdues au redémarrage de {product} (STATE_FILE n'est pas défini).",
    'status.state.path': 'Chemin',
    'status.state.lastWrite': 'Dernière écriture réussie',
    'status.state.size': 'Taille',
    'status.state.entries': 'Entrées de liste blanche',
    'status.state.failing':
        'La dernière écriture a échoué ; {product} réessaie chaque seconde. Le journal en donne la raison.',
    'site.chartsNote.kept': "Les graphiques sont conservés dans le fichier d'état et survivent à un redémarrage.",
    'visitor.eventsNote.kept': "Les événements sont conservés 90 jours dans le fichier d'état.",
    'activity.note.kept':
        "Événements de sécurité, les plus récents en premier. 500 au plus sont affichés ; le fichier d'état les conserve 90 jours.",
    'activity.empty.kept': "Il ne s'est encore rien passé.",
    'keys.note.kept':
        "Les clés sont désignées par leur libellé, jamais affichées en entier. Les totaux comptent depuis le début de l'historique du trafic. Une clé sans libellé est affichée sous la forme « clé #N », avec ses premiers et derniers caractères.",
    'event.trafficReset': "L'historique du trafic et les totaux ont été supprimés depuis les pages d'administration",
    'status.state.memory': 'en mémoire',
    'status.state.schema': 'Version du schéma',
    'status.state.lastFlush': 'Dernier enregistrement du trafic',
    'status.state.rows': 'Lignes par table',
    'status.state.oldest': 'Données de trafic les plus anciennes',
    'status.state.preferences': 'Choix mémorisés',
    'status.state.preferences.browser': "conservés par chaque navigateur (STATE_FILE n'est pas défini)",
    'status.state.preferences.unset': 'non choisi',
    'status.state.preferences.follows': 'non choisie (selon le navigateur)',
    'status.state.preferences.theme': 'Thème : {name}',
    'status.state.preferences.language': 'Langue : {name}',
    'status.state.preferences.live': 'En direct : {state}',
    'status.reset.button': 'Réinitialiser les données de trafic',
    'status.reset.note':
        "Supprime l'historique du trafic et les totaux, après une confirmation. Les personnes autorisées et les invitations sont conservées.",
    'status.reset.title': 'Réinitialiser les données de trafic ?',
    'status.reset.warning':
        "Cette action supprime tout l'historique du trafic et tous les totaux. Les personnes autorisées et les invitations sont conservées.",
    'status.reset.confirm': 'Supprimer les données de trafic',
    'status.reset.cancel': 'Annuler',
    'status.reset.done': "L'historique du trafic et les totaux ont été supprimés.",
    'status.alerts': 'Alertes',
    'status.offUnset': "Désactivé ({variable} n'est pas défini).",
    'status.stateLabel': 'État',
    'status.alerts.destination': 'Destination',
    'status.alerts.secretRest': "(le reste de l'adresse est secret et n'est pas affiché)",
    'status.alerts.lastDelivery': 'Dernier envoi',
    'status.alerts.lastTest': 'Dernier test',
    'status.alerts.nothing': "rien n'a encore été envoyé",
    'status.alerts.delivered': 'Remis',
    'status.alerts.failed': 'Échec',
    'status.alerts.send': 'Envoyer une alerte de test',
    'status.alerts.sendTo': 'Envoyer une alerte de test à la destination {name}',
    'status.alerts.limited':
        "Aucun test n'a été envoyé : il en est parti un vers {host} il y a moins de {seconds} secondes. Patientez un instant et appuyez de nouveau sur le bouton.",
    'status.alerts.testOk': 'Alerte de test envoyée à {host} : OK. Elle devrait déjà être arrivée.',
    'status.alerts.testFailed': 'Alerte de test envoyée à {host} : échec.',
    'status.alerts.note':
        "Un test est une vraie notification, marquée comme test et envoyée comme toutes les autres alertes ; cette page attend la réponse jusqu'à 5 secondes. Au plus un test par destination toutes les {seconds} secondes.",
    'status.traffic': 'Comptage du trafic',
    'status.traffic.udp': 'Écoute sur (UDP)',
    'status.traffic.upload': 'Comptage du trafic montant',
    'status.traffic.uploadOff': "(TRAFFIC_UPLOAD n'est pas défini)",
    'status.traffic.accepted': 'Paquets acceptés',
    'status.traffic.ignored': 'Paquets ignorés',
    'status.traffic.note':
        "Compté depuis le démarrage de {product}. Un paquet est ignoré quand son expéditeur n'est pas autorisé ou que ce n'est pas une ligne de journal de nginx.",
    'status.admin': "Pages d'administration",
    'status.admin.listening': 'Écoute sur',
    'status.admin.bind': '{host}, port {port}',
    'status.admin.allInterfaces': 'toutes les interfaces',
    'status.admin.theme': 'Thème par défaut',
    'status.admin.language': 'Langue par défaut',
    'status.check.password.title': "Longueur du mot de passe d'administration",
    'status.check.password.ok': "Le mot de passe d'administration compte au moins {min} caractères.",
    'status.check.password.short': "Le mot de passe d'administration compte moins de {min} caractères.",
    'status.check.bind.title': "Pages d'administration sur une adresse de bouclage ou privée",
    'status.check.bind.unknown': "L'adresse sur laquelle écoutent les pages d'administration n'est pas connue.",
    'status.check.bind.wildcard':
        "Les pages d'administration écoutent sur toutes les interfaces réseau (0.0.0.0), port {port} : quiconque peut joindre ce port obtient la demande de mot de passe, et le mot de passe est envoyé en clair sauf si un proxy ajoute TLS. Dans un conteneur, c'est habituel et sans risque tant que le port n'est pas publié, ou ne l'est que sur une adresse de bouclage ou privée (par exemple \"127.0.0.1:{port}:{port}\"). Hors conteneur, réglez ADMIN_HOST sur 127.0.0.1 ou sur une adresse privée.",
    'status.check.bind.private': 'Elles écoutent sur {host}, une adresse de bouclage ou privée.',
    'status.check.bind.public':
        'Elles écoutent sur {host}, une adresse publique : la demande de mot de passe est ouverte à Internet. Réglez ADMIN_HOST sur 127.0.0.1 ou sur une adresse privée.',
    'status.check.bind.localhost': 'Elles écoutent sur localhost.',
    'status.check.bind.name':
        "Elles écoutent sur le nom « {host} » ; {product} ne peut pas savoir s'il s'agit d'une adresse privée.",
    'status.check.policy.title': "La politique ne vient pas d'en-têtes simples",
    'status.check.policy.file':
        "La politique vient d'un fichier de configuration, sur lequel les visiteurs n'ont aucune prise.",
    'status.check.policy.secret':
        "La politique vient d'en-têtes de requête avec un préfixe secret, que les visiteurs ne peuvent pas deviner.",
    'status.check.policy.unknown': "La source de la politique n'est pas connue.",
    'status.check.state.title': "Permissions 0600 sur le fichier d'état",
    'status.check.state.none': "Aucun fichier d'état n'est utilisé (STATE_FILE n'est pas défini).",
    'status.check.state.unreadable': "Le fichier d'état n'a pas pu être examiné.",
    'status.check.state.ok':
        "Seul l'utilisateur sous lequel tourne {product} peut lire ce fichier, qui liste les adresses des visiteurs.",
    'status.check.state.wrong':
        "Le fichier a les permissions {mode}. Il liste les adresses des visiteurs et ne devrait donc être lisible que par l'utilisateur de {product} (0600). {product} corrige cela à sa prochaine écriture.",
    'status.check.alerts.title': "HTTPS pour les destinations d'alerte",
    'status.check.alerts.off': 'Les alertes sont désactivées.',
    'status.check.alerts.ok': "Toutes les destinations d'alerte sont jointes en HTTPS.",
    'status.check.alerts.plain': plural(
        "La connexion à {hosts} se fait en http simple, ce que {product} n'accepte que pour les adresses privées et les noms locaux. Les adresses et les libellés des visiteurs sont envoyés en clair : assurez-vous que ce trafic reste sur votre propre réseau.",
        "Les connexions à {hosts} se font en http simple, ce que {product} n'accepte que pour les adresses privées et les noms locaux. Les adresses et les libellés des visiteurs sont envoyés en clair : assurez-vous que ce trafic reste sur votre propre réseau.",
    ),
    'status.check.lockout.title': 'Blocage après des tentatives erronées',
    'status.check.lockout.detail':
        "{limit} clés, codes ou liens d'invitation erronés depuis une même adresse en {minutes} minutes lui interdisent toute connexion pour le reste de ces {minutes} minutes ; en IPv6, tout un /56 ou /48 est bloqué dès que plusieurs de ses adresses le sont. De nombreux essais erronés sur un service depuis de nombreuses adresses font qu'il n'examine plus qu'une tentative de connexion toutes les quelques secondes. Après {limit} mots de passe d'administration erronés, chaque nouveau mot de passe erroné reçoit sa réponse avec un délai ; le bon mot de passe fonctionne toujours. Ces valeurs sont fixes.",
    'unsaved.title': 'Non enregistré',
    'unsaved.body':
        "La modification a pris effet, mais n'a pas pu être enregistrée dans le fichier d'état : un redémarrage de {product} l'annulerait. Le journal en donne la raison. Quand la page Statut n'indique plus que la dernière écriture a échoué, refaites-la.",
    'unsaved.continue': 'Continuer',
    'unsaved.relink':
        "Le nouveau lien fonctionne dès maintenant, mais n'a pas pu être enregistré dans le fichier d'état : après un redémarrage de {product}, l'ancien lien fonctionnerait de nouveau et celui-ci non. Le journal en donne la raison.",
};
