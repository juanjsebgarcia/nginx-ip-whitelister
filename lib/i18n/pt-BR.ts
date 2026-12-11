import type { Messages } from './en-GB.ts';

// Brazilian Portuguese (pt-BR).
//
// Glossary:
//   service   -> serviço
//   visitor   -> visitante
//   key       -> chave
//   invite    -> convite
//   let in / whitelist -> liberar, liberado / lista de permissões
//   idle      -> ocioso, ociosidade
//   lockout   -> bloqueio
//   live      -> ao vivo (the switch); "em vigor" for an invite that still counts
//   proxy     -> proxy (reverse proxy: proxy reverso; "proxy host" stays, as in Nginx Proxy Manager)
//   label     -> rótulo
//   policy    -> política
//   request   -> requisição
//   snippet   -> trecho
//   setting   -> configuração
//   traffic accounting -> contabilização de tráfego
//   log in / log out -> fazer login, entrar / sair
//   kick      -> expulsar
//   revoke    -> revogar
//   link      -> link
//   password  -> senha
//   config file / state file -> arquivo de configuração / arquivo de estado
//   log       -> log
//   alert     -> alerta (warning: aviso; note: nota)
//   down / up -> download / upload
//   starts (of the service) -> iniciar

const plural = (one: string, other: string) => ({ one, many: other, other });

export const ptBR: Messages = {
    // ---- the frame of every page ----
    'nav.label': 'Principal',
    'nav.overview': 'Resumo',
    'nav.sites': 'Serviços',
    'nav.keys': 'Chaves',
    'nav.invites': 'Convites',
    'nav.setup': 'Configuração',
    'nav.activity': 'Atividade',
    'nav.status': 'Status',
    'frame.skip': 'Pular para o conteúdo',
    'theme.label': 'Tema',
    'theme.current': 'Tema: {name}',
    'theme.auto': 'Automático (segue o dispositivo)',
    'theme.light': 'Claro',
    'theme.dark': 'Escuro',
    'theme.contrast': 'Alto contraste',
    'theme.rain': 'Chuva digital',
    'theme.hackerman': 'Hackerman',
    'theme.router': 'Roteador, 2004',
    'theme.console': 'Cinza de console',
    'theme.teletext': 'Teletexto',
    'language.label': 'Idioma',
    'language.current': 'Idioma: {name}',
    'language.current.auto': 'Idioma: Automático ({name})',
    'language.auto': 'Automático',
    'lock.attention': {
        one: 'Lista de verificação de segurança: {count} item precisa de atenção',
        many: 'Lista de verificação de segurança: {count} de itens precisam de atenção',
        other: 'Lista de verificação de segurança: {count} itens precisam de atenção',
    },
    'lock.ok': 'Lista de verificação de segurança: nenhum problema conhecido',
    'toolbar.label': 'Atualização',
    'toolbar.updated': 'Atualizado às {time}',
    'toolbar.refresh': 'Atualizar',
    'toolbar.live': 'Ao vivo',
    'toolbar.noNew': 'Nada de novo desde que esta página foi carregada',
    'toolbar.new': 'Nova atividade: esta página acabou de ser atualizada',
    'toolbar.newClick': 'Nova atividade desde que esta página foi carregada: clique para atualizar',

    // ---- words used in many places ----
    'common.unknown': 'desconhecido',
    'common.none': 'nenhum',
    'common.on': 'ativado',
    'common.off': 'desativado',
    'common.idleTimeout': 'Limite de ociosidade',
    'common.copy': 'Copiar',
    'common.siteNamed': 'Serviço {name}',
    'common.siteQuoted': 'Serviço “{name}”',
    'col.site': 'Serviço',
    'col.visitor': 'Visitante',
    'col.keys': 'Chaves',
    'col.key': 'Chave',
    'col.ip': 'IP',
    'col.who': 'Quem',
    'col.country': 'País',
    'col.signedIn': 'Login',
    'col.timeLeft': 'Tempo restante',
    'col.idleLeft': 'Ociosidade restante',
    'col.lastSeen': 'Visto por último',
    'col.requests': 'Requisições',
    'col.data': 'Dados',
    'col.actions': 'Ações',
    'col.activeIps': 'IPs ativos',
    'col.colour': 'Cor',
    'col.expiry': 'Validade',
    'col.lastUsed': 'Último uso',
    'col.label': 'Rótulo',
    'col.status': 'Status',
    'col.created': 'Criado',
    'col.lastProxyRequest': 'Última requisição do proxy',
    'col.lastTraffic': 'Última mensagem de tráfego do proxy',
    'data.down': 'download',
    'data.up': 'upload',

    // ---- times ----
    'time.justNow': 'agora mesmo',
    'time.ago': 'há {time}',
    'time.under1s': 'menos de 1s',
    'time.expired': 'expirado',
    'time.none': 'nenhum tempo',

    // ---- labels the pages make up for keys and invites ----
    'label.hidden': '(oculto)',
    'label.none': '(sem rótulo)',
    'label.keyN': 'chave #{n}',
    'label.invite': '{label} (convite)',
    'label.inviteHint': '(convite)',

    // ---- what the script says ----
    'js.confirm': 'Tem certeza?',
    'js.copied': 'Copiado',
    'js.copyManual': 'Pressione Ctrl+C ou toque e segure para copiar',
    'js.imIn': 'Entrei.',
    'js.power': 'Energia',

    // ---- charts ----
    'chart.requests24h': 'Requisições, últimas 24 horas',
    'chart.data24h': 'Dados, últimas 24 horas',
    'chart.dataDown24h': 'Download de dados, últimas 24 horas',
    'chart.dataUp24h': 'Upload de dados, últimas 24 horas',
    'chart.summary': 'Últimas 24 horas: {total} no total; quarto de hora mais movimentado: {peak}',
    'chart.requests': plural('{count} requisição', '{count} requisições'),
    'chart.sent': '{amount} enviados aos visitantes',
    'chart.received': '{amount} recebidos dos visitantes',

    // ---- overview ----
    'overview.empty':
        'Nenhum serviço foi usado ainda. Os serviços aparecem aqui assim que um visitante chega a um deles.',
    'overview.lead': '{visitors} em {sites}.',
    'overview.lead.visitors': plural('{count} visitante liberado', '{count} visitantes liberados'),
    'overview.lead.sites': plural('{count} serviço', '{count} serviços'),
    'stat.visitorsNow': 'Visitantes agora',
    'stat.dataToday': 'Dados hoje',
    'stat.requestsToday': 'Requisições hoje',
    'stat.pendingInvites': 'Convites pendentes',
    'stat.latestLogin': 'Último login',
    'stat.notAvailable': 'indisponível',
    'stat.noneYet': 'nenhum ainda',

    // ---- the network map ----
    'map.title': 'Mapa da rede',
    'map.empty':
        'Ninguém está liberado no momento. Quando alguém faz login, aparece desenhado aqui com uma linha para cada serviço que pode acessar.',
    'map.head.through': 'liberados pelo {product} · {total} agora',
    'map.head.via': 'via {product}',
    'map.noVisitors': 'sem visitantes',
    'map.visitors': plural('{count} visitante', '{count} visitantes'),
    'map.idle': 'ocioso',
    'map.idleFor': 'ocioso há {time}',
    'map.ending': 'terminando',
    'map.left': 'restam {time}',
    'map.seen': 'visto {when}',
    'map.state.ending': 'Terminando em breve',
    'map.state.idle': 'Ocioso',
    'map.state.active': 'Ativo',
    'map.group.idle': plural('{count} ocioso', '{count} ociosos'),
    'map.group.more': plural('mais {count}', 'mais {count}'),
    'map.group.show': 'mostrar',
    'map.group.seeSites': 'ver Serviços',
    'map.group.idleVisitors': plural('{count} visitante ocioso', '{count} visitantes ociosos'),
    'map.group.moreVisitors': plural('mais {count} visitante', 'mais {count} visitantes'),
    'map.group.idleTitle': plural(
        '{count} visitante ocioso: mostrar no mapa',
        '{count} visitantes ociosos: mostrar no mapa',
    ),
    'map.group.moreTitle': plural(
        'mais {count} visitante, listado nas páginas dos serviços',
        'mais {count} visitantes, listados nas páginas dos serviços',
    ),
    'map.group.notDrawn': 'Não desenhados',
    'map.group.selectHint': 'Selecione para mostrá-los no mapa.',
    'map.group.fullHint': 'O mapa está cheio; eles estão listados nas páginas dos respectivos serviços.',
    'map.siteTitle': 'Serviço {name}, {line}',
    'map.visitorTitle': '{label}, {ip}, com acesso liberado a {sites}, {line}',
    'map.card.lately': 'Recentemente',
    'map.card.down': 'Download',
    'map.card.up': 'Upload',
    'map.card.seenFrom': 'Visto em',
    'map.card.toVisitors': 'Para os visitantes',
    'map.card.fromVisitors': 'Dos visitantes',
    'map.card.quiet': 'Parado',
    'map.card.nobody': 'Ninguém está liberado neste serviço no momento.',
    'map.card.andMore': plural('e mais {count}', 'e mais {count}'),
    'device.tv': 'televisão',
    'device.phone': 'celular',
    'device.tablet': 'tablet',
    'device.computer': 'computador',
    'device.app': 'aplicativo',
    'map.legend': 'Cada linha é um visitante liberado em um serviço.',
    'map.legend.traffic':
        'Uma linha mais larga está levando mais dados, os pontos se movem no sentido em que vai a maior parte deles e uma linha tracejada está ociosa.',
    'map.legend.fold': '{a}Recolher os visitantes ociosos{/a}.',
    'map.legend.hiddenSites': plural(
        'Mais {count} serviço não coube no mapa; todos estão na página Serviços.',
        'Mais {count} serviços não couberam no mapa; todos estão na página Serviços.',
    ),
    'map.words.title': 'Serviços e os visitantes liberados em cada um',
    'map.words.visitor': '{who}, {ip}, restam {left}, visto por último {seen}',

    // ---- serviços ----
    'sites.empty': 'Nenhum serviço foi usado ainda.',
    'crumbs.label': 'Trilha de navegação',
    'site.rulesPerRequest':
        'A política deste serviço vem com cada requisição, por isso as regras dele não são mostradas aqui.',
    'site.rules': 'Cada acesso dura no máximo {fixed} e termina depois de {idle} sem requisições; {keys}.',
    'site.rules.keys': plural('{count} chave', '{count} chaves'),
    'site.activity24h': 'Atividade, últimas 24 horas',
    'site.chartsNote': 'Os gráficos ficam na memória e recomeçam quando o {product} é reiniciado.',
    'site.visitors': 'Visitantes',
    'site.nobody': 'Ninguém está liberado no momento.',
    'site.you': 'você',
    'site.kick': 'Expulsar',
    'site.kickIp': 'Expulsar {ip}',
    'site.kickEveryone': 'Expulsar todos',
    'site.confirmKick': 'Expulsar {ip}? Será preciso fazer login de novo.',
    'site.confirmKickAll': 'Limpar este serviço inteiro? Todos terão que fazer login de novo.',
    'site.keyExpired': 'chave expirada',
    'site.keyEndsIn': 'a chave expira em {time}',
    'site.notSinceStart': 'não desde o início',
    'bykey.title': 'Por chave',
    'bykey.basisBoth':
        'Desde que o {product} foi iniciado, por dados. Para cada chave, a barra de cima, {down}download, é o que foi enviado aos visitantes dela, e a barra de baixo, mais clara, {up}upload, o que eles enviaram; as duas estão na mesma escala.',
    'bykey.basisData': 'Desde que o {product} foi iniciado, por dados enviados.',
    'bykey.basisRequests': 'Desde que o {product} foi iniciado, por requisições permitidas.',
    'bykey.empty': 'Nada foi contado ainda.',
    'bykey.unattributed': '(sem atribuição)',
    'notFound.title': 'Não encontrado',
    'notFound.site': 'Esse serviço não existe.',
    'notFound.visitor': 'Esse endereço não está mais na lista: foi expulso ou o acesso dele terminou.',
    'notFound.backSites': 'Voltar aos serviços',
    'notFound.backSite': 'Voltar ao serviço',

    // ---- one visitor ----
    'visitor.title': 'Visitante {ip}',
    'visitor.details': 'Detalhes',
    'visitor.copyIp': 'Copiar IP',
    'visitor.letInBy': 'Liberado por',
    'visitor.viaInvite': 'um convite, {b}{label}{/b}',
    'visitor.viaKeyHint': 'uma chave ({hint})',
    'visitor.viaKey': 'chave {b}{label}{/b}',
    'visitor.signedInAgo': '{when} (há {time})',
    'visitor.accessEnds': 'Fim do acesso',
    'visitor.accessEndsIn': '{when}, em {time}',
    'visitor.idleNone': 'nenhum: só o tempo acima encerra o acesso',
    'visitor.idleEnds': 'termina depois de {time} sem requisições',
    'visitor.itsKey': 'Chave usada',
    'visitor.events': 'Últimos eventos',
    'visitor.noEvents': 'Nada foi registrado para este endereço.',
    'visitor.eventsNote':
        'Os eventos ficam apenas na memória; os mais antigos são descartados e todos se perdem quando o {product} é reiniciado.',

    // ---- the activity feed ----
    'activity.note': plural(
        'O {count} evento de segurança mais recente: logins, saídas, expulsões, convites, chaves erradas e falhas no login de administração. Os eventos ficam apenas na memória: a lista guarda no máximo 500 e começa vazia quando o {product} é reiniciado.',
        'Os {count} eventos de segurança mais recentes, do mais novo para o mais antigo: logins, saídas, expulsões, convites, chaves erradas e falhas no login de administração. Eles ficam apenas na memória: a lista guarda no máximo 500 e começa vazia quando o {product} é reiniciado.',
    ),
    'activity.empty': 'Nada aconteceu desde que o {product} foi iniciado.',
    'severity.info': 'Informação',
    'severity.notice': 'Nota',
    'severity.warning': 'Aviso',
    'severity.alert': 'Alerta',
    'event.login': '{b}{label}{/b} fez login em {site} a partir de {ip}',
    'event.aKey': 'Uma chave',
    'event.logout': '{label} saiu de {site}',
    'event.aVisitor': 'Um visitante',
    'event.kick': '{ip} foi expulso de {site} pelas páginas de administração',
    'event.anAddress': 'Um endereço',
    'event.kickAll': 'Todos foram expulsos de {site} pelas páginas de administração',
    'event.inviteCreated': 'O convite {b}{label}{/b} foi criado em {site}',
    'event.inviteRedeemed': 'O convite {b}{label}{/b} foi aberto em {site} a partir de {ip}',
    'event.inviteReuse': 'O convite {b}{label}{/b} em {site} foi aberto a partir de outra rede, {ip}, e recusado',
    'event.inviteRevoked': 'O convite {b}{label}{/b} em {site} foi revogado',
    'event.inviteRelinked': 'Um novo link foi emitido para o convite {b}{label}{/b} em {site}',
    'event.failedAttempt': 'Tentaram uma chave ou um código errado em {site} a partir de {ip}',
    'event.adminLoginFailed': 'Tentaram uma senha de administração errada a partir de {ip}',
    'event.lockout': '{ip} errou tentativas demais em {site} e está bloqueado: não pode fazer login por um tempo',
    'event.adminLockout':
        '{ip} errou a senha de administração vezes demais: as próximas erradas são respondidas com atraso',
    'event.testAlertOk': 'Alerta de teste enviado para {host}: OK',
    'event.testAlertFailed': 'Alerta de teste enviado para {host}: falhou',
    'event.times': plural('({count} vez)', '({count} vezes)'),

    // ---- keys ----
    'keys.note':
        'As chaves são mostradas pelo rótulo, nunca por inteiro. Os totais contam desde que o {product} foi iniciado. Uma chave sem rótulo aparece como “chave #N”, com o primeiro e o último caractere.',
    'keys.empty':
        'Nenhuma chave conhecida. Elas são listadas quando a política vem de um arquivo de configuração (CONFIG_FILE) e um serviço tem chaves.',
    'keys.neverExpires': 'Nunca expira',
    'keys.expired': 'Expirada',
    'keys.expiresSoon': 'Expira em breve',
    'keys.valid': 'Válida',
    'keys.since': 'desde {when}',
    'keys.until': 'até {when}',

    // ---- invites ----
    'invites.unavailable':
        'Os convites não estão disponíveis: eles precisam da política em um arquivo de configuração (CONFIG_FILE).',
    'invites.memoryOnly':
        'Os convites ficam apenas na memória e serão perdidos quando o {product} for reiniciado. Defina STATE_FILE para mantê-los.',
    'invites.noKeys': 'Este serviço não tem chaves, então libera todo mundo e não precisa de convites.',
    'invites.placeholder': 'Para quem é?',
    'invites.linkWorksFor': 'O link funciona por',
    'invites.accessLasts': 'O acesso dura',
    'invites.create': 'Criar convite',
    'invites.new.title': 'Criar um convite para o serviço “{site}”',
    'invites.hint': 'Depois de criar um convite, o link e um QR code são mostrados uma única vez.',
    'invites.hintPublicUrl':
        'Defina {c}publicUrl{/c} para este serviço no arquivo de configuração para ter um link completo e um QR code.',
    'invites.hours': plural('{count} hora', '{count} horas'),
    'invites.days': plural('{count} dia', '{count} dias'),
    'invites.newLink': 'Novo link',
    'invites.newLink.title': 'Novo link para o convite “{label}”',
    'invites.newLink.warning':
        'Criar um novo link substitui o atual: o link e o QR code que você já compartilhou vão parar de funcionar.',
    'invites.newLink.facts':
        'Para “{label}” no serviço “{site}”. O novo link pode ser aberto pela primeira vez até {until}, como o anterior. O acesso dura {duration}; limite de ociosidade: {idle}.',
    'invites.newLink.confirm': 'Criar novo link',
    'invites.relinked.title': 'Novo link criado',
    'invites.error.notPending':
        'Só é possível criar um novo link para um convite ainda pendente: não aberto, não expirado e não revogado.',
    'invites.minutes': { one: '{count} minuto', many: '{count} minutos', other: '{count} minutos' },
    'invites.custom': 'Personalizado…',
    'invites.customHint': 'usado quando “Personalizado” é escolhido',
    'invites.customAmount': '{field}: tempo personalizado',
    'invites.customUnit': '{field}: unidade',
    'invites.unit.minutes': 'minutos',
    'invites.unit.hours': 'horas',
    'invites.unit.days': 'dias',
    'invites.error.customWhole': '{field}: informe o tempo personalizado como um número inteiro, sem casas decimais.',
    'invites.error.customRange': '{field}: um tempo personalizado precisa ficar entre {min} e {max}.',
    'invites.error.idleLonger':
        'O limite de ociosidade ({idle}) não pode ser maior que a duração do acesso ({access}).',
    'invites.idleDefault': 'padrão do serviço',
    'invites.idleNone': 'nenhum (só a duração do acesso o encerra)',
    'invites.none': 'Nenhum convite.',
    'invites.badge.pending': 'Pendente',
    'invites.badge.active': 'Em uso',
    'invites.badge.ended': 'Encerrado',
    'invites.badge.revoked': 'Revogado',
    'invites.badge.expired': 'Expirado',
    'invites.pendingUntil': 'pendente até {time}',
    'invites.redeemedActive': 'usado por {ip} em {at}, o acesso termina em {ends}',
    'invites.redeemedEnded': 'usado por {ip} em {at}, o acesso terminou antes (ociosidade ou remoção)',
    'invites.revokedAt': 'revogado em {time}',
    'invites.expiredUnused': 'expirou em {time}, nunca usado',
    'invites.redeemedExpired': 'usado por {ip} em {at}, expirou em {ends}',
    'invites.revoke': 'Revogar',
    'invites.revokeTitle': 'fazer este link parar de funcionar',
    'invites.confirmRevoke':
        'Revogar este convite? O link para de funcionar e o IP é removido, se o convite tiver sido usado.',
    'invites.back': 'Voltar aos convites',
    'invites.error.method': 'Requisição de convite com o método {method}.',
    'invites.error.unavailable':
        'Os convites precisam da política em um arquivo de configuração (CONFIG_FILE) e não estão disponíveis aqui.',
    'invites.error.body': 'O corpo da requisição está ausente ou é grande demais.',
    'invites.error.token': 'Requisição de convite com token ausente ou errado.',
    'invites.error.noKeys': 'Só é possível criar convites para um serviço que tenha chaves.',
    'invites.error.labelRequired': 'O rótulo é obrigatório.',
    'invites.error.labelLong': 'O rótulo tem mais de {max} caracteres.',
    'invites.error.labelControl': 'O rótulo contém um caractere de controle ou invisível.',
    'invites.error.times': 'Escolha um dos tempos oferecidos.',
    'invites.error.limit':
        'O serviço “{site}” já tem {max} convites em vigor (pendentes ou em uso), que é o limite. Revogue um antes.',
    'invites.error.noSuch': 'Esse convite não existe.',
    'invites.error.notLive': 'Esse convite não está mais em vigor, então não há nada para revogar.',
    'invites.created.title': 'Convite criado',
    'invites.created.body':
        'Para “{label}” no serviço “{site}”. O link pode ser aberto pela primeira vez até {until}. Depois de aberto, funciona só a partir daquela rede, por {duration}.',
    'invites.created.once':
        '{b}Este link é mostrado uma única vez.{/b} O {product} não guarda o token, então não tem como mostrá-lo de novo.',
    'invites.created.qrLabel': 'QR code do link do convite',
    'invites.created.qrCaption':
        'Escaneie com o aparelho do convidado para abrir o link nele. A primeira rede que abrir o link é a que ganha o acesso.',
    'invites.created.qrRefused':
        'Nenhum QR code é mostrado: o link é maior que os {max} bytes que o {product} consegue colocar em um. Copie o link.',
    'invites.created.noPublicUrl':
        'Este serviço não tem a configuração {c}publicUrl{/c}, então só o final do link é mostrado, sem QR code: junte-o ao endereço do serviço, por exemplo {c}https://your.domain{/c} seguido do texto acima.',

    // ---- the Setup page, and what a serviço's page says of it ----
    'setup.title': 'Configuração do proxy',
    'setup.pointer':
        'O texto para colar no proxy e o botão “Verificar configuração” deste serviço estão na {a}página Configuração{/a}.',
    'setup.intro':
        'Para cada serviço: o texto para colar no proxy reverso e um botão “Verificar configuração” que comprova se o proxy está ligado corretamente. Os trechos não contêm chave, código nem senha: só o nome do serviço, o endereço do {product}, portas e tempos limite.',
    'setup.once.title': 'Configuração global obrigatória de tráfego',
    'setup.global.off':
        'A contabilização de tráfego está desligada ({c}TRAFFIC_SYSLOG_PORT{/c} não está definido), então o proxy não precisa de nenhuma configuração global: apenas do texto de cada serviço abaixo.',
    'setup.global.lead':
        'A contabilização de tráfego precisa de uma linha para todo o Nginx Proxy Manager, e não por proxy host. Sem ela, os proxy hosts abaixo são recusados, porque o nome do formato é desconhecido.',
    'setup.global.step.file':
        'Coloque esta linha no arquivo {file} (dentro do volume {c}/data{/c}; crie o arquivo se ele não existir):',
    'setup.global.step.restart': 'Reinicie o Nginx Proxy Manager.',
    'setup.global.working': 'Mensagens de tráfego estão chegando. Aceitas desde que o {product} iniciou: {accepted}.',
    'setup.global.notSeen': 'Ainda não visto',
    'setup.global.notSeenDetail':
        'Nenhuma mensagem de tráfego chegou desde que o {product} iniciou. Verifique se a linha abaixo está no lugar e se o Nginx Proxy Manager foi reiniciado, se cada proxy host tem o seu texto desta página e se o proxy consegue alcançar {address} por UDP. Depois abra um serviço através do proxy.',
    'setup.global.ignored':
        'Mensagens que chegaram mas foram ignoradas: {ignored}. O remetente não é permitido, ou não são linhas de log do nginx; veja {a}Contabilização de tráfego na página Status{/a}.',
    'setup.once.nginx':
        'O nginx puro precisa da mesma linha no bloco {c}http{/c}; o texto “nginx puro” de cada serviço, mais abaixo, já a inclui.',
    'setup.never': 'Nunca',
    'setup.sinceStart': 'desde que o {product} foi iniciado',
    'setup.lookedRight': 'Parecia certo',
    'setup.lookedWrong': 'Parecia errado',
    'setup.state.proxyOk': 'O proxy pergunta',
    'setup.state.proxyNever': 'O proxy não perguntou',
    'setup.state.proxyWrong': 'Requisição do proxy incorreta',
    'setup.state.traffic': 'Tráfego chegando',
    'setup.state.noTraffic': 'Ainda sem tráfego',
    'setup.check': 'Verificar configuração',
    'setup.checkAgain': 'Verificar novamente',
    'setup.checkFor': 'Verificar a configuração do serviço {site}',
    'setup.checkAgainFor': 'Verificar novamente o serviço {site}',
    'setup.checkNote':
        'Comprova que o proxy reverso consulta o {product} sobre este serviço e envia o que o {product} precisa. Cria um link que funciona uma vez, por {minutes} minutos; abri-lo não libera ninguém.',
    'setup.started': 'Verificação iniciada às {time}.',
    'setup.open':
        'Abra este link {b}em um celular usando dados móveis, com o Wi-Fi desligado{/b}, para que a requisição venha de fora da sua rede doméstica:',
    'setup.noPublicUrl':
        'Este serviço não tem a configuração {c}publicUrl{/c}, então só o final do link é mostrado: coloque o endereço do serviço na frente dele, por exemplo {c}https://your.domain{/c} seguido do texto acima.',
    'setup.expect':
        'O celular provavelmente vai mostrar uma página de erro ("403 Forbidden"). Isso é esperado: o link não libera ninguém, só deixa o {product} ver o que o proxy envia. Ele é registrado uma vez, funciona até as {time} e fica apenas na memória. Depois, pressione Atualizar no alto desta página (ou ative “Ao vivo”).',
    'setup.badge.pass': 'OK',
    'setup.badge.warn': 'Aviso',
    'setup.badge.fail': 'Problema',
    'setup.badge.info': 'Nota',
    'setup.badge.wait': 'Aguardando',
    'setup.verdict.pass':
        'Todas as verificações passaram: o proxy envia ao {product} o que ele precisa para este serviço.',
    'setup.verdict.warn': plural(
        'O proxy alcança o {product}, com {count} aviso: veja abaixo.',
        'O proxy alcança o {product}, com {count} avisos: veja abaixo.',
    ),
    'setup.verdict.fail': plural('{count} problema encontrado.', '{count} problemas encontrados.'),
    'setup.verdict.alsoWarn': plural('Além disso, {count} aviso.', 'Além disso, {count} avisos.'),
    'setup.verdict.below': 'Cada um diz abaixo o que mudar.',
    'setup.paste': 'O que colar no proxy',
    'setup.upstreamExplicit': 'O endereço do {product} nestes trechos, {address}, vem de {c}PROXY_UPSTREAM{/c}.',
    'setup.upstream.lead':
        'Estes trechos alcançam o {product} em {address}. O {product} não tem como saber de que forma o seu proxy o alcança, então verifique:',
    'setup.upstream.host':
        '{host} é o nome do contêiner do {product} na rede Docker que ele compartilha com o proxy ({hostname} no arquivo compose de exemplo).',
    'setup.upstream.port': '{port} é {c}PORT{/c}.',
    'setup.upstream.change':
        'Se o proxy o alcançar por outro nome ou endereço, mude isso no texto que você colar, ou defina {c}PROXY_UPSTREAM{/c} (por exemplo {example}) e estes trechos passarão a usá-lo.',
    'setup.headerMode':
        'Este {product} recebe a política pelos cabeçalhos da requisição, então o proxy também precisa das linhas {c}proxy_set_header x-nipw-...{/c} dele dentro do mesmo bloco {c}location = /__auth{/c}. Elas contêm as suas chaves, por isso nunca são mostradas aqui.',
    'setup.npm.intro': 'Edite o proxy host, abra a aba {b}Advanced{/b} e cole isto em “Custom Nginx Configuration”:',
    'setup.npm.alsoOnce':
        'Ele também precisa da linha única para todo o Nginx Proxy Manager, {a}no alto desta página{/a}.',
    'setup.nginx.summary': 'nginx puro',
    'setup.nginx.intro':
        'Para nginx sem Nginx Proxy Manager. Precisa do módulo {c}auth_request{/c} (confira com {c}nginx -V{/c}). Os comentários dizem em qual bloco entra cada parte.',
    'setup.caddy.summary': 'Caddy (não testado)',
    'setup.caddy.intro': 'Adaptado do exemplo do projeto original e ainda não testado com esta versão.',
    'setup.caddy.traffic':
        'A contabilização de tráfego lê apenas o log de acesso do nginx, então não há nada para ela aqui.',
    'setup.tooMany':
        'Já há {max} verificações aguardando, que é o limite. Espere uma terminar (elas terminam depois de {minutes} minutos) e tente de novo.',

    // ---- what the setup checker found ----
    'probe.reached.title': 'A requisição chegou ao {product}',
    'probe.reached.detail': 'Às {time}, a partir de {browser}.',
    'probe.browser.on': '{browser} no {system}',
    'probe.browser.unknown': 'desconhecido (sem User-Agent)',
    'probe.browser.other': 'outro cliente',
    'probe.waiting.title': 'Aguardando a abertura do link',
    'probe.waiting.detail': 'Nada chegou ainda. O link funciona até as {time}.',
    'probe.expired.title': 'Nenhuma requisição com o link chegou ao {product}',
    'probe.expired.detail':
        'O link não foi aberto a tempo, ou o proxy nunca consultou o {product} sobre ele. Confira se o trecho está salvo no proxy host que atende este serviço, se esse proxy host está ativado e se o endereço depois de proxy_pass é um pelo qual o proxy consegue alcançar o {product} (quando não é, o log de erros do proxy diz "host not found" ou "connect() failed"). Depois, rode a verificação de novo.',
    'probe.uri.ok.title': 'X-Original-URI chegou',
    'probe.uri.ok.detail': 'O {product} viu o endereço que o visitante pediu, que é onde ele procura uma chave.',
    'probe.uri.missing.title': 'Sem X-Original-URI',
    'probe.uri.missing.detail': 'Uma requisição para este serviço chegou ao {product} às {time} sem X-Original-URI.',
    'probe.uri.fix':
        'Adicione "proxy_set_header X-Original-URI $request_uri;" dentro do bloco "location = /__auth". Sem isso, o {product} não consegue ver o endereço que o visitante pediu, então não vê nem este link nem chave alguma.',
    'probe.other.title': 'O proxy consulta, sim, o {product} sobre este serviço',
    'probe.other.detail': plural(
        '{count} requisição para este serviço chegou ao {product} desde o início da verificação, mas sem o link. Se o link foi aberto, X-Original-URI não está trazendo o endereço completo: precisa ser $request_uri (e não $uri, que deixa de fora tudo o que vem depois do "?").',
        '{count} requisições para este serviço chegaram ao {product} desde o início da verificação, nenhuma com o link. Se o link foi aberto, X-Original-URI não está trazendo o endereço completo: precisa ser $request_uri (e não $uri, que deixa de fora tudo o que vem depois do "?").',
    ),
    'probe.site.ok.title': 'O proxy consultou sobre este serviço',
    'probe.site.other.title': 'O proxy consultou sobre outro serviço',
    'probe.site.other.impossible':
        'A requisição chegou ao {product} como {asked}, que não é um nome de serviço possível (só letras e dígitos), mas este é o serviço {site}.',
    'probe.site.other.known':
        'A requisição chegou ao {product} como {asked}, que é o serviço {other}, mas este é o serviço {site}.',
    'probe.site.other.unknown':
        'A requisição chegou ao {product} como {asked}, que não é um serviço que o {product} conheça, mas este é o serviço {site}.',
    'probe.site.other.fix':
        'Mude o final da linha proxy_pass para {fix}. Do jeito que está, este proxy host compartilha as chaves e a lista de permissões do outro serviço, ou é recusado.',
    'probe.forwarded.missing.title': 'Sem X-Forwarded-For',
    'probe.forwarded.missing.detail':
        'O proxy não disse quem é o visitante, então o {product} recusa todas as requisições. Adicione "proxy_set_header X-Forwarded-For $realip_remote_addr;" dentro do bloco "location = /__auth".',
    'probe.forwarded.many.title': plural(
        'X-Forwarded-For continha {count} endereço',
        'X-Forwarded-For continha {count} endereços',
    ),
    'probe.forwarded.many.detail':
        'Era "{shown}". O {product} precisa de exatamente um endereço e recusa uma lista. Use "proxy_set_header X-Forwarded-For $realip_remote_addr;", e não $proxy_add_x_forwarded_for, que acrescenta ao que o visitante tiver enviado.',
    'probe.forwarded.invalid.title': 'X-Forwarded-For não era um endereço IP',
    'probe.forwarded.invalid.detail': 'Era "{shown}". Use "proxy_set_header X-Forwarded-For $realip_remote_addr;".',
    'probe.forwarded.one.title': 'X-Forwarded-For era um único endereço válido',
    'probe.address.proxy.title': 'O endereço era do próprio proxy, não de um visitante',
    'probe.address.proxy.detail':
        'X-Forwarded-For era {ip}, que é o endereço do seu próprio proxy: use "proxy_set_header X-Forwarded-For $realip_remote_addr;". Se já está assim, o link foi aberto na máquina em que o proxy roda: abra-o em um celular com dados móveis.',
    'probe.address.private.title': 'O endereço era privado',
    'probe.address.private.detail':
        'X-Forwarded-For era {ip}, que não é um endereço da internet. Se o link foi aberto a partir da rede doméstica, rode a verificação de novo em um celular com dados móveis (Wi-Fi desligado). Se foi aberto de fora, algo na frente do proxy (um roteador que reescreve endereços, o encaminhamento de portas do Docker, outro proxy ou uma CDN) esconde os visitantes: todos compartilhariam este único endereço, e um só login liberaria todos eles. Primeiro faça o proxy enxergar o endereço real (nginx: o módulo real_ip).',
    'probe.address.public.title': 'O endereço era público',
    'probe.address.public.detail': '{ip}. Deve ser o endereço do celular, não o da sua casa.',
    'probe.address.countryUnknown': 'país desconhecido',
    'probe.realip.title': 'real_ip muda o endereço do visitante',
    'probe.realip.detail':
        'A conexão veio de {peer}, e as configurações real_ip do nginx a transformam em {claimed}, um endereço tirado de um cabeçalho da requisição. {product} admite pelo endereço da conexão, então ninguém consegue escolher o próprio com esse cabeçalho. Se o proxy estiver atrás de uma CDN, todos os visitantes chegam pela CDN e compartilham os endereços dela: configure o real_ip só para essa CDN, como descreve "Behind a CDN" na documentação de configuração do proxy. Caso contrário, não é preciso mudar nada.',
    'probe.headers.needed.title': 'Os cabeçalhos de política chegaram',
    'probe.headers.needed.detail': plural(
        '{count} cabeçalho x-nipw-* veio com a requisição, como este modo exige. Daqui o {product} não tem como saber se quem o definiu foi o proxy ou o visitante.',
        '{count} cabeçalhos x-nipw-* vieram com a requisição, como este modo exige. Daqui o {product} não tem como saber se quem os definiu foi o proxy ou o visitante.',
    ),
    'probe.headers.missing.title': 'Nenhum cabeçalho de política chegou',
    'probe.headers.missing.detail':
        'Aqui o {product} recebe a política pelos cabeçalhos x-nipw-* e nenhum veio com a requisição, então ela é recusada. Adicione as linhas proxy_set_header deles dentro do bloco "location = /__auth".',
    'probe.headers.none.title': 'Nenhum cabeçalho x-nipw-* chegou',
    'probe.headers.none.detail': 'A política vem do arquivo de configuração, então nenhum é necessário.',
    'probe.headers.extra.title': 'Chegaram cabeçalhos x-nipw-*',
    'probe.headers.extra.detail': plural(
        '{count} cabeçalho x-nipw-* veio com a requisição. A política vem do arquivo de configuração, então ele não muda nada e pode ser removido do proxy; se não é o proxy que o define, foi o visitante, e o proxy o repassou. Aqui isso é inofensivo, mas com LEGACY_HEADERS deixaria um visitante escrever a própria política.',
        '{count} cabeçalhos x-nipw-* vieram com a requisição. A política vem do arquivo de configuração, então eles não mudam nada e podem ser removidos do proxy; se não é o proxy que os define, foi o visitante, e o proxy os repassou. Aqui isso é inofensivo, mas com LEGACY_HEADERS deixaria um visitante escrever a própria política.',
    ),
    'probe.answer.title': 'O {product} respondeu {status}',
    'probe.answer.allowed':
        'O endereço já estava liberado (ou o serviço o libera sem chave), então o celular viu o serviço. A verificação em si não libera ninguém.',
    'probe.answer.refused':
        'O celular viu uma página de erro, o que está certo: a verificação não libera ninguém, e um visitante sem chave é recusado.',
    'problem.noForwarded': 'sem X-Forwarded-For',
    'problem.proxyOwn': 'X-Forwarded-For era o endereço do próprio proxy',
    'problem.noUri': 'sem X-Original-URI',

    // ---- status ----
    'status.intro':
        'Como esta instância está configurada e se as partes dela funcionam. Nada nesta página é segredo: chaves, segredos de códigos de uso único, senhas, tokens e a parte privada dos endereços de alerta nunca são mostrados.',
    'status.version': 'Versão',
    'status.commit': 'Compilado a partir do commit',
    'status.commitUnknown':
        '(não definido: o {product} está rodando a partir do código-fonte, ou a imagem foi criada sem {variable})',
    'status.started': 'Iniciado',
    'status.up': '(no ar há {time})',
    'status.checklist': 'Checklist de segurança',
    'status.badge.ok': 'OK',
    'status.badge.warn': 'Verificar',
    'status.badge.info': 'Nota',
    'status.geoip': 'Banco de dados GeoIP',
    'status.policy': 'Política',
    'status.policy.source': 'Origem da política: {source}',
    'status.policy.file': 'arquivo de configuração {path}',
    'status.policy.secret': 'cabeçalhos da requisição com um prefixo secreto (HEADER_SECRET)',
    'status.policy.legacy': 'cabeçalhos da requisição {c}x-nipw-*{/c} simples (LEGACY_HEADERS)',
    'status.policy.legacyWarning':
        'LEGACY_HEADERS está ativado: os próprios visitantes podem enviar cabeçalhos x-nipw-*, a não ser que o proxy limpe todos eles. Mude para CONFIG_FILE ou HEADER_SECRET.',
    'status.policy.perRequest':
        'A política de cada serviço vem com cada requisição, por isso os serviços e as regras deles não podem ser listados aqui.',
    'status.policy.secretsNote':
        'As chaves e os segredos de códigos de uso único nunca são mostrados, nem aqui nem em nenhum outro lugar.',
    'status.site.totp': 'Códigos de uso único',
    'status.site.countries': 'Países',
    'status.site.alwaysLetIn': 'Sempre liberados',
    'status.site.endsAfterIdle': 'Termina após ociosidade',
    'status.site.liveInvites': 'Convites em vigor',
    'status.countries.any': 'qualquer um',
    'status.countries.allowed': 'permitidos: {list}',
    'status.countries.denied': 'negados: {list}',
    'status.keys.noneNote': '(quem passa pelas outras regras é liberado)',
    'status.keys.line': '{keys}: {details}',
    'status.keys.count': plural('{count} chave', '{count} chaves'),
    'status.keys.labelled': plural('{count} com rótulo', '{count} com rótulo'),
    'status.keys.unlabelled': plural('{count} sem rótulo', '{count} sem rótulo'),
    'status.keys.expiringSoon': plural('{count} expira em até 7 dias', '{count} expiram em até 7 dias'),
    'status.keys.expired': plural('{count} expirada', '{count} expiradas'),
    'status.state': 'Arquivo de estado',
    'status.state.off':
        'Desativado: as listas de permissões e os convites ficam apenas na memória e se perdem quando o {product} é reiniciado (STATE_FILE não está definido).',
    'status.state.path': 'Caminho',
    'status.state.lastWrite': 'Última gravação bem-sucedida',
    'status.state.size': 'Tamanho',
    'status.state.entries': 'Entradas na lista de permissões',
    'status.state.failing': 'A última gravação falhou; o {product} tenta de novo a cada segundo. O log diz o motivo.',
    'site.chartsNote.kept': 'Os gráficos ficam no arquivo de estado e são mantidos após uma reinicialização.',
    'visitor.eventsNote.kept': 'Os eventos ficam no arquivo de estado por 90 dias.',
    'activity.note.kept':
        'Eventos de segurança, do mais recente para o mais antigo. São mostrados no máximo 500; o arquivo de estado os guarda por 90 dias.',
    'activity.empty.kept': 'Ainda não aconteceu nada.',
    'keys.note.kept':
        'As chaves são mostradas pelo rótulo, nunca por inteiro. Os totais contam desde o início do histórico de tráfego. Uma chave sem rótulo aparece como “chave #N”, com o primeiro e o último caractere.',
    'event.trafficReset': 'O histórico de tráfego e os totais foram excluídos pelas páginas de administração',
    'status.state.memory': 'na memória',
    'status.state.schema': 'Versão do esquema',
    'status.state.lastFlush': 'Última gravação do tráfego',
    'status.state.rows': 'Linhas por tabela',
    'status.state.oldest': 'Dados de tráfego mais antigos',
    'status.state.preferences': 'Escolhas lembradas',
    'status.state.preferences.browser': 'guardadas por cada navegador (STATE_FILE não está definido)',
    'status.state.preferences.unset': 'não escolhido',
    'status.state.preferences.follows': 'não escolhido (segue o navegador)',
    'status.state.preferences.theme': 'Tema: {name}',
    'status.state.preferences.language': 'Idioma: {name}',
    'status.state.preferences.live': 'Ao vivo: {state}',
    'status.reset.button': 'Redefinir os dados de tráfego',
    'status.reset.note':
        'Exclui o histórico de tráfego e os totais, depois de pedir confirmação. Quem está liberado e os convites são mantidos.',
    'status.reset.title': 'Redefinir os dados de tráfego?',
    'status.reset.warning':
        'Isso exclui todo o histórico de tráfego e os totais. Quem está liberado e os convites são mantidos.',
    'status.reset.confirm': 'Excluir os dados de tráfego',
    'status.reset.cancel': 'Cancelar',
    'status.reset.done': 'O histórico de tráfego e os totais foram excluídos.',
    'status.alerts': 'Alertas',
    'status.offUnset': 'Desativado ({variable} não está definido).',
    'status.stateLabel': 'Estado',
    'status.alerts.destination': 'Destino',
    'status.alerts.secretRest': '(o resto do endereço é secreto e não é mostrado)',
    'status.alerts.lastDelivery': 'Última entrega',
    'status.alerts.lastTest': 'Último teste',
    'status.alerts.nothing': 'nada enviado ainda',
    'status.alerts.delivered': 'Entregue',
    'status.alerts.failed': 'Falhou',
    'status.alerts.send': 'Enviar alerta de teste',
    'status.alerts.sendTo': 'Enviar alerta de teste para o destino {name}',
    'status.alerts.limited':
        'Nenhum teste foi enviado: um foi para {host} há menos de {seconds} segundos. Espere um pouco e pressione o botão de novo.',
    'status.alerts.testOk': 'Alerta de teste enviado para {host}: OK. Ele já deve ter chegado.',
    'status.alerts.testFailed': 'Alerta de teste enviado para {host}: falhou.',
    'status.alerts.note':
        'Um teste é uma notificação de verdade, marcada como teste, enviada do mesmo jeito que qualquer outro alerta; esta página espera até 5 segundos pela resposta. No máximo um teste por destino a cada {seconds} segundos.',
    'status.traffic': 'Contabilização de tráfego',
    'status.traffic.udp': 'Escutando em (UDP)',
    'status.traffic.upload': 'Contagem de upload',
    'status.traffic.uploadOff': '(TRAFFIC_UPLOAD não está definido)',
    'status.traffic.accepted': 'Pacotes aceitos',
    'status.traffic.ignored': 'Pacotes ignorados',
    'status.traffic.note':
        'Contados desde que o {product} foi iniciado. Um pacote é ignorado quando o remetente não é permitido ou quando ele não é uma das linhas de log do nginx.',
    'status.admin': 'Páginas de administração',
    'status.admin.listening': 'Escutando em',
    'status.admin.bind': '{host}, porta {port}',
    'status.admin.allInterfaces': 'todas as interfaces',
    'status.admin.theme': 'Tema padrão',
    'status.admin.language': 'Idioma padrão',
    'status.check.password.title': 'Tamanho da senha de administração',
    'status.check.password.ok': 'A senha de administração tem pelo menos {min} caracteres.',
    'status.check.password.short': 'A senha de administração tem menos de {min} caracteres.',
    'status.check.bind.title': 'Páginas de administração em um endereço de loopback ou privado',
    'status.check.bind.unknown': 'O endereço em que as páginas de administração escutam não é conhecido.',
    'status.check.bind.wildcard':
        'As páginas de administração escutam em todas as interfaces de rede (0.0.0.0), porta {port}: qualquer um que alcance essa porta recebe o pedido de senha, e a senha é enviada sem criptografia, a não ser que um proxy acrescente TLS. Dentro de um contêiner isso é comum e não tem problema, desde que a porta não esteja publicada, ou esteja publicada apenas em um endereço de loopback ou privado (por exemplo "127.0.0.1:{port}:{port}"). Fora de um contêiner, defina ADMIN_HOST como 127.0.0.1 ou como um endereço privado.',
    'status.check.bind.private': 'Elas escutam em {host}, um endereço de loopback ou privado.',
    'status.check.bind.public':
        'Elas escutam em {host}, um endereço público: o pedido de senha está aberto para a internet. Defina ADMIN_HOST como 127.0.0.1 ou como um endereço privado.',
    'status.check.bind.localhost': 'Elas escutam em localhost.',
    'status.check.bind.name': 'Elas escutam no nome “{host}”; o {product} não tem como saber se é um endereço privado.',
    'status.check.policy.title': 'A origem da política não são cabeçalhos legados',
    'status.check.policy.file':
        'A política vem de um arquivo de configuração, que os visitantes não conseguem influenciar.',
    'status.check.policy.secret':
        'A política vem de cabeçalhos da requisição com um prefixo secreto, que os visitantes não conseguem adivinhar.',
    'status.check.policy.unknown': 'A origem da política não é conhecida.',
    'status.check.state.title': 'As permissões do arquivo de estado são 0600',
    'status.check.state.none': 'Nenhum arquivo de estado é usado (STATE_FILE não está definido).',
    'status.check.state.unreadable': 'Não foi possível examinar o arquivo de estado.',
    'status.check.state.ok':
        'Só o usuário com que o {product} roda pode ler o arquivo, que lista endereços de visitantes.',
    'status.check.state.wrong':
        'O arquivo tem as permissões {mode}. Ele lista endereços de visitantes, então só deveria poder ser lido pelo usuário do {product} (0600). O {product} ajusta isso na próxima gravação.',
    'status.check.alerts.title': 'HTTPS nos destinos de alerta',
    'status.check.alerts.off': 'Os alertas estão desativados.',
    'status.check.alerts.ok': 'Todos os destinos de alerta são acessados por HTTPS.',
    'status.check.alerts.plain': plural(
        '{hosts} é acessado por http simples, que o {product} só aceita para endereços privados e nomes locais. Os endereços e os rótulos dos visitantes são enviados sem criptografia, então garanta que o tráfego fique na sua própria rede.',
        '{hosts} são acessados por http simples, que o {product} só aceita para endereços privados e nomes locais. Os endereços e os rótulos dos visitantes são enviados sem criptografia, então garanta que o tráfego fique na sua própria rede.',
    ),
    'status.check.lockout.title': 'Bloqueio após tentativas erradas',
    'status.check.lockout.detail':
        '{limit} chaves, códigos ou links de convite errados vindos de um mesmo endereço em {minutes} minutos bloqueiam o login dele pelo resto desses {minutes} minutos; com IPv6, um /56 ou /48 inteiro é bloqueado quando vários de seus endereços estão bloqueados. Muitas tentativas erradas em um serviço vindas de muitos endereços fazem com que ele examine só uma tentativa de login a cada poucos segundos. Depois de {limit} senhas de administração erradas, cada nova senha errada é respondida com atraso; a senha certa sempre funciona. Esses números são fixos.',
    'unsaved.title': 'Não salvo',
    'unsaved.body':
        'A mudança já vale, mas não pôde ser salva no arquivo de estado, então uma reinicialização do {product} a desfaria. O log diz o motivo. Quando a página Status não disser mais que a última gravação falhou, faça de novo.',
    'unsaved.continue': 'Continuar',
    'unsaved.relink':
        'O novo link já funciona, mas não pôde ser salvo no arquivo de estado: depois de uma reinicialização do {product}, o link antigo voltaria a funcionar e este não. O log diz o motivo.',
};
