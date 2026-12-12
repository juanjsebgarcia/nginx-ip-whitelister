import type { Messages } from './en-GB.ts';

// Japanese (ja).
//
// Glossary:
//   service   -> サービス
//   visitor   -> 訪問者
//   key       -> キー
//   invite    -> 招待
//   let in / whitelist -> 許可 (許可する、許可されている) / ホワイトリスト
//   idle      -> アイドル
//   lockout   -> ロックアウト
//   live      -> ライブ (the switch); a live invite is 有効な招待
//   proxy     -> プロキシ (reverse proxy: リバースプロキシ)
//   label     -> ラベル
//   policy    -> ポリシー
//   request   -> リクエスト
//   snippet   -> スニペット
//   traffic accounting -> トラフィック集計
//   kick      -> キック
//   revoke    -> 取り消す (badge: 取り消し済み)
//   pending / in use / ended / expired -> 利用待ち / 使用中 / 終了 / 期限切れ
//   login     -> ログイン
//   alert     -> アラート
//   state file -> 状態ファイル
//   one-time code -> ワンタイムコード
//   admin pages -> 管理ページ
//   down / up (data) -> 下り / 上り
//   check (setup) -> 確認
//   plain nginx -> nginx 単体

export const ja: Messages = {
    // ---- the frame of every page ----
    'nav.label': 'メイン',
    'nav.overview': '概要',
    'nav.sites': 'サービス',
    'nav.keys': 'キー',
    'nav.invites': '招待',
    'nav.setup': 'セットアップ',
    'nav.activity': 'アクティビティ',
    'nav.status': 'ステータス',
    'frame.skip': '本文へスキップ',
    'theme.label': 'テーマ',
    'theme.current': 'テーマ：{name}',
    'theme.auto': '自動（デバイスに合わせる）',
    'theme.light': 'ライト',
    'theme.dark': 'ダーク',
    'theme.contrast': 'ハイコントラスト',
    'theme.rain': 'デジタルレイン',
    'theme.hackerman': 'Hackerman',
    'theme.router': 'ルーター 2004',
    'theme.console': 'コンソールグレー',
    'theme.teletext': '文字放送',
    'language.label': '言語',
    'language.current': '言語：{name}',
    'language.current.auto': '言語：自動（{name}）',
    'language.auto': '自動',
    'lock.attention': { other: 'セキュリティチェックリスト: {count} 件の項目に確認が必要です' },
    'lock.ok': 'セキュリティチェックリスト: 既知の問題はありません',
    'toolbar.label': '更新',
    'toolbar.updated': '更新: {time}',
    'toolbar.refresh': '更新',
    'toolbar.live': 'ライブ',
    'toolbar.noNew': 'このページの読み込み後、新しい動きはありません',
    'toolbar.new': '新しい動きあり: このページを更新しました',
    'toolbar.newClick': 'このページの読み込み後に新しい動きがあります: クリックして更新',

    // ---- words used in many places ----
    'common.unknown': '不明',
    'common.none': 'なし',
    'common.on': 'オン',
    'common.off': 'オフ',
    'common.idleTimeout': 'アイドルタイムアウト',
    'common.copy': 'コピー',
    'common.siteNamed': 'サービス {name}',
    'common.siteQuoted': 'サービス「{name}」',
    'col.site': 'サービス',
    'col.visitor': '訪問者',
    'col.keys': 'キー',
    'col.key': 'キー',
    'col.ip': 'IP',
    'col.who': '利用者',
    'col.country': '国',
    'col.signedIn': 'ログイン',
    'col.timeLeft': '残り時間',
    'col.idleLeft': 'アイドル残り',
    'col.lastSeen': '最終アクセス',
    'col.requests': 'リクエスト',
    'col.data': 'データ',
    'col.actions': '操作',
    'col.activeIps': '有効な IP',
    'col.colour': '色',
    'col.expiry': '有効期限',
    'col.lastUsed': '最終使用',
    'col.label': 'ラベル',
    'col.status': 'ステータス',
    'col.created': '作成',
    'col.lastProxyRequest': 'プロキシからの最新リクエスト',
    'col.lastTraffic': 'プロキシからの最新トラフィックメッセージ',
    'data.down': '下り',
    'data.up': '上り',

    // ---- times ----
    'time.justNow': 'たった今',
    'time.ago': '{time}前',
    'time.under1s': '1秒未満',
    'time.expired': '期限切れ',
    'time.none': '0秒',

    // ---- labels the pages make up for keys and invites ----
    'label.hidden': '（非表示）',
    'label.none': '（ラベルなし）',
    'label.keyN': 'キー #{n}',
    'label.invite': '{label}（招待）',
    'label.inviteHint': '（招待）',

    // ---- what the script says ----
    'js.confirm': 'よろしいですか？',
    'js.copied': 'コピーしました',
    'js.copyManual': 'Ctrl+C または長押しでコピーしてください',
    'js.imIn': '侵入成功。',
    'js.power': '電源',

    // ---- charts ----
    'chart.requests24h': 'リクエスト（過去24時間）',
    'chart.data24h': 'データ（過去24時間）',
    'chart.dataDown24h': '下りデータ（過去24時間）',
    'chart.dataUp24h': '上りデータ（過去24時間）',
    'chart.summary': '過去24時間: 合計 {total}、最も多い15分間 {peak}',
    'chart.requests': { other: 'リクエスト{count}件' },
    'chart.sent': '訪問者への送信 {amount}',
    'chart.received': '訪問者からの受信 {amount}',

    // ---- overview ----
    'overview.empty': 'まだ使われたサービスはありません。訪問者がアクセスすると、ここにサービスが表示されます。',
    'overview.lead': '{sites}で{visitors}を許可しています。',
    'overview.lead.visitors': { other: '{count}人の訪問者' },
    'overview.lead.sites': { other: '{count}サービス' },
    'stat.visitorsNow': '現在の訪問者',
    'stat.dataToday': '今日のデータ',
    'stat.requestsToday': '今日のリクエスト',
    'stat.pendingInvites': '利用待ちの招待',
    'stat.latestLogin': '最新のログイン',
    'stat.notAvailable': '利用不可',
    'stat.noneYet': 'まだなし',

    // ---- the network map ----
    'map.title': 'ネットワークマップ',
    'map.empty':
        '現在、許可されている訪問者はいません。誰かがログインすると、アクセスできる各サービスへの線とともにここに描かれます。',
    'map.head.through': '{product} 経由で許可 · 現在 {total}',
    'map.head.via': '{product} 経由',
    'map.noVisitors': '訪問者なし',
    'map.visitors': { other: '訪問者{count}人' },
    'map.idle': 'アイドル',
    'map.idleFor': 'アイドル {time}',
    'map.ending': 'まもなく終了',
    'map.left': '残り{time}',
    'map.seen': '最終アクセス {when}',
    'map.state.ending': 'まもなく終了',
    'map.state.idle': 'アイドル',
    'map.state.active': 'アクティブ',
    'map.group.idle': { other: 'アイドル{count}人' },
    'map.group.more': { other: '他{count}人' },
    'map.group.show': '表示する',
    'map.group.seeSites': '「サービス」を見る',
    'map.group.idleVisitors': { other: 'アイドルの訪問者{count}人' },
    'map.group.moreVisitors': { other: '他の訪問者{count}人' },
    'map.group.idleTitle': { other: 'アイドルの訪問者{count}人: マップに表示する' },
    'map.group.moreTitle': { other: '他の訪問者{count}人（各サービスのページに一覧があります）' },
    'map.group.notDrawn': 'マップに未表示',
    'map.group.selectHint': '選択するとマップに表示します。',
    'map.group.fullHint': 'マップがいっぱいです。それぞれのサービスのページに一覧があります。',
    'map.siteTitle': 'サービス {name}、{line}',
    'map.visitorTitle': '{label}、{ip}、許可先: {sites}、{line}',
    'map.card.lately': '最近',
    'map.card.down': '下り',
    'map.card.up': '上り',
    'map.card.seenFrom': 'デバイス',
    'map.card.toVisitors': '訪問者へ',
    'map.card.fromVisitors': '訪問者から',
    'map.card.quiet': '通信なし',
    'map.card.nobody': '現在、このサービスで許可されている訪問者はいません。',
    'map.card.andMore': { other: 'ほか{count}人' },
    'device.tv': 'テレビ',
    'device.phone': 'スマートフォン',
    'device.tablet': 'タブレット',
    'device.computer': 'パソコン',
    'device.app': 'アプリ',
    'map.legend': '1本の線は、1つのサービスに許可された1人の訪問者を表します。',
    'map.legend.traffic':
        '線が太いほどデータ量が多く、点はデータが主に流れる方向へ動きます。破線はアイドルを表します。',
    'map.legend.fold': '{a}アイドルの訪問者を折りたたむ{/a}。',
    'map.legend.hiddenSites': {
        other: 'ほかの{count}サービスはマップに収まりませんでした。すべて「サービス」ページにあります。',
    },
    'map.words.title': 'サービスと、それぞれに許可されている訪問者',
    'map.words.visitor': '{who}、{ip}、残り{left}、最終アクセス {seen}',

    // ---- sites ----
    'sites.empty': 'まだ使われたサービスはありません。',
    'crumbs.label': 'パンくずリスト',
    'site.rulesPerRequest': 'このサービスのポリシーはリクエストごとに渡されるため、ルールはここに表示されません。',
    'site.rules': '許可は最長{fixed}で、リクエストのない状態が{idle}続くと終了します。{keys}。',
    'site.rules.keys': { other: 'キー{count}個' },
    'site.activity24h': 'アクティビティ（過去24時間）',
    'site.chartsNote': 'グラフはメモリ上に保持され、{product} を再起動するとリセットされます。',
    'site.visitors': '訪問者',
    'site.nobody': '現在、許可されている訪問者はいません。',
    'site.you': '自分',
    'site.kick': 'キック',
    'site.kickIp': '{ip} をキック',
    'site.kickEveryone': '全員をキック',
    'site.confirmKick': '{ip} をキックしますか？再度ログインが必要になります。',
    'site.confirmKickAll': 'このサービスの全員をキックしますか？全員、再度ログインが必要になります。',
    'site.keyExpired': 'キー期限切れ',
    'site.keyEndsIn': 'キーの期限まで{time}',
    'site.notSinceStart': '起動後なし',
    'bykey.title': 'キー別',
    'bykey.basisBoth':
        '{product} の起動以降、データ量順。キーごとに、上のバー（{down}下り）は訪問者へ送信した量、下の薄いバー（{up}上り）は訪問者から受信した量です。どちらも同じ目盛りです。',
    'bykey.basisData': '{product} の起動以降、送信データ量順。',
    'bykey.basisRequests': '{product} の起動以降、許可したリクエスト数順。',
    'bykey.empty': 'まだ集計がありません。',
    'bykey.unattributed': '（キー不明）',
    'notFound.title': '見つかりません',
    'notFound.site': 'そのサービスはありません。',
    'notFound.visitor': 'そのアドレスはもう一覧にありません。キックされたか、アクセスが終了しました。',
    'notFound.backSites': 'サービス一覧に戻る',
    'notFound.backSite': 'サービスに戻る',

    // ---- one visitor ----
    'visitor.title': '訪問者 {ip}',
    'visitor.details': '詳細',
    'visitor.copyIp': 'IP をコピー',
    'visitor.letInBy': '許可の方法',
    'visitor.viaInvite': '招待 {b}{label}{/b}',
    'visitor.viaKeyHint': 'キー（{hint}）',
    'visitor.viaKey': 'キー {b}{label}{/b}',
    'visitor.signedInAgo': '{when}（{time}前）',
    'visitor.accessEnds': 'アクセス終了',
    'visitor.accessEndsIn': '{when}（あと{time}）',
    'visitor.idleNone': 'なし: 上記の時間でのみ終了',
    'visitor.idleEnds': 'リクエストがなければ{time}後に終了',
    'visitor.itsKey': '使用キー',
    'visitor.events': '最新のイベント',
    'visitor.noEvents': 'このアドレスの記録はありません。',
    'visitor.eventsNote':
        'イベントはメモリ上にのみ保持されます。古いものから削除され、{product} を再起動するとすべて失われます。',

    // ---- the activity feed ----
    'activity.note': {
        other: '最新{count}件のセキュリティイベント（新しい順）: ログイン、ログアウト、キック、招待、誤ったキー、管理者ログインの失敗。メモリ上にのみ保持されます。一覧は最大500件で、{product} を再起動すると空になります。',
    },
    'activity.empty': '{product} の起動以降、何も起きていません。',
    'severity.info': '情報',
    'severity.notice': '注意',
    'severity.warning': '警告',
    'severity.alert': 'アラート',
    'event.login': '{b}{label}{/b} が {ip} から {site} にログインしました',
    'event.aKey': 'キー',
    'event.logout': '{label} が {site} からログアウトしました',
    'event.aVisitor': '訪問者',
    'event.kick': '{ip} が管理ページの操作で {site} からキックされました',
    'event.anAddress': 'アドレス',
    'event.kickAll': '管理ページの操作で {site} の全員がキックされました',
    'event.inviteCreated': '{site} で招待 {b}{label}{/b} が作成されました',
    'event.inviteRedeemed': '{site} の招待 {b}{label}{/b} が {ip} から開かれました',
    'event.inviteReuse': '{site} の招待 {b}{label}{/b} が別のネットワーク（{ip}）から開かれ、拒否されました',
    'event.inviteRevoked': '{site} の招待 {b}{label}{/b} が取り消されました',
    'event.inviteRelinked': '{site} の招待 {b}{label}{/b} に新しいリンクが発行されました',
    'event.failedAttempt': '{ip} から {site} で誤ったキーまたはコードが試されました',
    'event.adminLoginFailed': '{ip} から誤った管理者パスワードが試されました',
    'event.lockout': '{ip} は {site} で誤入力が多すぎたため、しばらくログインできません（ロックアウト）',
    'event.adminLockout': '{ip} から誤った管理者パスワードが多すぎました。以後の誤ったパスワードには遅れて応答します',
    'event.testAlertOk': 'テストアラートを {host} に送信: OK',
    'event.testAlertFailed': 'テストアラートを {host} に送信: 失敗',
    'event.times': { other: '（{count}回）' },

    // ---- keys ----
    'keys.note':
        'キーはラベルで表示され、全体が表示されることはありません。合計は {product} の起動以降の集計です。ラベルのないキーは「キー #N」として、最初と最後の文字とともに表示されます。',
    'keys.empty':
        '既知のキーはありません。ポリシーが設定ファイル（CONFIG_FILE）から読み込まれ、サービスにキーがある場合に一覧表示されます。',
    'keys.neverExpires': '無期限',
    'keys.expired': '期限切れ',
    'keys.expiresSoon': 'まもなく期限切れ',
    'keys.valid': '有効',
    'keys.since': '{when} から',
    'keys.until': '{when} まで',

    // ---- invites ----
    'invites.unavailable': '招待は利用できません。ポリシーを設定ファイル（CONFIG_FILE）に置く必要があります。',
    'invites.memoryOnly':
        '招待はメモリ上にのみ保持され、{product} を再起動すると失われます。保持するには STATE_FILE を設定してください。',
    'invites.noKeys': 'このサービスにはキーがなく、誰でも許可されるため、招待は必要ありません。',
    'invites.placeholder': '誰のための招待ですか？',
    'invites.linkWorksFor': 'リンクの有効期間',
    'invites.accessLasts': 'アクセスの期間',
    'invites.create': '招待を作成',
    'invites.new.title': 'サービス「{site}」の招待を作成',
    'invites.hint': '招待を作成すると、リンクと QR コードが一度だけ表示されます。',
    'invites.hintPublicUrl':
        '完全なリンクと QR コードを表示するには、設定ファイルでこのサービスの {c}publicUrl{/c} を設定してください。',
    'invites.hours': { other: '{count}時間' },
    'invites.days': { other: '{count}日間' },
    'invites.newLink': '新しいリンク',
    'invites.newLink.title': '招待「{label}」の新しいリンク',
    'invites.newLink.warning':
        '新しいリンクを作成すると、既存のリンクは置き換えられます。すでに共有したリンクと QR コードは使えなくなります。',
    'invites.newLink.facts':
        'サービス「{site}」の「{label}」用です。新しいリンクも、これまでと同じく {until} まで初回のアクセスができます。アクセスの期間：{duration}、アイドルタイムアウト：{idle}。',
    'invites.newLink.confirm': '新しいリンクを作成',
    'invites.relinked.title': '新しいリンクを作成しました',
    'invites.error.notPending':
        '新しいリンクを作成できるのは、まだ保留中の招待だけです（未使用で、期限切れでも取り消し済みでもないもの）。',
    'invites.minutes': { other: '{count}分' },
    'invites.custom': 'カスタム…',
    'invites.customHint': '「カスタム」を選んだ場合に使われます',
    'invites.customAmount': '{field}：カスタムの長さ',
    'invites.customUnit': '{field}：単位',
    'invites.unit.minutes': '分',
    'invites.unit.hours': '時間',
    'invites.unit.days': '日',
    'invites.error.customWhole': '{field}：カスタムの時間は小数のない整数で入力してください。',
    'invites.error.customRange': '{field}：カスタムの時間は{min}以上、{max}以下にしてください。',
    'invites.error.idleLonger':
        'アイドルタイムアウト（{idle}）をアクセスの期間（{access}）より長くすることはできません。',
    'invites.idleDefault': 'サービスの既定値',
    'invites.idleNone': 'なし（アクセスの期間でのみ終了）',
    'invites.none': '招待はありません。',
    'invites.badge.pending': '利用待ち',
    'invites.badge.active': '使用中',
    'invites.badge.ended': '終了',
    'invites.badge.revoked': '取り消し済み',
    'invites.badge.expired': '期限切れ',
    'invites.pendingUntil': '{time} まで利用待ち',
    'invites.redeemedActive': '{at} に {ip} が使用、アクセス終了は {ends}',
    'invites.redeemedEnded': '{at} に {ip} が使用、アクセスは早期終了（アイドルまたは削除）',
    'invites.revokedAt': '{time} に取り消し',
    'invites.expiredUnused': '{time} に期限切れ、使用なし',
    'invites.redeemedExpired': '{at} に {ip} が使用、{ends} に期限切れ',
    'invites.revoke': '取り消す',
    'invites.revokeTitle': 'このリンクを無効にする',
    'invites.confirmRevoke': 'この招待を取り消しますか？リンクは無効になり、使用済みの場合はその IP も削除されます。',
    'invites.back': '招待一覧に戻る',
    'invites.error.method': 'メソッド {method} による招待リクエストです。',
    'invites.error.unavailable':
        '招待にはポリシーを設定ファイル（CONFIG_FILE）に置く必要があり、ここでは利用できません。',
    'invites.error.body': 'リクエスト本文がないか、大きすぎます。',
    'invites.error.token': '招待リクエストのトークンがないか、正しくありません。',
    'invites.error.noKeys': '招待は、キーのあるサービスにのみ作成できます。',
    'invites.error.labelRequired': 'ラベルは必須です。',
    'invites.error.labelLong': 'ラベルが{max}文字を超えています。',
    'invites.error.labelControl': 'ラベルに制御文字または不可視文字が含まれています。',
    'invites.error.times': '提示された時間から選んでください。',
    'invites.error.limit':
        'サービス「{site}」には、有効な招待（利用待ちまたは使用中）がすでに上限の{max}件あります。先に1件取り消してください。',
    'invites.error.noSuch': 'その招待はありません。',
    'invites.error.notLive': 'その招待はすでに有効ではないため、取り消すものがありません。',
    'invites.created.title': '招待を作成しました',
    'invites.created.body':
        'サービス「{site}」の「{label}」用です。このリンクを最初に開けるのは {until} までです。一度開くと、そのネットワークからのみ{duration}使えます。',
    'invites.created.once':
        '{b}このリンクは一度しか表示されません。{/b}{product} はトークンを保存しないため、再表示できません。',
    'invites.created.qrLabel': '招待リンクの QR コード',
    'invites.created.qrCaption':
        'ゲストの端末でスキャンすると、その端末でリンクが開きます。最初にリンクを開いたネットワークにアクセスが与えられます。',
    'invites.created.qrRefused':
        'QR コードは表示されません。リンクが、{product} が QR コードに収められる{max}バイトを超えています。代わりにリンクをコピーしてください。',
    'invites.created.noPublicUrl':
        'このサービスには {c}publicUrl{/c} の設定がないため、リンクの末尾だけが表示され、QR コードはありません。サービスのアドレスの後ろに付けてください。例: {c}https://your.domain{/c} の後に上のテキスト。',

    // ---- the Setup page, and what a site's page says of it ----
    'setup.title': 'プロキシのセットアップ',
    'setup.pointer':
        'このサービスのプロキシに貼り付けるテキストと「セットアップを確認」ボタンは、{a}セットアップページ{/a}にあります。',
    'setup.intro':
        'サービスごとに、リバースプロキシに貼り付けるテキストと、プロキシが正しく接続されているかを確かめる「セットアップを確認」ボタンがあります。スニペットにキー、コード、パスワードは含まれません。含まれるのはサービス名、{product} のアドレス、ポート、タイムアウトだけです。',
    'setup.once.title': '必須: トラフィック集計の全体設定',
    'setup.global.off':
        'トラフィック集計はオフです（{c}TRAFFIC_SYSLOG_PORT{/c} が未設定）。そのためプロキシ全体の設定は不要で、以下の各サービスのテキストだけで足ります。',
    'setup.global.lead':
        'トラフィック集計には、プロキシホストごとではなく、Nginx Proxy Manager 全体で一度だけ 1 行が必要です。この行がないと、フォーマット名が不明なため、以下のプロキシホストは拒否されます。',
    'setup.global.step.file':
        'この行をファイル {file} に記述します（{c}/data{/c} ボリューム内。なければ作成してください）:',
    'setup.global.step.restart': 'Nginx Proxy Manager を再起動します。',
    'setup.global.working': 'トラフィックのメッセージが届いています。{product} の起動以降に受理した数: {accepted}',
    'setup.global.notSeen': '未確認',
    'setup.global.notSeenDetail':
        '{product} の起動以降、トラフィックのメッセージは届いていません。下の行が記述されていて Nginx Proxy Manager を再起動済みであること、各プロキシホストにこのページのテキストが入っていること、プロキシから {address} へ UDP で到達できることを確認してください。そのうえで、プロキシ経由でサービスを開いてください。',
    'setup.global.ignored':
        '届いたものの無視されたメッセージ: {ignored}。送信元が許可されていないか、nginx のログ行ではありません。{a}ステータスページのトラフィック集計{/a}をご覧ください。',
    'setup.once.nginx':
        'nginx 単体では、同じ行を {c}http{/c} ブロックに記述します。以下の各サービスの「nginx 単体」のテキストには含まれています。',
    'setup.never': 'まだなし',
    'setup.sinceStart': '{product} の起動以降',
    'setup.lookedRight': '正常',
    'setup.lookedWrong': '問題あり',
    'setup.state.proxyOk': 'プロキシから問い合わせあり',
    'setup.state.proxyNever': 'プロキシから問い合わせなし',
    'setup.state.proxyWrong': 'プロキシのリクエストに問題あり',
    'setup.state.traffic': 'トラフィック受信中',
    'setup.state.noTraffic': 'トラフィック未受信',
    'setup.check': 'セットアップを確認',
    'setup.checkAgain': '再確認',
    'setup.checkFor': 'サービス {site} のセットアップを確認',
    'setup.checkAgainFor': 'サービス {site} を再確認',
    'setup.checkNote':
        'リバースプロキシがこのサービスについて {product} に問い合わせ、{product} が必要とする情報を送っていることを確かめます。一度だけ使える、{minutes}分間有効なリンクを作成します。開いても誰も許可されません。',
    'setup.started': '確認を {time} に開始しました。',
    'setup.open':
        'このリンクを{b}Wi-Fi をオフにしてモバイルデータ通信を使っているスマートフォン{/b}で開いてください。リクエストが自宅のネットワークの外から届くようにするためです:',
    'setup.noPublicUrl':
        'このサービスには {c}publicUrl{/c} の設定がないため、リンクの末尾だけが表示されています。その前にサービスのアドレスを付けてください。例: {c}https://your.domain{/c} の後に上のテキスト。',
    'setup.expect':
        'スマートフォンには、おそらくエラーページ（"403 Forbidden"）が表示されます。これは想定どおりです。このリンクは誰も許可せず、プロキシが送る内容を {product} が確認するためだけのものです。記録は一度だけで、{time} まで有効、メモリ上にのみ保持されます。その後、このページ上部の「更新」を押してください（または「ライブ」をオンにしてください）。',
    'setup.badge.pass': 'OK',
    'setup.badge.warn': '警告',
    'setup.badge.fail': '問題',
    'setup.badge.info': '参考',
    'setup.badge.wait': '待機中',
    'setup.verdict.pass': 'すべての確認に合格しました。プロキシはこのサービスに必要な情報を {product} に送っています。',
    'setup.verdict.warn': {
        other: 'プロキシは {product} に到達していますが、警告が{count}件あります。以下を参照してください。',
    },
    'setup.verdict.fail': { other: '問題が{count}件見つかりました。' },
    'setup.verdict.alsoWarn': { other: '警告も{count}件あります。' },
    'setup.verdict.below': '変更すべき点は、それぞれ以下に記載されています。',
    'setup.paste': 'プロキシに貼り付ける内容',
    'setup.upstreamExplicit':
        'これらのスニペット内の {product} のアドレス {address} は、{c}PROXY_UPSTREAM{/c} に由来します。',
    'setup.upstream.lead':
        'これらのスニペットは {address} で {product} に接続します。プロキシがどのように到達するかを {product} は知ることができないため、次の点を確認してください:',
    'setup.upstream.host':
        '{host} は、{product} がプロキシと共有する Docker ネットワーク上のコンテナ名です（サンプルの compose ファイルでは {hostname}）。',
    'setup.upstream.port': '{port} は {c}PORT{/c} です。',
    'setup.upstream.change':
        'プロキシが別の名前やアドレスで到達する場合は、貼り付けるテキストを書き換えるか、{c}PROXY_UPSTREAM{/c}（例: {example}）を設定してください。設定するとスニペットに反映されます。',
    'setup.headerMode':
        'この {product} はポリシーをリクエストヘッダーから受け取るため、プロキシには同じ {c}location = /__auth{/c} ブロック内に {c}proxy_set_header x-nipw-...{/c} の行も必要です。これらにはキーが含まれるため、ここには表示されません。',
    'setup.npm.intro':
        'プロキシホストを編集し、{b}Advanced{/b} タブを開いて、「Custom Nginx Configuration」に次を貼り付けます:',
    'setup.npm.alsoOnce': 'Nginx Proxy Manager 全体で一度だけ記述する行も必要です（{a}このページの上部{/a}を参照）。',
    'setup.nginx.summary': 'nginx 単体',
    'setup.nginx.intro':
        'Nginx Proxy Manager を使わない nginx 用です。{c}auth_request{/c} モジュールが必要です（{c}nginx -V{/c} で確認）。各部分をどのブロックに入れるかは、コメントに書かれています。',
    'setup.caddy.summary': 'Caddy（未検証）',
    'setup.caddy.intro': '元のプロジェクトの例をもとにしたもので、このバージョンではまだ検証されていません。',
    'setup.caddy.traffic':
        'トラフィック集計は nginx のアクセスログだけを読み取るため、ここで設定するものはありません。',
    'setup.tooMany':
        'すでに上限の{max}件の確認が待機中です。どれかが終わるのを待って（{minutes}分で終了します）、もう一度お試しください。',

    // ---- what the setup checker found ----
    'probe.reached.title': 'リクエストが {product} に届きました',
    'probe.reached.detail': '{time}、クライアント: {browser}。',
    'probe.browser.on': '{system} の {browser}',
    'probe.browser.unknown': '不明（User-Agent なし）',
    'probe.browser.other': '別のクライアント',
    'probe.waiting.title': 'リンクが開かれるのを待っています',
    'probe.waiting.detail': 'まだ何も届いていません。リンクは {time} まで有効です。',
    'probe.expired.title': 'リンク付きのリクエストは {product} に届きませんでした',
    'probe.expired.detail':
        'リンクが時間内に開かれなかったか、プロキシが {product} に問い合わせませんでした。スニペットがこのサービスを配信するプロキシホストに保存されていること、そのホストが有効になっていること、proxy_pass の後のアドレスでプロキシが {product} に到達できること（到達できない場合、プロキシのエラーログに "host not found" または "connect() failed" と記録されます）を確認してください。その後、もう一度確認を実行してください。',
    'probe.uri.ok.title': 'X-Original-URI が届きました',
    'probe.uri.ok.detail': '{product} は訪問者が要求したアドレスを確認できました。キーはそこから探します。',
    'probe.uri.missing.title': 'X-Original-URI がありません',
    'probe.uri.missing.detail': 'このサービスへのリクエストが {time} に X-Original-URI なしで {product} に届きました。',
    'probe.uri.fix':
        '"location = /__auth" ブロック内に "proxy_set_header X-Original-URI $request_uri;" を追加してください。これがないと、{product} は訪問者が要求したアドレスを確認できず、このリンクもキーも見えません。',
    'probe.other.title': 'プロキシはこのサービスについて {product} に問い合わせています',
    'probe.other.detail': {
        other: '確認の開始以降、このサービスへのリクエストが{count}件 {product} に届きましたが、リンク付きのものはありません。リンクを開いた場合は、X-Original-URI がアドレス全体を伝えていません。$request_uri にする必要があります（$uri では "?" 以降がすべて抜け落ちます）。',
    },
    'probe.site.ok.title': 'プロキシはこのサービスについて問い合わせました',
    'probe.site.other.title': 'プロキシは別のサービスについて問い合わせました',
    'probe.site.other.impossible':
        'リクエストは {asked} として {product} に届きました。これはサービス名としてあり得ません（使えるのは英数字のみ）が、ここは {site} サービスです。',
    'probe.site.other.known':
        'リクエストは {asked} として {product} に届きました。これは {other} サービスですが、ここは {site} サービスです。',
    'probe.site.other.unknown':
        'リクエストは {asked} として {product} に届きました。これは {product} が知らないサービスですが、ここは {site} サービスです。',
    'probe.site.other.fix':
        'proxy_pass 行の末尾を {fix} に変更してください。このままでは、このプロキシホストは別のサービスのキーとホワイトリストを共有するか、拒否されます。',
    'probe.forwarded.missing.title': 'X-Forwarded-For がありません',
    'probe.forwarded.missing.detail':
        'プロキシが訪問者が誰かを伝えなかったため、{product} はすべてのリクエストを拒否します。"location = /__auth" ブロック内に "proxy_set_header X-Forwarded-For $realip_remote_addr;" を追加してください。',
    'probe.forwarded.many.title': { other: 'X-Forwarded-For にアドレスが{count}個ありました' },
    'probe.forwarded.many.detail':
        '値は "{shown}" でした。{product} にはアドレスがちょうど1つ必要で、リストは拒否します。"proxy_set_header X-Forwarded-For $realip_remote_addr;" を使ってください。$proxy_add_x_forwarded_for は訪問者が送った値に追記するため、使わないでください。',
    'probe.forwarded.invalid.title': 'X-Forwarded-For が IP アドレスではありませんでした',
    'probe.forwarded.invalid.detail':
        '値は "{shown}" でした。"proxy_set_header X-Forwarded-For $realip_remote_addr;" を使ってください。',
    'probe.forwarded.one.title': 'X-Forwarded-For は有効なアドレス1つでした',
    'probe.address.proxy.title': 'アドレスは訪問者ではなく、プロキシ自身のものでした',
    'probe.address.proxy.detail':
        'X-Forwarded-For は {ip} で、これはプロキシ自身のアドレスです。"proxy_set_header X-Forwarded-For $realip_remote_addr;" を使ってください。すでにそうなっている場合は、プロキシが動作しているマシンからリンクが開かれています。モバイルデータ通信のスマートフォンから開いてください。',
    'probe.address.private.title': 'アドレスはプライベートアドレスでした',
    'probe.address.private.detail':
        'X-Forwarded-For は {ip} で、これはインターネット上のアドレスではありません。リンクを自宅のネットワークから開いた場合は、モバイルデータ通信（Wi-Fi オフ）のスマートフォンからもう一度確認を実行してください。外部から開いた場合は、プロキシの手前にある何か（アドレスを書き換えるルーター、Docker のポート転送、別のプロキシ、CDN）が訪問者を隠しています。全員がこの1つのアドレスを共有することになり、1回のログインで全員が許可されてしまいます。まず、プロキシが実際のアドレスを確認できるようにしてください（nginx: real_ip モジュール）。',
    'probe.address.public.title': 'アドレスはパブリックアドレスでした',
    'probe.address.public.detail': '{ip}。自宅ではなく、スマートフォンのアドレスのはずです。',
    'probe.address.countryUnknown': '国不明',
    'probe.realip.title': 'real_ip が訪問者のアドレスを書き換えています',
    'probe.realip.detail':
        '接続は {peer} から来ましたが、nginx の real_ip 設定がそれをリクエストヘッダーから取った {claimed} に書き換えています。{product} は接続のアドレスで許可するので、そのヘッダーで誰かが自分のアドレスを選ぶことはできません。プロキシが CDN の後ろにある場合、訪問者は全員 CDN から来てそのアドレスを共有します。プロキシ設定のドキュメントの「Behind a CDN」に従い、その CDN だけに real_ip を設定してください。そうでなければ変更は不要です。',
    'probe.headers.needed.title': 'ポリシーヘッダーが届きました',
    'probe.headers.needed.detail': {
        other: 'このモードに必要なとおり、x-nipw-* ヘッダーが{count}個リクエストに含まれていました。設定したのがプロキシか訪問者かは、{product} からは判別できません。',
    },
    'probe.headers.missing.title': 'ポリシーヘッダーが届きませんでした',
    'probe.headers.missing.detail':
        '{product} はここではポリシーを x-nipw-* ヘッダーから受け取りますが、リクエストに1つも含まれていなかったため、拒否されます。"location = /__auth" ブロック内に、それらの proxy_set_header 行を追加してください。',
    'probe.headers.none.title': 'x-nipw-* ヘッダーは届きませんでした',
    'probe.headers.none.detail': 'ポリシーは設定ファイルから読み込まれるため、必要ありません。',
    'probe.headers.extra.title': 'x-nipw-* ヘッダーが届きました',
    'probe.headers.extra.detail': {
        other: 'x-nipw-* ヘッダーが{count}個リクエストに含まれていました。ポリシーは設定ファイルから読み込まれるため、何も影響せず、プロキシから削除できます。プロキシが設定していない場合は、訪問者が送ったものをプロキシがそのまま渡しています。ここでは無害ですが、LEGACY_HEADERS を使っていると、訪問者が自分でポリシーを書けてしまいます。',
    },
    'probe.answer.title': '{product} の応答: {status}',
    'probe.answer.allowed':
        'このアドレスはすでに許可されていた（またはサービスがキーなしで許可している）ため、スマートフォンにはサービスが表示されました。確認そのものは誰も許可しません。',
    'probe.answer.refused':
        'スマートフォンにはエラーページが表示されました。これで正常です。確認は誰も許可せず、キーのない訪問者は拒否されます。',
    'problem.noForwarded': 'X-Forwarded-For なし',
    'problem.proxyOwn': 'X-Forwarded-For がプロキシ自身のアドレス',
    'problem.noUri': 'X-Original-URI なし',

    // ---- status ----
    'status.intro':
        'このインスタンスの設定内容と、各部分が動作しているかどうかを示します。このページに秘密の情報はありません。キー、ワンタイムコードのシークレット、パスワード、トークン、アラート送信先アドレスの非公開部分は表示されません。',
    'status.version': 'バージョン',
    'status.commit': 'ビルド元のコミット',
    'status.commitUnknown':
        '（未設定: {product} がソースから実行されているか、イメージが {variable} なしでビルドされています）',
    'status.started': '起動',
    'status.up': '（稼働 {time}）',
    'status.checklist': 'セキュリティチェックリスト',
    'status.badge.ok': 'OK',
    'status.badge.warn': '要確認',
    'status.badge.info': '参考',
    'status.geoip': 'GeoIP データベース',
    'status.policy': 'ポリシー',
    'status.policy.source': 'ポリシーの取得元: {source}',
    'status.policy.file': '設定ファイル {path}',
    'status.policy.secret': 'シークレットのプレフィックス付きリクエストヘッダー（HEADER_SECRET）',
    'status.policy.legacy': 'プレフィックスなしの {c}x-nipw-*{/c} リクエストヘッダー（LEGACY_HEADERS）',
    'status.policy.legacyWarning':
        'LEGACY_HEADERS がオンです。プロキシがすべて消去しない限り、訪問者が自分で x-nipw-* ヘッダーを送れます。CONFIG_FILE または HEADER_SECRET に移行してください。',
    'status.policy.perRequest':
        '各サービスのポリシーはリクエストごとに渡されるため、サービスとそのルールをここに一覧表示できません。',
    'status.policy.secretsNote': 'キーとワンタイムコードのシークレットは、ここを含めどこにも表示されません。',
    'status.site.totp': 'ワンタイムコード',
    'status.site.countries': '国',
    'status.site.alwaysLetIn': '常に許可',
    'status.site.endsAfterIdle': 'アイドルで終了',
    'status.site.liveInvites': '有効な招待',
    'status.countries.any': 'すべて',
    'status.countries.allowed': '許可: {list}',
    'status.countries.denied': '拒否: {list}',
    'status.keys.noneNote': '（他のルールを満たせば誰でも許可されます）',
    'status.keys.line': '{keys}: {details}',
    'status.keys.count': { other: 'キー{count}個' },
    'status.keys.labelled': { other: 'ラベルあり{count}個' },
    'status.keys.unlabelled': { other: 'ラベルなし{count}個' },
    'status.keys.expiringSoon': { other: '7日以内に期限切れ{count}個' },
    'status.keys.expired': { other: '期限切れ{count}個' },
    'status.state': '状態ファイル',
    'status.state.off':
        'オフ: ホワイトリストと招待はメモリ上にのみ保持され、{product} を再起動すると失われます（STATE_FILE が未設定）。',
    'status.state.path': 'パス',
    'status.state.lastWrite': '最後に成功した書き込み',
    'status.state.size': 'サイズ',
    'status.state.entries': 'ホワイトリストのエントリ',
    'status.state.failing':
        '最新の書き込みに失敗しました。{product} は1秒ごとに再試行します。理由はログに記録されています。',
    'site.chartsNote.kept': 'グラフは状態ファイルに保存され、再起動後も残ります。',
    'visitor.eventsNote.kept': 'イベントは状態ファイルに 90 日間保存されます。',
    'activity.note.kept':
        'セキュリティイベントを新しい順に表示します。表示は最大 500 件で、状態ファイルには 90 日間保存されます。',
    'activity.empty.kept': 'まだ何も起きていません。',
    'keys.note.kept':
        'キーはラベルで表示され、全体が表示されることはありません。合計はトラフィック履歴の開始以降の集計です。ラベルのないキーは「キー #N」として、最初と最後の文字とともに表示されます。',
    'event.trafficReset': '管理ページの操作でトラフィックの履歴と合計が削除されました',
    'status.state.memory': 'メモリ上',
    'status.state.schema': 'スキーマバージョン',
    'status.state.lastFlush': 'トラフィックの最終保存',
    'status.state.rows': 'テーブルごとの行数',
    'status.state.oldest': '最も古いトラフィックデータ',
    'status.state.preferences': '記憶された設定',
    'status.state.preferences.browser': '各ブラウザーが保存します（STATE_FILE は未設定）',
    'status.state.preferences.unset': '未選択',
    'status.state.preferences.follows': '未選択（ブラウザーに合わせる）',
    'status.state.preferences.theme': 'テーマ：{name}',
    'status.state.preferences.language': '言語：{name}',
    'status.state.preferences.live': 'ライブ：{state}',
    'status.reset.button': 'トラフィックデータをリセット',
    'status.reset.note': '確認のうえ、トラフィックの履歴と合計を削除します。許可されている訪問者と招待は残ります。',
    'status.reset.title': 'トラフィックデータをリセットしますか？',
    'status.reset.warning': 'トラフィックの履歴と合計がすべて削除されます。許可されている訪問者と招待は残ります。',
    'status.reset.confirm': 'トラフィックデータを削除',
    'status.reset.cancel': 'キャンセル',
    'status.reset.done': 'トラフィックの履歴と合計を削除しました。',
    'status.alerts': 'アラート',
    'status.offUnset': 'オフ（{variable} が未設定）。',
    'status.stateLabel': '状態',
    'status.alerts.destination': '送信先',
    'status.alerts.secretRest': '（アドレスの残りは秘密のため表示されません）',
    'status.alerts.lastDelivery': '最新の配信',
    'status.alerts.lastTest': '最新のテスト',
    'status.alerts.nothing': 'まだ送信なし',
    'status.alerts.delivered': '配信済み',
    'status.alerts.failed': '失敗',
    'status.alerts.send': 'テストアラートを送信',
    'status.alerts.sendTo': '{name} の送信先にテストアラートを送信',
    'status.alerts.limited':
        'テストは送信されませんでした。{host} には直近{seconds}秒以内に送信済みです。少し待ってから、もう一度ボタンを押してください。',
    'status.alerts.testOk': 'テストアラートを {host} に送信: OK。すでに届いているはずです。',
    'status.alerts.testFailed': 'テストアラートを {host} に送信: 失敗。',
    'status.alerts.note':
        'テストは、テストと明記された実際の通知で、他のアラートと同じ方法で送信されます。このページは応答を最大5秒待ちます。テストは送信先ごとに{seconds}秒に1回までです。',
    'status.traffic': 'トラフィック集計',
    'status.traffic.udp': '待ち受け（UDP）',
    'status.traffic.upload': '上りの集計',
    'status.traffic.uploadOff': '（TRAFFIC_UPLOAD が未設定）',
    'status.traffic.accepted': '受理したパケット',
    'status.traffic.ignored': '無視したパケット',
    'status.traffic.note':
        '{product} の起動以降の集計です。送信元が許可されていないパケットや、nginx のログ行でないパケットは無視されます。',
    'status.admin': '管理ページ',
    'status.admin.listening': '待ち受け',
    'status.admin.bind': '{host}、ポート {port}',
    'status.admin.allInterfaces': 'すべてのインターフェース',
    'status.admin.theme': '既定のテーマ',
    'status.admin.language': '既定の言語',
    'status.check.password.title': '管理者パスワードの長さ',
    'status.check.password.ok': '管理者パスワードは{min}文字以上です。',
    'status.check.password.short': '管理者パスワードが{min}文字未満です。',
    'status.check.bind.title': '管理ページがループバックまたはプライベートアドレス上にある',
    'status.check.bind.unknown': '管理ページが待ち受けているアドレスが不明です。',
    'status.check.bind.wildcard':
        '管理ページはすべてのネットワークインターフェース（0.0.0.0）のポート {port} で待ち受けています。このポートに到達できる人には誰でもパスワード入力が表示され、プロキシが TLS を追加しない限り、パスワードは暗号化されずに送信されます。コンテナ内ではこれが普通で、ポートを公開していないか、ループバックまたはプライベートアドレスにのみ公開していれば問題ありません（例: "127.0.0.1:{port}:{port}"）。コンテナ外では、ADMIN_HOST を 127.0.0.1 またはプライベートアドレスに設定してください。',
    'status.check.bind.private': 'ループバックまたはプライベートアドレスの {host} で待ち受けています。',
    'status.check.bind.public':
        'パブリックアドレスの {host} で待ち受けています。パスワード入力がインターネットに公開されています。ADMIN_HOST を 127.0.0.1 またはプライベートアドレスに設定してください。',
    'status.check.bind.localhost': 'localhost で待ち受けています。',
    'status.check.bind.name':
        '名前「{host}」で待ち受けています。これがプライベートアドレスかどうか、{product} には判別できません。',
    'status.check.policy.title': 'ポリシーの取得元がレガシーヘッダーではない',
    'status.check.policy.file': 'ポリシーは設定ファイルから読み込まれ、訪問者は影響を与えられません。',
    'status.check.policy.secret':
        'ポリシーはシークレットのプレフィックス付きリクエストヘッダーから受け取り、訪問者には推測できません。',
    'status.check.policy.unknown': 'ポリシーの取得元が不明です。',
    'status.check.state.title': '状態ファイルのパーミッションが 0600',
    'status.check.state.none': '状態ファイルは使用されていません（STATE_FILE が未設定）。',
    'status.check.state.unreadable': '状態ファイルを調べられませんでした。',
    'status.check.state.ok': '訪問者のアドレスが記録されたこのファイルを読めるのは、{product} の実行ユーザーだけです。',
    'status.check.state.wrong':
        'ファイルのパーミッションは {mode} です。訪問者のアドレスが記録されているため、{product} の実行ユーザーだけが読めるようにすべきです（0600）。{product} は次回の書き込み時にそのように設定します。',
    'status.check.alerts.title': 'アラート送信先の HTTPS',
    'status.check.alerts.off': 'アラートはオフです。',
    'status.check.alerts.ok': 'すべてのアラート送信先に HTTPS で接続しています。',
    'status.check.alerts.plain': {
        other: '{hosts} には暗号化されていない http で接続しています。{product} がこれを受け入れるのは、プライベートアドレスとローカルの名前だけです。訪問者のアドレスとラベルが暗号化されずに送信されるため、通信が自分のネットワーク内にとどまるようにしてください。',
    },
    'status.check.lockout.title': '誤入力後のロックアウト',
    'status.check.lockout.detail':
        '1つのアドレスから{minutes}分以内に誤ったキー、コード、招待リンクが{limit}回試されると、その{minutes}分の残りの間、ログインできなくなります。IPv6 では、複数のアドレスがロックされると /56 や /48 全体がロックされます。1つのサービスに多くのアドレスから誤った試行が続くと、そのサービスは数秒に1回しかログインの試行を受け付けなくなります。管理者パスワードを{limit}回誤ると、以後の誤ったパスワードには遅れて応答します。正しいパスワードは常に使えます。これらの数値は固定です。',
    'unsaved.title': '保存されていません',
    'unsaved.body':
        '変更は反映されましたが、状態ファイルに保存できませんでした。{product} を再起動すると元に戻ります。理由はログに記録されています。ステータスページに最新の書き込みの失敗が表示されなくなったら、もう一度実行してください。',
    'unsaved.continue': '続ける',
    'unsaved.relink':
        '新しいリンクはすでに使えますが、状態ファイルに保存できませんでした。{product} を再起動すると古いリンクが再び使えるようになり、このリンクは使えなくなります。理由はログに記録されています。',
};
