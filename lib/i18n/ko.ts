import type { Messages } from './en-GB.ts';

// Korean (ko).
//
// Glossary:
//   service   -> 서비스
//   visitor   -> 방문자
//   key       -> 키
//   invite    -> 초대
//   let in / whitelist -> 허용 (허용하다, 허용된) / 화이트리스트
//   idle      -> 유휴
//   lockout   -> 잠금
//   live      -> 실시간 (the switch); a live invite is 유효한 초대
//   proxy     -> 프록시 (reverse proxy: 리버스 프록시)
//   label     -> 레이블
//   policy    -> 정책
//   request   -> 요청
//   snippet   -> 스니펫
//   traffic accounting -> 트래픽 집계
//   kick      -> 강제 퇴장
//   revoke    -> 폐기 (not 취소, which is what a Cancel button says)
//   pending / in use / ended / expired / revoked -> 대기 중 / 사용 중 / 종료됨 / 만료됨 / 폐기됨
//   waiting (setup check) -> 기다리는 중
//   login     -> 로그인
//   access    -> 접근
//   alert     -> 알림 (the severity "Alert" is 경보)
//   state file -> 상태 파일
//   one-time code -> 일회용 코드
//   admin pages -> 관리 페이지
//   down / up (data) -> 다운로드 / 업로드
//   check (setup) -> 확인
//   plain nginx -> 일반 nginx
//
// A value put in by the page is never followed by a particle whose form
// depends on the last sound (이/가, 을/를, 은/는, 으로/로): the sentences are
// built around 에, 에서, 의, 까지 and colons instead.

export const ko: Messages = {
    // ---- the frame of every page ----
    'nav.label': '주 메뉴',
    'nav.overview': '개요',
    'nav.sites': '서비스',
    'nav.keys': '키',
    'nav.invites': '초대',
    'nav.setup': '설정',
    'nav.activity': '활동',
    'nav.status': '상태',
    'frame.skip': '본문으로 건너뛰기',
    'theme.label': '테마',
    'theme.current': '테마: {name}',
    'theme.auto': '자동(기기 설정 따름)',
    'theme.light': '라이트',
    'theme.dark': '다크',
    'theme.contrast': '고대비',
    'theme.rain': '디지털 레인',
    'theme.hackerman': 'Hackerman',
    'theme.router': '공유기, 2004',
    'theme.console': '콘솔 그레이',
    'theme.teletext': '텔레텍스트',
    'language.label': '언어',
    'language.current': '언어: {name}',
    'language.current.auto': '언어: 자동({name})',
    'language.auto': '자동',
    'lock.attention': { other: '보안 점검 목록: 확인이 필요한 항목 {count}개' },
    'lock.ok': '보안 점검 목록: 알려진 문제 없음',
    'toolbar.label': '새로 고침',
    'toolbar.updated': '업데이트: {time}',
    'toolbar.refresh': '새로 고침',
    'toolbar.live': '실시간',
    'toolbar.noNew': '이 페이지를 불러온 뒤 새로운 활동 없음',
    'toolbar.new': '새 활동: 이 페이지가 방금 갱신되었습니다',
    'toolbar.newClick': '이 페이지를 불러온 뒤 새 활동이 있습니다: 클릭하여 새로 고침',

    // ---- words used in many places ----
    'common.unknown': '알 수 없음',
    'common.none': '없음',
    'common.on': '켜짐',
    'common.off': '꺼짐',
    'common.idleTimeout': '유휴 제한 시간',
    'common.copy': '복사',
    'common.siteNamed': '서비스 {name}',
    'common.siteQuoted': '서비스 "{name}"',
    'col.site': '서비스',
    'col.visitor': '방문자',
    'col.keys': '키',
    'col.key': '키',
    'col.ip': 'IP',
    'col.who': '사용자',
    'col.country': '국가',
    'col.signedIn': '로그인',
    'col.timeLeft': '남은 시간',
    'col.idleLeft': '남은 유휴 시간',
    'col.lastSeen': '마지막 접속',
    'col.requests': '요청',
    'col.data': '데이터',
    'col.actions': '작업',
    'col.activeIps': '활성 IP',
    'col.colour': '색상',
    'col.expiry': '만료',
    'col.lastUsed': '마지막 사용',
    'col.label': '레이블',
    'col.status': '상태',
    'col.created': '생성',
    'col.lastProxyRequest': '프록시의 마지막 요청',
    'col.lastTraffic': '프록시의 마지막 트래픽 메시지',
    'data.down': '다운로드',
    'data.up': '업로드',

    // ---- times ----
    'time.justNow': '방금',
    'time.ago': '{time} 전',
    'time.under1s': '1초 미만',
    'time.expired': '만료됨',
    'time.none': '0초',

    // ---- labels the pages make up for keys and invites ----
    'label.hidden': '(숨김)',
    'label.none': '(레이블 없음)',
    'label.keyN': '키 #{n}',
    'label.invite': '{label}(초대)',
    'label.inviteHint': '(초대)',

    // ---- what the script says ----
    'js.confirm': '계속하시겠습니까?',
    'js.copied': '복사됨',
    'js.copyManual': 'Ctrl+C를 누르거나 길게 눌러 복사하세요',
    'js.imIn': '침투 성공.',
    'js.power': '전원',

    // ---- charts ----
    'chart.requests24h': '요청, 최근 24시간',
    'chart.data24h': '데이터, 최근 24시간',
    'chart.dataDown24h': '다운로드 데이터, 최근 24시간',
    'chart.dataUp24h': '업로드 데이터, 최근 24시간',
    'chart.summary': '최근 24시간: 합계 {total}, 가장 바쁜 15분 {peak}',
    'chart.requests': { other: '요청 {count}건' },
    'chart.sent': '방문자에게 보냄 {amount}',
    'chart.received': '방문자에게서 받음 {amount}',

    // ---- overview ----
    'overview.empty': '아직 사용된 서비스가 없습니다. 방문자가 서비스에 접속하면 여기에 표시됩니다.',
    'overview.lead': '{sites}에 {visitors} 허용되어 있습니다.',
    'overview.lead.visitors': { other: '방문자 {count}명이' },
    'overview.lead.sites': { other: '서비스 {count}곳' },
    'stat.visitorsNow': '현재 방문자',
    'stat.dataToday': '오늘 데이터',
    'stat.requestsToday': '오늘 요청',
    'stat.pendingInvites': '대기 중인 초대',
    'stat.latestLogin': '최근 로그인',
    'stat.notAvailable': '사용할 수 없음',
    'stat.noneYet': '아직 없음',

    // ---- the network map ----
    'map.title': '네트워크 지도',
    'map.empty':
        '지금은 허용된 방문자가 없습니다. 누군가 로그인하면 접근할 수 있는 각 서비스와 선으로 이어져 여기에 그려집니다.',
    'map.head.through': '{product} 경유 허용 · 현재 {total}',
    'map.head.via': '{product} 경유',
    'map.noVisitors': '방문자 없음',
    'map.visitors': { other: '방문자 {count}명' },
    'map.idle': '유휴',
    'map.idleFor': '유휴 {time}',
    'map.ending': '곧 종료',
    'map.left': '{time} 남음',
    'map.seen': '마지막 접속 {when}',
    'map.state.ending': '곧 종료',
    'map.state.idle': '유휴',
    'map.state.active': '활성',
    'map.group.idle': { other: '유휴 {count}명' },
    'map.group.more': { other: '외 {count}명' },
    'map.group.show': '표시',
    'map.group.seeSites': '서비스 보기',
    'map.group.idleVisitors': { other: '유휴 방문자 {count}명' },
    'map.group.moreVisitors': { other: '그 외 방문자 {count}명' },
    'map.group.idleTitle': { other: '유휴 방문자 {count}명: 지도에 표시' },
    'map.group.moreTitle': { other: '그 외 방문자 {count}명, 각 서비스 페이지에 나열됨' },
    'map.group.notDrawn': '지도에 없음',
    'map.group.selectHint': '선택하면 지도에 표시합니다.',
    'map.group.fullHint': '지도가 가득 찼습니다. 해당 서비스 페이지에 나열되어 있습니다.',
    'map.siteTitle': '서비스 {name}, {line}',
    'map.visitorTitle': '{label}, {ip}, 허용된 서비스: {sites}, {line}',
    'map.card.lately': '최근',
    'map.card.down': '다운로드',
    'map.card.up': '업로드',
    'map.card.seenFrom': '기기',
    'map.card.toVisitors': '방문자에게',
    'map.card.fromVisitors': '방문자로부터',
    'map.card.quiet': '조용함',
    'map.card.nobody': '지금 이 서비스에 허용된 방문자가 없습니다.',
    'map.card.andMore': { other: '외 {count}명' },
    'device.tv': 'TV',
    'device.phone': '휴대폰',
    'device.tablet': '태블릿',
    'device.computer': '컴퓨터',
    'device.app': '앱',
    'map.legend': '선 하나는 한 서비스에 허용된 방문자 한 명입니다.',
    'map.legend.traffic':
        '선이 굵을수록 데이터가 많이 흐르고, 점은 데이터가 주로 흐르는 방향으로 움직이며, 점선은 유휴 상태입니다.',
    'map.legend.fold': '{a}유휴 방문자 접기{/a}.',
    'map.legend.hiddenSites': {
        other: '서비스 {count}곳이 더 있지만 지도에 들어가지 못했습니다. 모두 서비스 페이지에 있습니다.',
    },
    'map.words.title': '서비스와 각 서비스에 허용된 방문자',
    'map.words.visitor': '{who}, {ip}, {left} 남음, 마지막 접속 {seen}',

    // ---- sites ----
    'sites.empty': '아직 사용된 서비스가 없습니다.',
    'crumbs.label': '이동 경로',
    'site.rulesPerRequest': '이 서비스의 정책은 요청마다 함께 전달되므로 규칙이 여기에 표시되지 않습니다.',
    'site.rules': '허용은 최대 {fixed} 동안 유지되며, {idle} 동안 요청이 없으면 종료됩니다. {keys}.',
    'site.rules.keys': { other: '키 {count}개' },
    'site.activity24h': '활동, 최근 24시간',
    'site.chartsNote': '차트는 메모리에 보관되며 {product} 재시작 시 처음부터 다시 시작합니다.',
    'site.visitors': '방문자',
    'site.nobody': '지금은 허용된 방문자가 없습니다.',
    'site.you': '나',
    'site.kick': '강제 퇴장',
    'site.kickIp': '{ip} 강제 퇴장',
    'site.kickEveryone': '모두 강제 퇴장',
    'site.confirmKick': '{ip} 주소를 강제 퇴장시킬까요? 다시 로그인해야 합니다.',
    'site.confirmKickAll': '이 서비스 전체를 비울까요? 모두 다시 로그인해야 합니다.',
    'site.keyExpired': '키 만료됨',
    'site.keyEndsIn': '키 만료까지 {time}',
    'site.notSinceStart': '시작 이후 없음',
    'bykey.title': '키별',
    'bykey.basisBoth':
        '{product} 시작 이후, 데이터 기준. 키마다 위쪽 막대({down}다운로드)는 방문자에게 보낸 양이고, 아래쪽 옅은 막대({up}업로드)는 방문자가 보낸 양입니다. 둘 다 같은 눈금입니다.',
    'bykey.basisData': '{product} 시작 이후, 보낸 데이터 기준.',
    'bykey.basisRequests': '{product} 시작 이후, 허용된 요청 기준.',
    'bykey.empty': '아직 집계된 것이 없습니다.',
    'bykey.unattributed': '(키 미상)',
    'notFound.title': '찾을 수 없음',
    'notFound.site': '그런 서비스가 없습니다.',
    'notFound.visitor': '그 주소는 더 이상 목록에 없습니다. 강제 퇴장되었거나 접근이 종료되었습니다.',
    'notFound.backSites': '서비스 목록으로',
    'notFound.backSite': '서비스로 돌아가기',

    // ---- one visitor ----
    'visitor.title': '방문자 {ip}',
    'visitor.details': '세부 정보',
    'visitor.copyIp': 'IP 복사',
    'visitor.letInBy': '허용 방법',
    'visitor.viaInvite': '초대, {b}{label}{/b}',
    'visitor.viaKeyHint': '키({hint})',
    'visitor.viaKey': '키 {b}{label}{/b}',
    'visitor.signedInAgo': '{when}({time} 전)',
    'visitor.accessEnds': '접근 종료',
    'visitor.accessEndsIn': '{when}, {time} 후',
    'visitor.idleNone': '없음: 위의 시간으로만 종료됨',
    'visitor.idleEnds': '요청이 없으면 {time} 후 종료',
    'visitor.itsKey': '사용한 키',
    'visitor.events': '최근 이벤트',
    'visitor.noEvents': '이 주소에 대해 기록된 것이 없습니다.',
    'visitor.eventsNote': '이벤트는 메모리에만 보관됩니다. 오래된 것부터 삭제되며 {product} 재시작 시 모두 사라집니다.',

    // ---- the activity feed ----
    'activity.note': {
        other: '최근 보안 이벤트 {count}건, 최신순: 로그인, 로그아웃, 강제 퇴장, 초대, 잘못된 키, 관리자 로그인 실패. 메모리에만 보관됩니다. 목록은 최대 500건이며 {product} 재시작 시 비워집니다.',
    },
    'activity.empty': '{product} 시작 이후 아무 일도 없었습니다.',
    'severity.info': '정보',
    'severity.notice': '주의',
    'severity.warning': '경고',
    'severity.alert': '경보',
    'event.login': '{b}{label}{/b}: {ip}에서 {site}에 로그인했습니다',
    'event.aKey': '키',
    'event.logout': '{label}: {site}에서 로그아웃했습니다',
    'event.aVisitor': '방문자',
    'event.kick': '{ip}: 관리 페이지를 통해 {site}에서 강제 퇴장되었습니다',
    'event.anAddress': '어떤 주소',
    'event.kickAll': '관리 페이지를 통해 {site}의 모든 방문자가 강제 퇴장되었습니다',
    'event.inviteCreated': '{site}에 초대가 생성되었습니다: {b}{label}{/b}',
    'event.inviteRedeemed': '{site}의 초대가 {ip}에서 열렸습니다: {b}{label}{/b}',
    'event.inviteReuse': '{site}의 초대가 다른 네트워크({ip})에서 열려 거부되었습니다: {b}{label}{/b}',
    'event.inviteRevoked': '{site}의 초대가 폐기되었습니다: {b}{label}{/b}',
    'event.inviteRelinked': '{site}의 초대 {b}{label}{/b}에 새 링크가 발급되었습니다',
    'event.failedAttempt': '{ip}에서 {site}에 잘못된 키 또는 코드를 시도했습니다',
    'event.adminLoginFailed': '{ip}에서 잘못된 관리자 비밀번호를 시도했습니다',
    'event.lockout': '{ip}: {site}에서 잘못된 시도가 너무 많아 한동안 로그인이 잠겼습니다',
    'event.adminLockout': '{ip}에서 잘못된 관리자 비밀번호가 너무 많았습니다: 이후 잘못된 비밀번호에는 늦게 응답합니다',
    'event.testAlertOk': '테스트 알림을 {host}에 보냄: 성공',
    'event.testAlertFailed': '테스트 알림을 {host}에 보냄: 실패',
    'event.times': { other: '({count}회)' },

    // ---- keys ----
    'keys.note':
        '키는 레이블로만 표시되며 전체가 표시되는 일은 없습니다. 합계는 {product} 시작 이후의 집계입니다. 레이블이 없는 키는 첫 글자와 마지막 글자와 함께 "키 #N"으로 표시됩니다.',
    'keys.empty': '알려진 키가 없습니다. 정책을 설정 파일(CONFIG_FILE)에서 가져오고 서비스에 키가 있을 때 나열됩니다.',
    'keys.neverExpires': '만료 없음',
    'keys.expired': '만료됨',
    'keys.expiresSoon': '곧 만료',
    'keys.valid': '유효',
    'keys.since': '{when}부터',
    'keys.until': '{when}까지',

    // ---- invites ----
    'invites.unavailable': '초대를 사용할 수 없습니다. 정책이 설정 파일(CONFIG_FILE)에 있어야 합니다.',
    'invites.memoryOnly':
        '초대는 메모리에만 보관되며 {product} 재시작 시 사라집니다. 유지하려면 STATE_FILE을 설정하세요.',
    'invites.noKeys': '이 서비스에는 키가 없어 누구나 허용되므로 초대가 필요 없습니다.',
    'invites.placeholder': '누구를 위한 초대인가요?',
    'invites.linkWorksFor': '링크 유효 기간',
    'invites.accessLasts': '접근 유지 기간',
    'invites.create': '초대 만들기',
    'invites.new.title': '서비스 "{site}"의 초대 만들기',
    'invites.hint': '초대를 만들면 링크와 QR 코드가 한 번만 표시됩니다.',
    'invites.hintPublicUrl':
        '전체 링크와 QR 코드를 받으려면 설정 파일에서 이 서비스의 {c}publicUrl{/c} 값을 설정하세요.',
    'invites.hours': { other: '{count}시간' },
    'invites.days': { other: '{count}일' },
    'invites.newLink': '새 링크',
    'invites.newLink.title': '초대 "{label}"의 새 링크',
    'invites.newLink.warning':
        '새 링크를 만들면 기존 링크가 대체됩니다. 이미 공유한 링크와 QR 코드는 더 이상 작동하지 않습니다.',
    'invites.newLink.facts':
        '서비스 "{site}"의 "{label}"용입니다. 새 링크도 기존과 같이 {until}까지 처음 열 수 있습니다. 접근 유지 기간: {duration}, 유휴 제한 시간: {idle}.',
    'invites.newLink.confirm': '새 링크 만들기',
    'invites.relinked.title': '새 링크를 만들었습니다',
    'invites.error.notPending':
        '새 링크는 아직 대기 중인 초대에만 만들 수 있습니다(열리지 않았고, 만료되거나 취소되지 않은 초대).',
    'invites.minutes': { other: '{count}분' },
    'invites.custom': '직접 입력…',
    'invites.customHint': "'직접 입력'을 선택한 경우에 사용됩니다",
    'invites.customAmount': '{field}: 직접 입력한 기간',
    'invites.customUnit': '{field}: 단위',
    'invites.unit.minutes': '분',
    'invites.unit.hours': '시간',
    'invites.unit.days': '일',
    'invites.error.customWhole': '{field}: 직접 입력하는 기간은 소수 없이 정수로 입력하세요.',
    'invites.error.customRange': '{field}: 직접 입력하는 기간은 {min} 이상 {max} 이하여야 합니다.',
    'invites.error.idleLonger': '유휴 제한 시간({idle})은 접근 유지 기간({access})보다 길 수 없습니다.',
    'invites.idleDefault': '서비스 기본값',
    'invites.idleNone': '없음(접근 유지 기간으로만 종료됨)',
    'invites.none': '초대가 없습니다.',
    'invites.badge.pending': '대기 중',
    'invites.badge.active': '사용 중',
    'invites.badge.ended': '종료됨',
    'invites.badge.revoked': '폐기됨',
    'invites.badge.expired': '만료됨',
    'invites.pendingUntil': '{time}까지 대기',
    'invites.redeemedActive': '{at}에 {ip}에서 사용, 접근 종료 {ends}',
    'invites.redeemedEnded': '{at}에 {ip}에서 사용, 접근이 일찍 종료됨(유휴 또는 제거)',
    'invites.revokedAt': '{time}에 폐기됨',
    'invites.expiredUnused': '{time}에 만료됨, 사용된 적 없음',
    'invites.redeemedExpired': '{at}에 {ip}에서 사용, {ends}에 만료됨',
    'invites.revoke': '폐기',
    'invites.revokeTitle': '이 링크가 더 이상 작동하지 않게 합니다',
    'invites.confirmRevoke': '이 초대를 폐기할까요? 링크가 더 이상 작동하지 않으며, 사용된 경우 해당 IP도 제거됩니다.',
    'invites.back': '초대 목록으로',
    'invites.error.method': '{method} 메서드로 온 초대 요청입니다.',
    'invites.error.unavailable': '초대는 정책이 설정 파일(CONFIG_FILE)에 있어야 하며 여기서는 사용할 수 없습니다.',
    'invites.error.body': '요청 본문이 없거나 너무 큽니다.',
    'invites.error.token': '초대 요청의 토큰이 없거나 잘못되었습니다.',
    'invites.error.noKeys': '초대는 키가 있는 서비스에만 만들 수 있습니다.',
    'invites.error.labelRequired': '레이블은 필수입니다.',
    'invites.error.labelLong': '레이블이 {max}자를 넘습니다.',
    'invites.error.labelControl': '레이블에 제어 문자 또는 보이지 않는 문자가 있습니다.',
    'invites.error.times': '제시된 시간 중 하나를 선택하세요.',
    'invites.error.limit':
        '서비스 "{site}"에는 유효한 초대(대기 중 또는 사용 중)가 이미 한도인 {max}개 있습니다. 먼저 하나를 폐기하세요.',
    'invites.error.noSuch': '그런 초대가 없습니다.',
    'invites.error.notLive': '그 초대는 더 이상 유효하지 않아 폐기할 것이 없습니다.',
    'invites.created.title': '초대 생성됨',
    'invites.created.body':
        '서비스 "{site}"의 "{label}"용입니다. 링크는 {until}까지 처음 열 수 있습니다. 한 번 열면 그 네트워크에서만 {duration} 동안 작동합니다.',
    'invites.created.once':
        '{b}이 링크는 한 번만 표시됩니다.{/b} {product}에는 토큰이 저장되지 않으므로 다시 표시할 수 없습니다.',
    'invites.created.qrLabel': '초대 링크의 QR 코드',
    'invites.created.qrCaption':
        '손님의 기기로 스캔하면 그 기기에서 링크가 열립니다. 링크를 처음 연 네트워크가 접근 권한을 얻습니다.',
    'invites.created.qrRefused':
        'QR 코드가 표시되지 않습니다. 링크가 {product}에서 QR 코드 하나에 담을 수 있는 {max}바이트보다 깁니다. 대신 링크를 복사하세요.',
    'invites.created.noPublicUrl':
        '이 서비스에는 {c}publicUrl{/c} 설정이 없어 QR 코드 없이 링크의 끝부분만 표시됩니다. 서비스 주소 뒤에 붙이세요. 예: {c}https://your.domain{/c} 뒤에 위의 텍스트.',

    // ---- the Setup page, and what a site's page says of it ----
    'setup.title': '프록시 설정',
    'setup.pointer': '이 서비스의 프록시에 붙여 넣을 텍스트와 "설정 확인" 버튼은 {a}설정 페이지{/a}에 있습니다.',
    'setup.intro':
        '서비스마다 리버스 프록시에 붙여 넣을 텍스트와, 프록시가 올바르게 연결되었는지 확인하는 "설정 확인" 버튼이 있습니다. 스니펫에는 키, 코드, 비밀번호가 들어 있지 않습니다. 서비스 이름, {product}의 주소, 포트, 제한 시간만 들어 있습니다.',
    'setup.once.title': '필수 전역 트래픽 설정',
    'setup.global.off':
        '트래픽 집계가 꺼져 있습니다({c}TRAFFIC_SYSLOG_PORT{/c}가 설정되지 않음). 따라서 프록시에 전역 설정은 필요 없고, 아래 각 서비스의 텍스트만 있으면 됩니다.',
    'setup.global.lead':
        '트래픽 집계에는 프록시 호스트마다가 아니라 Nginx Proxy Manager 전체에 한 줄이 필요합니다. 이 줄이 없으면 형식 이름을 알 수 없어 아래의 프록시 호스트가 거부됩니다.',
    'setup.global.step.file': '이 줄을 {file} 파일에 넣으세요({c}/data{/c} 볼륨 안에 있으며, 없으면 만드세요):',
    'setup.global.step.restart': 'Nginx Proxy Manager를 재시작하세요.',
    'setup.global.working': '트래픽 메시지가 도착하고 있습니다. {product} 시작 이후 수락된 수: {accepted}',
    'setup.global.notSeen': '아직 확인되지 않음',
    'setup.global.notSeenDetail':
        '{product} 시작 이후 도착한 트래픽 메시지가 없습니다. 아래 줄이 들어가 있고 Nginx Proxy Manager를 재시작했는지, 각 프록시 호스트에 이 페이지의 텍스트가 들어 있는지, 프록시에서 UDP로 {address}에 닿을 수 있는지 확인하세요. 그런 다음 프록시를 통해 서비스를 여세요.',
    'setup.global.ignored':
        '도착했지만 무시된 메시지: {ignored}. 보낸 쪽이 허용되지 않았거나 nginx의 로그 줄이 아닙니다. {a}상태 페이지의 트래픽 집계{/a}를 참고하세요.',
    'setup.once.nginx':
        '일반 nginx는 같은 줄이 {c}http{/c} 블록에 필요합니다. 아래 각 서비스의 "일반 nginx" 텍스트에 포함되어 있습니다.',
    'setup.never': '없음',
    'setup.sinceStart': '{product} 시작 이후',
    'setup.lookedRight': '정상',
    'setup.lookedWrong': '문제 있음',
    'setup.state.proxyOk': '프록시 요청 있음',
    'setup.state.proxyNever': '프록시 요청 없음',
    'setup.state.proxyWrong': '프록시 요청에 문제 있음',
    'setup.state.traffic': '트래픽 수신 중',
    'setup.state.noTraffic': '아직 트래픽 없음',
    'setup.check': '설정 확인',
    'setup.checkAgain': '다시 확인',
    'setup.checkFor': '서비스 {site} 설정 확인',
    'setup.checkAgainFor': '서비스 {site} 다시 확인',
    'setup.checkNote':
        '리버스 프록시가 이 서비스에 대해 {product}에 물어보고 필요한 정보를 보내는지 확인합니다. {minutes}분 동안 한 번만 작동하는 링크를 만듭니다. 이 링크를 열어도 아무도 허용되지 않습니다.',
    'setup.started': '{time}에 확인을 시작했습니다.',
    'setup.open':
        '이 링크를 {b}Wi-Fi를 끄고 모바일 데이터를 쓰는 휴대폰{/b}에서 여세요. 요청이 집 네트워크 밖에서 오도록 하기 위해서입니다:',
    'setup.noPublicUrl':
        '이 서비스에는 {c}publicUrl{/c} 설정이 없어 링크의 끝부분만 표시됩니다. 그 앞에 서비스 주소를 붙이세요. 예: {c}https://your.domain{/c} 뒤에 위의 텍스트.',
    'setup.expect':
        '휴대폰에는 대개 오류 페이지("403 Forbidden")가 표시됩니다. 정상입니다. 이 링크는 아무도 허용하지 않으며, 프록시가 보내는 내용을 {product}에서 확인하는 용도일 뿐입니다. 한 번만 기록되고 {time}까지 작동하며 메모리에만 보관됩니다. 그런 다음 이 페이지 위쪽의 "새로 고침"을 누르세요(또는 "실시간"을 켜세요).',
    'setup.badge.pass': '정상',
    'setup.badge.warn': '경고',
    'setup.badge.fail': '문제',
    'setup.badge.info': '참고',
    'setup.badge.wait': '기다리는 중',
    'setup.verdict.pass': '모든 확인을 통과했습니다. 프록시가 이 서비스에 필요한 정보를 {product}에 보내고 있습니다.',
    'setup.verdict.warn': {
        other: '프록시가 {product}에 도달하지만 경고가 {count}건 있습니다. 아래를 보세요.',
    },
    'setup.verdict.fail': { other: '문제 {count}건이 발견되었습니다.' },
    'setup.verdict.alsoWarn': { other: '경고도 {count}건 있습니다.' },
    'setup.verdict.below': '무엇을 바꿔야 하는지는 아래에 각각 나와 있습니다.',
    'setup.paste': '프록시에 붙여 넣을 내용',
    'setup.upstreamExplicit': '이 스니펫에 쓰인 {product}의 주소 {address}의 출처는 {c}PROXY_UPSTREAM{/c}입니다.',
    'setup.upstream.lead':
        '이 스니펫은 {address} 주소로 {product}에 접속합니다. 프록시가 어떤 경로로 접속하는지 {product}에서는 알 수 없으므로 다음을 확인하세요:',
    'setup.upstream.host':
        '{host} 부분은 프록시와 공유하는 Docker 네트워크에서 {product} 컨테이너의 이름입니다(예시 compose 파일에서는 {hostname}).',
    'setup.upstream.port': '{port} 부분은 {c}PORT{/c} 값입니다.',
    'setup.upstream.change':
        '프록시가 다른 이름이나 주소로 접속한다면 붙여 넣는 텍스트에서 바꾸거나 {c}PROXY_UPSTREAM{/c}을 설정하세요(예: {example}). 그러면 이 스니펫에 반영됩니다.',
    'setup.headerMode':
        '이 {product} 인스턴스는 정책을 요청 헤더에서 가져오므로, 프록시의 같은 {c}location = /__auth{/c} 블록 안에 {c}proxy_set_header x-nipw-...{/c} 줄도 필요합니다. 그 줄에는 키가 들어 있으므로 여기에 표시되지 않습니다.',
    'setup.npm.intro':
        '프록시 호스트를 편집하고 {b}Advanced{/b} 탭을 열어 "Custom Nginx Configuration"에 다음을 붙여 넣으세요:',
    'setup.npm.alsoOnce': 'Nginx Proxy Manager 전체에 한 번 넣는 줄도 필요합니다({a}이 페이지 위쪽{/a} 참고).',
    'setup.nginx.summary': '일반 nginx',
    'setup.nginx.intro':
        'Nginx Proxy Manager 없이 쓰는 nginx용입니다. {c}auth_request{/c} 모듈이 필요합니다({c}nginx -V{/c}로 확인). 각 부분이 어느 블록에 들어가는지는 주석에 나와 있습니다.',
    'setup.caddy.summary': 'Caddy(테스트되지 않음)',
    'setup.caddy.intro': '원래 프로젝트의 예시를 바탕으로 한 것이며, 이 버전에서는 아직 테스트되지 않았습니다.',
    'setup.caddy.traffic': '트래픽 집계는 nginx의 액세스 로그만 읽으므로 여기서는 설정할 것이 없습니다.',
    'setup.tooMany':
        '이미 한도인 {max}건의 확인이 기다리는 중입니다. 하나가 끝나기를 기다렸다가({minutes}분 뒤 종료됨) 다시 시도하세요.',

    // ---- what the setup checker found ----
    'probe.reached.title': '요청이 {product}에 도달했습니다',
    'probe.reached.detail': '{time}, 클라이언트: {browser}.',
    'probe.browser.on': '{system}의 {browser}',
    'probe.browser.unknown': '알 수 없음(User-Agent 없음)',
    'probe.browser.other': '다른 클라이언트',
    'probe.waiting.title': '링크가 열리기를 기다리는 중',
    'probe.waiting.detail': '아직 아무것도 도착하지 않았습니다. 링크는 {time}까지 작동합니다.',
    'probe.expired.title': '링크가 포함된 요청이 {product}에 도달하지 않았습니다',
    'probe.expired.detail':
        '링크가 제시간에 열리지 않았거나 프록시가 {product}에 물어보지 않았습니다. 스니펫이 이 서비스를 제공하는 프록시 호스트에 저장되어 있는지, 그 호스트가 켜져 있는지, proxy_pass 뒤의 주소로 프록시가 {product}에 도달할 수 있는지 확인하세요(도달할 수 없으면 프록시의 오류 로그에 "host not found" 또는 "connect() failed"가 남습니다). 그런 다음 확인을 다시 실행하세요.',
    'probe.uri.ok.title': 'X-Original-URI 도착함',
    'probe.uri.ok.detail': '방문자가 요청한 주소가 {product}에 전달되었습니다. 키는 그 주소에서 찾습니다.',
    'probe.uri.missing.title': 'X-Original-URI 없음',
    'probe.uri.missing.detail': '이 서비스에 대한 요청이 {time}에 X-Original-URI 없이 {product}에 도달했습니다.',
    'probe.uri.fix':
        '"location = /__auth" 블록 안에 "proxy_set_header X-Original-URI $request_uri;"를 추가하세요. 이 줄이 없으면 방문자가 요청한 주소가 {product}에 전달되지 않아 이 링크도 키도 볼 수 없습니다.',
    'probe.other.title': '프록시가 이 서비스에 대해 {product}에 물어보고 있습니다',
    'probe.other.detail': {
        other: '확인을 시작한 뒤 이 서비스에 대한 요청 {count}건이 {product}에 도달했지만 링크가 포함된 것은 없습니다. 링크를 열었다면 X-Original-URI가 전체 주소를 전달하지 않는 것입니다. $request_uri여야 합니다($uri는 "?" 뒤를 모두 빼 버립니다).',
    },
    'probe.site.ok.title': '프록시가 이 서비스에 대해 물어보았습니다',
    'probe.site.other.title': '프록시가 다른 서비스에 대해 물어보았습니다',
    'probe.site.other.impossible':
        '요청이 {product}에 {asked} 형태로 도달했습니다. 서비스 이름이 될 수 없는 값이지만(영문자와 숫자만 가능) 여기는 {site} 서비스입니다.',
    'probe.site.other.known':
        '요청이 {product}에 {asked} 형태로 도달했습니다. 이것은 {other} 서비스이지만 여기는 {site} 서비스입니다.',
    'probe.site.other.unknown':
        '요청이 {product}에 {asked} 형태로 도달했습니다. {product}에 등록되지 않은 서비스이지만 여기는 {site} 서비스입니다.',
    'probe.site.other.fix':
        'proxy_pass 줄의 끝을 다음과 같이 바꾸세요: {fix}. 지금 상태로는 이 프록시 호스트가 다른 서비스의 키와 화이트리스트를 함께 쓰거나 거부됩니다.',
    'probe.forwarded.missing.title': 'X-Forwarded-For 없음',
    'probe.forwarded.missing.detail':
        '프록시가 방문자가 누구인지 알려 주지 않아 {product}에서 모든 요청이 거부됩니다. "location = /__auth" 블록 안에 "proxy_set_header X-Forwarded-For $realip_remote_addr;"를 추가하세요.',
    'probe.forwarded.many.title': { other: 'X-Forwarded-For에 주소가 {count}개 있었습니다' },
    'probe.forwarded.many.detail':
        '값: "{shown}". {product}에는 주소가 정확히 하나만 필요하며 목록은 거부됩니다. "proxy_set_header X-Forwarded-For $realip_remote_addr;"를 사용하세요. $proxy_add_x_forwarded_for는 방문자가 보낸 값에 덧붙이므로 쓰면 안 됩니다.',
    'probe.forwarded.invalid.title': 'X-Forwarded-For가 IP 주소가 아니었습니다',
    'probe.forwarded.invalid.detail':
        '값: "{shown}". "proxy_set_header X-Forwarded-For $realip_remote_addr;"를 사용하세요.',
    'probe.forwarded.one.title': 'X-Forwarded-For는 유효한 주소 하나였습니다',
    'probe.address.proxy.title': '주소가 방문자가 아니라 프록시 자신이었습니다',
    'probe.address.proxy.detail':
        'X-Forwarded-For 값({ip})이 프록시 자신의 주소였습니다. "proxy_set_header X-Forwarded-For $realip_remote_addr;"를 사용하세요. 이미 그렇게 되어 있다면 프록시가 실행되는 기기에서 링크를 연 것입니다. 모바일 데이터를 쓰는 휴대폰에서 여세요.',
    'probe.address.private.title': '주소가 사설 주소였습니다',
    'probe.address.private.detail':
        'X-Forwarded-For 값({ip})이 인터넷상의 주소가 아닙니다. 집 네트워크에서 링크를 열었다면 모바일 데이터를 쓰는 휴대폰(Wi-Fi 끔)에서 확인을 다시 실행하세요. 밖에서 열었다면 프록시 앞의 무언가(주소를 바꿔 쓰는 공유기, Docker의 포트 포워딩, 다른 프록시 또는 CDN)가 방문자를 가리고 있습니다. 모든 방문자가 이 주소 하나를 함께 쓰게 되어 한 번의 로그인으로 모두가 허용됩니다. 먼저 프록시가 실제 주소를 볼 수 있게 하세요(nginx: real_ip 모듈).',
    'probe.address.public.title': '주소가 공인 주소였습니다',
    'probe.address.public.detail': '{ip}. 집 주소가 아니라 휴대폰의 주소여야 합니다.',
    'probe.address.countryUnknown': '국가 알 수 없음',
    'probe.realip.title': 'real_ip가 방문자 주소를 바꾸고 있습니다',
    'probe.realip.detail':
        '연결은 {peer}에서 왔지만 nginx의 real_ip 설정이 이를 요청 헤더에서 가져온 {claimed}(으)로 바꿉니다. {product}은(는) 연결의 주소로 허용하므로, 누구도 그 헤더로 자기 주소를 고를 수 없습니다. 프록시가 CDN 뒤에 있다면 모든 방문자가 CDN에서 와서 그 주소를 함께 씁니다. 프록시 설정 문서의 "Behind a CDN"에 설명된 대로 그 CDN에만 real_ip를 설정하세요. 그렇지 않다면 바꿀 것은 없습니다.',
    'probe.headers.needed.title': '정책 헤더 도착함',
    'probe.headers.needed.detail': {
        other: '이 모드에 필요한 대로 x-nipw-* 헤더 {count}개가 요청과 함께 왔습니다. 프록시가 설정했는지 방문자가 설정했는지는 {product}에서 알 수 없습니다.',
    },
    'probe.headers.missing.title': '정책 헤더가 도착하지 않음',
    'probe.headers.missing.detail':
        '여기서는 정책을 x-nipw-* 헤더에서 가져오는데 요청에 하나도 없어 {product}에서 거부됩니다. "location = /__auth" 블록 안에 해당 proxy_set_header 줄을 추가하세요.',
    'probe.headers.none.title': 'x-nipw-* 헤더가 도착하지 않음',
    'probe.headers.none.detail': '정책을 설정 파일에서 가져오므로 필요하지 않습니다.',
    'probe.headers.extra.title': 'x-nipw-* 헤더 도착함',
    'probe.headers.extra.detail': {
        other: 'x-nipw-* 헤더 {count}개가 요청과 함께 왔습니다. 정책을 설정 파일에서 가져오므로 아무 영향이 없으며 프록시에서 제거해도 됩니다. 프록시가 설정하지 않았다면 방문자가 보낸 것을 프록시가 그대로 전달한 것입니다. 여기서는 해가 없지만, LEGACY_HEADERS를 쓰는 경우에는 방문자가 자기 정책을 직접 쓸 수 있게 됩니다.',
    },
    'probe.answer.title': '{product}의 응답: {status}',
    'probe.answer.allowed':
        '주소가 이미 허용되어 있었으므로(또는 서비스가 키 없이 허용하므로) 휴대폰에 서비스가 표시되었습니다. 확인 자체는 아무도 허용하지 않습니다.',
    'probe.answer.refused':
        '휴대폰에 오류 페이지가 표시되었으며, 이것이 정상입니다. 확인은 아무도 허용하지 않으며 키가 없는 방문자는 거부됩니다.',
    'problem.noForwarded': 'X-Forwarded-For 없음',
    'problem.proxyOwn': 'X-Forwarded-For가 프록시 자신의 주소였음',
    'problem.noUri': 'X-Original-URI 없음',

    // ---- status ----
    'status.intro':
        '이 인스턴스가 어떻게 설정되어 있는지, 각 부분이 작동하는지 보여 줍니다. 이 페이지에 비밀 정보는 없습니다. 키, 일회용 코드 시크릿, 비밀번호, 토큰, 알림 주소의 비공개 부분은 표시되지 않습니다.',
    'status.version': '버전',
    'status.commit': '빌드 커밋',
    'status.commitUnknown': '(설정되지 않음: {product} 소스에서 실행 중이거나 {variable} 없이 이미지가 빌드됨)',
    'status.started': '시작',
    'status.up': '(가동 {time})',
    'status.checklist': '보안 점검 목록',
    'status.badge.ok': '정상',
    'status.badge.warn': '확인 필요',
    'status.badge.info': '참고',
    'status.geoip': 'GeoIP 데이터베이스',
    'status.policy': '정책',
    'status.policy.source': '정책 출처: {source}',
    'status.policy.file': '설정 파일 {path}',
    'status.policy.secret': '비밀 접두사가 붙은 요청 헤더(HEADER_SECRET)',
    'status.policy.legacy': '접두사 없는 {c}x-nipw-*{/c} 요청 헤더(LEGACY_HEADERS)',
    'status.policy.legacyWarning':
        'LEGACY_HEADERS가 켜져 있습니다. 프록시가 모두 지우지 않으면 방문자가 x-nipw-* 헤더를 직접 보낼 수 있습니다. CONFIG_FILE 또는 HEADER_SECRET으로 옮기세요.',
    'status.policy.perRequest':
        '각 서비스의 정책은 요청마다 함께 전달되므로 서비스와 규칙을 여기에 나열할 수 없습니다.',
    'status.policy.secretsNote': '키와 일회용 코드 시크릿은 여기를 포함해 어디에도 표시되지 않습니다.',
    'status.site.totp': '일회용 코드',
    'status.site.countries': '국가',
    'status.site.alwaysLetIn': '항상 허용',
    'status.site.endsAfterIdle': '유휴 시 종료',
    'status.site.liveInvites': '유효한 초대',
    'status.countries.any': '모두',
    'status.countries.allowed': '허용: {list}',
    'status.countries.denied': '거부: {list}',
    'status.keys.noneNote': '(다른 규칙을 통과하면 누구나 허용됩니다)',
    'status.keys.line': '{keys}: {details}',
    'status.keys.count': { other: '키 {count}개' },
    'status.keys.labelled': { other: '레이블 있음 {count}개' },
    'status.keys.unlabelled': { other: '레이블 없음 {count}개' },
    'status.keys.expiringSoon': { other: '7일 안에 만료 {count}개' },
    'status.keys.expired': { other: '만료됨 {count}개' },
    'status.state': '상태 파일',
    'status.state.off':
        '꺼짐: 화이트리스트와 초대는 메모리에만 보관되며 {product} 재시작 시 사라집니다(STATE_FILE이 설정되지 않음).',
    'status.state.path': '경로',
    'status.state.lastWrite': '마지막으로 성공한 쓰기',
    'status.state.size': '크기',
    'status.state.entries': '화이트리스트 항목',
    'status.state.failing': '최근 쓰기에 실패했습니다. {product}에서 1초마다 다시 시도합니다. 이유는 로그에 있습니다.',
    'site.chartsNote.kept': '차트는 상태 파일에 보관되며 재시작 후에도 유지됩니다.',
    'visitor.eventsNote.kept': '이벤트는 상태 파일에 90일 동안 보관됩니다.',
    'activity.note.kept':
        '보안 이벤트를 최신순으로 표시합니다. 최대 500개까지 표시되며 상태 파일에는 90일 동안 보관됩니다.',
    'activity.empty.kept': '아직 아무 일도 없었습니다.',
    'keys.note.kept':
        '키는 레이블로만 표시되며 전체가 표시되는 일은 없습니다. 합계는 트래픽 기록이 시작된 이후의 집계입니다. 레이블이 없는 키는 첫 글자와 마지막 글자와 함께 "키 #N"으로 표시됩니다.',
    'event.trafficReset': '관리 페이지를 통해 트래픽 기록과 합계가 삭제되었습니다',
    'status.state.memory': '메모리',
    'status.state.schema': '스키마 버전',
    'status.state.lastFlush': '마지막 트래픽 저장',
    'status.state.rows': '테이블별 행 수',
    'status.state.oldest': '가장 오래된 트래픽 데이터',
    'status.state.preferences': '기억된 설정',
    'status.state.preferences.browser': '브라우저마다 저장됩니다(STATE_FILE이 설정되지 않음)',
    'status.state.preferences.unset': '선택 안 함',
    'status.state.preferences.follows': '선택 안 함(브라우저 설정 따름)',
    'status.state.preferences.theme': '테마: {name}',
    'status.state.preferences.language': '언어: {name}',
    'status.state.preferences.live': '실시간: {state}',
    'status.reset.button': '트래픽 데이터 초기화',
    'status.reset.note': '한 번 더 확인한 뒤 트래픽 기록과 합계를 삭제합니다. 허용된 방문자와 초대는 유지됩니다.',
    'status.reset.title': '트래픽 데이터를 초기화할까요?',
    'status.reset.warning': '모든 트래픽 기록과 합계가 삭제됩니다. 허용된 방문자와 초대는 유지됩니다.',
    'status.reset.confirm': '트래픽 데이터 삭제',
    'status.reset.cancel': '취소',
    'status.reset.done': '트래픽 기록과 합계를 삭제했습니다.',
    'status.alerts': '알림',
    'status.offUnset': '꺼짐({variable} 설정되지 않음).',
    'status.stateLabel': '상태',
    'status.alerts.destination': '대상',
    'status.alerts.secretRest': '(주소의 나머지는 비밀이므로 표시되지 않습니다)',
    'status.alerts.lastDelivery': '최근 전송',
    'status.alerts.lastTest': '최근 테스트',
    'status.alerts.nothing': '아직 보낸 것 없음',
    'status.alerts.delivered': '전송됨',
    'status.alerts.failed': '실패',
    'status.alerts.send': '테스트 알림 보내기',
    'status.alerts.sendTo': '{name} 대상에 테스트 알림 보내기',
    'status.alerts.limited':
        '테스트를 보내지 않았습니다. 최근 {seconds}초 안에 {host}에 이미 보냈습니다. 잠시 기다렸다가 버튼을 다시 누르세요.',
    'status.alerts.testOk': '테스트 알림을 {host}에 보냄: 성공. 지금쯤 도착했을 것입니다.',
    'status.alerts.testFailed': '테스트 알림을 {host}에 보냄: 실패.',
    'status.alerts.note':
        '테스트는 테스트라고 표시된 실제 알림이며 다른 알림과 같은 방식으로 전송됩니다. 이 페이지는 응답을 최대 5초 기다립니다. 테스트는 대상마다 {seconds}초에 한 번까지입니다.',
    'status.traffic': '트래픽 집계',
    'status.traffic.udp': '수신 대기(UDP)',
    'status.traffic.upload': '업로드 집계',
    'status.traffic.uploadOff': '(TRAFFIC_UPLOAD가 설정되지 않음)',
    'status.traffic.accepted': '수락한 패킷',
    'status.traffic.ignored': '무시한 패킷',
    'status.traffic.note':
        '{product} 시작 이후의 집계입니다. 보낸 쪽이 허용되지 않았거나 nginx의 로그 줄이 아닌 패킷은 무시됩니다.',
    'status.admin': '관리 페이지',
    'status.admin.listening': '수신 대기',
    'status.admin.bind': '{host}, 포트 {port}',
    'status.admin.allInterfaces': '모든 인터페이스',
    'status.admin.theme': '기본 테마',
    'status.admin.language': '기본 언어',
    'status.check.password.title': '관리자 비밀번호 길이',
    'status.check.password.ok': '관리자 비밀번호가 {min}자 이상입니다.',
    'status.check.password.short': '관리자 비밀번호가 {min}자보다 짧습니다.',
    'status.check.bind.title': '관리 페이지가 루프백 또는 사설 주소에 있음',
    'status.check.bind.unknown': '관리 페이지가 수신 대기하는 주소를 알 수 없습니다.',
    'status.check.bind.wildcard':
        '관리 페이지가 모든 네트워크 인터페이스(0.0.0.0)의 포트 {port}에서 수신 대기합니다. 이 포트에 닿을 수 있는 사람은 누구나 비밀번호 입력 창을 보게 되며, 프록시가 TLS를 더하지 않으면 비밀번호가 암호화 없이 전송됩니다. 컨테이너 안에서는 흔한 구성이며, 포트를 게시하지 않거나 루프백 또는 사설 주소에만 게시한다면(예: "127.0.0.1:{port}:{port}") 괜찮습니다. 컨테이너 밖에서는 ADMIN_HOST를 127.0.0.1 또는 사설 주소로 설정하세요.',
    'status.check.bind.private': '루프백 또는 사설 주소인 {host}에서 수신 대기합니다.',
    'status.check.bind.public':
        '공인 주소인 {host}에서 수신 대기합니다. 비밀번호 입력 창이 인터넷에 열려 있습니다. ADMIN_HOST를 127.0.0.1 또는 사설 주소로 설정하세요.',
    'status.check.bind.localhost': 'localhost에서 수신 대기합니다.',
    'status.check.bind.name': '"{host}" 이름에서 수신 대기합니다. 사설 주소인지 {product}에서는 알 수 없습니다.',
    'status.check.policy.title': '정책 출처가 레거시 헤더가 아님',
    'status.check.policy.file': '정책을 설정 파일에서 가져오며, 방문자가 영향을 줄 수 없습니다.',
    'status.check.policy.secret': '정책을 비밀 접두사가 붙은 요청 헤더에서 가져오며, 방문자가 추측할 수 없습니다.',
    'status.check.policy.unknown': '정책 출처를 알 수 없습니다.',
    'status.check.state.title': '상태 파일 권한이 0600임',
    'status.check.state.none': '상태 파일을 사용하지 않습니다(STATE_FILE이 설정되지 않음).',
    'status.check.state.unreadable': '상태 파일을 확인할 수 없었습니다.',
    'status.check.state.ok': '방문자 주소가 담긴 이 파일은 {product} 실행 사용자만 읽을 수 있습니다.',
    'status.check.state.wrong':
        '파일 권한: {mode}. 방문자 주소가 담겨 있으므로 {product} 실행 사용자만 읽을 수 있어야 합니다(0600). 다음 쓰기 때 {product}에서 그렇게 설정합니다.',
    'status.check.alerts.title': '알림 대상의 HTTPS',
    'status.check.alerts.off': '알림이 꺼져 있습니다.',
    'status.check.alerts.ok': '모든 알림 대상에 HTTPS로 연결합니다.',
    'status.check.alerts.plain': {
        other: '{hosts}: 암호화되지 않은 http로 연결합니다. {product}에서는 사설 주소와 로컬 이름에만 이를 허용합니다. 방문자 주소와 레이블이 암호화 없이 전송되므로 트래픽이 내 네트워크 안에 머물게 하세요.',
    },
    'status.check.lockout.title': '잘못된 시도 후 잠금',
    'status.check.lockout.detail':
        '한 주소에서 {minutes}분 안에 잘못된 키, 코드 또는 초대 링크를 {limit}번 시도하면 그 {minutes}분의 남은 시간 동안 로그인이 잠깁니다. IPv6에서는 여러 주소가 잠기면 /56 또는 /48 전체가 잠깁니다. 한 서비스에 여러 주소에서 잘못된 시도가 많으면 그 서비스는 몇 초에 한 번씩만 로그인 시도를 받습니다. 잘못된 관리자 비밀번호 {limit}번 뒤에는 이후의 잘못된 비밀번호마다 늦게 응답합니다. 올바른 비밀번호는 항상 통합니다. 이 숫자는 고정입니다.',
    'unsaved.title': '저장되지 않음',
    'unsaved.body':
        '변경은 적용되었지만 상태 파일에 저장하지 못해 {product}를 재시작하면 되돌아갑니다. 이유는 로그에 있습니다. 상태 페이지에 마지막 쓰기 실패가 더 이상 표시되지 않으면 다시 실행하세요.',
    'unsaved.continue': '계속',
    'unsaved.relink':
        '새 링크는 지금 작동하지만 상태 파일에 저장하지 못했습니다. {product}를 재시작하면 이전 링크가 다시 작동하고 이 링크는 작동하지 않습니다. 이유는 로그에 있습니다.',
};
