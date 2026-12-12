import type { Messages } from './en-GB.ts';

// Russian (ru).
//
// Glossary:
//   service   -> сервис
//   visitor   -> посетитель
//   guest     -> гость
//   key       -> ключ
//   invite    -> приглашение
//   let in / whitelist -> впустить, впущен / белый список
//   idle      -> бездействие (the timeout), неактивен (a visitor or a site)
//   lockout   -> блокировка
//   live      -> «Автообновление» (the switch); a live invite is «действующее»
//   proxy     -> прокси; reverse proxy -> обратный прокси; proxy host -> прокси-хост
//   label     -> метка
//   policy    -> политика
//   request   -> запрос
//   snippet   -> фрагмент
//   traffic accounting -> учёт трафика
//   log in / sign in -> войти, вход
//   kick      -> отключить (the visitor has to log in again)
//   revoke    -> отозвать
//   redeem (an invite) -> открыть
//   pending / in use / ended / expired / revoked -> ожидает / используется / завершено / истекло / отозвано
//   down / up (data to / from the visitors) -> отдано / принято
//   alert     -> оповещение; destination -> получатель
//   admin pages -> панель администратора
//   config file -> файл конфигурации; state file -> файл состояния

// The forms after 1, after 2 to 4 and after 5 and more; a fraction takes the
// same form as 2 to 4.
const plural = (one: string, few: string, many: string) => ({ one, few, many, other: few });

export const ru: Messages = {
    // ---- the frame of every page ----
    'nav.label': 'Главное меню',
    'nav.overview': 'Обзор',
    'nav.sites': 'Сервисы',
    'nav.keys': 'Ключи',
    'nav.invites': 'Приглашения',
    'nav.setup': 'Настройка',
    'nav.activity': 'События',
    'nav.status': 'Статус',
    'frame.skip': 'Перейти к содержимому',
    'theme.label': 'Тема',
    'theme.current': 'Тема: {name}',
    'theme.auto': 'Автоматически (как на устройстве)',
    'theme.light': 'Светлая',
    'theme.dark': 'Тёмная',
    'theme.contrast': 'Высокая контрастность',
    'theme.rain': 'Цифровой дождь',
    'theme.hackerman': 'Hackerman',
    'theme.router': 'Роутер, 2004',
    'theme.console': 'Серая консоль',
    'theme.teletext': 'Телетекст',
    'language.label': 'Язык',
    'language.current': 'Язык: {name}',
    'language.current.auto': 'Язык: Автоматически ({name})',
    'language.auto': 'Автоматически',
    'lock.attention': {
        one: 'Контрольный список безопасности: {count} пункт требует внимания',
        few: 'Контрольный список безопасности: {count} пункта требуют внимания',
        many: 'Контрольный список безопасности: {count} пунктов требуют внимания',
        other: 'Контрольный список безопасности: {count} пункта требуют внимания',
    },
    'lock.ok': 'Контрольный список безопасности: известных проблем нет',
    'toolbar.label': 'Обновление',
    'toolbar.updated': 'Обновлено в {time}',
    'toolbar.refresh': 'Обновить',
    'toolbar.live': 'Автообновление',
    'toolbar.noNew': 'Ничего нового с момента загрузки страницы',
    'toolbar.new': 'Новая активность: страница только что обновлена',
    'toolbar.newClick': 'Новая активность с момента загрузки страницы: нажмите, чтобы обновить',

    // ---- words used in many places ----
    'common.unknown': 'неизвестно',
    'common.none': 'нет',
    'common.on': 'вкл.',
    'common.off': 'выкл.',
    'common.idleTimeout': 'Тайм-аут бездействия',
    'common.copy': 'Копировать',
    'common.siteNamed': 'Сервис {name}',
    'common.siteQuoted': 'Сервис «{name}»',
    'col.site': 'Сервис',
    'col.visitor': 'Посетитель',
    'col.keys': 'Ключи',
    'col.key': 'Ключ',
    'col.ip': 'IP',
    'col.who': 'Кто',
    'col.country': 'Страна',
    'col.signedIn': 'Вход',
    'col.timeLeft': 'Осталось',
    'col.idleLeft': 'До тайм-аута',
    'col.lastSeen': 'Последний запрос',
    'col.requests': 'Запросы',
    'col.data': 'Данные',
    'col.actions': 'Действия',
    'col.activeIps': 'Активные IP',
    'col.colour': 'Цвет',
    'col.expiry': 'Срок действия',
    'col.lastUsed': 'Последнее использование',
    'col.label': 'Метка',
    'col.status': 'Статус',
    'col.created': 'Создано',
    'col.lastProxyRequest': 'Последний запрос от прокси',
    'col.lastTraffic': 'Последнее сообщение о трафике от прокси',
    'data.down': 'отдано',
    'data.up': 'принято',

    // ---- times ----
    'time.justNow': 'только что',
    'time.ago': '{time} назад',
    'time.under1s': 'менее 1 с',
    'time.expired': 'истекло',
    'time.none': '0 секунд',

    // ---- labels the pages make up for keys and invites ----
    'label.hidden': '(скрыто)',
    'label.none': '(без метки)',
    'label.keyN': 'ключ #{n}',
    'label.invite': '{label} (приглашение)',
    'label.inviteHint': '(приглашение)',

    // ---- what the script says ----
    'js.confirm': 'Вы уверены?',
    'js.copied': 'Скопировано',
    'js.copyManual': 'Нажмите Ctrl+C или удерживайте, чтобы скопировать',
    'js.imIn': 'Я внутри.',
    'js.power': 'Питание',

    // ---- charts ----
    'chart.requests24h': 'Запросы за последние 24 часа',
    'chart.data24h': 'Данные за последние 24 часа',
    'chart.dataDown24h': 'Отдано данных за последние 24 часа',
    'chart.dataUp24h': 'Принято данных за последние 24 часа',
    'chart.summary': 'За последние 24 часа: всего {total}; пик за четверть часа: {peak}',
    'chart.requests': plural('{count} запрос', '{count} запроса', '{count} запросов'),
    'chart.sent': '{amount} отдано посетителям',
    'chart.received': '{amount} принято от посетителей',

    // ---- overview ----
    'overview.empty':
        'Пока ни один сервис не использовался. Сервисы появятся здесь, как только на один из них придёт посетитель.',
    'overview.lead': '{visitors} на {sites}.',
    'overview.lead.visitors': plural(
        '{count} посетитель впущен',
        '{count} посетителя впущены',
        '{count} посетителей впущено',
    ),
    'overview.lead.sites': plural('{count} сервис', '{count} сервиса', '{count} сервисов'),
    'stat.visitorsNow': 'Посетителей сейчас',
    'stat.dataToday': 'Данные за сегодня',
    'stat.requestsToday': 'Запросы за сегодня',
    'stat.pendingInvites': 'Ожидающие приглашения',
    'stat.latestLogin': 'Последний вход',
    'stat.notAvailable': 'недоступно',
    'stat.noneYet': 'пока нет',

    // ---- the network map ----
    'map.title': 'Карта сети',
    'map.empty':
        'Сейчас никто не впущен. Когда кто-нибудь войдёт, он появится здесь с линией к каждому сервису, в который у него есть доступ.',
    'map.head.through': 'впущены через {product} · сейчас: {total}',
    'map.head.via': 'через {product}',
    'map.noVisitors': 'нет посетителей',
    'map.visitors': plural('{count} посетитель', '{count} посетителя', '{count} посетителей'),
    'map.idle': 'неактивен',
    'map.idleFor': 'неактивен {time}',
    'map.ending': 'завершается',
    'map.left': 'осталось {time}',
    'map.seen': 'последний запрос {when}',
    'map.state.ending': 'Скоро завершится',
    'map.state.idle': 'Без активности',
    'map.state.active': 'Активен',
    'map.group.idle': plural('{count} неактивный', '{count} неактивных', '{count} неактивных'),
    'map.group.more': plural('ещё {count}', 'ещё {count}', 'ещё {count}'),
    'map.group.show': 'показать',
    'map.group.seeSites': 'см. «Сервисы»',
    'map.group.idleVisitors': plural(
        '{count} неактивный посетитель',
        '{count} неактивных посетителя',
        '{count} неактивных посетителей',
    ),
    'map.group.moreVisitors': plural('ещё {count} посетитель', 'ещё {count} посетителя', 'ещё {count} посетителей'),
    'map.group.idleTitle': plural(
        '{count} неактивный посетитель: показать его на карте',
        '{count} неактивных посетителя: показать их на карте',
        '{count} неактивных посетителей: показать их на карте',
    ),
    'map.group.moreTitle': plural(
        'Ещё {count} посетитель, он указан на страницах сервисов',
        'Ещё {count} посетителя, они указаны на страницах сервисов',
        'Ещё {count} посетителей, они указаны на страницах сервисов',
    ),
    'map.group.notDrawn': 'Не показаны',
    'map.group.selectHint': 'Выберите, чтобы показать их на карте.',
    'map.group.fullHint': 'Карта заполнена; они указаны на страницах своих сервисов.',
    'map.siteTitle': 'Сервис {name}, {line}',
    'map.visitorTitle': '{label}, {ip}, доступ: {sites}, {line}',
    'map.card.lately': 'Недавно',
    'map.card.down': 'Отдано',
    'map.card.up': 'Принято',
    'map.card.seenFrom': 'Устройства',
    'map.card.toVisitors': 'Посетителям',
    'map.card.fromVisitors': 'От посетителей',
    'map.card.quiet': 'Тихо',
    'map.card.nobody': 'Сейчас в этот сервис никто не впущен.',
    'map.card.andMore': plural('и ещё {count}', 'и ещё {count}', 'и ещё {count}'),
    'device.tv': 'телевизор',
    'device.phone': 'телефон',
    'device.tablet': 'планшет',
    'device.computer': 'компьютер',
    'device.app': 'приложение',
    'map.legend': 'Каждая линия — один посетитель, впущенный в один сервис.',
    'map.legend.traffic':
        'Чем шире линия, тем больше по ней идёт данных; точки движутся туда, куда идёт большая их часть, а пунктирная линия означает бездействие.',
    'map.legend.fold': '{a}Свернуть неактивных посетителей{/a}.',
    'map.legend.hiddenSites': plural(
        'Ещё {count} сервис не поместился на карте; все сервисы есть на странице «Сервисы».',
        'Ещё {count} сервиса не поместились на карте; все сервисы есть на странице «Сервисы».',
        'Ещё {count} сервисов не поместилось на карте; все сервисы есть на странице «Сервисы».',
    ),
    'map.words.title': 'Сервисы и впущенные на них посетители',
    'map.words.visitor': '{who}, {ip}, осталось: {left}, последний запрос: {seen}',

    // ---- sites ----
    'sites.empty': 'Пока ни один сервис не использовался.',
    'crumbs.label': 'Навигационная цепочка',
    'site.rulesPerRequest': 'Политика этого сервиса приходит с каждым запросом, поэтому его правила здесь не показаны.',
    'site.rules': 'Доступ действует не дольше {fixed} и завершается через {idle} без запросов; {keys}.',
    'site.rules.keys': plural('{count} ключ', '{count} ключа', '{count} ключей'),
    'site.activity24h': 'Активность за последние 24 часа',
    'site.chartsNote': 'Графики хранятся в памяти и начинаются заново при перезапуске {product}.',
    'site.visitors': 'Посетители',
    'site.nobody': 'Сейчас никто не впущен.',
    'site.you': 'вы',
    'site.kick': 'Отключить',
    'site.kickIp': 'Отключить {ip}',
    'site.kickEveryone': 'Отключить всех',
    'site.confirmKick': 'Отключить {ip}? Придётся войти заново.',
    'site.confirmKickAll': 'Очистить весь сервис? Всем придётся войти заново.',
    'site.keyExpired': 'ключ истёк',
    'site.keyEndsIn': 'ключ истекает через {time}',
    'site.notSinceStart': 'с запуска не использовался',
    'bykey.title': 'По ключам',
    'bykey.basisBoth':
        'С запуска {product}, по объёму данных. У каждого ключа верхняя полоса, {down}отдано, показывает, сколько отправлено его посетителям, а нижняя, более бледная, {up}принято, — сколько отправили они; масштаб у обеих один.',
    'bykey.basisData': 'С запуска {product}, по объёму отданных данных.',
    'bykey.basisRequests': 'С запуска {product}, по числу разрешённых запросов.',
    'bykey.empty': 'Пока ничего не подсчитано.',
    'bykey.unattributed': '(без ключа)',
    'notFound.title': 'Не найдено',
    'notFound.site': 'Такого сервиса нет.',
    'notFound.visitor': 'Этого адреса больше нет в списке: его отключили, или его доступ завершился.',
    'notFound.backSites': 'Назад к сервисам',
    'notFound.backSite': 'Назад к сервису',

    // ---- one visitor ----
    'visitor.title': 'Посетитель {ip}',
    'visitor.details': 'Сведения',
    'visitor.copyIp': 'Копировать IP',
    'visitor.letInBy': 'Способ входа',
    'visitor.viaInvite': 'приглашение, {b}{label}{/b}',
    'visitor.viaKeyHint': 'ключ ({hint})',
    'visitor.viaKey': 'ключ {b}{label}{/b}',
    'visitor.signedInAgo': '{when} ({time} назад)',
    'visitor.accessEnds': 'Доступ завершается',
    'visitor.accessEndsIn': '{when}, через {time}',
    'visitor.idleNone': 'нет: доступ завершится только по времени выше',
    'visitor.idleEnds': 'доступ завершится через {time} без запросов',
    'visitor.itsKey': 'Его ключ',
    'visitor.events': 'Последние события',
    'visitor.noEvents': 'Для этого адреса ничего не записано.',
    'visitor.eventsNote':
        'События хранятся только в памяти: самые старые удаляются, а при перезапуске {product} пропадают все.',

    // ---- the activity feed ----
    'activity.note': plural(
        'Последние события безопасности (всего {count}), сначала новые: входы, выходы, отключения, приглашения, неверные ключи и неудачные входы администратора. Они хранятся только в памяти: в списке не более 500 событий, а после перезапуска {product} он пуст.',
        'Последние события безопасности (всего {count}), сначала новые: входы, выходы, отключения, приглашения, неверные ключи и неудачные входы администратора. Они хранятся только в памяти: в списке не более 500 событий, а после перезапуска {product} он пуст.',
        'Последние события безопасности (всего {count}), сначала новые: входы, выходы, отключения, приглашения, неверные ключи и неудачные входы администратора. Они хранятся только в памяти: в списке не более 500 событий, а после перезапуска {product} он пуст.',
    ),
    'activity.empty': 'С запуска {product} ничего не произошло.',
    'severity.info': 'Сведения',
    'severity.notice': 'Уведомление',
    'severity.warning': 'Предупреждение',
    'severity.alert': 'Тревога',
    'event.login': '{b}{label}{/b}: вход в сервис {site} с адреса {ip}',
    'event.aKey': 'Ключ',
    'event.logout': '{label}: выход из сервиса {site}',
    'event.aVisitor': 'Посетитель',
    'event.kick': '{ip} отключён от сервиса {site} из панели администратора',
    'event.anAddress': 'Адрес',
    'event.kickAll': 'Все отключены от сервиса {site} из панели администратора',
    'event.inviteCreated': 'Приглашение {b}{label}{/b} создано для сервиса {site}',
    'event.inviteRedeemed': 'Приглашение {b}{label}{/b} открыто в сервисе {site} с адреса {ip}',
    'event.inviteReuse': 'Приглашение {b}{label}{/b} в сервисе {site} открыто из другой сети, {ip}, и отклонено',
    'event.inviteRevoked': 'Приглашение {b}{label}{/b} в сервисе {site} отозвано',
    'event.inviteRelinked': 'Для приглашения {b}{label}{/b} в сервисе {site} выдана новая ссылка',
    'event.failedAttempt': 'Неверный ключ или код при входе в сервис {site} с адреса {ip}',
    'event.adminLoginFailed': 'Неверный пароль администратора с адреса {ip}',
    'event.lockout': '{ip}: слишком много неверных попыток в сервисе {site}, вход на время заблокирован',
    'event.adminLockout':
        'С {ip} введено слишком много неверных паролей администратора: на следующие неверные ответ приходит с задержкой',
    'event.testAlertOk': 'Тестовое оповещение отправлено на {host}: успешно',
    'event.testAlertFailed': 'Тестовое оповещение отправлено на {host}: ошибка',
    'event.times': plural('({count} раз)', '({count} раза)', '({count} раз)'),

    // ---- keys ----
    'keys.note':
        'Ключи показаны по меткам и никогда полностью. Итоги считаются с запуска {product}. Ключ без метки показан как «ключ #N» с первым и последним символами.',
    'keys.empty':
        'Ключи неизвестны. Они перечисляются, когда политика берётся из файла конфигурации (CONFIG_FILE) и у сервиса есть ключи.',
    'keys.neverExpires': 'Бессрочный',
    'keys.expired': 'Истёк',
    'keys.expiresSoon': 'Скоро истечёт',
    'keys.valid': 'Действует',
    'keys.since': 'с {when}',
    'keys.until': 'до {when}',

    // ---- invites ----
    'invites.unavailable': 'Приглашения недоступны: для них политика должна быть в файле конфигурации (CONFIG_FILE).',
    'invites.memoryOnly':
        'Приглашения хранятся только в памяти и пропадут при перезапуске {product}. Чтобы сохранять их, задайте STATE_FILE.',
    'invites.noKeys': 'У этого сервиса нет ключей, поэтому он впускает всех и приглашения ему не нужны.',
    'invites.placeholder': 'Для кого?',
    'invites.linkWorksFor': 'Ссылка действует',
    'invites.accessLasts': 'Доступ длится',
    'invites.create': 'Создать приглашение',
    'invites.new.title': 'Создать приглашение для сервиса «{site}»',
    'invites.hint': 'После создания приглашения его ссылка и QR-код показываются один раз.',
    'invites.hintPublicUrl':
        'Чтобы получить полную ссылку и QR-код, задайте {c}publicUrl{/c} для этого сервиса в файле конфигурации.',
    'invites.hours': plural('{count} час', '{count} часа', '{count} часов'),
    'invites.days': plural('{count} день', '{count} дня', '{count} дней'),
    'invites.newLink': 'Новая ссылка',
    'invites.newLink.title': 'Новая ссылка для приглашения «{label}»',
    'invites.newLink.warning':
        'Новая ссылка заменит прежнюю: ссылка и QR-код, которыми вы уже поделились, перестанут работать.',
    'invites.newLink.facts':
        'Для «{label}» в сервисе «{site}». Новую ссылку, как и прежнюю, можно впервые открыть до {until}. Срок доступа: {duration}; тайм-аут бездействия: {idle}.',
    'invites.newLink.confirm': 'Создать новую ссылку',
    'invites.relinked.title': 'Новая ссылка создана',
    'invites.error.notPending':
        'Новую ссылку можно создать только для приглашения, которое ещё ожидает: не открыто, не истекло и не отозвано.',
    'invites.minutes': { one: '{count} минута', few: '{count} минуты', many: '{count} минут', other: '{count} минуты' },
    'invites.custom': 'Свой срок…',
    'invites.customHint': 'используется, если выбран «Свой срок»',
    'invites.customAmount': '{field}: свой срок',
    'invites.customUnit': '{field}: единица',
    'invites.unit.minutes': 'минуты',
    'invites.unit.hours': 'часы',
    'invites.unit.days': 'дни',
    'invites.error.customWhole': '{field}: укажите свой срок целым числом, без дробной части.',
    'invites.error.customRange': '{field}: свой срок должен быть не меньше чем {min} и не больше чем {max}.',
    'invites.error.idleLonger': 'Тайм-аут бездействия ({idle}) не может быть дольше срока доступа ({access}).',
    'invites.idleDefault': 'как у сервиса',
    'invites.idleNone': 'нет (доступ завершится только по сроку)',
    'invites.none': 'Приглашений нет.',
    'invites.badge.pending': 'Ожидает',
    'invites.badge.active': 'Используется',
    'invites.badge.ended': 'Завершено',
    'invites.badge.revoked': 'Отозвано',
    'invites.badge.expired': 'Истекло',
    'invites.pendingUntil': 'ожидает до {time}',
    'invites.redeemedActive': 'открыто с адреса {ip}, {at}; доступ завершится {ends}',
    'invites.redeemedEnded': 'открыто с адреса {ip}, {at}; доступ завершён досрочно (бездействие или удаление)',
    'invites.revokedAt': 'отозвано {time}',
    'invites.expiredUnused': 'истекло {time}, не использовано',
    'invites.redeemedExpired': 'открыто с адреса {ip}, {at}; истекло {ends}',
    'invites.revoke': 'Отозвать',
    'invites.revokeTitle': 'ссылка перестанет работать',
    'invites.confirmRevoke':
        'Отозвать это приглашение? Его ссылка перестанет работать, а его IP будет удалён, если приглашением воспользовались.',
    'invites.back': 'Назад к приглашениям',
    'invites.error.method': 'Запрос приглашения с методом {method}.',
    'invites.error.unavailable':
        'Приглашениям нужна политика в файле конфигурации (CONFIG_FILE); здесь они недоступны.',
    'invites.error.body': 'Тело запроса отсутствует или слишком велико.',
    'invites.error.token': 'Запрос приглашения без токена или с неверным токеном.',
    'invites.error.noKeys': 'Приглашения можно создавать только для сервиса, у которого есть ключи.',
    'invites.error.labelRequired': 'Метка обязательна.',
    'invites.error.labelLong': 'Метка длиннее {max} символов.',
    'invites.error.labelControl': 'Метка содержит управляющий или невидимый символ.',
    'invites.error.times': 'Выберите один из предложенных сроков.',
    'invites.error.limit':
        'У сервиса «{site}» уже {max} действующих приглашений (ожидающих или используемых), и это предел. Сначала отзовите одно из них.',
    'invites.error.noSuch': 'Такого приглашения нет.',
    'invites.error.notLive': 'Это приглашение уже не действует, отзывать нечего.',
    'invites.created.title': 'Приглашение создано',
    'invites.created.body':
        'Для «{label}» в сервисе «{site}». Впервые открыть ссылку можно до {until}. После открытия она работает только из той же сети; срок доступа: {duration}.',
    'invites.created.once':
        '{b}Эта ссылка показывается только один раз.{/b} {product} не хранит токен и не сможет показать её снова.',
    'invites.created.qrLabel': 'QR-код ссылки приглашения',
    'invites.created.qrCaption':
        'Отсканируйте его устройством гостя, чтобы открыть ссылку там. Доступ получит та сеть, из которой ссылку откроют первой.',
    'invites.created.qrRefused':
        'QR-код не показан: ссылка длиннее {max} байт, которые {product} может в него поместить. Скопируйте ссылку.',
    'invites.created.noPublicUrl':
        'У этого сервиса не задан параметр {c}publicUrl{/c}, поэтому показан только конец ссылки, без QR-кода: добавьте его к адресу сервиса, например {c}https://your.domain{/c} и затем текст выше.',

    // ---- the Setup page, and what a site's page says of it ----
    'setup.title': 'Настройка прокси',
    'setup.pointer':
        'Текст для вставки в прокси и кнопка «Проверить настройку» для этого сервиса находятся на {a}странице «Настройка»{/a}.',
    'setup.intro':
        'Для каждого сервиса: текст для вставки в обратный прокси и кнопка «Проверить настройку», которая показывает, правильно ли подключён прокси. Во фрагментах нет ни ключей, ни кодов, ни паролей: только имя сервиса, адрес {product}, порты и тайм-ауты.',
    'setup.once.title': 'Обязательная общая настройка учёта трафика',
    'setup.global.off':
        'Учёт трафика выключен ({c}TRAFFIC_SYSLOG_PORT{/c} не задан), поэтому общая настройка прокси не нужна: достаточно текста для каждого сервиса ниже.',
    'setup.global.lead':
        'Для учёта трафика нужна одна строка на весь Nginx Proxy Manager, а не на каждый прокси-хост. Без неё прокси-хосты ниже не будут приняты, потому что имя формата неизвестно.',
    'setup.global.step.file': 'Поместите эту строку в файл {file} (в томе {c}/data{/c}; создайте файл, если его нет):',
    'setup.global.step.restart': 'Перезапустите Nginx Proxy Manager.',
    'setup.global.working': 'Сообщения о трафике поступают. Принято с момента запуска {product}: {accepted}.',
    'setup.global.notSeen': 'Пока не замечено',
    'setup.global.notSeenDetail':
        'С момента запуска {product} не пришло ни одного сообщения о трафике. Проверьте, что строка ниже добавлена и Nginx Proxy Manager перезапущен, что в каждом прокси-хосте есть его текст с этой страницы и что прокси может достучаться до {address} по UDP. Затем откройте сервис через прокси.',
    'setup.global.ignored':
        'Сообщений пришло, но было пропущено: {ignored}. Их отправитель не разрешён, или это не строки журнала nginx; см. {a}«Учёт трафика» на странице «Статус»{/a}.',
    'setup.once.nginx':
        'Обычному nginx та же строка нужна в блоке {c}http{/c}; она уже есть в тексте «Обычный nginx» у каждого сервиса ниже.',
    'setup.never': 'Никогда',
    'setup.sinceStart': 'с запуска {product}',
    'setup.lookedRight': 'Корректный',
    'setup.lookedWrong': 'Некорректный',
    'setup.state.proxyOk': 'Прокси обращается',
    'setup.state.proxyNever': 'Прокси не обращался',
    'setup.state.proxyWrong': 'Запрос прокси с ошибкой',
    'setup.state.traffic': 'Трафик поступает',
    'setup.state.noTraffic': 'Трафика пока нет',
    'setup.check': 'Проверить настройку',
    'setup.checkAgain': 'Проверить снова',
    'setup.checkFor': 'Проверить настройку сервиса {site}',
    'setup.checkAgainFor': 'Проверить снова настройку сервиса {site}',
    'setup.checkNote':
        'Показывает, что обратный прокси спрашивает {product} об этом сервисе и передаёт всё, что нужно {product}. Создаётся ссылка, которая срабатывает один раз в течение {minutes} минут; её открытие никого не впускает.',
    'setup.started': 'Проверка начата в {time}.',
    'setup.open':
        'Откройте эту ссылку {b}на телефоне с мобильным интернетом, выключив Wi-Fi{/b}, чтобы запрос пришёл не из вашей домашней сети:',
    'setup.noPublicUrl':
        'У этого сервиса не задан параметр {c}publicUrl{/c}, поэтому показан только конец ссылки: поставьте перед ним адреиз сервиса, например {c}https://your.domain{/c} и затем текст выше.',
    'setup.expect':
        'Скорее всего, телефон покажет страницу ошибки ("403 Forbidden"). Так и должно быть: ссылка никого не впускает, она лишь позволяет {product} увидеть, что передаёт прокси. Она учитывается один раз, действует до {time} и хранится только в памяти. После этого нажмите «Обновить» вверху страницы (или включите «Автообновление»).',
    'setup.badge.pass': 'OK',
    'setup.badge.warn': 'Предупреждение',
    'setup.badge.fail': 'Проблема',
    'setup.badge.info': 'Примечание',
    'setup.badge.wait': 'Ожидание',
    'setup.verdict.pass': 'Все проверки пройдены: прокси передаёт {product} всё, что нужно для этого сервиса.',
    'setup.verdict.warn': plural(
        'Прокси связывается с {product}, но есть {count} предупреждение: см. ниже.',
        'Прокси связывается с {product}, но есть {count} предупреждения: см. ниже.',
        'Прокси связывается с {product}, но есть {count} предупреждений: см. ниже.',
    ),
    'setup.verdict.fail': plural('Найдена {count} проблема.', 'Найдено {count} проблемы.', 'Найдено {count} проблем.'),
    'setup.verdict.alsoWarn': plural(
        'А также {count} предупреждение.',
        'А также {count} предупреждения.',
        'А также {count} предупреждений.',
    ),
    'setup.verdict.below': 'Ниже для каждого пункта сказано, что изменить.',
    'setup.paste': 'Что вставить в прокси',
    'setup.upstreamExplicit': 'Адрес {product} в этих фрагментах, {address}, взят из {c}PROXY_UPSTREAM{/c}.',
    'setup.upstream.lead':
        'Эти фрагменты обращаются к {product} по адресу {address}. {product} не может знать, как ваш прокси до него добирается, поэтому проверьте:',
    'setup.upstream.host':
        '{host} — имя контейнера {product} в сети Docker, общей с прокси ({hostname} в примере файла compose).',
    'setup.upstream.port': '{port} — это {c}PORT{/c}.',
    'setup.upstream.change':
        'Если прокси добирается по другому имени или адресу, измените его во вставляемом тексте или задайте {c}PROXY_UPSTREAM{/c} (например, {example}), и фрагменты будут использовать его.',
    'setup.headerMode':
        'Этот {product} берёт политику из заголовков запроса, поэтому прокси нужны ещё и строки {c}proxy_set_header x-nipw-...{/c} в том же блоке {c}location = /__auth{/c}. В них ваши ключи, поэтому здесь они никогда не показываются.',
    'setup.npm.intro':
        'Откройте прокси-хост для редактирования, перейдите на вкладку {b}Advanced{/b} и вставьте это в поле «Custom Nginx Configuration»:',
    'setup.npm.alsoOnce': 'Нужна ещё одна строка на весь Nginx Proxy Manager, {a}в начале этой страницы{/a}.',
    'setup.nginx.summary': 'Обычный nginx',
    'setup.nginx.intro':
        'Для nginx без Nginx Proxy Manager. Нужен модуль {c}auth_request{/c} (проверьте через {c}nginx -V{/c}). В комментариях сказано, в какой блок идёт каждая часть.',
    'setup.caddy.summary': 'Caddy (не проверено)',
    'setup.caddy.intro': 'Адаптировано из примера исходного проекта и ещё не проверено с этой версией.',
    'setup.caddy.traffic': 'Учёт трафика читает только журнал доступа nginx, поэтому здесь для него ничего нет.',
    'setup.tooMany':
        'Уже ожидают {max} проверок, и это предел. Дождитесь завершения одной из них (они завершаются через {minutes} минут) и повторите попытку.',

    // ---- what the setup checker found ----
    'probe.reached.title': 'Запрос дошёл до {product}',
    'probe.reached.detail': 'В {time}, клиент: {browser}.',
    'probe.browser.on': '{browser} на {system}',
    'probe.browser.unknown': 'неизвестен (нет User-Agent)',
    'probe.browser.other': 'другой клиент',
    'probe.waiting.title': 'Ожидание открытия ссылки',
    'probe.waiting.detail': 'Пока ничего не пришло. Ссылка действует до {time}.',
    'probe.expired.title': 'Запрос со ссылкой не дошёл до {product}',
    'probe.expired.detail':
        'Ссылку не открыли вовремя, или прокси не спросил о ней {product}. Убедитесь, что фрагмент сохранён на прокси-хосте, который обслуживает этот сервис, что хост включён и что по адресу после proxy_pass прокси может связаться с {product} (если не может, в его журнале ошибок будет "host not found" или "connect() failed"). Затем запустите проверку снова.',
    'probe.uri.ok.title': 'X-Original-URI получен',
    'probe.uri.ok.detail': '{product} увидел адрес, который запросил посетитель: именно там он ищет ключ.',
    'probe.uri.missing.title': 'Нет X-Original-URI',
    'probe.uri.missing.detail': 'Запрос к этому сервису дошёл до {product} в {time} без X-Original-URI.',
    'probe.uri.fix':
        'Добавьте "proxy_set_header X-Original-URI $request_uri;" в блок "location = /__auth". Без этого {product} не видит адрес, который запросил посетитель, а значит, не видит ни эту ссылку, ни какой-либо ключ.',
    'probe.other.title': 'Прокси действительно спрашивает {product} об этом сервисе',
    'probe.other.detail': plural(
        'С начала проверки до {product} дошёл {count} запрос к этому сервису, и он был без ссылки. Если ссылку открывали, значит, X-Original-URI передаёт не весь адрес: нужно $request_uri (а не $uri, где отброшено всё после "?").',
        'С начала проверки до {product} дошло {count} запроса к этому сервису, и ни одного со ссылкой. Если ссылку открывали, значит, X-Original-URI передаёт не весь адрес: нужно $request_uri (а не $uri, где отброшено всё после "?").',
        'С начала проверки до {product} дошло {count} запросов к этому сервису, и ни одного со ссылкой. Если ссылку открывали, значит, X-Original-URI передаёт не весь адрес: нужно $request_uri (а не $uri, где отброшено всё после "?").',
    ),
    'probe.site.ok.title': 'Прокси спросил об этом сервисе',
    'probe.site.other.title': 'Прокси спросил о другом сервисе',
    'probe.site.other.impossible':
        'Запрос пришёл в {product} как {asked}, а это недопустимое имя сервиса (только буквы и цифры); здесь же сервис {site}.',
    'probe.site.other.known':
        'Запрос пришёл в {product} как {asked}, то есть для сервиса {other}; здесь же сервис {site}.',
    'probe.site.other.unknown':
        'Запрос пришёл в {product} как {asked}, а такого сервиса {product} не знает; здесь же сервис {site}.',
    'probe.site.other.fix':
        'Измените конец строки proxy_pass на {fix}. Сейчас этот прокси-хост пользуется ключами и белым списком другого сервиса либо получает отказ.',
    'probe.forwarded.missing.title': 'Нет X-Forwarded-For',
    'probe.forwarded.missing.detail':
        'Прокси не сообщил, кто посетитель, поэтому {product} отклоняет все запросы. Добавьте "proxy_set_header X-Forwarded-For $realip_remote_addr;" в блок "location = /__auth".',
    'probe.forwarded.many.title': plural(
        'В X-Forwarded-For был {count} адрес',
        'В X-Forwarded-For было {count} адреса',
        'В X-Forwarded-For было {count} адресов',
    ),
    'probe.forwarded.many.detail':
        'Значение было "{shown}". {product} нужен ровно один адрес, список он отклоняет. Используйте "proxy_set_header X-Forwarded-For $realip_remote_addr;", а не $proxy_add_x_forwarded_for, который дописывает адрес к тому, что прислал посетитель.',
    'probe.forwarded.invalid.title': 'В X-Forwarded-For был не IP-адрес',
    'probe.forwarded.invalid.detail':
        'Значение было "{shown}". Используйте "proxy_set_header X-Forwarded-For $realip_remote_addr;".',
    'probe.forwarded.one.title': 'В X-Forwarded-For был один корректный адрес',
    'probe.address.proxy.title': 'Это был адрес самого прокси, а не посетителя',
    'probe.address.proxy.detail':
        'В X-Forwarded-For был {ip}, а это собственный адрес вашего прокси: используйте "proxy_set_header X-Forwarded-For $realip_remote_addr;". Если так уже и написано, значит, ссылку открыли с машины, на которой работает прокси: откройте её с телефона через мобильный интернет.',
    'probe.address.private.title': 'Адрес был частным',
    'probe.address.private.detail':
        'В X-Forwarded-For был {ip}, а это не адрес в интернете. Если ссылку открыли из домашней сети, повторите проверку с телефона через мобильный интернет (без Wi-Fi). Если её открыли извне, значит, что-то перед прокси (маршрутизатор, подменяющий адреса, проброс портов Docker, другой прокси или CDN) скрывает посетителей: у всех был бы этот один адрес, и один вход впустил бы всех. Сначала сделайте так, чтобы прокси видел настоящий адрес (в nginx это модуль real_ip).',
    'probe.address.public.title': 'Адрес был публичным',
    'probe.address.public.detail': '{ip}. Это должен быть адрес телефона, а не вашей домашней сети.',
    'probe.address.countryUnknown': 'страна неизвестна',
    'probe.realip.title': 'real_ip подменяет адрес посетителя',
    'probe.realip.detail':
        'Соединение пришло с {peer}, а настройки real_ip в nginx превращают его в {claimed} — адрес из заголовка запроса. {product} пропускает по адресу соединения, поэтому выбрать себе адрес этим заголовком никто не может. Если прокси стоит за CDN, все посетители приходят с CDN и делят его адреса: настройте real_ip только для этого CDN, как описано в разделе «Behind a CDN» документации по настройке прокси. Иначе ничего менять не нужно.',
    'probe.headers.needed.title': 'Заголовки политики получены',
    'probe.headers.needed.detail': plural(
        'С запросом пришёл {count} заголовок x-nipw-*, как и нужно в этом режиме. Отсюда {product} не может определить, кто его задал: прокси или посетитель.',
        'С запросом пришло {count} заголовка x-nipw-*, как и нужно в этом режиме. Отсюда {product} не может определить, кто их задал: прокси или посетитель.',
        'С запросом пришло {count} заголовков x-nipw-*, как и нужно в этом режиме. Отсюда {product} не может определить, кто их задал: прокси или посетитель.',
    ),
    'probe.headers.missing.title': 'Заголовки политики не получены',
    'probe.headers.missing.detail':
        'Здесь {product} берёт политику из заголовков x-nipw-*, а с запросом не пришло ни одного, поэтому он отклонён. Добавьте для них строки proxy_set_header в блок "location = /__auth".',
    'probe.headers.none.title': 'Заголовков x-nipw-* не было',
    'probe.headers.none.detail': 'Политика берётся из файла конфигурации, поэтому они не нужны.',
    'probe.headers.extra.title': 'Получены заголовки x-nipw-*',
    'probe.headers.extra.detail': plural(
        'С запросом пришёл {count} заголовок x-nipw-*. Политика берётся из файла конфигурации, поэтому он ничего не меняет и его можно убрать из прокси; если его задаёт не прокси, значит, его прислал посетитель, а прокси передал дальше. Здесь это безвредно, но с LEGACY_HEADERS позволило бы посетителю написать собственную политику.',
        'С запросом пришло {count} заголовка x-nipw-*. Политика берётся из файла конфигурации, поэтому они ничего не меняют и их можно убрать из прокси; если их задаёт не прокси, значит, их прислал посетитель, а прокси передал дальше. Здесь это безвредно, но с LEGACY_HEADERS позволило бы посетителю написать собственную политику.',
        'С запросом пришло {count} заголовков x-nipw-*. Политика берётся из файла конфигурации, поэтому они ничего не меняют и их можно убрать из прокси; если их задаёт не прокси, значит, их прислал посетитель, а прокси передал дальше. Здесь это безвредно, но с LEGACY_HEADERS позволило бы посетителю написать собственную политику.',
    ),
    'probe.answer.title': '{product} ответил: {status}',
    'probe.answer.allowed':
        'Адрес уже был впущен (или сервис впускает его без ключа), поэтому телефон увидел сервис. Сама проверка никого не впускает.',
    'probe.answer.refused':
        'Телефон увидел страницу ошибки, и это правильно: проверка никого не впускает, а посетитель без ключа получает отказ.',
    'problem.noForwarded': 'нет X-Forwarded-For',
    'problem.proxyOwn': 'в X-Forwarded-For был адрес самого прокси',
    'problem.noUri': 'нет X-Original-URI',

    // ---- status ----
    'status.intro':
        'Как настроен этот экземпляр и работают ли его части. На этой странице нет секретов: ключи, секреты одноразовых кодов, пароли, токены и закрытая часть адресов оповещений никогда не показываются.',
    'status.version': 'Версия',
    'status.commit': 'Собрано из коммита',
    'status.commitUnknown': '(не задан: {product} запущен из исходного кода, или образ собран без {variable})',
    'status.started': 'Запущен',
    'status.up': '(работает {time})',
    'status.checklist': 'Проверка безопасности',
    'status.badge.ok': 'OK',
    'status.badge.warn': 'Проверьте',
    'status.badge.info': 'Примечание',
    'status.geoip': 'База GeoIP',
    'status.policy': 'Политика',
    'status.policy.source': 'Источник политики: {source}',
    'status.policy.file': 'файл конфигурации {path}',
    'status.policy.secret': 'заголовки запроса с секретным префиксом (HEADER_SECRET)',
    'status.policy.legacy': 'обычные заголовки запроса {c}x-nipw-*{/c} (LEGACY_HEADERS)',
    'status.policy.legacyWarning':
        'LEGACY_HEADERS включён: посетители могут сами присылать заголовки x-nipw-*, если прокси не очищает каждый из них. Перейдите на CONFIG_FILE или HEADER_SECRET.',
    'status.policy.perRequest':
        'Политика каждого сервиса приходит с каждым запросом, поэтому сервисы и их правила нельзя здесь перечислить.',
    'status.policy.secretsNote':
        'Ключи и секреты одноразовых кодов не показываются никогда: ни здесь, ни где-либо ещё.',
    'status.site.totp': 'Одноразовые коды',
    'status.site.countries': 'Страны',
    'status.site.alwaysLetIn': 'Впускать всегда',
    'status.site.endsAfterIdle': 'Завершение после бездействия',
    'status.site.liveInvites': 'Действующие приглашения',
    'status.countries.any': 'любые',
    'status.countries.allowed': 'разрешены: {list}',
    'status.countries.denied': 'запрещены: {list}',
    'status.keys.noneNote': '(впускается каждый, кто проходит остальные правила)',
    'status.keys.line': '{keys}: {details}',
    'status.keys.count': plural('{count} ключ', '{count} ключа', '{count} ключей'),
    'status.keys.labelled': plural('{count} с меткой', '{count} с меткой', '{count} с меткой'),
    'status.keys.unlabelled': plural('{count} без метки', '{count} без метки', '{count} без метки'),
    'status.keys.expiringSoon': plural(
        '{count} истекает в течение 7 дней',
        '{count} истекают в течение 7 дней',
        '{count} истекают в течение 7 дней',
    ),
    'status.keys.expired': plural('{count} истёк', '{count} истекли', '{count} истекли'),
    'status.state': 'Файл состояния',
    'status.state.off':
        'Выключен: белые списки и приглашения хранятся только в памяти и пропадают при перезапуске {product} (параметр STATE_FILE не задан).',
    'status.state.path': 'Путь',
    'status.state.lastWrite': 'Последняя успешная запись',
    'status.state.size': 'Размер',
    'status.state.entries': 'Записей в белом списке',
    'status.state.failing':
        'Последняя запись не удалась; {product} повторяет попытку каждую секунду. Причина указана в журнале.',
    'site.chartsNote.kept': 'Графики хранятся в файле состояния и сохраняются после перезапуска.',
    'visitor.eventsNote.kept': 'События хранятся в файле состояния 90 дней.',
    'activity.note.kept':
        'События безопасности, сначала новые. Показано не больше 500; файл состояния хранит их 90 дней.',
    'activity.empty.kept': 'Пока ничего не произошло.',
    'keys.note.kept':
        'Ключи показаны по меткам и никогда полностью. Итоги считаются с начала истории трафика. Ключ без метки показан как «ключ #N» с первым и последним символами.',
    'event.trafficReset': 'История трафика и итоги удалены из панели администратора',
    'status.state.memory': 'в памяти',
    'status.state.schema': 'Версия схемы',
    'status.state.lastFlush': 'Последнее сохранение трафика',
    'status.state.rows': 'Строк в таблицах',
    'status.state.oldest': 'Самые старые данные о трафике',
    'status.state.preferences': 'Запомненные настройки',
    'status.state.preferences.browser': 'хранятся в каждом браузере (STATE_FILE не задан)',
    'status.state.preferences.unset': 'не выбрано',
    'status.state.preferences.follows': 'не выбрано (как в браузере)',
    'status.state.preferences.theme': 'Тема: {name}',
    'status.state.preferences.language': 'Язык: {name}',
    'status.state.preferences.live': 'Автообновление: {state}',
    'status.reset.button': 'Сбросить данные о трафике',
    'status.reset.note':
        'Удаляет историю трафика и итоги после дополнительного подтверждения. Список впущенных и приглашения сохраняются.',
    'status.reset.title': 'Сбросить данные о трафике?',
    'status.reset.warning':
        'Вся история трафика и все итоги будут удалены. Список впущенных и приглашения сохраняются.',
    'status.reset.confirm': 'Удалить данные о трафике',
    'status.reset.cancel': 'Отмена',
    'status.reset.done': 'История трафика и итоги удалены.',
    'status.alerts': 'Оповещения',
    'status.offUnset': 'Выключено (параметр {variable} не задан).',
    'status.stateLabel': 'Состояние',
    'status.alerts.destination': 'Получатель',
    'status.alerts.secretRest': '(остальная часть адреса секретна и не показывается)',
    'status.alerts.lastDelivery': 'Последняя доставка',
    'status.alerts.lastTest': 'Последний тест',
    'status.alerts.nothing': 'пока ничего не отправлено',
    'status.alerts.delivered': 'Доставлено',
    'status.alerts.failed': 'Ошибка',
    'status.alerts.send': 'Отправить тестовое оповещение',
    'status.alerts.sendTo': 'Отправить тестовое оповещение, получатель: {name}',
    'status.alerts.limited':
        'Тест не отправлен: предыдущий ушёл на {host} менее {seconds} секунд назад. Немного подождите и нажмите кнопку ещё раз.',
    'status.alerts.testOk': 'Тестовое оповещение отправлено на {host}: успешно. Оно уже должно было прийти.',
    'status.alerts.testFailed': 'Тестовое оповещение отправлено на {host}: ошибка.',
    'status.alerts.note':
        'Тест — это настоящее уведомление с пометкой «тест», которое отправляется так же, как любое другое оповещение; страница ждёт ответа до 5 секунд. Не чаще одного теста на получателя за {seconds} секунд.',
    'status.traffic': 'Учёт трафика',
    'status.traffic.udp': 'Слушает (UDP)',
    'status.traffic.upload': 'Учёт принятых данных',
    'status.traffic.uploadOff': '(параметр TRAFFIC_UPLOAD не задан)',
    'status.traffic.accepted': 'Принято пакетов',
    'status.traffic.ignored': 'Проигнорировано пакетов',
    'status.traffic.note':
        'Считается с запуска {product}. Пакет игнорируется, если его отправитель не разрешён или это не строка журнала nginx.',
    'status.admin': 'Панель администратора',
    'status.admin.listening': 'Слушает',
    'status.admin.bind': '{host}, порт {port}',
    'status.admin.allInterfaces': 'все интерфейсы',
    'status.admin.theme': 'Тема по умолчанию',
    'status.admin.language': 'Язык по умолчанию',
    'status.check.password.title': 'Длина пароля администратора',
    'status.check.password.ok': 'В пароле администратора не менее {min} символов.',
    'status.check.password.short': 'Пароль администратора короче {min} символов.',
    'status.check.bind.title': 'Панель администратора на петлевом или частном адресе',
    'status.check.bind.unknown': 'Адрес, на котором слушает панель администратора, неизвестен.',
    'status.check.bind.wildcard':
        'Панель администратора слушает на всех сетевых интерфейсах (0.0.0.0), порт {port}: каждый, кому доступен этот порт, увидит запрос пароля, а пароль передаётся без шифрования, если прокси не добавляет TLS. В контейнере это обычно и нормально, пока порт не опубликован или опубликован только на петлевом или частном адресе (например, "127.0.0.1:{port}:{port}"). Вне контейнера задайте для ADMIN_HOST значение 127.0.0.1 или частный адрес.',
    'status.check.bind.private': 'Она слушает на {host}, это петлевой или частный адрес.',
    'status.check.bind.public':
        'Она слушает на {host}, это публичный адрес: запрос пароля открыт для интернета. Задайте для ADMIN_HOST значение 127.0.0.1 или частный адрес.',
    'status.check.bind.localhost': 'Она слушает на localhost.',
    'status.check.bind.name': 'Она слушает на имени «{host}»; {product} не может определить, частный ли это адрес.',
    'status.check.policy.title': 'Источник политики — не устаревшие заголовки',
    'status.check.policy.file': 'Политика берётся из файла конфигурации, на который посетители повлиять не могут.',
    'status.check.policy.secret':
        'Политика берётся из заголовков запроса с секретным префиксом, который посетители не могут угадать.',
    'status.check.policy.unknown': 'Источник политики неизвестен.',
    'status.check.state.title': 'Права доступа к файлу состояния: 0600',
    'status.check.state.none': 'Файл состояния не используется (параметр STATE_FILE не задан).',
    'status.check.state.unreadable': 'Не удалось проверить файл состояния.',
    'status.check.state.ok':
        'Файл, в котором перечислены адреса посетителей, может читать только пользователь, от имени которого работает {product}.',
    'status.check.state.wrong':
        'У файла права {mode}. В нём перечислены адреса посетителей, поэтому читать его должен только пользователь, от имени которого работает {product} (0600). {product} установит это при следующей записи.',
    'status.check.alerts.title': 'HTTPS для получателей оповещений',
    'status.check.alerts.off': 'Оповещения выключены.',
    'status.check.alerts.ok': 'Со всеми получателями оповещений связь идёт по HTTPS.',
    'status.check.alerts.plain': plural(
        'Связь с {hosts} идёт по обычному http, который {product} допускает только для частных адресов и локальных имён. Адреса посетителей и метки передаются без шифрования, поэтому убедитесь, что трафик не выходит за пределы вашей сети.',
        'Связь с {hosts} идёт по обычному http, который {product} допускает только для частных адресов и локальных имён. Адреса посетителей и метки передаются без шифрования, поэтому убедитесь, что трафик не выходит за пределы вашей сети.',
        'Связь с {hosts} идёт по обычному http, который {product} допускает только для частных адресов и локальных имён. Адреса посетителей и метки передаются без шифрования, поэтому убедитесь, что трафик не выходит за пределы вашей сети.',
    ),
    'status.check.lockout.title': 'Блокировка после неверных попыток',
    'status.check.lockout.detail':
        '{limit} неверных ключей, кодов или ссылок-приглашений с одного адреса за {minutes} минут блокируют для него вход до конца этих {minutes} минут; в IPv6 целая сеть /56 или /48 блокируется, когда заблокированы несколько её адресов. Много неверных попыток в одном сервисе с многих адресов приводят к тому, что он рассматривает лишь одну попытку входа раз в несколько секунд. После {limit} неверных паролей администратора ответ на каждый следующий неверный приходит с задержкой; правильный пароль работает всегда. Эти числа не настраиваются.',
    'unsaved.title': 'Не сохранено',
    'unsaved.body':
        'Изменение уже действует, но его не удалось сохранить в файле состояния, поэтому перезапуск {product} отменил бы его. Причина указана в журнале. Когда страница «Состояние» перестанет сообщать о неудачной последней записи, повторите действие.',
    'unsaved.continue': 'Продолжить',
    'unsaved.relink':
        'Новая ссылка уже работает, но её не удалось сохранить в файле состояния: после перезапуска {product} снова заработала бы старая ссылка, а эта — нет. Причина указана в журнале.',
};
