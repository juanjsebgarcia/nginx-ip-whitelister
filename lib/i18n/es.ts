import type { Messages } from './en-GB.ts';

// Spanish (es).
//
// Glossary:
//   service   -> servicio
//   visitor   -> visitante
//   key       -> clave
//   invite    -> invitación
//   let in / whitelist -> con acceso, dar acceso / lista blanca
//   idle      -> inactivo, inactividad
//   lockout   -> bloqueo
//   live      -> En directo (the switch); a live invite is "vigente"
//   proxy     -> proxy (reverse proxy: proxy inverso; proxy host: host proxy)
//   label     -> etiqueta
//   policy    -> política
//   request   -> petición
//   snippet   -> fragmento
//   traffic accounting -> recuento de tráfico
//   log in    -> iniciar sesión
//   kick      -> expulsar
//   revoke    -> revocar
//   pending / in use / ended / expired / revoked -> pendiente / en uso / finalizada / caducada / revocada
//   admin pages -> páginas de administración
//   Setup     -> Configuración; config file -> archivo de configuración
//   alert     -> alerta; one-time code -> código de un solo uso

const plural = (one: string, other: string) => ({ one, many: other, other });

export const es: Messages = {
    // ---- the frame of every page ----
    'nav.label': 'Principal',
    'nav.overview': 'Resumen',
    'nav.sites': 'Servicios',
    'nav.keys': 'Claves',
    'nav.invites': 'Invitaciones',
    'nav.setup': 'Configuración',
    'nav.activity': 'Actividad',
    'nav.status': 'Estado',
    'frame.skip': 'Saltar al contenido',
    'theme.label': 'Tema',
    'theme.current': 'Tema: {name}',
    'theme.auto': 'Automático (según el dispositivo)',
    'theme.light': 'Claro',
    'theme.dark': 'Oscuro',
    'theme.contrast': 'Alto contraste',
    'theme.rain': 'Lluvia digital',
    'theme.hackerman': 'Hackerman',
    'theme.router': 'Router, 2004',
    'theme.console': 'Gris consola',
    'theme.teletext': 'Teletexto',
    'language.label': 'Idioma',
    'language.current': 'Idioma: {name}',
    'language.current.auto': 'Idioma: Automático ({name})',
    'language.auto': 'Automático',
    'lock.attention': {
        one: 'Lista de comprobación de seguridad: {count} punto requiere atención',
        many: 'Lista de comprobación de seguridad: {count} de puntos requieren atención',
        other: 'Lista de comprobación de seguridad: {count} puntos requieren atención',
    },
    'lock.ok': 'Lista de comprobación de seguridad: ningún problema conocido',
    'toolbar.label': 'Actualización',
    'toolbar.updated': 'Actualizado: {time}',
    'toolbar.refresh': 'Actualizar',
    'toolbar.live': 'En directo',
    'toolbar.noNew': 'Nada nuevo desde que se cargó esta página',
    'toolbar.new': 'Actividad nueva: esta página se acaba de actualizar',
    'toolbar.newClick': 'Actividad nueva desde que se cargó esta página: haz clic para actualizar',

    // ---- words used in many places ----
    'common.unknown': 'desconocido',
    'common.none': 'ninguno',
    'common.on': 'activado',
    'common.off': 'desactivado',
    'common.idleTimeout': 'Tiempo de inactividad',
    'common.copy': 'Copiar',
    'common.siteNamed': 'Servicio {name}',
    'common.siteQuoted': 'Servicio «{name}»',
    'col.site': 'Servicio',
    'col.visitor': 'Visitante',
    'col.keys': 'Claves',
    'col.key': 'Clave',
    'col.ip': 'IP',
    'col.who': 'Quién',
    'col.country': 'País',
    'col.signedIn': 'Inicio de sesión',
    'col.timeLeft': 'Tiempo restante',
    'col.idleLeft': 'Inactividad restante',
    'col.lastSeen': 'Visto por última vez',
    'col.requests': 'Peticiones',
    'col.data': 'Datos',
    'col.actions': 'Acciones',
    'col.activeIps': 'IP activas',
    'col.colour': 'Color',
    'col.expiry': 'Caducidad',
    'col.lastUsed': 'Último uso',
    'col.label': 'Etiqueta',
    'col.status': 'Estado',
    'col.created': 'Creada',
    'col.lastProxyRequest': 'Última petición del proxy',
    'col.lastTraffic': 'Último mensaje de tráfico del proxy',
    'data.down': 'bajada',
    'data.up': 'subida',

    // ---- times ----
    'time.justNow': 'ahora mismo',
    'time.ago': 'hace {time}',
    'time.under1s': 'menos de 1 s',
    'time.expired': 'caducado',
    'time.none': 'sin tiempo',

    // ---- labels the pages make up for keys and invites ----
    'label.hidden': '(oculta)',
    'label.none': '(sin etiqueta)',
    'label.keyN': 'clave #{n}',
    'label.invite': '{label} (invitación)',
    'label.inviteHint': '(invitación)',

    // ---- what the script says ----
    'js.confirm': '¿Seguro?',
    'js.copied': 'Copiado',
    'js.copyManual': 'Pulsa Ctrl+C o mantén pulsado para copiar',
    'js.imIn': 'Estoy dentro.',
    'js.power': 'Encendido',

    // ---- charts ----
    'chart.requests24h': 'Peticiones, últimas 24 horas',
    'chart.data24h': 'Datos, últimas 24 horas',
    'chart.dataDown24h': 'Datos de bajada, últimas 24 horas',
    'chart.dataUp24h': 'Datos de subida, últimas 24 horas',
    'chart.summary': 'Últimas 24 horas: {total} en total; cuarto de hora de más actividad: {peak}',
    'chart.requests': plural('{count} petición', '{count} peticiones'),
    'chart.sent': '{amount} enviados a los visitantes',
    'chart.received': '{amount} recibidos de los visitantes',

    // ---- overview ----
    'overview.empty':
        'Todavía no se ha usado ningún servicio. Los servicios aparecen aquí en cuanto un visitante llega a uno.',
    'overview.lead': '{visitors} en {sites}.',
    'overview.lead.visitors': plural('{count} visitante con acceso', '{count} visitantes con acceso'),
    'overview.lead.sites': plural('{count} servicio', '{count} servicios'),
    'stat.visitorsNow': 'Visitantes ahora',
    'stat.dataToday': 'Datos de hoy',
    'stat.requestsToday': 'Peticiones de hoy',
    'stat.pendingInvites': 'Invitaciones pendientes',
    'stat.latestLogin': 'Último inicio de sesión',
    'stat.notAvailable': 'no disponible',
    'stat.noneYet': 'ninguno todavía',

    // ---- the network map ----
    'map.title': 'Mapa de red',
    'map.empty':
        'Nadie tiene acceso ahora mismo. Cuando alguien inicie sesión, aparecerá aquí con una línea hacia cada servicio al que puede llegar.',
    'map.head.through': 'con acceso a través de {product} · {total} ahora',
    'map.head.via': 'vía {product}',
    'map.noVisitors': 'sin visitantes',
    'map.visitors': plural('{count} visitante', '{count} visitantes'),
    'map.idle': 'inactivo',
    'map.idleFor': 'inactivo {time}',
    'map.ending': 'terminando',
    'map.left': 'quedan {time}',
    'map.seen': 'visto {when}',
    'map.state.ending': 'Termina pronto',
    'map.state.idle': 'Inactivo',
    'map.state.active': 'Activo',
    'map.group.idle': plural('{count} inactivo', '{count} inactivos'),
    'map.group.more': plural('{count} más', '{count} más'),
    'map.group.show': 'mostrarlos',
    'map.group.seeSites': 'ver Servicios',
    'map.group.idleVisitors': plural('{count} visitante inactivo', '{count} visitantes inactivos'),
    'map.group.moreVisitors': plural('{count} visitante más', '{count} visitantes más'),
    'map.group.idleTitle': plural(
        '{count} visitante inactivo: mostrarlo en el mapa',
        '{count} visitantes inactivos: mostrarlos en el mapa',
    ),
    'map.group.moreTitle': plural(
        '{count} visitante más, que figura en las páginas de los servicios',
        '{count} visitantes más, que figuran en las páginas de los servicios',
    ),
    'map.group.notDrawn': 'No dibujados',
    'map.group.selectHint': 'Selecciónalo para mostrarlos en el mapa.',
    'map.group.fullHint': 'El mapa está lleno; figuran en las páginas de sus servicios.',
    'map.siteTitle': 'Servicio {name}, {line}',
    'map.visitorTitle': '{label}, {ip}, con acceso a {sites}, {line}',
    'map.card.lately': 'Últimamente',
    'map.card.down': 'Bajada',
    'map.card.up': 'Subida',
    'map.card.seenFrom': 'Visto desde',
    'map.card.toVisitors': 'A los visitantes',
    'map.card.fromVisitors': 'De los visitantes',
    'map.card.quiet': 'Sin actividad',
    'map.card.nobody': 'Nadie tiene acceso a este servicio ahora mismo.',
    'map.card.andMore': plural('y {count} más', 'y {count} más'),
    'device.tv': 'televisor',
    'device.phone': 'teléfono',
    'device.tablet': 'tableta',
    'device.computer': 'ordenador',
    'device.app': 'aplicación',
    'map.legend': 'Cada línea es un visitante con acceso a un servicio.',
    'map.legend.traffic':
        'Una línea más ancha lleva más datos, los puntos se mueven en el sentido en que va la mayor parte y una línea discontinua está inactiva.',
    'map.legend.fold': '{a}Agrupar los visitantes inactivos{/a}.',
    'map.legend.hiddenSites': plural(
        '{count} servicio más no cabía en el mapa; todos están en la página Servicios.',
        '{count} servicios más no cabían en el mapa; todos están en la página Servicios.',
    ),
    'map.words.title': 'Servicios y visitantes con acceso a cada uno',
    'map.words.visitor': '{who}, {ip}, quedan {left}, visto por última vez {seen}',

    // ---- sites ----
    'sites.empty': 'Todavía no se ha usado ningún servicio.',
    'crumbs.label': 'Ruta de navegación',
    'site.rulesPerRequest':
        'La política de este servicio llega con cada petición, así que sus reglas no se muestran aquí.',
    'site.rules': 'Los accesos duran {fixed} como máximo y terminan tras {idle} sin peticiones; {keys}.',
    'site.rules.keys': plural('{count} clave', '{count} claves'),
    'site.activity24h': 'Actividad, últimas 24 horas',
    'site.chartsNote': 'Los gráficos se guardan en memoria y empiezan de cero cuando {product} se reinicia.',
    'site.visitors': 'Visitantes',
    'site.nobody': 'Nadie tiene acceso ahora mismo.',
    'site.you': 'tú',
    'site.kick': 'Expulsar',
    'site.kickIp': 'Expulsar {ip}',
    'site.kickEveryone': 'Expulsar a todos',
    'site.confirmKick': '¿Expulsar {ip}? Tendrá que iniciar sesión de nuevo.',
    'site.confirmKickAll': '¿Vaciar todo este servicio? Todos tendrán que iniciar sesión de nuevo.',
    'site.keyExpired': 'clave caducada',
    'site.keyEndsIn': 'la clave caduca en {time}',
    'site.notSinceStart': 'no desde el inicio',
    'bykey.title': 'Por clave',
    'bykey.basisBoth':
        'Desde que se inició {product}, por datos. Para cada clave, la barra superior, {down}bajada, es lo que se envió a sus visitantes, y la barra inferior, más clara, {up}subida, lo que enviaron ellos; ambas usan la misma escala.',
    'bykey.basisData': 'Desde que se inició {product}, por datos enviados.',
    'bykey.basisRequests': 'Desde que se inició {product}, por peticiones permitidas.',
    'bykey.empty': 'Todavía no se ha contado nada.',
    'bykey.unattributed': '(sin atribuir)',
    'notFound.title': 'No encontrado',
    'notFound.site': 'No existe ese servicio.',
    'notFound.visitor': 'Esa dirección ya no está en la lista: fue expulsada o su acceso terminó.',
    'notFound.backSites': 'Volver a los servicios',
    'notFound.backSite': 'Volver al servicio',

    // ---- one visitor ----
    'visitor.title': 'Visitante {ip}',
    'visitor.details': 'Detalles',
    'visitor.copyIp': 'Copiar IP',
    'visitor.letInBy': 'Acceso mediante',
    'visitor.viaInvite': 'una invitación, {b}{label}{/b}',
    'visitor.viaKeyHint': 'una clave ({hint})',
    'visitor.viaKey': 'clave {b}{label}{/b}',
    'visitor.signedInAgo': '{when} (hace {time})',
    'visitor.accessEnds': 'Fin del acceso',
    'visitor.accessEndsIn': '{when}, dentro de {time}',
    'visitor.idleNone': 'ninguno: solo lo termina el tiempo indicado arriba',
    'visitor.idleEnds': 'termina tras {time} sin peticiones',
    'visitor.itsKey': 'Su clave',
    'visitor.events': 'Últimos eventos',
    'visitor.noEvents': 'No se ha registrado nada para esta dirección.',
    'visitor.eventsNote':
        'Los eventos solo se guardan en memoria; los más antiguos se descartan y todos se pierden cuando {product} se reinicia.',

    // ---- the activity feed ----
    'activity.note': plural(
        'El último evento de seguridad ({count}): inicios y cierres de sesión, expulsiones, invitaciones, claves incorrectas y fallos de inicio de sesión de administración. Solo se guardan en memoria: la lista admite 500 como máximo y empieza vacía cuando {product} se reinicia.',
        'Los últimos {count} eventos de seguridad, del más reciente al más antiguo: inicios y cierres de sesión, expulsiones, invitaciones, claves incorrectas y fallos de inicio de sesión de administración. Solo se guardan en memoria: la lista admite 500 como máximo y empieza vacía cuando {product} se reinicia.',
    ),
    'activity.empty': 'No ha ocurrido nada desde que se inició {product}.',
    'severity.info': 'Información',
    'severity.notice': 'Aviso',
    'severity.warning': 'Advertencia',
    'severity.alert': 'Alerta',
    'event.login': '{b}{label}{/b} inició sesión en {site} desde {ip}',
    'event.aKey': 'Una clave',
    'event.logout': '{label} cerró sesión en {site}',
    'event.aVisitor': 'Un visitante',
    'event.kick': '{ip} fue expulsada de {site} desde las páginas de administración',
    'event.anAddress': 'Una dirección',
    'event.kickAll': 'Se expulsó a todos de {site} desde las páginas de administración',
    'event.inviteCreated': 'Se creó la invitación {b}{label}{/b} en {site}',
    'event.inviteRedeemed': 'La invitación {b}{label}{/b} se abrió en {site} desde {ip}',
    'event.inviteReuse': 'La invitación {b}{label}{/b} de {site} se abrió desde otra red, {ip}, y se rechazó',
    'event.inviteRevoked': 'Se revocó la invitación {b}{label}{/b} de {site}',
    'event.inviteRelinked': 'Se emitió un enlace nuevo para la invitación {b}{label}{/b} en {site}',
    'event.failedAttempt': 'Se probó una clave o un código incorrecto en {site} desde {ip}',
    'event.adminLoginFailed': 'Se probó una contraseña de administración incorrecta desde {ip}',
    'event.lockout':
        '{ip} hizo demasiados intentos fallidos en {site} y tiene bloqueado el inicio de sesión durante un tiempo',
    'event.adminLockout':
        '{ip} introdujo demasiadas contraseñas de administración incorrectas: las siguientes incorrectas se responden con retraso',
    'event.testAlertOk': 'Alerta de prueba enviada a {host}: correcta',
    'event.testAlertFailed': 'Alerta de prueba enviada a {host}: fallida',
    'event.times': plural('({count} vez)', '({count} veces)'),

    // ---- keys ----
    'keys.note':
        'Las claves se muestran por su etiqueta, nunca completas. Los totales cuentan desde que se inició {product}. Una clave sin etiqueta se muestra como «clave #N» con su primer y su último carácter.',
    'keys.empty':
        'No se conoce ninguna clave. Aparecen cuando la política viene de un archivo de configuración (CONFIG_FILE) y un servicio tiene claves.',
    'keys.neverExpires': 'No caduca',
    'keys.expired': 'Caducada',
    'keys.expiresSoon': 'Caduca pronto',
    'keys.valid': 'Válida',
    'keys.since': 'desde {when}',
    'keys.until': 'hasta {when}',

    // ---- invites ----
    'invites.unavailable':
        'Las invitaciones no están disponibles: necesitan la política en un archivo de configuración (CONFIG_FILE).',
    'invites.memoryOnly':
        'Las invitaciones solo se guardan en memoria y se perderán cuando {product} se reinicie. Define STATE_FILE para conservarlas.',
    'invites.noKeys': 'Este servicio no tiene claves, así que da acceso a todo el mundo y no necesita invitaciones.',
    'invites.placeholder': '¿Para quién es?',
    'invites.linkWorksFor': 'El enlace funciona durante',
    'invites.accessLasts': 'El acceso dura',
    'invites.create': 'Crear invitación',
    'invites.new.title': 'Crear una invitación para el servicio «{site}»',
    'invites.hint': 'Al crear una invitación, su enlace y un código QR se muestran una sola vez.',
    'invites.hintPublicUrl':
        'Define {c}publicUrl{/c} para este servicio en el archivo de configuración para obtener un enlace completo y un código QR.',
    'invites.hours': plural('{count} hora', '{count} horas'),
    'invites.days': plural('{count} día', '{count} días'),
    'invites.newLink': 'Enlace nuevo',
    'invites.newLink.title': 'Enlace nuevo para la invitación «{label}»',
    'invites.newLink.warning':
        'Crear un enlace nuevo sustituye al actual: el enlace y el código QR que ya compartiste dejarán de funcionar.',
    'invites.newLink.facts':
        'Para «{label}» en el servicio «{site}». El enlace nuevo se puede abrir por primera vez hasta: {until}, igual que el anterior. El acceso dura {duration}; tiempo de inactividad: {idle}.',
    'invites.newLink.confirm': 'Crear enlace nuevo',
    'invites.relinked.title': 'Enlace nuevo creado',
    'invites.error.notPending':
        'Solo se puede crear un enlace nuevo para una invitación pendiente: sin abrir, sin caducar y sin revocar.',
    'invites.minutes': { one: '{count} minuto', many: '{count} minutos', other: '{count} minutos' },
    'invites.custom': 'Personalizado…',
    'invites.customHint': 'se usa si se elige «Personalizado»',
    'invites.customAmount': '{field}: tiempo personalizado',
    'invites.customUnit': '{field}: unidad',
    'invites.unit.minutes': 'minutos',
    'invites.unit.hours': 'horas',
    'invites.unit.days': 'días',
    'invites.error.customWhole': '{field}: escribe el tiempo personalizado como un número entero, sin decimales.',
    'invites.error.customRange': '{field}: un tiempo personalizado debe estar entre {min} y {max}.',
    'invites.error.idleLonger':
        'El tiempo de inactividad ({idle}) no puede ser mayor que la duración del acceso ({access}).',
    'invites.idleDefault': 'el del servicio',
    'invites.idleNone': 'ninguno (solo lo termina la duración del acceso)',
    'invites.none': 'No hay invitaciones.',
    'invites.badge.pending': 'Pendiente',
    'invites.badge.active': 'En uso',
    'invites.badge.ended': 'Finalizada',
    'invites.badge.revoked': 'Revocada',
    'invites.badge.expired': 'Caducada',
    'invites.pendingUntil': 'pendiente hasta {time}',
    'invites.redeemedActive': 'usada por {ip} ({at}); acceso hasta {ends}',
    'invites.redeemedEnded': 'usada por {ip} ({at}); el acceso terminó antes de tiempo (inactividad o expulsión)',
    'invites.revokedAt': 'revocada: {time}',
    'invites.expiredUnused': 'caducó sin usarse: {time}',
    'invites.redeemedExpired': 'usada por {ip} ({at}); caducó: {ends}',
    'invites.revoke': 'Revocar',
    'invites.revokeTitle': 'hacer que este enlace deje de funcionar',
    'invites.confirmRevoke':
        '¿Revocar esta invitación? Su enlace dejará de funcionar y, si se usó, su IP se eliminará.',
    'invites.back': 'Volver a las invitaciones',
    'invites.error.method': 'Petición de invitación con el método {method}.',
    'invites.error.unavailable':
        'Las invitaciones necesitan la política en un archivo de configuración (CONFIG_FILE) y aquí no están disponibles.',
    'invites.error.body': 'Falta el cuerpo de la petición o es demasiado grande.',
    'invites.error.token': 'Petición de invitación sin token o con un token incorrecto.',
    'invites.error.noKeys': 'Solo se pueden crear invitaciones para un servicio que tenga claves.',
    'invites.error.labelRequired': 'La etiqueta es obligatoria.',
    'invites.error.labelLong': 'La etiqueta tiene más de {max} caracteres.',
    'invites.error.labelControl': 'La etiqueta contiene un carácter de control o invisible.',
    'invites.error.times': 'Elige uno de los tiempos ofrecidos.',
    'invites.error.limit':
        'El servicio «{site}» ya tiene {max} invitaciones vigentes (pendientes o en uso), que es el límite. Revoca una primero.',
    'invites.error.noSuch': 'No existe esa invitación.',
    'invites.error.notLive': 'Esa invitación ya no está vigente, así que no hay nada que revocar.',
    'invites.created.title': 'Invitación creada',
    'invites.created.body':
        'Para «{label}» en el servicio «{site}». El enlace se puede abrir por primera vez hasta: {until}. Una vez abierto, solo funciona desde esa red y durante este tiempo: {duration}.',
    'invites.created.once':
        '{b}Este enlace se muestra una sola vez.{/b} {product} no guarda el token, así que no puede volver a mostrarlo.',
    'invites.created.qrLabel': 'Código QR del enlace de invitación',
    'invites.created.qrCaption':
        'Escanéalo con el dispositivo del invitado para abrir el enlace allí. La primera red que lo abra es la que obtiene el acceso.',
    'invites.created.qrRefused':
        'No se muestra ningún código QR: el enlace supera los {max} bytes que {product} puede poner en uno. Copia el enlace en su lugar.',
    'invites.created.noPublicUrl':
        'Este servicio no tiene el ajuste {c}publicUrl{/c}, así que solo se muestra el final del enlace, sin código QR: añádelo a la dirección del servicio, por ejemplo {c}https://your.domain{/c} seguido del texto de arriba.',

    // ---- the Setup page, and what a site's page says of it ----
    'setup.title': 'Configuración del proxy',
    'setup.pointer':
        'El texto que hay que pegar en el proxy y el botón «Comprobar configuración» de este servicio están en la {a}página Configuración{/a}.',
    'setup.intro':
        'Para cada servicio: el texto que hay que pegar en el proxy inverso y un botón «Comprobar configuración» que demuestra si el proxy está bien conectado. Los fragmentos no contienen ninguna clave, código ni contraseña: solo el nombre del servicio, la dirección de {product}, puertos y tiempos de espera.',
    'setup.once.title': 'Configuración global obligatoria del tráfico',
    'setup.global.off':
        'El recuento de tráfico está desactivado ({c}TRAFFIC_SYSLOG_PORT{/c} no está definido), así que el proxy no necesita ninguna configuración global: solo el texto de cada servicio de abajo.',
    'setup.global.lead':
        'El recuento de tráfico necesita una línea para todo Nginx Proxy Manager, no para cada host proxy. Sin ella, los hosts proxy de abajo se rechazan porque el nombre del formato es desconocido.',
    'setup.global.step.file':
        'Pon esta línea en el archivo {file} (dentro del volumen {c}/data{/c}; crea el archivo si no existe):',
    'setup.global.step.restart': 'Reinicia Nginx Proxy Manager.',
    'setup.global.working': 'Están llegando mensajes de tráfico. Aceptados desde que se inició {product}: {accepted}.',
    'setup.global.notSeen': 'Aún no visto',
    'setup.global.notSeenDetail':
        'No ha llegado ningún mensaje de tráfico desde que se inició {product}. Comprueba que la línea de abajo está puesta y que Nginx Proxy Manager se ha reiniciado, que cada host proxy tiene su texto de esta página y que el proxy puede llegar a {address} por UDP. Después abre un servicio a través del proxy.',
    'setup.global.ignored':
        'Mensajes que llegaron pero se ignoraron: {ignored}. Su remitente no está permitido o no son líneas de registro de nginx; consulta {a}Recuento de tráfico en la página Estado{/a}.',
    'setup.once.nginx':
        'Con nginx a secas hace falta la misma línea en su bloque {c}http{/c}; el texto «nginx a secas» de cada servicio, más abajo, ya la incluye.',
    'setup.never': 'Nunca',
    'setup.sinceStart': 'desde que se inició {product}',
    'setup.lookedRight': 'Parecía correcta',
    'setup.lookedWrong': 'Parecía incorrecta',
    'setup.state.proxyOk': 'El proxy pregunta',
    'setup.state.proxyNever': 'El proxy no ha preguntado',
    'setup.state.proxyWrong': 'Petición del proxy incorrecta',
    'setup.state.traffic': 'Llega tráfico',
    'setup.state.noTraffic': 'Aún sin tráfico',
    'setup.check': 'Comprobar configuración',
    'setup.checkAgain': 'Comprobar de nuevo',
    'setup.checkFor': 'Comprobar la configuración del servicio {site}',
    'setup.checkAgainFor': 'Comprobar de nuevo el servicio {site}',
    'setup.checkNote':
        'Demuestra que el proxy inverso consulta a {product} sobre este servicio y envía lo que {product} necesita. Crea un enlace que funciona una sola vez, durante {minutes} minutos; abrirlo no da acceso a nadie.',
    'setup.started': 'Comprobación iniciada: {time}.',
    'setup.open':
        'Abre este enlace {b}en un teléfono con datos móviles y el Wi-Fi desactivado{/b}, para que la petición llegue desde fuera de tu red doméstica:',
    'setup.noPublicUrl':
        'Este servicio no tiene el ajuste {c}publicUrl{/c}, así que solo se muestra el final del enlace: pon delante la dirección del servicio, por ejemplo {c}https://your.domain{/c} seguido del texto de arriba.',
    'setup.expect':
        'Lo más probable es que el teléfono muestre una página de error ("403 Forbidden"). Es lo esperado: el enlace no da acceso a nadie, solo permite que {product} vea lo que envía el proxy. Se registra una sola vez, funciona hasta {time} y solo se guarda en memoria. Después pulsa Actualizar en la parte superior de esta página (o activa En directo).',
    'setup.badge.pass': 'Correcto',
    'setup.badge.warn': 'Advertencia',
    'setup.badge.fail': 'Problema',
    'setup.badge.info': 'Nota',
    'setup.badge.wait': 'En espera',
    'setup.verdict.pass':
        'Todas las comprobaciones son correctas: el proxy envía a {product} lo que necesita para este servicio.',
    'setup.verdict.warn': plural(
        'El proxy llega a {product}, con {count} advertencia: ver más abajo.',
        'El proxy llega a {product}, con {count} advertencias: ver más abajo.',
    ),
    'setup.verdict.fail': plural('Se encontró {count} problema.', 'Se encontraron {count} problemas.'),
    'setup.verdict.alsoWarn': plural('Además, {count} advertencia.', 'Además, {count} advertencias.'),
    'setup.verdict.below': 'Cada uno indica más abajo qué hay que cambiar.',
    'setup.paste': 'Qué pegar en el proxy',
    'setup.upstreamExplicit':
        'La dirección de {product} en estos fragmentos, {address}, viene de {c}PROXY_UPSTREAM{/c}.',
    'setup.upstream.lead':
        'Estos fragmentos llegan a {product} en {address}. {product} no puede saber cómo llega tu proxy hasta él, así que comprueba esto:',
    'setup.upstream.host':
        '{host} es el nombre del contenedor de {product} en la red de Docker que comparte con el proxy ({hostname} en el archivo compose de ejemplo).',
    'setup.upstream.port': '{port} es {c}PORT{/c}.',
    'setup.upstream.change':
        'Si el proxy llega con otro nombre u otra dirección, cámbialo en el texto que pegues, o define {c}PROXY_UPSTREAM{/c} (por ejemplo {example}) y estos fragmentos lo usarán.',
    'setup.headerMode':
        'Este {product} toma su política de las cabeceras de la petición, así que el proxy necesita además sus líneas {c}proxy_set_header x-nipw-...{/c} dentro del mismo bloque {c}location = /__auth{/c}. Contienen tus claves, por eso nunca se muestran aquí.',
    'setup.npm.intro':
        'Edita el host proxy, abre su pestaña {b}Advanced{/b} y pega esto en «Custom Nginx Configuration»:',
    'setup.npm.alsoOnce':
        'También necesita la línea única para todo Nginx Proxy Manager, {a}al principio de esta página{/a}.',
    'setup.nginx.summary': 'nginx a secas',
    'setup.nginx.intro':
        'Para nginx sin Nginx Proxy Manager. Necesita el módulo {c}auth_request{/c} (compruébalo con {c}nginx -V{/c}). Los comentarios indican en qué bloque va cada parte.',
    'setup.caddy.summary': 'Caddy (sin probar)',
    'setup.caddy.intro': 'Adaptado del ejemplo del proyecto original y todavía sin probar con esta versión.',
    'setup.caddy.traffic':
        'El recuento de tráfico solo lee el registro de accesos de nginx, así que aquí no hay nada para él.',
    'setup.tooMany':
        'Ya hay {max} comprobaciones en espera, que es el límite. Espera a que termine alguna (finalizan a los {minutes} minutos) e inténtalo de nuevo.',

    // ---- what the setup checker found ----
    'probe.reached.title': 'La petición llegó a {product}',
    'probe.reached.detail': 'Hora: {time}; desde {browser}.',
    'probe.browser.on': '{browser} en {system}',
    'probe.browser.unknown': 'desconocido (sin User-Agent)',
    'probe.browser.other': 'otro cliente',
    'probe.waiting.title': 'Esperando a que se abra el enlace',
    'probe.waiting.detail': 'Todavía no ha llegado nada. El enlace funciona hasta {time}.',
    'probe.expired.title': 'Ninguna petición con el enlace llegó a {product}',
    'probe.expired.detail':
        'El enlace no se abrió a tiempo, o el proxy nunca consultó a {product} sobre él. Comprueba que el fragmento está guardado en el host proxy que sirve este servicio, que el host está activado y que la dirección que sigue a proxy_pass es una en la que el proxy puede alcanzar a {product} (si no lo es, su registro de errores dice "host not found" o "connect() failed"). Después repite la comprobación.',
    'probe.uri.ok.title': 'Llegó X-Original-URI',
    'probe.uri.ok.detail': '{product} vio la dirección que pidió el visitante, que es donde busca una clave.',
    'probe.uri.missing.title': 'Falta X-Original-URI',
    'probe.uri.missing.detail': 'Una petición para este servicio llegó a {product} ({time}) sin X-Original-URI.',
    'probe.uri.fix':
        'Añade "proxy_set_header X-Original-URI $request_uri;" dentro del bloque "location = /__auth". Sin ella {product} no puede ver la dirección que pidió el visitante, así que no ve ni este enlace ni ninguna clave.',
    'probe.other.title': 'El proxy sí consulta a {product} sobre este servicio',
    'probe.other.detail': plural(
        '{count} petición para este servicio ha llegado a {product} desde que empezó la comprobación, pero no llevaba el enlace. Si el enlace se ha abierto, X-Original-URI no lleva la dirección completa: debe ser $request_uri (no $uri, que omite todo lo que va después del "?").',
        '{count} peticiones para este servicio han llegado a {product} desde que empezó la comprobación, ninguna con el enlace. Si el enlace se ha abierto, X-Original-URI no lleva la dirección completa: debe ser $request_uri (no $uri, que omite todo lo que va después del "?").',
    ),
    'probe.site.ok.title': 'El proxy preguntó por este servicio',
    'probe.site.other.title': 'El proxy preguntó por otro servicio',
    'probe.site.other.impossible':
        'La petición llegó a {product} como {asked}, que no es un nombre de servicio posible (solo letras y dígitos), pero este es el servicio {site}.',
    'probe.site.other.known':
        'La petición llegó a {product} como {asked}, que es el servicio {other}, pero este es el servicio {site}.',
    'probe.site.other.unknown':
        'La petición llegó a {product} como {asked}, que no es un servicio que {product} conozca, pero este es el servicio {site}.',
    'probe.site.other.fix':
        'Cambia el final de la línea proxy_pass por {fix}. Tal como está, este host proxy comparte las claves y la lista blanca del otro servicio, o se rechaza.',
    'probe.forwarded.missing.title': 'Falta X-Forwarded-For',
    'probe.forwarded.missing.detail':
        'El proxy no dijo quién es el visitante, así que {product} rechaza todas las peticiones. Añade "proxy_set_header X-Forwarded-For $realip_remote_addr;" dentro del bloque "location = /__auth".',
    'probe.forwarded.many.title': plural(
        'X-Forwarded-For contenía {count} dirección',
        'X-Forwarded-For contenía {count} direcciones',
    ),
    'probe.forwarded.many.detail':
        'Era "{shown}". {product} necesita exactamente una dirección y rechaza una lista. Usa "proxy_set_header X-Forwarded-For $realip_remote_addr;", no $proxy_add_x_forwarded_for, que añade la dirección a lo que haya enviado el visitante.',
    'probe.forwarded.invalid.title': 'X-Forwarded-For no era una dirección IP',
    'probe.forwarded.invalid.detail': 'Era "{shown}". Usa "proxy_set_header X-Forwarded-For $realip_remote_addr;".',
    'probe.forwarded.one.title': 'X-Forwarded-For era una única dirección válida',
    'probe.address.proxy.title': 'La dirección era la del propio proxy, no la de un visitante',
    'probe.address.proxy.detail':
        'X-Forwarded-For era {ip}, que es la dirección de tu propio proxy: usa "proxy_set_header X-Forwarded-For $realip_remote_addr;". Si ya dice eso, el enlace se abrió desde la máquina en la que funciona el proxy: ábrelo desde un teléfono con datos móviles.',
    'probe.address.private.title': 'La dirección era privada',
    'probe.address.private.detail':
        'X-Forwarded-For era {ip}, que no es una dirección de internet. Si el enlace se abrió desde la red doméstica, repite la comprobación desde un teléfono con datos móviles (Wi-Fi desactivado). Si se abrió desde fuera, algo situado delante del proxy (un router que reescribe direcciones, el reenvío de puertos de Docker, otro proxy o una CDN) oculta a los visitantes: todos compartirían esta única dirección y un solo inicio de sesión daría acceso a todos. Haz primero que el proxy vea la dirección real (nginx: el módulo real_ip).',
    'probe.address.public.title': 'La dirección era pública',
    'probe.address.public.detail': '{ip}. Debería ser la dirección del teléfono, no la de tu casa.',
    'probe.address.countryUnknown': 'país desconocido',
    'probe.realip.title': 'real_ip cambia la dirección del visitante',
    'probe.realip.detail':
        'La conexión llegó desde {peer}, y la configuración real_ip de nginx la convierte en {claimed}, una dirección tomada de una cabecera de la petición. {product} admite según la dirección de la conexión, así que nadie puede elegir la suya con esa cabecera. Si el proxy está detrás de una CDN, todos los visitantes llegan desde la CDN y comparten sus direcciones: configura real_ip solo para esa CDN, como describe «Behind a CDN» en la documentación de configuración del proxy. Si no, no hace falta cambiar nada.',
    'probe.headers.needed.title': 'Llegaron cabeceras de política',
    'probe.headers.needed.detail': plural(
        '{count} cabecera x-nipw-* llegó con la petición, como requiere este modo. {product} no puede saber desde aquí si la puso el proxy o el visitante.',
        '{count} cabeceras x-nipw-* llegaron con la petición, como requiere este modo. {product} no puede saber desde aquí si las puso el proxy o el visitante.',
    ),
    'probe.headers.missing.title': 'No llegó ninguna cabecera de política',
    'probe.headers.missing.detail':
        'Aquí {product} toma la política de las cabeceras x-nipw-* y no llegó ninguna con la petición, así que se rechaza. Añade sus líneas proxy_set_header dentro del bloque "location = /__auth".',
    'probe.headers.none.title': 'No llegó ninguna cabecera x-nipw-*',
    'probe.headers.none.detail': 'La política viene del archivo de configuración, así que no hace falta ninguna.',
    'probe.headers.extra.title': 'Llegaron cabeceras x-nipw-*',
    'probe.headers.extra.detail': plural(
        '{count} cabecera x-nipw-* llegó con la petición. La política viene del archivo de configuración, así que no cambia nada y se puede quitar del proxy; si el proxy no la pone, la puso el visitante y el proxy la dejó pasar. Aquí es inofensivo, pero con LEGACY_HEADERS permitiría a un visitante escribir su propia política.',
        '{count} cabeceras x-nipw-* llegaron con la petición. La política viene del archivo de configuración, así que no cambian nada y se pueden quitar del proxy; si el proxy no las pone, las puso el visitante y el proxy las dejó pasar. Aquí es inofensivo, pero con LEGACY_HEADERS permitiría a un visitante escribir su propia política.',
    ),
    'probe.answer.title': '{product} respondió {status}',
    'probe.answer.allowed':
        'La dirección ya tenía acceso (o el servicio da acceso sin clave), así que el teléfono vio el servicio. La comprobación en sí no da acceso a nadie.',
    'probe.answer.refused':
        'El teléfono vio una página de error, que es lo correcto: la comprobación no da acceso a nadie, y a un visitante sin clave se le rechaza.',
    'problem.noForwarded': 'falta X-Forwarded-For',
    'problem.proxyOwn': 'X-Forwarded-For era la dirección del propio proxy',
    'problem.noUri': 'falta X-Original-URI',

    // ---- status ----
    'status.intro':
        'Cómo está configurada esta instancia y si sus partes funcionan. Nada de esta página es secreto: las claves, los secretos de los códigos de un solo uso, las contraseñas, los tokens y la parte privada de las direcciones de alerta nunca se muestran.',
    'status.version': 'Versión',
    'status.commit': 'Compilado desde el commit',
    'status.commitUnknown':
        '(sin definir: {product} se ejecuta desde el código fuente, o la imagen se creó sin {variable})',
    'status.started': 'Iniciado',
    'status.up': '(en marcha desde hace {time})',
    'status.checklist': 'Lista de comprobación de seguridad',
    'status.badge.ok': 'Correcto',
    'status.badge.warn': 'Revisar',
    'status.badge.info': 'Nota',
    'status.geoip': 'Base de datos GeoIP',
    'status.policy': 'Política',
    'status.policy.source': 'Origen de la política: {source}',
    'status.policy.file': 'archivo de configuración {path}',
    'status.policy.secret': 'cabeceras de petición con un prefijo secreto (HEADER_SECRET)',
    'status.policy.legacy': 'cabeceras de petición {c}x-nipw-*{/c} sin protección (LEGACY_HEADERS)',
    'status.policy.legacyWarning':
        'LEGACY_HEADERS está activado: los visitantes pueden enviar ellos mismos cabeceras x-nipw-* salvo que el proxy las borre todas. Pasa a CONFIG_FILE o HEADER_SECRET.',
    'status.policy.perRequest':
        'La política de cada servicio llega con cada petición, así que los servicios y sus reglas no se pueden listar aquí.',
    'status.policy.secretsNote':
        'Las claves y los secretos de los códigos de un solo uso nunca se muestran, ni aquí ni en ningún otro lugar.',
    'status.site.totp': 'Códigos de un solo uso',
    'status.site.countries': 'Países',
    'status.site.alwaysLetIn': 'Siempre con acceso',
    'status.site.endsAfterIdle': 'Termina por inactividad',
    'status.site.liveInvites': 'Invitaciones vigentes',
    'status.countries.any': 'cualquiera',
    'status.countries.allowed': 'permitidos: {list}',
    'status.countries.denied': 'denegados: {list}',
    'status.keys.noneNote': '(todo el que cumple las demás reglas tiene acceso)',
    'status.keys.line': '{keys}: {details}',
    'status.keys.count': plural('{count} clave', '{count} claves'),
    'status.keys.labelled': plural('{count} con etiqueta', '{count} con etiqueta'),
    'status.keys.unlabelled': plural('{count} sin etiqueta', '{count} sin etiqueta'),
    'status.keys.expiringSoon': plural('{count} caduca en 7 días o menos', '{count} caducan en 7 días o menos'),
    'status.keys.expired': plural('{count} caducada', '{count} caducadas'),
    'status.state': 'Archivo de estado',
    'status.state.off':
        'Desactivado: las listas blancas y las invitaciones solo se guardan en memoria y se pierden cuando {product} se reinicia (STATE_FILE no está definido).',
    'status.state.path': 'Ruta',
    'status.state.lastWrite': 'Última escritura correcta',
    'status.state.size': 'Tamaño',
    'status.state.entries': 'Entradas de la lista blanca',
    'status.state.failing':
        'La última escritura falló; {product} lo intenta de nuevo cada segundo. El registro indica el motivo.',
    'site.chartsNote.kept': 'Los gráficos se guardan en el archivo de estado y se conservan tras un reinicio.',
    'visitor.eventsNote.kept': 'Los eventos se guardan 90 días en el archivo de estado.',
    'activity.note.kept':
        'Eventos de seguridad, los más recientes primero. Se muestran 500 como máximo; el archivo de estado los guarda 90 días.',
    'activity.empty.kept': 'Todavía no ha ocurrido nada.',
    'keys.note.kept':
        'Las claves se muestran por su etiqueta, nunca completas. Los totales cuentan desde el inicio del historial de tráfico. Una clave sin etiqueta se muestra como «clave #N» con su primer y su último carácter.',
    'event.trafficReset': 'El historial de tráfico y los totales se eliminaron desde las páginas de administración',
    'status.state.memory': 'en memoria',
    'status.state.schema': 'Versión del esquema',
    'status.state.lastFlush': 'Último guardado del tráfico',
    'status.state.rows': 'Filas por tabla',
    'status.state.oldest': 'Datos de tráfico más antiguos',
    'status.state.preferences': 'Preferencias recordadas',
    'status.state.preferences.browser': 'las guarda cada navegador (STATE_FILE no está definido)',
    'status.state.preferences.unset': 'sin elegir',
    'status.state.preferences.follows': 'sin elegir (según el navegador)',
    'status.state.preferences.theme': 'Tema: {name}',
    'status.state.preferences.language': 'Idioma: {name}',
    'status.state.preferences.live': 'En directo: {state}',
    'status.reset.button': 'Restablecer los datos de tráfico',
    'status.reset.note':
        'Elimina el historial de tráfico y los totales, tras pedir confirmación. Se conservan quienes tienen acceso y las invitaciones.',
    'status.reset.title': '¿Restablecer los datos de tráfico?',
    'status.reset.warning':
        'Esto elimina todo el historial de tráfico y los totales. Se conservan quienes tienen acceso y las invitaciones.',
    'status.reset.confirm': 'Eliminar los datos de tráfico',
    'status.reset.cancel': 'Cancelar',
    'status.reset.done': 'El historial de tráfico y los totales se eliminaron.',
    'status.alerts': 'Alertas',
    'status.offUnset': 'Desactivado ({variable} no está definido).',
    'status.stateLabel': 'Estado',
    'status.alerts.destination': 'Destino',
    'status.alerts.secretRest': '(el resto de la dirección es secreto y no se muestra)',
    'status.alerts.lastDelivery': 'Última entrega',
    'status.alerts.lastTest': 'Última prueba',
    'status.alerts.nothing': 'todavía no se ha enviado nada',
    'status.alerts.delivered': 'Entregada',
    'status.alerts.failed': 'Fallida',
    'status.alerts.send': 'Enviar alerta de prueba',
    'status.alerts.sendTo': 'Enviar alerta de prueba al destino {name}',
    'status.alerts.limited':
        'No se envió ninguna prueba: hace menos de {seconds} segundos se envió una a {host}. Espera un momento y pulsa el botón de nuevo.',
    'status.alerts.testOk': 'Alerta de prueba enviada a {host}: correcta. Ya debería haber llegado.',
    'status.alerts.testFailed': 'Alerta de prueba enviada a {host}: fallida.',
    'status.alerts.note':
        'Una prueba es una notificación real, marcada como prueba, que se envía igual que cualquier otra alerta; esta página espera la respuesta hasta 5 segundos. Como máximo una prueba por destino cada {seconds} segundos.',
    'status.traffic': 'Recuento de tráfico',
    'status.traffic.udp': 'Escucha en (UDP)',
    'status.traffic.upload': 'Recuento de subida',
    'status.traffic.uploadOff': '(TRAFFIC_UPLOAD no está definido)',
    'status.traffic.accepted': 'Paquetes aceptados',
    'status.traffic.ignored': 'Paquetes ignorados',
    'status.traffic.note':
        'Contados desde que se inició {product}. Un paquete se ignora cuando su remitente no está permitido o no es una de las líneas de registro de nginx.',
    'status.admin': 'Páginas de administración',
    'status.admin.listening': 'Escucha en',
    'status.admin.bind': '{host}, puerto {port}',
    'status.admin.allInterfaces': 'todas las interfaces',
    'status.admin.theme': 'Tema predeterminado',
    'status.admin.language': 'Idioma predeterminado',
    'status.check.password.title': 'Longitud de la contraseña de administración',
    'status.check.password.ok': 'La contraseña de administración tiene al menos {min} caracteres.',
    'status.check.password.short': 'La contraseña de administración tiene menos de {min} caracteres.',
    'status.check.bind.title': 'Páginas de administración en una dirección de loopback o privada',
    'status.check.bind.unknown': 'No se conoce la dirección en la que escuchan las páginas de administración.',
    'status.check.bind.wildcard':
        'Las páginas de administración escuchan en todas las interfaces de red (0.0.0.0), puerto {port}: cualquiera que alcance ese puerto recibe la petición de contraseña, y la contraseña se envía sin cifrar salvo que un proxy añada TLS. Dentro de un contenedor es lo habitual y no hay problema mientras el puerto no esté publicado, o solo lo esté en una dirección de loopback o privada (por ejemplo "127.0.0.1:{port}:{port}"). Fuera de un contenedor, define ADMIN_HOST como 127.0.0.1 o como una dirección privada.',
    'status.check.bind.private': 'Escuchan en {host}, una dirección de loopback o privada.',
    'status.check.bind.public':
        'Escuchan en {host}, una dirección pública: la petición de contraseña está abierta a internet. Define ADMIN_HOST como 127.0.0.1 o como una dirección privada.',
    'status.check.bind.localhost': 'Escuchan en localhost.',
    'status.check.bind.name': 'Escuchan en el nombre «{host}»; {product} no puede saber si es una dirección privada.',
    'status.check.policy.title': 'El origen de la política no son las cabeceras heredadas',
    'status.check.policy.file':
        'La política viene de un archivo de configuración, en el que los visitantes no pueden influir.',
    'status.check.policy.secret':
        'La política viene de cabeceras de petición con un prefijo secreto, que los visitantes no pueden adivinar.',
    'status.check.policy.unknown': 'No se conoce el origen de la política.',
    'status.check.state.title': 'Los permisos del archivo de estado son 0600',
    'status.check.state.none': 'No se usa ningún archivo de estado (STATE_FILE no está definido).',
    'status.check.state.unreadable': 'No se pudo examinar el archivo de estado.',
    'status.check.state.ok':
        'Solo el usuario con el que se ejecuta {product} puede leer el archivo, que contiene direcciones de visitantes.',
    'status.check.state.wrong':
        'El archivo tiene los permisos {mode}. Contiene direcciones de visitantes, así que solo debería poder leerlo el usuario de {product} (0600). {product} lo corrige en su próxima escritura.',
    'status.check.alerts.title': 'HTTPS para los destinos de alerta',
    'status.check.alerts.off': 'Las alertas están desactivadas.',
    'status.check.alerts.ok': 'Todos los destinos de alerta se alcanzan por HTTPS.',
    'status.check.alerts.plain': plural(
        'Se accede a {hosts} por http sin cifrar, que {product} solo acepta para direcciones privadas y nombres locales. Las direcciones y etiquetas de los visitantes se envían sin cifrar, así que asegúrate de que el tráfico no sale de tu propia red.',
        'Se accede a {hosts} por http sin cifrar, que {product} solo acepta para direcciones privadas y nombres locales. Las direcciones y etiquetas de los visitantes se envían sin cifrar, así que asegúrate de que el tráfico no sale de tu propia red.',
    ),
    'status.check.lockout.title': 'Bloqueo tras intentos fallidos',
    'status.check.lockout.detail':
        '{limit} claves, códigos o enlaces de invitación incorrectos desde una misma dirección en {minutes} minutos le bloquean el inicio de sesión durante el resto de esos {minutes} minutos; con IPv6 se bloquea un /56 o /48 entero cuando lo están varias de sus direcciones. Muchos intentos fallidos en un servicio desde muchas direcciones hacen que solo atienda un intento de inicio de sesión cada pocos segundos. Tras {limit} contraseñas de administración incorrectas, cada nueva contraseña incorrecta se responde con retraso; la contraseña correcta siempre funciona. Estas cifras son fijas.',
    'unsaved.title': 'No guardado',
    'unsaved.body':
        'El cambio ya tiene efecto, pero no se pudo guardar en el archivo de estado, así que un reinicio de {product} lo desharía. El registro indica el motivo. Cuando la página Estado deje de decir que la última escritura falló, vuelva a hacerlo.',
    'unsaved.continue': 'Continuar',
    'unsaved.relink':
        'El nuevo enlace ya funciona, pero no se pudo guardar en el archivo de estado: tras un reinicio de {product} volvería a funcionar el enlace anterior y este no. El registro indica el motivo.',
};
