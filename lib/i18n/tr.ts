import type { Messages } from './en-GB.ts';

// Turkish (tr).
//
// Glossary:
//   service   -> servis
//   visitor   -> ziyaretçi
//   key       -> anahtar
//   invite    -> davet
//   let in / whitelist -> içeri almak (içeride, içeri alınan) / beyaz liste
//   idle      -> boşta
//   lockout   -> kilitleme
//   live      -> Canlı (the switch); a live invite is "geçerli"
//   proxy     -> proxy (reverse proxy: ters proxy; proxy host stays "proxy host")
//   label     -> etiket
//   policy    -> ilke
//   request   -> istek
//   snippet   -> yapılandırma parçası
//   traffic accounting -> trafik sayımı
//   log in    -> giriş yapmak
//   kick      -> çıkarmak
//   revoke    -> iptal etmek
//   pending / in use / ended / expired / revoked -> bekliyor / kullanımda / sona erdi / süresi doldu / iptal edildi
//   admin pages -> yönetim sayfaları
//   Setup     -> Kurulum; config file -> yapılandırma dosyası
//   alert     -> uyarı bildirimi (severity "Alert": Alarm); one-time code -> tek kullanımlık kod
//
// A counted noun stays singular in Turkish, so both plural forms are the same.

const plural = (text: string) => ({ one: text, other: text });

export const tr: Messages = {
    // ---- the frame of every page ----
    'nav.label': 'Ana menü',
    'nav.overview': 'Özet',
    'nav.sites': 'Servisler',
    'nav.keys': 'Anahtarlar',
    'nav.invites': 'Davetler',
    'nav.setup': 'Kurulum',
    'nav.activity': 'Etkinlik',
    'nav.status': 'Durum',
    'frame.skip': 'İçeriğe geç',
    'theme.label': 'Tema',
    'theme.current': 'Tema: {name}',
    'theme.auto': 'Otomatik (cihaza göre)',
    'theme.light': 'Açık',
    'theme.dark': 'Koyu',
    'theme.contrast': 'Yüksek karşıtlık',
    'theme.rain': 'Dijital yağmur',
    'theme.hackerman': 'Hackerman',
    'theme.router': 'Modem, 2004',
    'theme.console': 'Konsol grisi',
    'theme.teletext': 'Teletekst',
    'language.label': 'Dil',
    'language.current': 'Dil: {name}',
    'language.current.auto': 'Dil: Otomatik ({name})',
    'language.auto': 'Otomatik',
    'lock.attention': {
        one: 'Güvenlik denetim listesi: {count} madde ilgi bekliyor',
        other: 'Güvenlik denetim listesi: {count} madde ilgi bekliyor',
    },
    'lock.ok': 'Güvenlik denetim listesi: bilinen bir sorun yok',
    'toolbar.label': 'Yenileme',
    'toolbar.updated': 'Güncellendi: {time}',
    'toolbar.refresh': 'Yenile',
    'toolbar.live': 'Canlı',
    'toolbar.noNew': 'Bu sayfa yüklendiğinden beri yeni bir şey yok',
    'toolbar.new': 'Yeni etkinlik: bu sayfa az önce güncellendi',
    'toolbar.newClick': 'Bu sayfa yüklendiğinden beri yeni etkinlik var: yenilemek için tıklayın',

    // ---- words used in many places ----
    'common.unknown': 'bilinmiyor',
    'common.none': 'yok',
    'common.on': 'açık',
    'common.off': 'kapalı',
    'common.idleTimeout': 'Boşta kalma süresi',
    'common.copy': 'Kopyala',
    'common.siteNamed': 'Servis: {name}',
    'common.siteQuoted': 'Servis “{name}”',
    'col.site': 'Servis',
    'col.visitor': 'Ziyaretçi',
    'col.keys': 'Anahtarlar',
    'col.key': 'Anahtar',
    'col.ip': 'IP',
    'col.who': 'Kim',
    'col.country': 'Ülke',
    'col.signedIn': 'Giriş',
    'col.timeLeft': 'Kalan süre',
    'col.idleLeft': 'Kalan boşta süresi',
    'col.lastSeen': 'Son görülme',
    'col.requests': 'İstekler',
    'col.data': 'Veri',
    'col.actions': 'İşlemler',
    'col.activeIps': 'Etkin IP',
    'col.colour': 'Renk',
    'col.expiry': 'Bitiş',
    'col.lastUsed': 'Son kullanım',
    'col.label': 'Etiket',
    'col.status': 'Durum',
    'col.created': 'Oluşturulma',
    'col.lastProxyRequest': 'Proxy’den gelen son istek',
    'col.lastTraffic': 'Proxy’den gelen son trafik iletisi',
    'data.down': 'indirme',
    'data.up': 'yükleme',

    // ---- times ----
    'time.justNow': 'az önce',
    'time.ago': '{time} önce',
    'time.under1s': '1 sn’den az',
    'time.expired': 'süresi doldu',
    'time.none': 'süre yok',

    // ---- labels the pages make up for keys and invites ----
    'label.hidden': '(gizli)',
    'label.none': '(etiketsiz)',
    'label.keyN': 'anahtar #{n}',
    'label.invite': '{label} (davet)',
    'label.inviteHint': '(davet)',

    // ---- what the script says ----
    'js.confirm': 'Emin misiniz?',
    'js.copied': 'Kopyalandı',
    'js.copyManual': 'Kopyalamak için Ctrl+C’ye basın veya basılı tutun',
    'js.imIn': 'İçerideyim.',
    'js.power': 'Güç',

    // ---- charts ----
    'chart.requests24h': 'İstekler, son 24 saat',
    'chart.data24h': 'Veri, son 24 saat',
    'chart.dataDown24h': 'İndirilen veri, son 24 saat',
    'chart.dataUp24h': 'Yüklenen veri, son 24 saat',
    'chart.summary': 'Son 24 saat: toplam {total}; en yoğun çeyrek saat: {peak}',
    'chart.requests': plural('{count} istek'),
    'chart.sent': '{amount} ziyaretçilere gönderildi',
    'chart.received': '{amount} ziyaretçilerden alındı',

    // ---- overview ----
    'overview.empty':
        'Henüz hiçbir servis kullanılmadı. Bir ziyaretçi bir servise ulaşır ulaşmaz servis burada görünür.',
    'overview.lead': '{sites} genelinde {visitors} içeride.',
    'overview.lead.visitors': plural('{count} ziyaretçi'),
    'overview.lead.sites': plural('{count} servis'),
    'stat.visitorsNow': 'Şu anki ziyaretçiler',
    'stat.dataToday': 'Bugünkü veri',
    'stat.requestsToday': 'Bugünkü istekler',
    'stat.pendingInvites': 'Bekleyen davetler',
    'stat.latestLogin': 'Son giriş',
    'stat.notAvailable': 'kullanılamıyor',
    'stat.noneYet': 'henüz yok',

    // ---- the network map ----
    'map.title': 'Ağ haritası',
    'map.empty':
        'Şu anda içeride kimse yok. Biri giriş yaptığında, ulaşabildiği her servise uzanan bir çizgiyle burada gösterilir.',
    'map.head.through': '{product} üzerinden içeri alınanlar · şu anda {total}',
    'map.head.via': '{product} üzerinden',
    'map.noVisitors': 'ziyaretçi yok',
    'map.visitors': plural('{count} ziyaretçi'),
    'map.idle': 'boşta',
    'map.idleFor': '{time} boşta',
    'map.ending': 'bitiyor',
    'map.left': '{time} kaldı',
    'map.seen': '{when} görüldü',
    'map.state.ending': 'Yakında bitiyor',
    'map.state.idle': 'Boşta',
    'map.state.active': 'Etkin',
    'map.group.idle': plural('{count} boşta'),
    'map.group.more': plural('{count} tane daha'),
    'map.group.show': 'göster',
    'map.group.seeSites': 'Servisler sayfasına bakın',
    'map.group.idleVisitors': plural('{count} boşta ziyaretçi'),
    'map.group.moreVisitors': plural('{count} ziyaretçi daha'),
    'map.group.idleTitle': plural('{count} boşta ziyaretçi: haritada göster'),
    'map.group.moreTitle': plural('{count} ziyaretçi daha; servis sayfalarında listelenir'),
    'map.group.notDrawn': 'Çizilmedi',
    'map.group.selectHint': 'Haritada göstermek için bunu seçin.',
    'map.group.fullHint': 'Harita dolu; bu ziyaretçiler kendi servislerinin sayfalarında listelenir.',
    'map.siteTitle': 'Servis: {name}, {line}',
    'map.visitorTitle': '{label}, {ip}, içeri alındığı servisler: {sites}, {line}',
    'map.card.lately': 'Son dönem',
    'map.card.down': 'İndirme',
    'map.card.up': 'Yükleme',
    'map.card.seenFrom': 'Cihaz',
    'map.card.toVisitors': 'Ziyaretçilere',
    'map.card.fromVisitors': 'Ziyaretçilerden',
    'map.card.quiet': 'Sakin',
    'map.card.nobody': 'Şu anda bu serviste içeride kimse yok.',
    'map.card.andMore': plural('ve {count} tane daha'),
    'device.tv': 'televizyon',
    'device.phone': 'telefon',
    'device.tablet': 'tablet',
    'device.computer': 'bilgisayar',
    'device.app': 'uygulama',
    'map.legend': 'Her çizgi, bir servise içeri alınmış bir ziyaretçidir.',
    'map.legend.traffic':
        'Kalın çizgi daha çok veri taşır, noktalar verinin çoğunun gittiği yöne doğru akar, kesikli çizgi ise boştadır.',
    'map.legend.fold': '{a}Boşta ziyaretçileri topla{/a}.',
    'map.legend.hiddenSites': plural('{count} servis daha haritaya sığmadı; hepsi Servisler sayfasında.'),
    'map.words.title': 'Servisler ve her birine içeri alınan ziyaretçiler',
    'map.words.visitor': '{who}, {ip}, {left} kaldı, son görülme: {seen}',

    // ---- sites ----
    'sites.empty': 'Henüz hiçbir servis kullanılmadı.',
    'crumbs.label': 'Sayfa yolu',
    'site.rulesPerRequest': 'Bu servisin ilkesi her istekle birlikte gelir, bu yüzden kuralları burada gösterilmez.',
    'site.rules': 'Erişim en fazla {fixed} sürer ve {idle} boyunca istek gelmezse sona erer; {keys}.',
    'site.rules.keys': plural('{count} anahtar'),
    'site.activity24h': 'Etkinlik, son 24 saat',
    'site.chartsNote': 'Grafikler bellekte tutulur ve {product} yeniden başlatıldığında sıfırlanır.',
    'site.visitors': 'Ziyaretçiler',
    'site.nobody': 'Şu anda içeride kimse yok.',
    'site.you': 'siz',
    'site.kick': 'Çıkar',
    'site.kickIp': 'Çıkar: {ip}',
    'site.kickEveryone': 'Herkesi çıkar',
    'site.confirmKick': '{ip} çıkarılsın mı? Yeniden giriş yapması gerekir.',
    'site.confirmKickAll': 'Bu servisin tamamı boşaltılsın mı? Herkesin yeniden giriş yapması gerekir.',
    'site.keyExpired': 'anahtarın süresi doldu',
    'site.keyEndsIn': 'anahtarın süresi {time} sonra doluyor',
    'site.notSinceStart': 'başlangıçtan beri yok',
    'bykey.title': 'Anahtara göre',
    'bykey.basisBoth':
        '{product} başlatıldığından beri, veriye göre. Her anahtar için üstteki çubuk, {down}indirme, ziyaretçilerine gönderileni; alttaki daha soluk çubuk, {up}yükleme, onların gönderdiğini gösterir; ikisi de aynı ölçektedir.',
    'bykey.basisData': '{product} başlatıldığından beri, gönderilen veriye göre.',
    'bykey.basisRequests': '{product} başlatıldığından beri, izin verilen isteklere göre.',
    'bykey.empty': 'Henüz bir şey sayılmadı.',
    'bykey.unattributed': '(ilişkilendirilmemiş)',
    'notFound.title': 'Bulunamadı',
    'notFound.site': 'Böyle bir servis yok.',
    'notFound.visitor': 'Bu adres artık listede değil: çıkarıldı veya erişimi sona erdi.',
    'notFound.backSites': 'Servislere dön',
    'notFound.backSite': 'Servise dön',

    // ---- one visitor ----
    'visitor.title': 'Ziyaretçi {ip}',
    'visitor.details': 'Ayrıntılar',
    'visitor.copyIp': 'IP’yi kopyala',
    'visitor.letInBy': 'İçeri alan',
    'visitor.viaInvite': 'bir davet, {b}{label}{/b}',
    'visitor.viaKeyHint': 'bir anahtar ({hint})',
    'visitor.viaKey': 'anahtar {b}{label}{/b}',
    'visitor.signedInAgo': '{when} ({time} önce)',
    'visitor.accessEnds': 'Erişim bitişi',
    'visitor.accessEndsIn': '{when}, {time} sonra',
    'visitor.idleNone': 'yok: erişimi yalnızca yukarıdaki süre bitirir',
    'visitor.idleEnds': '{time} boyunca istek gelmezse sona erer',
    'visitor.itsKey': 'Anahtarı',
    'visitor.events': 'Son olaylar',
    'visitor.noEvents': 'Bu adres için hiçbir şey kaydedilmedi.',
    'visitor.eventsNote':
        'Olaylar yalnızca bellekte tutulur; en eskileri atılır ve {product} yeniden başlatıldığında hepsi kaybolur.',

    // ---- the activity feed ----
    'activity.note': plural(
        'En yeniden eskiye son {count} güvenlik olayı: girişler, çıkışlar, çıkarmalar, davetler, yanlış anahtarlar ve başarısız yönetici girişleri. Yalnızca bellekte tutulur: liste en çok 500 olay alır ve {product} yeniden başlatıldığında boş başlar.',
    ),
    'activity.empty': '{product} başlatıldığından beri hiçbir şey olmadı.',
    'severity.info': 'Bilgi',
    'severity.notice': 'Bildirim',
    'severity.warning': 'Uyarı',
    'severity.alert': 'Alarm',
    'event.login': '{b}{label}{/b}, {site} servisine giriş yaptı (adres: {ip})',
    'event.aKey': 'Bir anahtar',
    'event.logout': '{label}, {site} servisinden çıkış yaptı',
    'event.aVisitor': 'Bir ziyaretçi',
    'event.kick': '{ip}, yönetim sayfalarından {site} servisinden çıkarıldı',
    'event.anAddress': 'Bir adres',
    'event.kickAll': 'Herkes yönetim sayfalarından {site} servisinden çıkarıldı',
    'event.inviteCreated': '{b}{label}{/b} daveti {site} servisinde oluşturuldu',
    'event.inviteRedeemed': '{b}{label}{/b} daveti {site} servisinde açıldı (adres: {ip})',
    'event.inviteReuse': '{site} servisindeki {b}{label}{/b} daveti başka bir ağdan açıldı (adres: {ip}) ve reddedildi',
    'event.inviteRevoked': '{site} servisindeki {b}{label}{/b} daveti iptal edildi',
    'event.inviteRelinked': '{site} servisindeki {b}{label}{/b} daveti için yeni bağlantı verildi',
    'event.failedAttempt': '{site} servisinde yanlış bir anahtar veya kod denendi (adres: {ip})',
    'event.adminLoginFailed': 'Yanlış bir yönetici parolası denendi (adres: {ip})',
    'event.lockout': '{ip}, {site} servisinde çok fazla yanlış deneme yaptı; girişi bir süreliğine kilitlendi',
    'event.adminLockout':
        '{ip} çok fazla yanlış yönetici parolası girdi: sonraki yanlış parolalar gecikmeli yanıtlanır',
    'event.testAlertOk': 'Deneme bildirimi {host} hedefine gönderildi: başarılı',
    'event.testAlertFailed': 'Deneme bildirimi {host} hedefine gönderildi: başarısız',
    'event.times': plural('({count} kez)'),

    // ---- keys ----
    'keys.note':
        'Anahtarlar etiketleriyle gösterilir, hiçbir zaman tam olarak gösterilmez. Toplamlar {product} başlatıldığından beri sayılır. Etiketsiz bir anahtar, ilk ve son karakterleriyle birlikte “anahtar #N” olarak gösterilir.',
    'keys.empty':
        'Bilinen anahtar yok. Anahtarlar, ilke bir yapılandırma dosyasından (CONFIG_FILE) geldiğinde ve bir servisin anahtarları olduğunda listelenir.',
    'keys.neverExpires': 'Süresiz',
    'keys.expired': 'Süresi doldu',
    'keys.expiresSoon': 'Süresi yakında doluyor',
    'keys.valid': 'Geçerli',
    'keys.since': 'şu zamandan beri: {when}',
    'keys.until': 'şu zamana kadar: {when}',

    // ---- invites ----
    'invites.unavailable': 'Davetler kullanılamıyor: ilkenin bir yapılandırma dosyasında (CONFIG_FILE) olması gerekir.',
    'invites.memoryOnly':
        'Davetler yalnızca bellekte tutulur ve {product} yeniden başlatıldığında kaybolur. Kalıcı olmaları için STATE_FILE ayarını yapın.',
    'invites.noKeys': 'Bu servisin anahtarı yok; herkesi içeri alır, bu yüzden davete gerek yoktur.',
    'invites.placeholder': 'Kimin için?',
    'invites.linkWorksFor': 'Bağlantının geçerlilik süresi',
    'invites.accessLasts': 'Erişim süresi',
    'invites.create': 'Davet oluştur',
    'invites.new.title': '“{site}” servisi için davet oluştur',
    'invites.hint': 'Bir davet oluşturduğunuzda bağlantısı ve QR kodu yalnızca bir kez gösterilir.',
    'invites.hintPublicUrl':
        'Tam bağlantı ve QR kodu almak için yapılandırma dosyasında bu servise {c}publicUrl{/c} ayarını ekleyin.',
    'invites.hours': plural('{count} saat'),
    'invites.days': plural('{count} gün'),
    'invites.newLink': 'Yeni bağlantı',
    'invites.newLink.title': '“{label}” daveti için yeni bağlantı',
    'invites.newLink.warning':
        'Yeni bağlantı oluşturmak mevcut bağlantının yerini alır: daha önce paylaştığınız bağlantı ve QR kodu artık çalışmaz.',
    'invites.newLink.facts':
        '“{label}” için, “{site}” servisinde. Yeni bağlantı, eskisi gibi, ilk kez şu zamana kadar açılabilir: {until}. Erişim süresi: {duration}; boşta kalma süresi: {idle}.',
    'invites.newLink.confirm': 'Yeni bağlantı oluştur',
    'invites.relinked.title': 'Yeni bağlantı oluşturuldu',
    'invites.error.notPending':
        'Yeni bağlantı yalnızca hâlâ bekleyen bir davet için oluşturulabilir: açılmamış, süresi dolmamış ve iptal edilmemiş.',
    'invites.minutes': { one: '{count} dakika', other: '{count} dakika' },
    'invites.custom': 'Özel…',
    'invites.customHint': '“Özel” seçildiğinde kullanılır',
    'invites.customAmount': '{field}: özel süre',
    'invites.customUnit': '{field}: birim',
    'invites.unit.minutes': 'dakika',
    'invites.unit.hours': 'saat',
    'invites.unit.days': 'gün',
    'invites.error.customWhole': '{field}: özel süreyi ondalıksız bir tam sayı olarak girin.',
    'invites.error.customRange': '{field}: özel süre en az {min}, en çok {max} olabilir.',
    'invites.error.idleLonger': 'Boşta kalma süresi ({idle}), erişim süresinden ({access}) uzun olamaz.',
    'invites.idleDefault': 'servis varsayılanı',
    'invites.idleNone': 'yok (erişimi yalnızca erişim süresi bitirir)',
    'invites.none': 'Davet yok.',
    'invites.badge.pending': 'Bekliyor',
    'invites.badge.active': 'Kullanımda',
    'invites.badge.ended': 'Sona erdi',
    'invites.badge.revoked': 'İptal edildi',
    'invites.badge.expired': 'Süresi doldu',
    'invites.pendingUntil': 'şu zamana kadar bekliyor: {time}',
    'invites.redeemedActive': '{ip} tarafından kullanıldı ({at}); erişim bitişi: {ends}',
    'invites.redeemedEnded': '{ip} tarafından kullanıldı ({at}); erişim erken sona erdi (boşta kaldı veya çıkarıldı)',
    'invites.revokedAt': 'iptal edildi: {time}',
    'invites.expiredUnused': 'hiç kullanılmadan süresi doldu: {time}',
    'invites.redeemedExpired': '{ip} tarafından kullanıldı ({at}); süresi doldu: {ends}',
    'invites.revoke': 'İptal et',
    'invites.revokeTitle': 'bu bağlantıyı geçersiz kıl',
    'invites.confirmRevoke':
        'Bu davet iptal edilsin mi? Bağlantısı artık çalışmaz ve kullanıldıysa IP adresi listeden çıkarılır.',
    'invites.back': 'Davetlere dön',
    'invites.error.method': 'Davet isteği {method} yöntemiyle geldi.',
    'invites.error.unavailable':
        'Davetler için ilkenin bir yapılandırma dosyasında (CONFIG_FILE) olması gerekir; burada kullanılamaz.',
    'invites.error.body': 'İstek gövdesi eksik veya çok büyük.',
    'invites.error.token': 'Davet isteğinin belirteci eksik veya yanlış.',
    'invites.error.noKeys': 'Davet yalnızca anahtarı olan bir servis için oluşturulabilir.',
    'invites.error.labelRequired': 'Etiket zorunludur.',
    'invites.error.labelLong': 'Etiket {max} karakterden uzun.',
    'invites.error.labelControl': 'Etiket bir denetim karakteri veya görünmez bir karakter içeriyor.',
    'invites.error.times': 'Sunulan sürelerden birini seçin.',
    'invites.error.limit':
        '“{site}” servisinin zaten {max} geçerli daveti var (bekleyen veya kullanımda); sınır budur. Önce birini iptal edin.',
    'invites.error.noSuch': 'Böyle bir davet yok.',
    'invites.error.notLive': 'Bu davet artık geçerli değil, bu yüzden iptal edilecek bir şey yok.',
    'invites.created.title': 'Davet oluşturuldu',
    'invites.created.body':
        '“{label}” için, “{site}” servisinde. Bağlantının ilk kez açılabileceği son an: {until}. Açıldıktan sonra yalnızca o ağdan ve {duration} boyunca çalışır.',
    'invites.created.once':
        '{b}Bu bağlantı yalnızca bir kez gösterilir.{/b} {product} belirteci saklamaz, bu yüzden bağlantıyı yeniden gösteremez.',
    'invites.created.qrLabel': 'Davet bağlantısının QR kodu',
    'invites.created.qrCaption':
        'Bağlantıyı konuğun cihazında açmak için bu kodu o cihazla tarayın. Erişimi, bağlantıyı ilk açan ağ alır.',
    'invites.created.qrRefused':
        'QR kodu gösterilmiyor: bağlantı, {product} tarafından bir koda sığdırılabilen {max} bayttan uzun. Bunun yerine bağlantıyı kopyalayın.',
    'invites.created.noPublicUrl':
        'Bu servisin {c}publicUrl{/c} ayarı yok, bu yüzden QR kodu olmadan yalnızca bağlantının sonu gösteriliyor: bunu servisin adresine ekleyin, örneğin {c}https://your.domain{/c} ve ardından yukarıdaki metin.',

    // ---- the Setup page, and what a servis's page says of it ----
    'setup.title': 'Proxy kurulumu',
    'setup.pointer':
        'Proxy’ye yapıştırılacak metin ve bu servisin “Kurulumu denetle” düğmesi {a}Kurulum sayfasındadır{/a}.',
    'setup.intro':
        'Her servis için: ters proxy’ye yapıştırılacak metin ve proxy’nin doğru bağlanıp bağlanmadığını kanıtlayan bir “Kurulumu denetle” düğmesi. Yapılandırma parçalarında anahtar, kod veya parola bulunmaz: yalnızca servisin adı, {product} adresi, bağlantı noktaları ve zaman aşımları vardır.',
    'setup.once.title': 'Zorunlu genel trafik kurulumu',
    'setup.global.off':
        'Trafik sayımı kapalı ({c}TRAFFIC_SYSLOG_PORT{/c} ayarlanmamış); bu yüzden proxy için genel bir kurulum gerekmez, yalnızca aşağıdaki her servisin metni yeterlidir.',
    'setup.global.lead':
        'Trafik sayımı için her proxy host için ayrı ayrı değil, Nginx Proxy Manager’ın tamamı için tek bir satır gerekir. Bu satır olmadan aşağıdaki proxy host’lar reddedilir, çünkü biçim adı bilinmez.',
    'setup.global.step.file':
        'Bu satırı {file} dosyasına koyun ({c}/data{/c} biriminin içinde; dosya yoksa oluşturun):',
    'setup.global.step.restart': 'Nginx Proxy Manager’ı yeniden başlatın.',
    'setup.global.working': 'Trafik iletileri geliyor. {product} başladığından beri kabul edilen: {accepted}.',
    'setup.global.notSeen': 'Henüz görülmedi',
    'setup.global.notSeenDetail':
        '{product} başladığından beri hiç trafik iletisi gelmedi. Aşağıdaki satırın yerinde olduğunu ve Nginx Proxy Manager’ın yeniden başlatıldığını, her proxy host’ta bu sayfadaki metninin bulunduğunu ve proxy’nin {address} adresine UDP ile ulaşabildiğini denetleyin. Ardından proxy üzerinden bir servis açın.',
    'setup.global.ignored':
        'Gelen ama yok sayılan iletiler: {ignored}. Gönderenlerine izin verilmiyor ya da bunlar nginx günlük satırı değil; {a}Durum sayfasındaki Trafik sayımı{/a} bölümüne bakın.',
    'setup.once.nginx':
        'Yalın nginx için aynı satır {c}http{/c} bloğunda gerekir; aşağıda her servisin “Yalın nginx” metni bunu içerir.',
    'setup.never': 'Hiç',
    'setup.sinceStart': '{product} başlatıldığından beri',
    'setup.lookedRight': 'Doğru görünüyordu',
    'setup.lookedWrong': 'Yanlış görünüyordu',
    'setup.state.proxyOk': 'Proxy soruyor',
    'setup.state.proxyNever': 'Proxy henüz sormadı',
    'setup.state.proxyWrong': 'Proxy isteği hatalı',
    'setup.state.traffic': 'Trafik geliyor',
    'setup.state.noTraffic': 'Henüz trafik yok',
    'setup.check': 'Kurulumu denetle',
    'setup.checkAgain': 'Yeniden denetle',
    'setup.checkFor': '{site} servisinin kurulumunu denetle',
    'setup.checkAgainFor': '{site} servisini yeniden denetle',
    'setup.checkNote':
        'Ters proxy’nin bu servisi {product} hizmetine sorduğunu ve gereken bilgileri gönderdiğini kanıtlar. {minutes} dakika boyunca ve yalnızca bir kez çalışan bir bağlantı oluşturur; bu bağlantıyı açmak kimseyi içeri almaz.',
    'setup.started': 'Denetim başladı: {time}.',
    'setup.open':
        'İsteğin ev ağınızın dışından gelmesi için bu bağlantıyı {b}Wi-Fi’si kapalı, mobil veri kullanan bir telefonda{/b} açın:',
    'setup.noPublicUrl':
        'Bu servisin {c}publicUrl{/c} ayarı yok, bu yüzden yalnızca bağlantının sonu gösteriliyor: başına servisin adresini koyun, örneğin {c}https://your.domain{/c} ve ardından yukarıdaki metin.',
    'setup.expect':
        'Telefon büyük olasılıkla bir hata sayfası ("403 Forbidden") gösterecek. Bu beklenen bir durumdur: bağlantı kimseyi içeri almaz, yalnızca proxy’nin ne gönderdiğini {product} tarafına gösterir. Bir kez kaydedilir, şu zamana kadar çalışır: {time}; yalnızca bellekte tutulur. Sonrasında bu sayfanın üstündeki Yenile düğmesine basın (veya Canlı seçeneğini açın).',
    'setup.badge.pass': 'Tamam',
    'setup.badge.warn': 'Uyarı',
    'setup.badge.fail': 'Sorun',
    'setup.badge.info': 'Not',
    'setup.badge.wait': 'Bekleniyor',
    'setup.verdict.pass': 'Tüm denetimler başarılı: proxy, bu servis için gerekenleri {product} hizmetine gönderiyor.',
    'setup.verdict.warn': plural('Proxy, {product} hizmetine ulaşıyor; {count} uyarı var: aşağıya bakın.'),
    'setup.verdict.fail': plural('{count} sorun bulundu.'),
    'setup.verdict.alsoWarn': plural('Ayrıca {count} uyarı var.'),
    'setup.verdict.below': 'Her biri için neyin değiştirileceği aşağıda yazıyor.',
    'setup.paste': 'Proxy’ye yapıştırılacak metin',
    'setup.upstreamExplicit':
        'Bu yapılandırma parçalarındaki {product} adresi, {address}, {c}PROXY_UPSTREAM{/c} ayarından gelir.',
    'setup.upstream.lead':
        'Bu yapılandırma parçaları {product} hizmetine {address} adresinden ulaşır. {product}, proxy’nizin kendisine nasıl ulaştığını bilemez; bu yüzden şunları denetleyin:',
    'setup.upstream.host':
        '{host}, {product} kapsayıcısının proxy ile paylaştığı Docker ağındaki adıdır (örnek compose dosyasında {hostname}).',
    'setup.upstream.port': '{port}, {c}PORT{/c} değeridir.',
    'setup.upstream.change':
        'Proxy başka bir ad veya adresle ulaşıyorsa yapıştırdığınız metinde değiştirin ya da {c}PROXY_UPSTREAM{/c} ayarını yapın (örneğin {example}); bu parçalar o değeri kullanır.',
    'setup.headerMode':
        'Bu {product} ilkesini istek başlıklarından alır; bu yüzden proxy’de aynı {c}location = /__auth{/c} bloğunun içinde {c}proxy_set_header x-nipw-...{/c} satırları da gerekir. Bu satırlar anahtarlarınızı içerdiğinden burada hiçbir zaman gösterilmez.',
    'setup.npm.intro':
        'Proxy host’u düzenleyin, {b}Advanced{/b} sekmesini açın ve bunu “Custom Nginx Configuration” alanına yapıştırın:',
    'setup.npm.alsoOnce':
        'Ayrıca Nginx Proxy Manager’ın tamamı için gereken tek satır da gerekir; satır {a}bu sayfanın başındadır{/a}.',
    'setup.nginx.summary': 'Yalın nginx',
    'setup.nginx.intro':
        'Nginx Proxy Manager olmadan kullanılan nginx için. {c}auth_request{/c} modülü gerekir ({c}nginx -V{/c} ile denetleyin). Açıklama satırları her bölümün hangi bloğa ait olduğunu belirtir.',
    'setup.caddy.summary': 'Caddy (denenmedi)',
    'setup.caddy.intro': 'Özgün projenin örneğinden uyarlandı ve bu sürümle henüz denenmedi.',
    'setup.caddy.traffic':
        'Trafik sayımı yalnızca nginx’in erişim günlüğünü okur, bu yüzden burada onunla ilgili bir şey yok.',
    'setup.tooMany':
        'Zaten {max} denetim bekliyor; sınır budur. Birinin bitmesini bekleyin ({minutes} dakika sonra sona ererler) ve yeniden deneyin.',

    // ---- what the setup checker found ----
    'probe.reached.title': 'İstek {product} hizmetine ulaştı',
    'probe.reached.detail': 'Zaman: {time}; istemci: {browser}.',
    'probe.browser.on': '{system} üzerinde {browser}',
    'probe.browser.unknown': 'bilinmiyor (User-Agent yok)',
    'probe.browser.other': 'başka bir istemci',
    'probe.waiting.title': 'Bağlantının açılması bekleniyor',
    'probe.waiting.detail': 'Henüz bir şey gelmedi. Bağlantı şu zamana kadar çalışır: {time}.',
    'probe.expired.title': 'Bağlantıyı taşıyan hiçbir istek {product} hizmetine ulaşmadı',
    'probe.expired.detail':
        'Bağlantı zamanında açılmadı ya da proxy bunu {product} hizmetine hiç sormadı. Yapılandırma parçasının bu servisi sunan proxy host’a kaydedildiğini, host’un açık olduğunu ve proxy_pass satırından sonraki adresin, proxy’nin {product} hizmetine ulaşabildiği bir adres olduğunu denetleyin (öyle değilse proxy’nin hata günlüğünde "host not found" veya "connect() failed" yazar). Ardından denetimi yeniden çalıştırın.',
    'probe.uri.ok.title': 'X-Original-URI geldi',
    'probe.uri.ok.detail': '{product}, ziyaretçinin istediği adresi gördü; anahtarı da orada arar.',
    'probe.uri.missing.title': 'X-Original-URI yok',
    'probe.uri.missing.detail':
        'Bu servis için bir istek {product} hizmetine X-Original-URI olmadan ulaştı (zaman: {time}).',
    'probe.uri.fix':
        '"location = /__auth" bloğunun içine "proxy_set_header X-Original-URI $request_uri;" satırını ekleyin. Bu satır olmadan {product}, ziyaretçinin istediği adresi göremez; dolayısıyla ne bu bağlantıyı ne de herhangi bir anahtarı görebilir.',
    'probe.other.title': 'Proxy bu servisi {product} hizmetine soruyor',
    'probe.other.detail': plural(
        'Denetim başladığından beri bu servis için {product} hizmetine {count} istek ulaştı, hiçbiri bağlantıyı taşımıyordu. Bağlantı açıldıysa X-Original-URI adresin tamamını taşımıyor: değeri $request_uri olmalıdır ("?" işaretinden sonraki her şeyi atan $uri değil).',
    ),
    'probe.site.ok.title': 'Proxy bu servisi sordu',
    'probe.site.other.title': 'Proxy başka bir servisi sordu',
    'probe.site.other.impossible':
        'İstek {product} hizmetine {asked} olarak ulaştı; bu geçerli bir servis adı olamaz (yalnızca harf ve rakam), oysa burası {site} servisi.',
    'probe.site.other.known':
        'İstek {product} hizmetine {asked} olarak ulaştı; bu {other} servisidir, oysa burası {site} servisi.',
    'probe.site.other.unknown':
        'İstek {product} hizmetine {asked} olarak ulaştı; {product} böyle bir servis tanımıyor, oysa burası {site} servisi.',
    'probe.site.other.fix':
        'proxy_pass satırının sonunu şöyle değiştirin: {fix}. Bu haliyle bu proxy host, diğer servisin anahtarlarını ve beyaz listesini paylaşır ya da reddedilir.',
    'probe.forwarded.missing.title': 'X-Forwarded-For yok',
    'probe.forwarded.missing.detail':
        'Proxy ziyaretçinin kim olduğunu bildirmedi, bu yüzden {product} her isteği reddeder. "location = /__auth" bloğunun içine "proxy_set_header X-Forwarded-For $realip_remote_addr;" satırını ekleyin.',
    'probe.forwarded.many.title': plural('X-Forwarded-For içinde {count} adres vardı'),
    'probe.forwarded.many.detail':
        'Değeri "{shown}" idi. {product} tam olarak bir adres ister ve listeyi reddeder. Ziyaretçinin gönderdiğinin üzerine ekleme yapan $proxy_add_x_forwarded_for yerine "proxy_set_header X-Forwarded-For $realip_remote_addr;" kullanın.',
    'probe.forwarded.invalid.title': 'X-Forwarded-For bir IP adresi değildi',
    'probe.forwarded.invalid.detail':
        'Değeri "{shown}" idi. "proxy_set_header X-Forwarded-For $realip_remote_addr;" kullanın.',
    'probe.forwarded.one.title': 'X-Forwarded-For tek bir geçerli adresti',
    'probe.address.proxy.title': 'Adres bir ziyaretçinin değil, proxy’nin kendisinindi',
    'probe.address.proxy.detail':
        'X-Forwarded-For değeri {ip} idi; bu, proxy’nizin kendi adresidir: "proxy_set_header X-Forwarded-For $realip_remote_addr;" kullanın. Zaten böyle yazıyorsa bağlantı proxy’nin çalıştığı makineden açılmıştır: bunun yerine mobil veri kullanan bir telefondan açın.',
    'probe.address.private.title': 'Adres özel bir adresti',
    'probe.address.private.detail':
        'X-Forwarded-For değeri {ip} idi; bu, internetteki bir adres değildir. Bağlantı ev ağından açıldıysa denetimi mobil veri kullanan bir telefondan (Wi-Fi kapalı) yeniden çalıştırın. Dışarıdan açıldıysa proxy’nin önündeki bir şey (adresleri yeniden yazan bir yönlendirici, Docker’ın bağlantı noktası yönlendirmesi, başka bir proxy veya bir CDN) ziyaretçileri gizliyor: hepsi bu tek adresi paylaşır ve tek bir giriş hepsini içeri alır. Önce proxy’nin gerçek adresi görmesini sağlayın (nginx: real_ip modülü).',
    'probe.address.public.title': 'Adres genel bir adresti',
    'probe.address.public.detail': '{ip}. Bu, evinizin değil telefonun adresi olmalıdır.',
    'probe.address.countryUnknown': 'ülke bilinmiyor',
    'probe.realip.title': 'real_ip ziyaretçinin adresini değiştiriyor',
    'probe.realip.detail':
        "Bağlantı {peer} adresinden geldi ve nginx'in real_ip ayarları bunu bir istek başlığından alınan {claimed} adresine çeviriyor. {product} bağlantının adresine göre içeri alır, bu yüzden kimse o başlıkla kendi adresini seçemez. Proxy bir CDN'in arkasındaysa tüm ziyaretçiler CDN'den gelir ve onun adreslerini paylaşır: real_ip'yi yalnızca o CDN için, proxy kurulum belgelerindeki \"Behind a CDN\" bölümünün anlattığı gibi ayarlayın. Aksi halde hiçbir şeyi değiştirmeniz gerekmez.",
    'probe.headers.needed.title': 'İlke başlıkları geldi',
    'probe.headers.needed.detail': plural(
        'Bu kipin gerektirdiği gibi, istekle birlikte {count} x-nipw-* başlığı geldi. {product}, bunları proxy’nin mi ziyaretçinin mi eklediğini buradan anlayamaz.',
    ),
    'probe.headers.missing.title': 'İlke başlığı gelmedi',
    'probe.headers.missing.detail':
        '{product} burada ilkeyi x-nipw-* başlıklarından alır ve istekle birlikte hiçbiri gelmedi, bu yüzden istek reddedilir. Bu başlıkların proxy_set_header satırlarını "location = /__auth" bloğunun içine ekleyin.',
    'probe.headers.none.title': 'x-nipw-* başlığı gelmedi',
    'probe.headers.none.detail': 'İlke yapılandırma dosyasından gelir, bu yüzden hiçbiri gerekmez.',
    'probe.headers.extra.title': 'x-nipw-* başlıkları geldi',
    'probe.headers.extra.detail': plural(
        'İstekle birlikte {count} x-nipw-* başlığı geldi. İlke yapılandırma dosyasından gelir; bu yüzden bunlar hiçbir şeyi değiştirmez ve proxy’den kaldırılabilir. Proxy eklemiyorsa ziyaretçi eklemiş, proxy de olduğu gibi iletmiştir. Burada zararsızdır; LEGACY_HEADERS açıkken ise bir ziyaretçinin kendi ilkesini yazmasına olanak verirdi.',
    ),
    'probe.answer.title': '{product} şu yanıtı verdi: {status}',
    'probe.answer.allowed':
        'Adres zaten içeri alınmıştı (veya servis onu anahtarsız içeri alıyor), bu yüzden telefon servisi gördü. Denetimin kendisi kimseyi içeri almaz.',
    'probe.answer.refused':
        'Telefon bir hata sayfası gördü; doğrusu da budur: denetim kimseyi içeri almaz ve anahtarı olmayan ziyaretçi reddedilir.',
    'problem.noForwarded': 'X-Forwarded-For yok',
    'problem.proxyOwn': 'X-Forwarded-For proxy’nin kendi adresiydi',
    'problem.noUri': 'X-Original-URI yok',

    // ---- status ----
    'status.intro':
        'Bu kurulumun nasıl yapılandırıldığı ve parçalarının çalışıp çalışmadığı. Bu sayfadaki hiçbir şey gizli değildir: anahtarlar, tek kullanımlık kod sırları, parolalar, belirteçler ve uyarı bildirimi adreslerinin gizli kısmı hiçbir zaman gösterilmez.',
    'status.version': 'Sürüm',
    'status.commit': 'Derlendiği commit',
    'status.commitUnknown':
        '(ayarlanmadı: {product} kaynak koddan çalışıyor ya da imaj {variable} olmadan oluşturuldu)',
    'status.started': 'Başlatıldı',
    'status.up': '(çalışma süresi: {time})',
    'status.checklist': 'Güvenlik denetim listesi',
    'status.badge.ok': 'Tamam',
    'status.badge.warn': 'Gözden geçirin',
    'status.badge.info': 'Not',
    'status.geoip': 'GeoIP veritabanı',
    'status.policy': 'İlke',
    'status.policy.source': 'İlke kaynağı: {source}',
    'status.policy.file': 'yapılandırma dosyası {path}',
    'status.policy.secret': 'gizli ön ekli istek başlıkları (HEADER_SECRET)',
    'status.policy.legacy': 'korumasız {c}x-nipw-*{/c} istek başlıkları (LEGACY_HEADERS)',
    'status.policy.legacyWarning':
        'LEGACY_HEADERS açık: proxy her birini temizlemediği sürece ziyaretçiler x-nipw-* başlıklarını kendileri gönderebilir. CONFIG_FILE veya HEADER_SECRET kullanımına geçin.',
    'status.policy.perRequest':
        'Her servisin ilkesi her istekle birlikte gelir, bu yüzden servisler ve kuralları burada listelenemez.',
    'status.policy.secretsNote':
        'Anahtarlar ve tek kullanımlık kod sırları ne burada ne de başka bir yerde hiçbir zaman gösterilmez.',
    'status.site.totp': 'Tek kullanımlık kodlar',
    'status.site.countries': 'Ülkeler',
    'status.site.alwaysLetIn': 'Her zaman içeri alınır',
    'status.site.endsAfterIdle': 'Boşta kalınca biter',
    'status.site.liveInvites': 'Geçerli davetler',
    'status.countries.any': 'hepsi',
    'status.countries.allowed': 'izin verilen: {list}',
    'status.countries.denied': 'engellenen: {list}',
    'status.keys.noneNote': '(diğer kuralları geçen herkes içeri alınır)',
    'status.keys.line': '{keys}: {details}',
    'status.keys.count': plural('{count} anahtar'),
    'status.keys.labelled': plural('{count} etiketli'),
    'status.keys.unlabelled': plural('{count} etiketsiz'),
    'status.keys.expiringSoon': plural('{count} tanesinin süresi 7 gün içinde doluyor'),
    'status.keys.expired': plural('{count} tanesinin süresi doldu'),
    'status.state': 'Durum dosyası',
    'status.state.off':
        'Kapalı: beyaz listeler ve davetler yalnızca bellekte tutulur ve {product} yeniden başlatıldığında kaybolur (STATE_FILE ayarlanmadı).',
    'status.state.path': 'Yol',
    'status.state.lastWrite': 'Son başarılı yazma',
    'status.state.size': 'Boyut',
    'status.state.entries': 'Beyaz liste kayıtları',
    'status.state.failing': 'Son yazma başarısız oldu; {product} her saniye yeniden dener. Nedeni günlükte yazar.',
    'site.chartsNote.kept': 'Grafikler durum dosyasında tutulur ve yeniden başlatmadan sonra da kalır.',
    'visitor.eventsNote.kept': 'Olaylar durum dosyasında 90 gün tutulur.',
    'activity.note.kept':
        'Güvenlik olayları, en yeniden eskiye. En fazla 500 tanesi gösterilir; durum dosyası bunları 90 gün tutar.',
    'activity.empty.kept': 'Henüz hiçbir şey olmadı.',
    'keys.note.kept':
        'Anahtarlar etiketleriyle gösterilir, hiçbir zaman tam olarak gösterilmez. Toplamlar trafik geçmişinin başlangıcından beri sayılır. Etiketsiz bir anahtar, ilk ve son karakterleriyle birlikte “anahtar #N” olarak gösterilir.',
    'event.trafficReset': 'Trafik geçmişi ve toplamlar yönetim sayfalarından silindi',
    'status.state.memory': 'bellekte',
    'status.state.schema': 'Şema sürümü',
    'status.state.lastFlush': 'Son trafik kaydı',
    'status.state.rows': 'Tablo başına satır',
    'status.state.oldest': 'En eski trafik verisi',
    'status.state.preferences': 'Hatırlanan tercihler',
    'status.state.preferences.browser': 'her tarayıcı kendisi saklar (STATE_FILE ayarlı değil)',
    'status.state.preferences.unset': 'seçilmedi',
    'status.state.preferences.follows': 'seçilmedi (tarayıcıya göre)',
    'status.state.preferences.theme': 'Tema: {name}',
    'status.state.preferences.language': 'Dil: {name}',
    'status.state.preferences.live': 'Canlı: {state}',
    'status.reset.button': 'Trafik verilerini sıfırla',
    'status.reset.note':
        'Bir kez daha sorduktan sonra trafik geçmişini ve toplamları siler. İçeri alınanlar ve davetler korunur.',
    'status.reset.title': 'Trafik verileri sıfırlansın mı?',
    'status.reset.warning': 'Bu işlem tüm trafik geçmişini ve toplamları siler. İçeri alınanlar ve davetler korunur.',
    'status.reset.confirm': 'Trafik verilerini sil',
    'status.reset.cancel': 'İptal',
    'status.reset.done': 'Trafik geçmişi ve toplamlar silindi.',
    'status.alerts': 'Uyarı bildirimleri',
    'status.offUnset': 'Kapalı ({variable} ayarlanmadı).',
    'status.stateLabel': 'Durum',
    'status.alerts.destination': 'Hedef',
    'status.alerts.secretRest': '(adresin geri kalanı gizlidir ve gösterilmez)',
    'status.alerts.lastDelivery': 'Son teslim',
    'status.alerts.lastTest': 'Son deneme',
    'status.alerts.nothing': 'henüz bir şey gönderilmedi',
    'status.alerts.delivered': 'Teslim edildi',
    'status.alerts.failed': 'Başarısız',
    'status.alerts.send': 'Deneme bildirimi gönder',
    'status.alerts.sendTo': '{name} hedefine deneme bildirimi gönder',
    'status.alerts.limited':
        'Deneme gönderilmedi: {host} hedefine son {seconds} saniye içinde bir deneme gönderildi. Biraz bekleyin ve düğmeye yeniden basın.',
    'status.alerts.testOk': 'Deneme bildirimi {host} hedefine gönderildi: başarılı. Şimdiye kadar ulaşmış olmalı.',
    'status.alerts.testFailed': 'Deneme bildirimi {host} hedefine gönderildi: başarısız.',
    'status.alerts.note':
        'Deneme, deneme olarak işaretlenmiş gerçek bir bildirimdir ve diğer tüm uyarı bildirimleriyle aynı yoldan gönderilir; bu sayfa yanıtı en çok 5 saniye bekler. Her hedef için {seconds} saniyede en fazla bir deneme yapılabilir.',
    'status.traffic': 'Trafik sayımı',
    'status.traffic.udp': 'Dinlenen adres (UDP)',
    'status.traffic.upload': 'Yükleme sayımı',
    'status.traffic.uploadOff': '(TRAFFIC_UPLOAD ayarlanmadı)',
    'status.traffic.accepted': 'Kabul edilen paketler',
    'status.traffic.ignored': 'Yok sayılan paketler',
    'status.traffic.note':
        '{product} başlatıldığından beri sayılır. Göndereni izinli olmayan veya nginx’in günlük satırlarından biri olmayan paket yok sayılır.',
    'status.admin': 'Yönetim sayfaları',
    'status.admin.listening': 'Dinlenen adres',
    'status.admin.bind': '{host}, bağlantı noktası {port}',
    'status.admin.allInterfaces': 'tüm arayüzler',
    'status.admin.theme': 'Varsayılan tema',
    'status.admin.language': 'Varsayılan dil',
    'status.check.password.title': 'Yönetici parolasının uzunluğu',
    'status.check.password.ok': 'Yönetici parolası en az {min} karakter.',
    'status.check.password.short': 'Yönetici parolası {min} karakterden kısa.',
    'status.check.bind.title': 'Yönetim sayfaları geri döngü veya özel bir adreste',
    'status.check.bind.unknown': 'Yönetim sayfalarının dinlediği adres bilinmiyor.',
    'status.check.bind.wildcard':
        'Yönetim sayfaları tüm ağ arayüzlerini (0.0.0.0) {port} numaralı bağlantı noktasında dinliyor: bu bağlantı noktasına ulaşabilen herkes parola istemini görür ve bir proxy TLS eklemediği sürece parola şifrelenmeden gönderilir. Kapsayıcı içinde bu olağandır; bağlantı noktası yayımlanmadığı ya da yalnızca geri döngü veya özel bir adreste yayımlandığı sürece (örneğin "127.0.0.1:{port}:{port}") sorun olmaz. Kapsayıcı dışında ADMIN_HOST değerini 127.0.0.1 veya özel bir adres yapın.',
    'status.check.bind.private': 'Dinlenen adres {host}: geri döngü veya özel bir adres.',
    'status.check.bind.public':
        'Dinlenen adres {host}: genel bir adres, yani parola istemi internete açık. ADMIN_HOST değerini 127.0.0.1 veya özel bir adres yapın.',
    'status.check.bind.localhost': 'Dinlenen adres localhost.',
    'status.check.bind.name': 'Dinlenen ad “{host}”; {product} bunun özel bir adres olup olmadığını bilemez.',
    'status.check.policy.title': 'İlke kaynağı eski tür başlıklar değil',
    'status.check.policy.file': 'İlke, ziyaretçilerin etkileyemeyeceği bir yapılandırma dosyasından gelir.',
    'status.check.policy.secret': 'İlke, ziyaretçilerin tahmin edemeyeceği gizli ön ekli istek başlıklarından gelir.',
    'status.check.policy.unknown': 'İlke kaynağı bilinmiyor.',
    'status.check.state.title': 'Durum dosyasının izinleri 0600',
    'status.check.state.none': 'Durum dosyası kullanılmıyor (STATE_FILE ayarlanmadı).',
    'status.check.state.unreadable': 'Durum dosyası incelenemedi.',
    'status.check.state.ok':
        'Ziyaretçi adreslerini listeleyen bu dosyayı yalnızca {product} hizmetini çalıştıran kullanıcı okuyabilir.',
    'status.check.state.wrong':
        'Dosyanın izinleri {mode}. Dosya ziyaretçi adreslerini listeler, bu yüzden yalnızca {product} kullanıcısı okuyabilmelidir (0600). {product} bunu bir sonraki yazmada düzeltir.',
    'status.check.alerts.title': 'Uyarı bildirimi hedefleri için HTTPS',
    'status.check.alerts.off': 'Uyarı bildirimleri kapalı.',
    'status.check.alerts.ok': 'Tüm uyarı bildirimi hedeflerine HTTPS üzerinden ulaşılıyor.',
    'status.check.alerts.plain': plural(
        'Şifrelenmemiş http ile ulaşılan hedef: {hosts}. {product} bunu yalnızca özel adresler ve yerel adlar için kabul eder. Ziyaretçi adresleri ve etiketleri şifrelenmeden gönderilir; trafiğin kendi ağınızda kaldığından emin olun.',
    ),
    'status.check.lockout.title': 'Yanlış denemelerden sonra kilitleme',
    'status.check.lockout.detail':
        'Tek bir adresten {minutes} dakika içinde gelen {limit} yanlış anahtar, kod veya davet bağlantısı, o adresin girişini bu {minutes} dakikanın geri kalanı boyunca kilitler; IPv6 ile birkaç adresi kilitlenen /56 veya /48 bloğunun tamamı kilitlenir. Birçok adresten bir hizmete gelen çok sayıda yanlış deneme, hizmetin birkaç saniyede yalnızca bir giriş denemesine bakmasına yol açar. {limit} yanlış yönetici parolasından sonra her yeni yanlış parola gecikmeli yanıtlanır; doğru parola her zaman çalışır. Bu sayılar sabittir.',
    'unsaved.title': 'Kaydedilmedi',
    'unsaved.body':
        'Değişiklik geçerli oldu, ancak durum dosyasına kaydedilemedi; {product} yeniden başlatılırsa geri alınır. Nedeni günlükte yazar. Durum sayfası son yazmanın başarısız olduğunu artık söylemediğinde işlemi yeniden yapın.',
    'unsaved.continue': 'Devam',
    'unsaved.relink':
        'Yeni bağlantı şimdi çalışıyor, ancak durum dosyasına kaydedilemedi: {product} yeniden başlatılırsa eski bağlantı yeniden çalışır, bu bağlantı çalışmaz. Nedeni günlükte yazar.',
};
