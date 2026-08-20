# CHANGELOG

## Faz 0 — Proje İskeleti (tamamlandı)

- pnpm workspaces monorepo kuruldu (`apps/*`, `packages/*`).
  - **Gerekçe (pnpm workspaces, turborepo'suz)**: 5 paketlik bu boyutta pnpm'in
    yerleşik topolojik sıralı `pnpm -r build` komutu yeterli; turbo'nun remote
    cache/paralellik avantajı henüz karşılığını vermiyor. Build süreleri
    büyüdüğünde turborepo tek satır konfigürasyonla eklenebilir.
- Her paket için `package.json` + `tsconfig.json` (kökteki `tsconfig.base.json`'dan
  extend, strict mode açık).
- Kök seviyede tek ESLint (flat config) + Prettier kurulumu.
- Hello-world seviyesinde çalışan uygulamalar:
  - `@testflow/backend`: NestJS, `GET /health` endpoint'i (shared-types importunu doğrular)
  - `@testflow/worker`: boşta bekleyen süreç (locator-engine + shared-types importlarını doğrular)
  - `@testflow/desktop`: Electron ana süreç + preload + Vite/React renderer
- `@testflow/shared-types` ve `@testflow/locator-engine` yer tutucu iskeletleri
  (gerçek içerik Faz 1 ve Faz 2'de).
- Doğrulananlar: `pnpm build`, `pnpm typecheck`, `pnpm lint` temiz; backend
  `/health` yanıtı ve worker başlangıcı smoke-test edildi.

## Faz 1 — Backend Veri Modeli, Auth ve CRUD (tamamlandı)

- **ORM tercihi: TypeORM** — NestJS ile birinci sınıf entegrasyon (DI ile
  Repository enjeksiyonu), ayrı codegen/binary engine adımı yok, jsonb/text[]
  desteği doğal. (Şema MVP'de `synchronize: true`; migration'a geçiş teknik borç.)
- **Veri modeli** (Bölüm 5'in tamamı): Workspace, User, Invite, Environment,
  Folder, Scenario, Step, TestDataSet, Run, RunStepResult entity'leri.
  Ortak tipler `@testflow/shared-types`'ta tek kaynak; entity'ler bu tipleri
  import eder — kopya tip tanımı yok.
- **Auth**: e-posta+şifre kayıt/giriş, JWT (7 gün). İlk kayıt otomatik
  Workspace oluşturur, kullanıcı `admin` olur. Şifreler bcrypt ile hash'lenir,
  `passwordHash` select:false — hiçbir yanıtta/logda düz metin şifre yok.
- **Davet**: admin `POST /invites` → üçüncü parti mail servisi ile bağlantı.
  **Mail tercihi: SendGrid** (tek API anahtarıyla kurulum, ücretsiz katman davet
  hacmine yeterli; SES ucuz ama kurulum sürtünmesi yüksek, Postmark'ın ücretsiz
  katmanı dar). `Mailer` soyutlaması ile sağlayıcı değişimi tek sınıf.
  Bağlantı süresiz geçerli, durum takibi yok; kabul eden `member` olur; zaten
  başka workspace üyesi olan e-posta 409 + anlamlı mesaj alır. Davet token'ı
  API yanıtında dönmez, yalnızca e-postada.
- **CRUD**: Workspace (get/rename/üyeler/üye çıkarma), Environment, Folder
  (silinince senaryolar klasörsüz kalır), Scenario (adımlarla birlikte;
  steps bütün olarak değiştirilerek sil/yeniden sırala; folderId+tag filtreli
  listeleme), TestDataSet (hassas entry değerleri yanıtlarda maskelenir).
- **Multi-tenant izolasyon**: `workspaceId` her zaman JWT'den türetilir, asla
  istemciden alınmaz; tüm sorgular workspaceId ile filtrelenir.
- **Testler**: 15 entegrasyon testi (gerçek Postgres'e karşı) — auth, davet
  akışı (member yetki reddi dahil), tüm CRUD happy-path'leri, hassas veri
  maskeleme ve çapraz-tenant erişim reddi. Tamamı geçiyor.
- Küçük kararlar (not): Tag ayrı entity değil, Scenario üzerinde text[] kolonu;
  TestDataSet entries jsonb; davet akışında `GET /invites/:token` public
  ön-doldurma endpoint'i eklendi.

## Faz 2 — Self-Healing Locator Motoru (tamamlandı)

- `@testflow/locator-engine` — UI'dan bağımsız saf DOM mantığı; kayıt (desktop)
  ve koşum (worker) aynı kodu paylaşır, tarayıcı sayfasına enjekte edilebilir.
- **Yakalama** (`captureCandidates`): spec 3.1'deki 7 stratejinin tamamı denenir,
  bulunanlar sabit öncelik sırası ve sabit confidence skorlarıyla saklanır.
  cssPath (en yakın stabil ata + nth-child zinciri) ve xpath (mutlak) her zaman
  üretilir → aday listesi asla boş kalmaz. Komşu bağlamı (`captureContext`)
  fuzzy match için ayrıca saklanır.
- **Dinamik id heuristiği** (`isDynamicId`): UUID, sonda 4+ ardışık rakam ve
  framework kalıpları (:r0:, ember123, mui-12, react-select-N, radix, ...).
  Karar notu: dinamik id "geriye atma" yerine aday listesinden tamamen
  çıkarılır — kuyruğu zaten cssPath/xpath kapsıyor ve bilinen-dinamik bir id'nin
  tekrar koşumda değeri sıfıra yakın; 3.1'in "id var VE heuristiği geçiyorsa"
  koşuluyla da tutarlı.
- **Çözümleyici** (`resolveElement`, spec 3.3): adaylar sabit sırayla denenir;
  0 veya 1'den fazla eşleşme → strateji başarısız, sıradakine geçilir. İlk aday
  dışıyla bulunursa `healed=true` + hangi stratejiyle bulunduğu raporlanır.
  Tümü başarısızsa komşu bağlamıyla deterministik fuzzy match (eşik altı veya
  eş-skor beraberliğinde bilinçli olarak eşleşme YOK — yanlış elemana tıklamak
  adım hatasından daha kötü). O da olmazsa `found=false` → adım failed.
  Bozuk seçiciler motoru çökertmez.
- **46 birim test** (vitest + jsdom): her strateji için ayrı yakalama testi,
  dinamik id için 24 pozitif/negatif örnek, healing zinciri simülasyonları
  (testid silindi→ariaLabel, çoklu eşleşme→sıradaki strateji, fuzzy kurtarma,
  fuzzy beraberlik reddi, bozuk seçici dayanıklılığı). Tamamı geçiyor.

## Faz 3 — Electron Recorder (tamamlandı)

- **Kayıt akışı**: "Yeni Senaryo" formu (ad + başlangıç URL'i) → "Kaydı Başlat" →
  Playwright ile kontrollü Chromium açılır ve URL'e gidilir. Pencerede sadece
  hafif "● Kayıt yapılıyor" rozeti var (canlı adım listesi bilinçli olarak YOK).
  Kullanıcı TARAYICI PENCERESİNİ KAPATTIĞINDA kayıt otomatik biter, dashboard'a
  dönülür ve adımlar gözden geçirme ekranında listelenir → "Senaryo Olarak Kaydet".
- **Olay yakalama** (`recorder-inject.ts`, esbuild ile tek IIFE olarak tüm
  çerçevelere enjekte edilir): click; type (input + blur, 600ms debounce,
  password otomatik `sensitive`); select (change, seçilen etiketle). Locator
  aday listesi + komşu bağlamı `@testflow/locator-engine` ile sayfa içinde üretilir.
- **Navigasyon**: tam sayfa + SPA tek kaynaktan, ana süreçte Playwright
  `framenavigated` ile (inject'te history sarmalanmaz — çift kayıt önlenir).
  Başlangıç URL'ine ilk gidiş adım sayılmaz; ardışık aynı URL tekilleştirilir.
- **iframe desteği**: frame zinciri Playwright binding kaynağından hesaplanır,
  adımın `frame` alanında saklanır — inject script çerçeve konumunu bilmek
  zorunda değil.
- **Dosya yükleme (spec Bölüm 6)**: Playwright `filechooser` native dialogu
  engeller; Electron'un kendi dosya seçicisi açılır; seçilen dosya `setInputFiles`
  ile akışa verilir; elemanın candidates listesi korunur, dosya
  `meta.pendingUpload`'da bekler — senaryo kaydedilirken file-tipi Test Data
  kaydına dönüştürülüp `dataBinding`'e bağlanacak (Faz 4/5).
- **UI**: teknik terim içermeyen Türkçe adım açıklamaları ("'Gönder' öğesine
  tıkla", hassas değerler '••••••'); ekranlar: ana sayfa (taslak listesi),
  form, kayıt sürüyor, gözden geçirme. Taslaklar backend entegrasyonuna kadar
  userData/drafts.json'da.
- **Testler**: RecorderSession için 6 birim test (navigasyon tekilleştirme,
  sıra normalizasyonu, sensitive, frame zinciri, upload bekletme) + inject
  bundle'ın jsdom'da uçtan uca smoke doğrulaması (click/type/select/rozet).
- NOT: Bu ortamda GUI açılamadığı için Chromium penceresi görsel doğrulanmadı;
  `pnpm dev:desktop` ile yerelde doğrulanmalı (önce
  `pnpm --filter @testflow/desktop exec playwright install chromium`).

## Faz 4 — Desktop Dashboard UI (tamamlandı)

- **Tasarım dili**: tek vurgu rengi (petrol yeşili), sakin nötr zemin, koyu
  kenar çubuğu; imza öğesi "adım rayı" (kayıt gözden geçirme, senaryo düzenleme
  ve koşum detayında aynı bileşen). Healed her yerde kehribar "İyileştirildi"
  çipi, hata kırmızı, başarı yeşil. Sistem yazı ailesi (Segoe UI öncelikli) —
  çevrimdışı masaüstünde webfont bağımlılığı yok. Bileşenler iç kitten
  (Button/Field/Card/Modal/Chip) gelir → tutarlı tasarım kuralı. Teknik terim
  (locator/XPath/selector) hiçbir ekranda geçmez; healed açıklaması kullanıcı
  dilinde: "Sayfa değişmişti; bu adım otomatik olarak yeni haline uyarlandı."
- **Kayıt/giriş**: e-posta+şifre; kayıt ekranında davet bağlantısı yapıştırma
  alanı (MVP'de web dashboard olmadığı için davetli kullanıcı linki uygulamaya
  yapıştırarak katılır — link'ten token otomatik ayıklanır).
- **Senaryolar**: klasör gruplu liste + etiket filtresi + yeni klasör; senaryo
  düzenleme ekranı: adımları görüntüle / sil / yukarı-aşağı sırala / test
  verisine bağla (set+alan seçici modal) / type adımlarını manuel "hassas"
  işaretle (spec 3.4). Kayıt akışı artık backend'e kaydeder (yerel drafts.json
  kaldırıldı).
- **Test Verileri**: set CRUD; alan editörü (metin/dosya tipi, hassas kilidi);
  dosya alanları Electron dosya seçicisiyle (files:pick IPC) eklenir — S3
  yüklemesi Faz 5'te, o zamana dek yerel yol saklanır.
- **Ortamlar** ve **Ekip** ekranları: ortam CRUD; üye listesi + rol çipleri
  (Yönetici/Üye), admin için e-posta ile davet ve üye çıkarma.
- **Koşumlar**: geçmiş listesi (durum/tarih/tetikleyen/ortam/kaynak
  Masaüstü|Bulut) ve detay ekranı (adım rayında sonuçlar, İyileştirildi ve
  Başarısız çipleri, hata mesajı, ekran görüntüsü bilgisi). Veri kaynağı olarak
  backend'e salt-okunur GET /runs ve GET /runs/:id eklendi (+3 entegrasyon
  testi, yazma uçları Faz 5-6'da).
- Doğrulama: tüm UI akışlarının API sözleşmesi canlı sunucuda smoke edildi
  (kayıt → veri seti → senaryo → adım bağlama/yeniden sıralama → runs listesi);
  18 backend + 46 motor + 6 desktop testi geçiyor; build/typecheck/lint temiz.

## Faz 5 — Yerel Hızlı Koşum + Bulut Senkronu (tamamlandı)

- **packages/runner** (mimari karar: masaüstü ve worker aynı koşum kodunu
  paylaşır, kopya yok): executeScenario — sayfa içi "bul-ve-işaretle" deseni
  (çözümleyici enjekte edilir, bulunan öğe geçici attribute ile işaretlenir,
  Playwright aksiyonu işaret üzerinden yapar), ortam bazlı URL yeniden yazımı
  (origin değişir, yol/parametre korunur), veri bağlama (text değer + file
  indirme), medya politikası: video YOK, ekran görüntüsü YALNIZCA başarısız
  adımda; hata sonrası kalan adımlar skipped. 8 birim test + gerçek Chromium
  ile E2E: testid'leri silinmiş sayfada ariaLabel/visibleText ile self-healing
  doğrulandı (14/14 assertion).
- **Backend**: storage soyutlaması (local disk / S3-uyumlu, anahtarlar
  `ws/{workspaceId}/...` önekiyle tenant-güvenli), POST /files (base64, 20MB) +
  GET /files (önek kontrolü), GET /test-data-sets/:id/resolved (koşum için
  maskesiz), POST /runs (yerel koşum senkronu — istisnasız her koşum buluta;
  hata ekran görüntüleri depoya), body limiti 30MB. +5 entegrasyon testi.
- **Desktop**: run:local IPC (senaryo/ortam/çözülmüş veriyi çeker, file'ları
  tmp'ye indirir, görünür Chromium'da koşar, sonucu POST /runs ile yazar),
  RunLaunchModal (ortam+veri seçimi, adım rayında GERÇEK ZAMANLI ilerleme),
  koşum detayında başarısız adımın ekran görüntüsü (auth'lu fetch → blob URL),
  test verisi file alanları kaydederken buluta yüklenir, kayıttaki upload
  adımları otomatik "«senaryo» dosyaları" veri setine dönüştürülüp bağlanır.

## Faz 6 — Bulut Çalıştırma Worker'ı (tamamlandı)

- **Backend**: POST /runs/dispatch — run satırı (queued, runSource: cloud) +
  BullMQ 'testflow-runs' kuyruğuna tam iş yükü (adımlar + ortam baseUrl +
  çözülmüş test verisi); kuyruk erişilemezse run geri alınır ve anlaşılır 503.
- **apps/worker**: BullMQ Worker (WORKER_CONCURRENCY ile paralel), headless
  Chromium + @testflow/runner, sonuç DOĞRUDAN Postgres + depoya (spec gereği;
  backend API'ye bağımlı değil), çökme durumunda açıklayıcı tek sonuç satırı.
  Processor bağımlılık-enjeksiyonlu → gerçek Postgres'e karşı 2 entegrasyon
  testi. file test verisi depodan indirilir.
- **Dağıtım**: worker Dockerfile (Playwright resmi imajı — tarayıcı gömülü),
  backend Dockerfile, docker-compose.yml (Postgres+Redis+MinIO+backend+worker;
  `--scale worker=N` ile yatay ölçek).
- **E2E doğrulama**: dispatch → kuyruk → worker → gerçek tarayıcı → DB hattı
  canlı koşuldu; sonuç status=passed, source=cloud, healed=[ariaLabel].

## Faz 7 — Entegrasyon + Cila (tamamlandı)

- docs/manuel-test-plani.md: 15 adımlı uçtan uca manuel senaryo (davet →
  kayıt → düzenleme → veri bağlama → yerel/bulut koşum → hata + healing) ve
  Bölüm 4 kabul kriterleri denetim listesi.
- docs/teknik-borc.md: bilinen eksikler dürüst listelendi (synchronize→
  migration, at-rest şifreleme, JWT refresh yok, manuel assertion kaydı eksik,
  derin iframe zinciri, sayfalama yok, kod imzalama yok, Chromium pakete
  gömülü değil, rate limiting/audit yok).
- UI/UX gözden geçirme düzeltmesi: modallar Esc ile kapanır, role=dialog +
  aria-modal eklendi (klavye navigasyonu / erişilebilirlik).

## Faz 8 — Paketleme ve Dağıtım (tamamlandı)

- electron-builder: yalnızca Windows NSIS hedefi (Bölüm 9 kararı), appId
  com.testflow.desktop, artefakt `TestFlow-Kurulum-x.y.z.exe`,
  `dist:win` script'i, çıktı release/.
- electron-updater: yalnızca paketli sürümde (app.isPackaged) sessiz
  checkForUpdatesAndNotify; dağıtım kanalı GitHub Releases yapılandırıldı —
  gerekçe docs/kurulum-rehberi.md'de (electron-updater'ın birinci sınıf
  sağlayıcısı, latest.yml otomatik, sunucusuz/ücretsiz; S3 alternatifinin ne
  zaman mantıklı olduğu da anlatıldı).
- docs/kurulum-rehberi.md: kod imzalama olmadığı için SmartScreen "bilinmeyen
  yayımcı" uyarısının adım adım açıklaması ("Ek bilgi → Yine de çalıştır"),
  ilk kayıtta Chromium indirme notu, sürüm çıkarma talimatı.
- İlk açılış giriş ekranına düşer (oturum kapısı mimarinin varsayılanı).
- Not: .exe üretimi Linux geliştirme ortamında yapılamaz; config şeması ve
  electron-builder CLI doğrulandı, paket Windows makine/CI'da alınır.
