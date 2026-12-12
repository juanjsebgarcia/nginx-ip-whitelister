import type { Messages } from './en-GB.ts';

// European Portuguese (pt-PT).
//
// Glossary:
//   service   -> serviço
//   visitor   -> visitante
//   key       -> chave
//   invite    -> convite
//   let in / whitelist -> autorizar, "com acesso" / lista de permissões
//   idle      -> inativo, inatividade
//   lockout   -> bloqueio
//   live      -> em direto (the switch); "em vigor" for an invite that still counts
//   proxy     -> proxy (reverse proxy: proxy inverso; "proxy host" stays, as in Nginx Proxy Manager)
//   label     -> etiqueta
//   policy    -> política
//   request   -> pedido
//   snippet   -> excerto
//   setting   -> definição
//   traffic accounting -> contabilização de tráfego
//   log in / log out -> iniciar sessão / terminar sessão
//   kick      -> expulsar
//   revoke    -> revogar
//   link      -> ligação
//   password  -> palavra-passe
//   config file / state file -> ficheiro de configuração / ficheiro de estado
//   log       -> registo
//   alert     -> alerta (warning: aviso; note: nota)
//   down / up -> download / upload
//   starts (of the service) -> arrancar

const plural = (one: string, other: string) => ({ one, many: other, other });

export const ptPT: Messages = {
    // ---- the frame of every page ----
    'nav.label': 'Principal',
    'nav.overview': 'Resumo',
    'nav.sites': 'Serviços',
    'nav.keys': 'Chaves',
    'nav.invites': 'Convites',
    'nav.setup': 'Configuração',
    'nav.activity': 'Atividade',
    'nav.status': 'Estado',
    'frame.skip': 'Saltar para o conteúdo',
    'theme.label': 'Tema',
    'theme.current': 'Tema: {name}',
    'theme.auto': 'Automático (seguir o dispositivo)',
    'theme.light': 'Claro',
    'theme.dark': 'Escuro',
    'theme.contrast': 'Alto contraste',
    'theme.rain': 'Chuva digital',
    'theme.hackerman': 'Hackerman',
    'theme.router': 'Router, 2004',
    'theme.console': 'Cinzento de consola',
    'theme.teletext': 'Teletexto',
    'language.label': 'Idioma',
    'language.current': 'Idioma: {name}',
    'language.current.auto': 'Idioma: Automático ({name})',
    'language.auto': 'Automático',
    'lock.attention': {
        one: 'Lista de verificação de segurança: {count} ponto precisa de atenção',
        many: 'Lista de verificação de segurança: {count} de pontos precisam de atenção',
        other: 'Lista de verificação de segurança: {count} pontos precisam de atenção',
    },
    'lock.ok': 'Lista de verificação de segurança: nenhum problema conhecido',
    'toolbar.label': 'Atualização',
    'toolbar.updated': 'Atualizado às {time}',
    'toolbar.refresh': 'Atualizar',
    'toolbar.live': 'Em direto',
    'toolbar.noNew': 'Nada de novo desde que esta página foi carregada',
    'toolbar.new': 'Nova atividade: esta página acabou de ser atualizada',
    'toolbar.newClick': 'Nova atividade desde que esta página foi carregada: clique para atualizar',

    // ---- words used in many places ----
    'common.unknown': 'desconhecido',
    'common.none': 'nenhum',
    'common.on': 'ligado',
    'common.off': 'desligado',
    'common.idleTimeout': 'Limite de inatividade',
    'common.copy': 'Copiar',
    'common.siteNamed': 'Serviço {name}',
    'common.siteQuoted': 'Serviço «{name}»',
    'col.site': 'Serviço',
    'col.visitor': 'Visitante',
    'col.keys': 'Chaves',
    'col.key': 'Chave',
    'col.ip': 'IP',
    'col.who': 'Quem',
    'col.country': 'País',
    'col.signedIn': 'Início de sessão',
    'col.timeLeft': 'Tempo restante',
    'col.idleLeft': 'Inatividade restante',
    'col.lastSeen': 'Visto pela última vez',
    'col.requests': 'Pedidos',
    'col.data': 'Dados',
    'col.actions': 'Ações',
    'col.activeIps': 'IP ativos',
    'col.colour': 'Cor',
    'col.expiry': 'Validade',
    'col.lastUsed': 'Última utilização',
    'col.label': 'Etiqueta',
    'col.status': 'Estado',
    'col.created': 'Criado',
    'col.lastProxyRequest': 'Último pedido do proxy',
    'col.lastTraffic': 'Última mensagem de tráfego do proxy',
    'data.down': 'download',
    'data.up': 'upload',

    // ---- times ----
    'time.justNow': 'agora mesmo',
    'time.ago': 'há {time}',
    'time.under1s': 'menos de 1 s',
    'time.expired': 'expirado',
    'time.none': 'nenhum tempo',

    // ---- labels the pages make up for keys and invites ----
    'label.hidden': '(oculta)',
    'label.none': '(sem etiqueta)',
    'label.keyN': 'chave #{n}',
    'label.invite': '{label} (convite)',
    'label.inviteHint': '(convite)',

    // ---- what the script says ----
    'js.confirm': 'Tem a certeza?',
    'js.copied': 'Copiado',
    'js.copyManual': 'Prima Ctrl+C ou mantenha premido para copiar',
    'js.imIn': 'Estou dentro.',
    'js.power': 'Alimentação',

    // ---- charts ----
    'chart.requests24h': 'Pedidos, últimas 24 horas',
    'chart.data24h': 'Dados, últimas 24 horas',
    'chart.dataDown24h': 'Download de dados, últimas 24 horas',
    'chart.dataUp24h': 'Upload de dados, últimas 24 horas',
    'chart.summary': 'Últimas 24 horas: {total} no total; quarto de hora mais movimentado: {peak}',
    'chart.requests': plural('{count} pedido', '{count} pedidos'),
    'chart.sent': '{amount} enviados aos visitantes',
    'chart.received': '{amount} recebidos dos visitantes',

    // ---- overview ----
    'overview.empty':
        'Ainda nenhum serviço foi utilizado. Os serviços aparecem aqui assim que um visitante chega a um deles.',
    'overview.lead': '{visitors} em {sites}.',
    'overview.lead.visitors': plural('{count} visitante com acesso', '{count} visitantes com acesso'),
    'overview.lead.sites': plural('{count} serviço', '{count} serviços'),
    'stat.visitorsNow': 'Visitantes agora',
    'stat.dataToday': 'Dados hoje',
    'stat.requestsToday': 'Pedidos hoje',
    'stat.pendingInvites': 'Convites pendentes',
    'stat.latestLogin': 'Último início de sessão',
    'stat.notAvailable': 'indisponível',
    'stat.noneYet': 'ainda nenhum',

    // ---- the network map ----
    'map.title': 'Mapa da rede',
    'map.empty':
        'Ninguém tem acesso neste momento. Quando alguém inicia sessão, é desenhado aqui com uma linha para cada serviço a que pode aceder.',
    'map.head.through': 'com acesso através de {product} · {total} agora',
    'map.head.via': 'via {product}',
    'map.noVisitors': 'sem visitantes',
    'map.visitors': plural('{count} visitante', '{count} visitantes'),
    'map.idle': 'inativo',
    'map.idleFor': 'inativo há {time}',
    'map.ending': 'a terminar',
    'map.left': 'faltam {time}',
    'map.seen': 'visto {when}',
    'map.state.ending': 'A terminar em breve',
    'map.state.idle': 'Inativo',
    'map.state.active': 'Ativo',
    'map.group.idle': plural('{count} inativo', '{count} inativos'),
    'map.group.more': plural('mais {count}', 'mais {count}'),
    'map.group.show': 'mostrar',
    'map.group.seeSites': 'ver Serviços',
    'map.group.idleVisitors': plural('{count} visitante inativo', '{count} visitantes inativos'),
    'map.group.moreVisitors': plural('mais {count} visitante', 'mais {count} visitantes'),
    'map.group.idleTitle': plural(
        '{count} visitante inativo: mostrá-lo no mapa',
        '{count} visitantes inativos: mostrá-los no mapa',
    ),
    'map.group.moreTitle': plural(
        'mais {count} visitante, listado nas páginas dos serviços',
        'mais {count} visitantes, listados nas páginas dos serviços',
    ),
    'map.group.notDrawn': 'Não desenhados',
    'map.group.selectHint': 'Selecione para os mostrar no mapa.',
    'map.group.fullHint': 'O mapa está cheio; estão listados nas páginas dos respetivos serviços.',
    'map.siteTitle': 'Serviço {name}, {line}',
    'map.visitorTitle': '{label}, {ip}, com acesso a {sites}, {line}',
    'map.card.lately': 'Recentemente',
    'map.card.down': 'Download',
    'map.card.up': 'Upload',
    'map.card.seenFrom': 'Visto a partir de',
    'map.card.toVisitors': 'Para os visitantes',
    'map.card.fromVisitors': 'Dos visitantes',
    'map.card.quiet': 'Calmo',
    'map.card.nobody': 'Ninguém tem acesso a este serviço neste momento.',
    'map.card.andMore': plural('e mais {count}', 'e mais {count}'),
    'device.tv': 'televisão',
    'device.phone': 'telemóvel',
    'device.tablet': 'tablet',
    'device.computer': 'computador',
    'device.app': 'aplicação',
    'map.legend': 'Cada linha é um visitante com acesso a um serviço.',
    'map.legend.traffic':
        'Uma linha mais larga transporta mais dados, os pontos deslocam-se no sentido em que segue a maior parte deles e uma linha tracejada está inativa.',
    'map.legend.fold': '{a}Recolher os visitantes inativos{/a}.',
    'map.legend.hiddenSites': plural(
        'Mais {count} serviço não coube no mapa; estão todos na página Serviços.',
        'Mais {count} serviços não couberam no mapa; estão todos na página Serviços.',
    ),
    'map.words.title': 'Serviços e os visitantes com acesso a cada um',
    'map.words.visitor': '{who}, {ip}, faltam {left}, visto pela última vez {seen}',

    // ---- serviços ----
    'sites.empty': 'Ainda nenhum serviço foi utilizado.',
    'crumbs.label': 'Caminho de navegação',
    'site.rulesPerRequest':
        'A política deste serviço chega com cada pedido, pelo que as suas regras não são mostradas aqui.',
    'site.rules': 'Cada acesso dura no máximo {fixed} e termina ao fim de {idle} sem pedidos; {keys}.',
    'site.rules.keys': plural('{count} chave', '{count} chaves'),
    'site.activity24h': 'Atividade, últimas 24 horas',
    'site.chartsNote': 'Os gráficos são mantidos em memória e recomeçam quando o {product} reinicia.',
    'site.visitors': 'Visitantes',
    'site.nobody': 'Ninguém tem acesso neste momento.',
    'site.you': 'o seu',
    'site.kick': 'Expulsar',
    'site.kickIp': 'Expulsar {ip}',
    'site.kickEveryone': 'Expulsar todos',
    'site.confirmKick': 'Expulsar {ip}? Terá de iniciar sessão novamente.',
    'site.confirmKickAll': 'Limpar todo este serviço? Todos terão de iniciar sessão novamente.',
    'site.keyExpired': 'chave expirada',
    'site.keyEndsIn': 'a chave expira daqui a {time}',
    'site.notSinceStart': 'não desde o arranque',
    'bykey.title': 'Por chave',
    'bykey.basisBoth':
        'Desde que o {product} arrancou, por dados. Para cada chave, a barra de cima, {down}download, é o que foi enviado aos seus visitantes, e a barra de baixo, mais clara, {up}upload, o que eles enviaram; ambas estão na mesma escala.',
    'bykey.basisData': 'Desde que o {product} arrancou, por dados enviados.',
    'bykey.basisRequests': 'Desde que o {product} arrancou, por pedidos permitidos.',
    'bykey.empty': 'Ainda nada foi contado.',
    'bykey.unattributed': '(sem atribuição)',
    'notFound.title': 'Não encontrado',
    'notFound.site': 'Esse serviço não existe.',
    'notFound.visitor': 'Esse endereço já não está na lista: foi expulso ou o seu acesso terminou.',
    'notFound.backSites': 'Voltar aos serviços',
    'notFound.backSite': 'Voltar ao serviço',

    // ---- one visitor ----
    'visitor.title': 'Visitante {ip}',
    'visitor.details': 'Detalhes',
    'visitor.copyIp': 'Copiar IP',
    'visitor.letInBy': 'Autorizado por',
    'visitor.viaInvite': 'um convite, {b}{label}{/b}',
    'visitor.viaKeyHint': 'uma chave ({hint})',
    'visitor.viaKey': 'chave {b}{label}{/b}',
    'visitor.signedInAgo': '{when} (há {time})',
    'visitor.accessEnds': 'Fim do acesso',
    'visitor.accessEndsIn': '{when}, daqui a {time}',
    'visitor.idleNone': 'nenhum: só o tempo acima lhe põe fim',
    'visitor.idleEnds': 'termina ao fim de {time} sem pedidos',
    'visitor.itsKey': 'A sua chave',
    'visitor.events': 'Últimos eventos',
    'visitor.noEvents': 'Nada foi registado para este endereço.',
    'visitor.eventsNote':
        'Os eventos são mantidos apenas em memória; os mais antigos são descartados e todos se perdem quando o {product} reinicia.',

    // ---- the activity feed ----
    'activity.note': plural(
        'O {count} evento de segurança mais recente: inícios e fins de sessão, expulsões, convites, chaves erradas e falhas no início de sessão de administração. Os eventos são mantidos apenas em memória: a lista guarda no máximo 500 e começa vazia quando o {product} reinicia.',
        'Os {count} eventos de segurança mais recentes, do mais novo para o mais antigo: inícios e fins de sessão, expulsões, convites, chaves erradas e falhas no início de sessão de administração. São mantidos apenas em memória: a lista guarda no máximo 500 e começa vazia quando o {product} reinicia.',
    ),
    'activity.empty': 'Nada aconteceu desde que o {product} arrancou.',
    'severity.info': 'Informação',
    'severity.notice': 'Nota',
    'severity.warning': 'Aviso',
    'severity.alert': 'Alerta',
    'event.login': '{b}{label}{/b} iniciou sessão em {site} a partir de {ip}',
    'event.aKey': 'Uma chave',
    'event.logout': '{label} terminou sessão em {site}',
    'event.aVisitor': 'Um visitante',
    'event.kick': '{ip} foi expulso de {site} a partir das páginas de administração',
    'event.anAddress': 'Um endereço',
    'event.kickAll': 'Todos foram expulsos de {site} a partir das páginas de administração',
    'event.inviteCreated': 'O convite {b}{label}{/b} foi criado em {site}',
    'event.inviteRedeemed': 'O convite {b}{label}{/b} foi aberto em {site} a partir de {ip}',
    'event.inviteReuse': 'O convite {b}{label}{/b} em {site} foi aberto a partir de outra rede, {ip}, e recusado',
    'event.inviteRevoked': 'O convite {b}{label}{/b} em {site} foi revogado',
    'event.inviteRelinked': 'Foi emitida uma nova ligação para o convite {b}{label}{/b} em {site}',
    'event.failedAttempt': 'Foi tentada uma chave ou um código errado em {site} a partir de {ip}',
    'event.adminLoginFailed': 'Foi tentada uma palavra-passe de administração errada a partir de {ip}',
    'event.lockout':
        '{ip} fez demasiadas tentativas erradas em {site} e fica bloqueado: não pode iniciar sessão durante algum tempo',
    'event.adminLockout':
        '{ip} errou demasiadas palavras-passe de administração: as seguintes erradas são respondidas com atraso',
    'event.testAlertOk': 'Alerta de teste enviado para {host}: OK',
    'event.testAlertFailed': 'Alerta de teste enviado para {host}: falhou',
    'event.times': plural('({count} vez)', '({count} vezes)'),

    // ---- keys ----
    'keys.note':
        'As chaves são mostradas pela etiqueta, nunca por inteiro. Os totais contam desde que o {product} arrancou. Uma chave sem etiqueta é mostrada como «chave #N», com o primeiro e o último carácter.',
    'keys.empty':
        'Não há chaves conhecidas. São listadas quando a política vem de um ficheiro de configuração (CONFIG_FILE) e um serviço tem chaves.',
    'keys.neverExpires': 'Nunca expira',
    'keys.expired': 'Expirada',
    'keys.expiresSoon': 'Expira em breve',
    'keys.valid': 'Válida',
    'keys.since': 'desde {when}',
    'keys.until': 'até {when}',

    // ---- invites ----
    'invites.unavailable':
        'Os convites não estão disponíveis: precisam da política num ficheiro de configuração (CONFIG_FILE).',
    'invites.memoryOnly':
        'Os convites são mantidos apenas em memória e perdem-se quando o {product} reinicia. Defina STATE_FILE para os conservar.',
    'invites.noKeys': 'Este serviço não tem chaves, pelo que autoriza toda a gente e não precisa de convites.',
    'invites.placeholder': 'Para quem é?',
    'invites.linkWorksFor': 'A ligação funciona durante',
    'invites.accessLasts': 'O acesso dura',
    'invites.create': 'Criar convite',
    'invites.new.title': 'Criar um convite para o serviço «{site}»',
    'invites.hint': 'Depois de criar um convite, a ligação e um código QR são mostrados uma única vez.',
    'invites.hintPublicUrl':
        'Defina {c}publicUrl{/c} para este serviço no ficheiro de configuração para obter uma ligação completa e um código QR.',
    'invites.hours': plural('{count} hora', '{count} horas'),
    'invites.days': plural('{count} dia', '{count} dias'),
    'invites.newLink': 'Nova ligação',
    'invites.newLink.title': 'Nova ligação para o convite «{label}»',
    'invites.newLink.warning':
        'Criar uma nova ligação substitui a atual: a ligação e o código QR que já partilhou deixam de funcionar.',
    'invites.newLink.facts':
        'Para «{label}» no serviço «{site}». A nova ligação pode ser aberta pela primeira vez até {until}, tal como a anterior. O acesso dura {duration}; limite de inatividade: {idle}.',
    'invites.newLink.confirm': 'Criar nova ligação',
    'invites.relinked.title': 'Nova ligação criada',
    'invites.error.notPending':
        'Só é possível criar uma nova ligação para um convite ainda pendente: não aberto, não expirado e não revogado.',
    'invites.minutes': { one: '{count} minuto', many: '{count} minutos', other: '{count} minutos' },
    'invites.custom': 'Personalizado…',
    'invites.customHint': 'usado quando se escolhe «Personalizado»',
    'invites.customAmount': '{field}: tempo personalizado',
    'invites.customUnit': '{field}: unidade',
    'invites.unit.minutes': 'minutos',
    'invites.unit.hours': 'horas',
    'invites.unit.days': 'dias',
    'invites.error.customWhole': '{field}: indique o tempo personalizado com um número inteiro, sem casas decimais.',
    'invites.error.customRange': '{field}: um tempo personalizado tem de estar entre {min} e {max}.',
    'invites.error.idleLonger':
        'O limite de inatividade ({idle}) não pode ser superior à duração do acesso ({access}).',
    'invites.idleDefault': 'predefinição do serviço',
    'invites.idleNone': 'nenhum (só a duração do acesso lhe põe fim)',
    'invites.none': 'Sem convites.',
    'invites.badge.pending': 'Pendente',
    'invites.badge.active': 'Em uso',
    'invites.badge.ended': 'Terminado',
    'invites.badge.revoked': 'Revogado',
    'invites.badge.expired': 'Expirado',
    'invites.pendingUntil': 'pendente até {time}',
    'invites.redeemedActive': 'usado por {ip} em {at}, o acesso termina em {ends}',
    'invites.redeemedEnded': 'usado por {ip} em {at}, o acesso terminou mais cedo (inatividade ou remoção)',
    'invites.revokedAt': 'revogado em {time}',
    'invites.expiredUnused': 'expirou em {time}, nunca usado',
    'invites.redeemedExpired': 'usado por {ip} em {at}, expirou em {ends}',
    'invites.revoke': 'Revogar',
    'invites.revokeTitle': 'fazer com que esta ligação deixe de funcionar',
    'invites.confirmRevoke':
        'Revogar este convite? A ligação deixa de funcionar e o IP é removido, caso o convite tenha sido usado.',
    'invites.back': 'Voltar aos convites',
    'invites.error.method': 'Pedido de convite com o método {method}.',
    'invites.error.unavailable':
        'Os convites precisam da política num ficheiro de configuração (CONFIG_FILE) e não estão disponíveis aqui.',
    'invites.error.body': 'O corpo do pedido está em falta ou é demasiado grande.',
    'invites.error.token': 'Pedido de convite com o token em falta ou errado.',
    'invites.error.noKeys': 'Só é possível criar convites para um serviço que tenha chaves.',
    'invites.error.labelRequired': 'A etiqueta é obrigatória.',
    'invites.error.labelLong': 'A etiqueta tem mais de {max} caracteres.',
    'invites.error.labelControl': 'A etiqueta contém um carácter de controlo ou invisível.',
    'invites.error.times': 'Escolha um dos tempos propostos.',
    'invites.error.limit':
        'O serviço «{site}» já tem {max} convites em vigor (pendentes ou em uso), que é o limite. Revogue um primeiro.',
    'invites.error.noSuch': 'Esse convite não existe.',
    'invites.error.notLive': 'Esse convite já não está em vigor, pelo que não há nada a revogar.',
    'invites.created.title': 'Convite criado',
    'invites.created.body':
        'Para «{label}» no serviço «{site}». A ligação pode ser aberta pela primeira vez até {until}. Depois de aberta, funciona apenas a partir dessa rede, durante {duration}.',
    'invites.created.once':
        '{b}Esta ligação é mostrada uma única vez.{/b} O {product} não guarda o token, pelo que não a pode mostrar de novo.',
    'invites.created.qrLabel': 'Código QR da ligação do convite',
    'invites.created.qrCaption':
        'Leia este código com o dispositivo do convidado para abrir lá a ligação. A primeira rede que a abrir é a que fica com acesso.',
    'invites.created.qrRefused':
        'Não é mostrado nenhum código QR: a ligação é mais longa do que os {max} bytes que o {product} consegue pôr num código. Em vez disso, copie a ligação.',
    'invites.created.noPublicUrl':
        'Este serviço não tem a definição {c}publicUrl{/c}, pelo que só é mostrado o fim da ligação, sem código QR: junte-o ao endereço do serviço, por exemplo {c}https://your.domain{/c} seguido do texto acima.',

    // ---- the Setup page, and what a serviço's page says of it ----
    'setup.title': 'Configuração do proxy',
    'setup.pointer':
        'O texto a colar no proxy e o botão «Verificar configuração» deste serviço estão na {a}página Configuração{/a}.',
    'setup.intro':
        'Para cada serviço: o texto a colar no proxy inverso e um botão «Verificar configuração» que comprova se o proxy está bem ligado. Os excertos não contêm nenhuma chave, código ou palavra-passe: apenas o nome do serviço, o endereço do {product}, portas e tempos limite.',
    'setup.once.title': 'Configuração global obrigatória do tráfego',
    'setup.global.off':
        'A contabilização de tráfego está desligada ({c}TRAFFIC_SYSLOG_PORT{/c} não está definido), por isso o proxy não precisa de nenhuma configuração global: apenas do texto de cada serviço abaixo.',
    'setup.global.lead':
        'A contabilização de tráfego precisa de uma linha para todo o Nginx Proxy Manager, e não por proxy host. Sem ela, os proxy hosts abaixo são recusados, porque o nome do formato é desconhecido.',
    'setup.global.step.file':
        'Coloque esta linha no ficheiro {file} (dentro do volume {c}/data{/c}; crie o ficheiro se não existir):',
    'setup.global.step.restart': 'Reinicie o Nginx Proxy Manager.',
    'setup.global.working': 'Estão a chegar mensagens de tráfego. Aceites desde o arranque do {product}: {accepted}.',
    'setup.global.notSeen': 'Ainda não visto',
    'setup.global.notSeenDetail':
        'Não chegou nenhuma mensagem de tráfego desde o arranque do {product}. Verifique se a linha abaixo está no lugar e se o Nginx Proxy Manager foi reiniciado, se cada proxy host tem o seu texto desta página e se o proxy consegue chegar a {address} por UDP. Depois abra um serviço através do proxy.',
    'setup.global.ignored':
        'Mensagens que chegaram mas foram ignoradas: {ignored}. O remetente não é permitido, ou não são linhas de registo do nginx; veja {a}Contabilização de tráfego na página Estado{/a}.',
    'setup.once.nginx':
        'O nginx simples precisa da mesma linha no seu bloco {c}http{/c}; o texto «nginx simples» de cada serviço, mais abaixo, já a inclui.',
    'setup.never': 'Nunca',
    'setup.sinceStart': 'desde que o {product} arrancou',
    'setup.lookedRight': 'Parecia correto',
    'setup.lookedWrong': 'Parecia errado',
    'setup.state.proxyOk': 'O proxy pergunta',
    'setup.state.proxyNever': 'O proxy não perguntou',
    'setup.state.proxyWrong': 'Pedido do proxy incorreto',
    'setup.state.traffic': 'Chega tráfego',
    'setup.state.noTraffic': 'Ainda sem tráfego',
    'setup.check': 'Verificar configuração',
    'setup.checkAgain': 'Verificar de novo',
    'setup.checkFor': 'Verificar a configuração do serviço {site}',
    'setup.checkAgainFor': 'Verificar de novo o serviço {site}',
    'setup.checkNote':
        'Comprova que o proxy inverso pergunta ao {product} por este serviço e envia o que o {product} precisa. Cria uma ligação que funciona uma vez, durante {minutes} minutos; abri-la não autoriza ninguém.',
    'setup.started': 'Verificação iniciada às {time}.',
    'setup.open':
        'Abra esta ligação {b}num telemóvel que esteja a usar dados móveis, com o Wi-Fi desligado{/b}, para que o pedido venha de fora da sua rede doméstica:',
    'setup.noPublicUrl':
        'Este serviço não tem a definição {c}publicUrl{/c}, pelo que só é mostrado o fim da ligação: ponha antes dele o endereço do serviço, por exemplo {c}https://your.domain{/c} seguido do texto acima.',
    'setup.expect':
        'O telemóvel vai muito provavelmente mostrar uma página de erro ("403 Forbidden"). É o esperado: a ligação não autoriza ninguém, apenas permite ao {product} ver o que o proxy envia. É registada uma vez, funciona até às {time} e é mantida apenas em memória. Depois, prima Atualizar no topo desta página (ou ligue «Em direto»).',
    'setup.badge.pass': 'OK',
    'setup.badge.warn': 'Aviso',
    'setup.badge.fail': 'Problema',
    'setup.badge.info': 'Nota',
    'setup.badge.wait': 'A aguardar',
    'setup.verdict.pass':
        'Todas as verificações passaram: o proxy envia ao {product} o que ele precisa para este serviço.',
    'setup.verdict.warn': plural(
        'O proxy chega ao {product}, com {count} aviso: ver abaixo.',
        'O proxy chega ao {product}, com {count} avisos: ver abaixo.',
    ),
    'setup.verdict.fail': plural('{count} problema encontrado.', '{count} problemas encontrados.'),
    'setup.verdict.alsoWarn': plural('E ainda {count} aviso.', 'E ainda {count} avisos.'),
    'setup.verdict.below': 'Cada um indica abaixo o que alterar.',
    'setup.paste': 'O que colar no proxy',
    'setup.upstreamExplicit': 'O endereço do {product} nestes excertos, {address}, vem de {c}PROXY_UPSTREAM{/c}.',
    'setup.upstream.lead':
        'Estes excertos chegam ao {product} em {address}. O {product} não tem como saber de que forma o seu proxy chega até ele, por isso verifique:',
    'setup.upstream.host':
        '{host} é o nome do contentor do {product} na rede Docker que partilha com o proxy ({hostname} no ficheiro compose de exemplo).',
    'setup.upstream.port': '{port} é {c}PORT{/c}.',
    'setup.upstream.change':
        'Se o proxy chegar até ele por outro nome ou endereço, altere-o no texto que colar, ou defina {c}PROXY_UPSTREAM{/c} (por exemplo {example}) e estes excertos passam a usá-lo.',
    'setup.headerMode':
        'Este {product} obtém a política a partir de cabeçalhos do pedido, pelo que o proxy também precisa das respetivas linhas {c}proxy_set_header x-nipw-...{/c} dentro do mesmo bloco {c}location = /__auth{/c}. Contêm as suas chaves, por isso nunca são mostradas aqui.',
    'setup.npm.intro':
        'Edite o proxy host, abra o separador {b}Advanced{/b} e cole isto em «Custom Nginx Configuration»:',
    'setup.npm.alsoOnce': 'Precisa também da linha única para todo o Nginx Proxy Manager, {a}no topo desta página{/a}.',
    'setup.nginx.summary': 'nginx simples',
    'setup.nginx.intro':
        'Para nginx sem Nginx Proxy Manager. Precisa do módulo {c}auth_request{/c} (verifique com {c}nginx -V{/c}). Os comentários indicam a que bloco pertence cada parte.',
    'setup.caddy.summary': 'Caddy (não testado)',
    'setup.caddy.intro': 'Adaptado do exemplo do projeto original e ainda não testado com esta versão.',
    'setup.caddy.traffic':
        'A contabilização de tráfego lê apenas o registo de acessos do nginx, pelo que aqui não há nada para ela.',
    'setup.tooMany':
        'Já há {max} verificações à espera, que é o limite. Aguarde que uma termine (terminam ao fim de {minutes} minutos) e tente de novo.',

    // ---- what the setup checker found ----
    'probe.reached.title': 'O pedido chegou ao {product}',
    'probe.reached.detail': 'Às {time}, a partir de {browser}.',
    'probe.browser.on': '{browser} em {system}',
    'probe.browser.unknown': 'desconhecido (sem User-Agent)',
    'probe.browser.other': 'outro cliente',
    'probe.waiting.title': 'A aguardar que a ligação seja aberta',
    'probe.waiting.detail': 'Ainda não chegou nada. A ligação funciona até às {time}.',
    'probe.expired.title': 'Nenhum pedido com a ligação chegou ao {product}',
    'probe.expired.detail':
        'A ligação não foi aberta a tempo, ou o proxy nunca perguntou ao {product} por ela. Verifique se o excerto está guardado no proxy host que serve este serviço, se esse proxy host está ligado e se o endereço a seguir a proxy_pass é um pelo qual o proxy consegue chegar ao {product} (quando não é, o registo de erros do proxy diz "host not found" ou "connect() failed"). Depois, repita a verificação.',
    'probe.uri.ok.title': 'X-Original-URI chegou',
    'probe.uri.ok.detail': 'O {product} viu o endereço que o visitante pediu, que é onde procura uma chave.',
    'probe.uri.missing.title': 'Sem X-Original-URI',
    'probe.uri.missing.detail': 'Um pedido para este serviço chegou ao {product} às {time} sem X-Original-URI.',
    'probe.uri.fix':
        'Acrescente "proxy_set_header X-Original-URI $request_uri;" dentro do bloco "location = /__auth". Sem isso, o {product} não consegue ver o endereço que o visitante pediu, pelo que não vê nem esta ligação nem nenhuma chave.',
    'probe.other.title': 'O proxy pergunta, de facto, ao {product} por este serviço',
    'probe.other.detail': plural(
        '{count} pedido para este serviço chegou ao {product} desde o início da verificação, mas sem a ligação. Se a ligação foi aberta, X-Original-URI não traz o endereço completo: tem de ser $request_uri (e não $uri, que omite tudo o que vem depois do "?").',
        '{count} pedidos para este serviço chegaram ao {product} desde o início da verificação, nenhum com a ligação. Se a ligação foi aberta, X-Original-URI não traz o endereço completo: tem de ser $request_uri (e não $uri, que omite tudo o que vem depois do "?").',
    ),
    'probe.site.ok.title': 'O proxy perguntou por este serviço',
    'probe.site.other.title': 'O proxy perguntou por outro serviço',
    'probe.site.other.impossible':
        'O pedido chegou ao {product} como {asked}, que não é um nome de serviço possível (apenas letras e algarismos), mas este é o serviço {site}.',
    'probe.site.other.known':
        'O pedido chegou ao {product} como {asked}, que é o serviço {other}, mas este é o serviço {site}.',
    'probe.site.other.unknown':
        'O pedido chegou ao {product} como {asked}, que não é um serviço que o {product} conheça, mas este é o serviço {site}.',
    'probe.site.other.fix':
        'Altere o fim da linha proxy_pass para {fix}. Tal como está, este proxy host partilha as chaves e a lista de permissões do outro serviço, ou é recusado.',
    'probe.forwarded.missing.title': 'Sem X-Forwarded-For',
    'probe.forwarded.missing.detail':
        'O proxy não disse quem é o visitante, pelo que o {product} recusa todos os pedidos. Acrescente "proxy_set_header X-Forwarded-For $realip_remote_addr;" dentro do bloco "location = /__auth".',
    'probe.forwarded.many.title': plural(
        'X-Forwarded-For continha {count} endereço',
        'X-Forwarded-For continha {count} endereços',
    ),
    'probe.forwarded.many.detail':
        'Era "{shown}". O {product} precisa de exatamente um endereço e recusa uma lista. Use "proxy_set_header X-Forwarded-For $realip_remote_addr;", e não $proxy_add_x_forwarded_for, que acrescenta ao que o visitante tiver enviado.',
    'probe.forwarded.invalid.title': 'X-Forwarded-For não era um endereço IP',
    'probe.forwarded.invalid.detail': 'Era "{shown}". Use "proxy_set_header X-Forwarded-For $realip_remote_addr;".',
    'probe.forwarded.one.title': 'X-Forwarded-For era um único endereço válido',
    'probe.address.proxy.title': 'O endereço era o do próprio proxy, não o de um visitante',
    'probe.address.proxy.detail':
        'X-Forwarded-For era {ip}, que é o endereço do seu próprio proxy: use "proxy_set_header X-Forwarded-For $realip_remote_addr;". Se já é isso que lá está, a ligação foi aberta na máquina onde o proxy corre: abra-a antes num telemóvel com dados móveis.',
    'probe.address.private.title': 'O endereço era privado',
    'probe.address.private.detail':
        'X-Forwarded-For era {ip}, que não é um endereço da internet. Se a ligação foi aberta a partir da rede doméstica, repita a verificação num telemóvel com dados móveis (Wi-Fi desligado). Se foi aberta de fora, algo à frente do proxy (um router que reescreve endereços, o reencaminhamento de portas do Docker, outro proxy ou uma CDN) esconde os visitantes: todos partilhariam este único endereço, e um só início de sessão autorizaria todos. Primeiro, faça com que o proxy veja o endereço real (nginx: o módulo real_ip).',
    'probe.address.public.title': 'O endereço era público',
    'probe.address.public.detail': '{ip}. Deve ser o endereço do telemóvel, não o da sua casa.',
    'probe.address.countryUnknown': 'país desconhecido',
    'probe.realip.title': 'real_ip altera o endereço do visitante',
    'probe.realip.detail':
        'A ligação veio de {peer}, e as definições real_ip do nginx transformam-na em {claimed}, um endereço tirado de um cabeçalho do pedido. {product} admite pelo endereço da ligação, por isso ninguém consegue escolher o seu com esse cabeçalho. Se o proxy estiver atrás de uma CDN, todos os visitantes chegam pela CDN e partilham os endereços dela: configure o real_ip apenas para essa CDN, como descreve "Behind a CDN" na documentação de configuração do proxy. Caso contrário, não é preciso alterar nada.',
    'probe.headers.needed.title': 'Os cabeçalhos de política chegaram',
    'probe.headers.needed.detail': plural(
        '{count} cabeçalho x-nipw-* veio com o pedido, como este modo exige. Daqui, o {product} não consegue saber se foi o proxy ou o visitante a defini-lo.',
        '{count} cabeçalhos x-nipw-* vieram com o pedido, como este modo exige. Daqui, o {product} não consegue saber se foi o proxy ou o visitante a defini-los.',
    ),
    'probe.headers.missing.title': 'Não chegaram cabeçalhos de política',
    'probe.headers.missing.detail':
        'Aqui, o {product} obtém a política a partir de cabeçalhos x-nipw-* e nenhum veio com o pedido, pelo que este é recusado. Acrescente as respetivas linhas proxy_set_header dentro do bloco "location = /__auth".',
    'probe.headers.none.title': 'Não chegaram cabeçalhos x-nipw-*',
    'probe.headers.none.detail': 'A política vem do ficheiro de configuração, pelo que não é preciso nenhum.',
    'probe.headers.extra.title': 'Chegaram cabeçalhos x-nipw-*',
    'probe.headers.extra.detail': plural(
        '{count} cabeçalho x-nipw-* veio com o pedido. A política vem do ficheiro de configuração, pelo que ele não altera nada e pode ser removido do proxy; se não é o proxy a defini-lo, foi o visitante, e o proxy deixou-o passar. Aqui isso é inofensivo, mas com LEGACY_HEADERS permitiria a um visitante escrever a sua própria política.',
        '{count} cabeçalhos x-nipw-* vieram com o pedido. A política vem do ficheiro de configuração, pelo que eles não alteram nada e podem ser removidos do proxy; se não é o proxy a defini-los, foi o visitante, e o proxy deixou-os passar. Aqui isso é inofensivo, mas com LEGACY_HEADERS permitiria a um visitante escrever a sua própria política.',
    ),
    'probe.answer.title': 'O {product} respondeu {status}',
    'probe.answer.allowed':
        'O endereço já estava autorizado (ou o serviço autoriza-o sem chave), pelo que o telemóvel viu o serviço. A verificação em si não autoriza ninguém.',
    'probe.answer.refused':
        'O telemóvel viu uma página de erro, o que está certo: a verificação não autoriza ninguém, e um visitante sem chave é recusado.',
    'problem.noForwarded': 'sem X-Forwarded-For',
    'problem.proxyOwn': 'X-Forwarded-For era o endereço do próprio proxy',
    'problem.noUri': 'sem X-Original-URI',

    // ---- status ----
    'status.intro':
        'Como esta instância está configurada e se as suas partes funcionam. Nada nesta página é segredo: chaves, segredos de códigos de utilização única, palavras-passe, tokens e a parte privada dos endereços de alerta nunca são mostrados.',
    'status.version': 'Versão',
    'status.commit': 'Compilado a partir do commit',
    'status.commitUnknown':
        '(não definido: o {product} está a correr a partir do código-fonte, ou a imagem foi compilada sem {variable})',
    'status.started': 'Arranque',
    'status.up': '(ativo há {time})',
    'status.checklist': 'Lista de verificação de segurança',
    'status.badge.ok': 'OK',
    'status.badge.warn': 'Verificar',
    'status.badge.info': 'Nota',
    'status.geoip': 'Base de dados GeoIP',
    'status.policy': 'Política',
    'status.policy.source': 'Origem da política: {source}',
    'status.policy.file': 'ficheiro de configuração {path}',
    'status.policy.secret': 'cabeçalhos do pedido com um prefixo secreto (HEADER_SECRET)',
    'status.policy.legacy': 'cabeçalhos do pedido {c}x-nipw-*{/c} simples (LEGACY_HEADERS)',
    'status.policy.legacyWarning':
        'LEGACY_HEADERS está ligado: os próprios visitantes podem enviar cabeçalhos x-nipw-*, a menos que o proxy limpe todos eles. Mude para CONFIG_FILE ou HEADER_SECRET.',
    'status.policy.perRequest':
        'A política de cada serviço chega com cada pedido, pelo que os serviços e as suas regras não podem ser listados aqui.',
    'status.policy.secretsNote':
        'As chaves e os segredos de códigos de utilização única nunca são mostrados, nem aqui nem em mais lado nenhum.',
    'status.site.totp': 'Códigos de utilização única',
    'status.site.countries': 'Países',
    'status.site.alwaysLetIn': 'Sempre autorizados',
    'status.site.endsAfterIdle': 'Termina após inatividade',
    'status.site.liveInvites': 'Convites em vigor',
    'status.countries.any': 'qualquer',
    'status.countries.allowed': 'permitidos: {list}',
    'status.countries.denied': 'recusados: {list}',
    'status.keys.noneNote': '(quem cumprir as outras regras é autorizado)',
    'status.keys.line': '{keys}: {details}',
    'status.keys.count': plural('{count} chave', '{count} chaves'),
    'status.keys.labelled': plural('{count} com etiqueta', '{count} com etiqueta'),
    'status.keys.unlabelled': plural('{count} sem etiqueta', '{count} sem etiqueta'),
    'status.keys.expiringSoon': plural('{count} expira nos próximos 7 dias', '{count} expiram nos próximos 7 dias'),
    'status.keys.expired': plural('{count} expirada', '{count} expiradas'),
    'status.state': 'Ficheiro de estado',
    'status.state.off':
        'Desligado: as listas de permissões e os convites são mantidos apenas em memória e perdem-se quando o {product} reinicia (STATE_FILE não está definido).',
    'status.state.path': 'Caminho',
    'status.state.lastWrite': 'Última escrita bem-sucedida',
    'status.state.size': 'Tamanho',
    'status.state.entries': 'Entradas na lista de permissões',
    'status.state.failing':
        'A última escrita falhou; o {product} tenta de novo a cada segundo. O registo indica o motivo.',
    'site.chartsNote.kept': 'Os gráficos são guardados no ficheiro de estado e mantêm-se após um reinício.',
    'visitor.eventsNote.kept': 'Os eventos são guardados no ficheiro de estado durante 90 dias.',
    'activity.note.kept':
        'Eventos de segurança, do mais recente para o mais antigo. São mostrados 500 no máximo; o ficheiro de estado guarda-os durante 90 dias.',
    'activity.empty.kept': 'Ainda não aconteceu nada.',
    'keys.note.kept':
        'As chaves são mostradas pela etiqueta, nunca por inteiro. Os totais contam desde o início do histórico de tráfego. Uma chave sem etiqueta é mostrada como «chave #N», com o primeiro e o último carácter.',
    'event.trafficReset': 'O histórico de tráfego e os totais foram eliminados a partir das páginas de administração',
    'status.state.memory': 'em memória',
    'status.state.schema': 'Versão do esquema',
    'status.state.lastFlush': 'Última gravação do tráfego',
    'status.state.rows': 'Linhas por tabela',
    'status.state.oldest': 'Dados de tráfego mais antigos',
    'status.state.preferences': 'Escolhas memorizadas',
    'status.state.preferences.browser': 'guardadas por cada navegador (STATE_FILE não está definido)',
    'status.state.preferences.unset': 'não escolhido',
    'status.state.preferences.follows': 'não escolhido (segue o navegador)',
    'status.state.preferences.theme': 'Tema: {name}',
    'status.state.preferences.language': 'Idioma: {name}',
    'status.state.preferences.live': 'Em direto: {state}',
    'status.reset.button': 'Repor os dados de tráfego',
    'status.reset.note':
        'Elimina o histórico de tráfego e os totais, depois de pedir confirmação. Quem tem acesso e os convites são mantidos.',
    'status.reset.title': 'Repor os dados de tráfego?',
    'status.reset.warning':
        'Isto elimina todo o histórico de tráfego e os totais. Quem tem acesso e os convites são mantidos.',
    'status.reset.confirm': 'Eliminar os dados de tráfego',
    'status.reset.cancel': 'Cancelar',
    'status.reset.done': 'O histórico de tráfego e os totais foram eliminados.',
    'status.alerts': 'Alertas',
    'status.offUnset': 'Desligado ({variable} não está definido).',
    'status.stateLabel': 'Estado',
    'status.alerts.destination': 'Destino',
    'status.alerts.secretRest': '(o resto do endereço é secreto e não é mostrado)',
    'status.alerts.lastDelivery': 'Última entrega',
    'status.alerts.lastTest': 'Último teste',
    'status.alerts.nothing': 'ainda nada enviado',
    'status.alerts.delivered': 'Entregue',
    'status.alerts.failed': 'Falhou',
    'status.alerts.send': 'Enviar alerta de teste',
    'status.alerts.sendTo': 'Enviar alerta de teste para o destino {name}',
    'status.alerts.limited':
        'Não foi enviado nenhum teste: foi enviado um para {host} há menos de {seconds} segundos. Aguarde um momento e prima o botão de novo.',
    'status.alerts.testOk': 'Alerta de teste enviado para {host}: OK. Já deve ter chegado.',
    'status.alerts.testFailed': 'Alerta de teste enviado para {host}: falhou.',
    'status.alerts.note':
        'Um teste é uma notificação verdadeira, marcada como teste, enviada da mesma forma que qualquer outro alerta; esta página espera até 5 segundos pela resposta. No máximo um teste por destino a cada {seconds} segundos.',
    'status.traffic': 'Contabilização de tráfego',
    'status.traffic.udp': 'A escutar em (UDP)',
    'status.traffic.upload': 'Contagem de upload',
    'status.traffic.uploadOff': '(TRAFFIC_UPLOAD não está definido)',
    'status.traffic.accepted': 'Pacotes aceites',
    'status.traffic.ignored': 'Pacotes ignorados',
    'status.traffic.note':
        'Contados desde que o {product} arrancou. Um pacote é ignorado quando o remetente não é permitido ou quando não é uma das linhas de registo do nginx.',
    'status.admin': 'Páginas de administração',
    'status.admin.listening': 'A escutar em',
    'status.admin.bind': '{host}, porta {port}',
    'status.admin.allInterfaces': 'todas as interfaces',
    'status.admin.theme': 'Tema predefinido',
    'status.admin.language': 'Idioma predefinido',
    'status.check.password.title': 'Comprimento da palavra-passe de administração',
    'status.check.password.ok': 'A palavra-passe de administração tem pelo menos {min} caracteres.',
    'status.check.password.short': 'A palavra-passe de administração tem menos de {min} caracteres.',
    'status.check.bind.title': 'Páginas de administração num endereço de loopback ou privado',
    'status.check.bind.unknown': 'O endereço em que as páginas de administração escutam não é conhecido.',
    'status.check.bind.wildcard':
        'As páginas de administração escutam em todas as interfaces de rede (0.0.0.0), porta {port}: quem conseguir chegar a essa porta recebe o pedido de palavra-passe, e a palavra-passe é enviada sem encriptação, a menos que um proxy acrescente TLS. Dentro de um contentor isto é habitual e não tem problema, desde que a porta não esteja publicada, ou esteja publicada apenas num endereço de loopback ou privado (por exemplo "127.0.0.1:{port}:{port}"). Fora de um contentor, defina ADMIN_HOST como 127.0.0.1 ou como um endereço privado.',
    'status.check.bind.private': 'Escutam em {host}, um endereço de loopback ou privado.',
    'status.check.bind.public':
        'Escutam em {host}, um endereço público: o pedido de palavra-passe está aberto à internet. Defina ADMIN_HOST como 127.0.0.1 ou como um endereço privado.',
    'status.check.bind.localhost': 'Escutam em localhost.',
    'status.check.bind.name': 'Escutam no nome «{host}»; o {product} não consegue saber se é um endereço privado.',
    'status.check.policy.title': 'A origem da política não são cabeçalhos legados',
    'status.check.policy.file':
        'A política vem de um ficheiro de configuração, que os visitantes não podem influenciar.',
    'status.check.policy.secret':
        'A política vem de cabeçalhos do pedido com um prefixo secreto, que os visitantes não conseguem adivinhar.',
    'status.check.policy.unknown': 'A origem da política não é conhecida.',
    'status.check.state.title': 'As permissões do ficheiro de estado são 0600',
    'status.check.state.none': 'Não é usado nenhum ficheiro de estado (STATE_FILE não está definido).',
    'status.check.state.unreadable': 'Não foi possível examinar o ficheiro de estado.',
    'status.check.state.ok':
        'Só o utilizador com que o {product} corre pode ler o ficheiro, que lista endereços de visitantes.',
    'status.check.state.wrong':
        'O ficheiro tem as permissões {mode}. Lista endereços de visitantes, pelo que só deve poder ser lido pelo utilizador do {product} (0600). O {product} corrige isso na próxima escrita.',
    'status.check.alerts.title': 'HTTPS nos destinos de alerta',
    'status.check.alerts.off': 'Os alertas estão desligados.',
    'status.check.alerts.ok': 'Todos os destinos de alerta são contactados por HTTPS.',
    'status.check.alerts.plain': plural(
        '{hosts} é contactado por http simples, que o {product} só aceita para endereços privados e nomes locais. Os endereços e as etiquetas dos visitantes são enviados sem encriptação, por isso certifique-se de que o tráfego fica na sua própria rede.',
        '{hosts} são contactados por http simples, que o {product} só aceita para endereços privados e nomes locais. Os endereços e as etiquetas dos visitantes são enviados sem encriptação, por isso certifique-se de que o tráfego fica na sua própria rede.',
    ),
    'status.check.lockout.title': 'Bloqueio após tentativas erradas',
    'status.check.lockout.detail':
        '{limit} chaves, códigos ou ligações de convite errados a partir de um mesmo endereço em {minutes} minutos bloqueiam-lhe o início de sessão durante o resto desses {minutes} minutos; com IPv6, um /56 ou /48 inteiro é bloqueado quando vários dos seus endereços o estão. Muitas tentativas erradas num serviço a partir de muitos endereços fazem com que só analise uma tentativa de início de sessão a cada poucos segundos. Após {limit} palavras-passe de administração erradas, cada nova palavra-passe errada é respondida com atraso; a palavra-passe certa funciona sempre. Estes números são fixos.',
    'unsaved.title': 'Não guardado',
    'unsaved.body':
        'A alteração já tem efeito, mas não foi possível guardá-la no ficheiro de estado, pelo que um reinício do {product} a anularia. O registo indica o motivo. Quando a página Estado deixar de dizer que a última escrita falhou, faça-a de novo.',
    'unsaved.continue': 'Continuar',
    'unsaved.relink':
        'A nova ligação já funciona, mas não foi possível guardá-la no ficheiro de estado: após um reinício do {product}, a ligação antiga voltaria a funcionar e esta não. O registo indica o motivo.',
};
