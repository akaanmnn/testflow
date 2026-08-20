# Test Otomasyon Platformu — MVP Gereksinim Analizi

## 1. Ürün Konumlandırması

- **Kim için**: Kod yazamayan (non-teknik) QA ekipleri
- **İş modeli**: SaaS — diğer QA ekiplerine satılacak
- **Kapsam**: Web UI test otomasyonu
- **Farklılaşma (hero feature)**: Self-healing locator — UI değiştiğinde testler otomatik olarak kırılmadan devam eder, kullanıcı test bakımıyla uğraşmaz
- **Mimari model**: Masaüstü uygulaması (kayıt/yazım) + bulut backend (paylaşım, depolama, resmi koşum) — Postman / Katalon Studio + TestOps modeline benzer hibrit yapı

## 2. Genel Mimari

```
[Masaüstü Uygulaması (Electron)]
   ├── Dashboard UI (senaryolar, test data, run geçmişi)
   ├── Playwright ile kontrol edilen Chromium penceresi (kayıt için)
   └── Yerel "hızlı koşum" motoru
          │
          │  (API — her zaman senkron)
          ▼
[Bulut Backend (Node.js + NestJS)]
   ├── Auth + Workspace/rol yönetimi
   ├── E-posta servisi (davet, bildirim) — SendGrid/Postmark/SES gibi üçüncü parti
   ├── Senaryo / Test Data / Environment CRUD
   ├── Kuyruk (Redis + BullMQ)
   └── Bulut çalıştırma worker'ları (Playwright + Docker, paralel)
          │
          ▼
   [Postgres (yapısal veri) + S3 (başarısız adım ekran görüntüleri, file test data)]
```

**Kritik prensip**: Koşum nerede çalışırsa çalışsın (yerel hızlı koşum ya da bulut worker), sonuç her zaman buluta yazılır. Ekip her koşumu görür; yerel koşumlar `runSource: local` etiketiyle ayırt edilir.

**Arayüz prensibi**: MVP'de **ayrı bir web dashboard yok**. Masaüstü uygulaması, kullanıcının ihtiyaç duyacağı her işlemi (senaryo kaydı, test data yönetimi, ortam yönetimi, koşum başlatma, run geçmişi görüntüleme, workspace/ekip yönetimi) kapsayan **tek ve yeterli arayüzdür**. Bulut backend yalnızca senkronizasyon, depolama ve paralel koşum motoru olarak çalışır; kendi başına bir kullanıcı arayüzü sunmaz (bu, v2'de ayrı bir web dashboard olarak eklenebilir, ama MVP'nin önkoşulu değildir).

## 3. Fonksiyonel Gereksinimler

### 3.1 Dashboard
- Senaryo listesi — **klasör/etiket** ile gruplanabilir (ör. "Login testleri", "Checkout testleri")
- Test data listesi
- Test run geçmişi (durum, tarih, tetikleyen kullanıcı, ortam)
- Environment (ortam) listesi ve yönetimi
- Workspace/ekip yönetimi ekranı (bkz. 3.7)

### 3.2 Senaryo Kaydı (Recorder)
- Kullanıcı dashboard'da "Yeni Senaryo" der, açılan formda **senaryo adı** ve **başlangıç URL'i** girer
- "Kaydı Başlat" dendiğinde uygulama, Playwright ile kontrollü bir Chromium penceresi açar ve verilen URL'e gider
- Pencerede hafif bir **"● Kayıt yapılıyor" göstergesi** bulunur (canlı adım listesi yok — MVP'de sadelik ve teknik risk azaltma için bilinçli tercih)
- Kullanıcı normal şekilde gezinir; tüm aksiyonlar (click, type, select, navigate, file upload) sessizce arka planda kaydedilir
- Kullanıcı **tarayıcı penceresini kapattığında** kayıt otomatik sonlanır — ayrı bir "durdur" butonuna gerek yok
- Ana dashboard'a otomatik dönülür; kaydedilen adımlar bir **gözden geçirme ekranında** listelenir
- Kullanıcı burada adımları inceler, gerekirse siler/yeniden sıralar, veri girilen alanları test data'ya bağlar ve **"Senaryo Olarak Kaydet"** der
- Desteklenen aksiyonlar: click, type, select, navigate, **file upload**, manuel assertion; form submit / URL değişiminde otomatik assertion önerisi
- **Dosya yükleme özel akışı**: OS'nin native dosya seçme penceresi tarayıcı otomasyonu tarafından görülemediği için, kayıt sırasında bir `<input type="file">` alanına tıklama algılandığında **native dialog engellenir** ve bunun yerine **uygulamanın kendi dosya seçici penceresi** açılır. Kullanıcının seçtiği dosya otomatik olarak bir Test Data kaydına (file tipi) dönüştürülür ve adım bu kayda bağlanır (bkz. 3.4)

### 3.3 Locator Stratejisi / Self-Healing
*(Önceki iterasyonda detaylandırıldı — bkz. `recorder-mekanizmasi-spec.md`)*
- Öncelik sırası: `data-testid` → `aria-label` → stabil `id` → görünür metin → `name` → CSS yolu → XPath
- Dinamik id heuristiği ile otomatik id'ler elenir
- Çalışma anında sırayla denenir, "healed" (iyileştirilen) adımlar raporda şeffaf şekilde gösterilir

### 3.4 Test Data Yönetimi
- Kayıt sırasında veri girilen alanlar (text input, file upload) **test data'ya bağlanabilir** — sabit değer yerine adlandırılmış bir değişkene referans verilir
- Desteklenen veri tipleri: **text, file**
- Test data, senaryodan bağımsız yönetilir — aynı senaryo farklı data setleriyle tekrar koşulabilir
- File tipi veriler uygulamanın yerel dosya seçicisiyle eklenir, bulutta S3'e yüklenir; koşum sırasında (yerel veya bulut fark etmeksizin) worker bu dosyayı indirip `setInputFiles` ile kullanır
- Hassas veri maskeleme: `input type="password"` alanları **otomatik** maskelenir; kullanıcı ayrıca herhangi bir alanı **manuel** olarak "hassas" işaretleyebilir

### 3.5 Ortam (Environment) Yönetimi
- Workspace düzeyinde ortam tanımlanabilir (ör. "Staging" → `https://staging.acme.com`, "Prod" → `https://acme.com`)
- Senaryo koşulurken hangi ortamda çalışacağı seçilir; senaryo adımlarındaki mutlak URL yerine ortamın base URL'i kullanılır

### 3.6 Test Run (Koşum)
- **Hızlı koşum**: Masaüstünde, yerelde tek seferlik çalışır — kayıt sonrası anında doğrulama için
- **Resmi koşum**: Bulut worker'larında (paralel çalışabilir) — dashboard'dan **manuel tetikleme** ile (zamanlama MVP'de yok, bkz. Bölüm 7)
- Her koşum: seçilen ortam + (opsiyonel) test data seti ile parametrelenir
- Run detay ekranı: adım adım sonuç, healed adımlar, hata mesajı
- **Medya kaydı politikası (maliyet kontrolü)**: Video kaydı MVP kapsamında **yok**. Yalnızca **başarısız olan adımlarda** ekran görüntüsü alınır — her adımda değil. Bu, S3 depolama ve worker kaynak maliyetini kontrol altında tutmak için bilinçli bir tercihtir (v2'de video değerlendirilebilir)
- **Tüm run sonuçları, kaynağı ne olursa olsun buluta senkronize olur** (istisnasız)

### 3.7 Hesap ve Ekip Yönetimi
- **Kavram netliği**: MVP'de ayrı bir "proje" kavramı yok — `Workspace` doğrudan bir ekip/proje sınırını temsil eder. Bir workspace'teki tüm üyeler (rolü ne olursa olsun) o workspace'in tüm senaryolarını, test data'sını, ortamlarını ve run geçmişini görür. Aynı workspace içinde birbirinden izole birden fazla proje desteklenmez (v2'de değerlendirilebilir).
- **Kayıt/giriş**: E-posta + şifre ile hesap oluşturma ve giriş (MVP'de sosyal giriş/SSO yok — Google auth v2'ye bırakıldı, bkz. Bölüm 7)
- İlk hesap oluşturulduğunda otomatik olarak bir **Workspace** oluşturulur, kullanıcı bu workspace'in `admin`'i olur
- **Üye davet etme**: Admin, e-posta adresiyle yeni üye davet edebilir; sistem üçüncü parti bir e-posta servisi (SendGrid/Postmark/SES gibi) üzerinden davet bağlantısı gönderir; davet edilen kişi bağlantıya tıklayıp hesap oluşturur ve otomatik olarak ilgili workspace'e üye (`member`) olarak eklenir
  - Davet bağlantısı **süresiz geçerlidir** (MVP'de basitlik için — son kullanma tarihi yok)
  - Davet durumu (gönderildi/bekliyor) **ayrıca takip edilmez** — kişi kabul edip katıldığında ekip listesinde görünür, kabul etmeden önce görünmez
  - Bir kullanıcı **sadece bir workspace'e** ait olabilir (MVP'de basitlik için — kişi zaten başka bir workspace'e kayıtlıysa yeni davet kabul edilemez, kullanıcıya bilgi mesajı gösterilir)
- **Roller**: `admin` (üye davet/çıkarma, ortam/workspace ayarları) ve `member` (senaryo/test data/run üzerinde çalışma) — MVP'de sadece bu iki rol yeterli, daha granüler izin sistemi v2'ye bırakılır

## 4. Fonksiyonel Olmayan Gereksinimler

- **Arayüz sadeliği**: Hedef kitle non-teknik QA olduğu için arayüz minimum bilişsel yük gerektirmeli — gereksiz teknik terim (locator, XPath, CSS selector gibi kavramlar) kullanıcıya asla gösterilmemeli
- **Tutarlı tasarım dili**: Tüm ekranlarda (dashboard, kayıt, test data, run detay) aynı bileşen kütüphanesi, aynı boşluk/tipografi kuralları kullanılmalı
- **Anında geri bildirim**: Koşum sırasında ilerleme (hangi adımda olunduğu) gerçek zamanlı gösterilmeli. (Kayıt sırasında canlı adım listesi **yok** — bkz. Bölüm 8, bilinçli bir sadelik tercihi.)
- **Erişilebilirlik**: Standart masaüstü uygulama erişilebilirlik pratiklerine (klavye navigasyonu, kontrast oranları) uyulmalı

## 5. Yüksek Seviye Veri Modeli

| Varlık | Açıklama |
|---|---|
| `Workspace` | Ekip / kiracı (multi-tenant) |
| `User` | Workspace üyesi, rol (admin/member) |
| `Environment` | Workspace'e ait ortam (isim + base URL) |
| `Folder` / `Tag` | Senaryoları gruplama |
| `Scenario` | Kayıtlı test senaryosu, bir klasöre bağlı |
| `Step` | Senaryoya ait tek aksiyon; `candidates` locator listesi, opsiyonel `dataBinding` |
| `TestDataSet` | Adlandırılmış veri koleksiyonu (key-value, text/file) |
| `Run` | Koşum kaydı: scenario + environment + (opsiyonel) testDataSet, `runSource: local\|cloud` |
| `RunStepResult` | Run içindeki her adımın sonucu: durum, healed mi, ekran görüntüsü, hata |

## 6. Teknoloji Yığını (Güncel)

- **Masaüstü uygulama**: Electron + React (dashboard UI) + Playwright (Chromium kontrolü ve kayıt)
- **Backend**: Node.js + NestJS
- **Kuyruk**: Redis + BullMQ
- **Bulut çalıştırma**: Playwright + Docker container'lar (paralel worker'lar)
- **Veritabanı**: Postgres (tenant_id ile multi-tenant izolasyon)
- **Dosya depolama**: S3-uyumlu obje depolama (başarısız adım ekran görüntüleri, file-type test data)
- **Kimlik doğrulama**: JWT + workspace/rol yapısı
- **E-posta servisi**: SendGrid/Postmark/Amazon SES (davet e-postaları için) — tercih Faz 1'de gerekçelendirilecek

## 7. MVP Kapsamı — Güncel Sınırlar

**İçeride:**
- Electron tabanlı kayıt + dashboard
- Self-healing locator motoru
- Test data yönetimi (text, file)
- Ortam (environment) yönetimi
- Klasör/etiket ile senaryo gruplama
- Yerel hızlı koşum + bulut resmi koşum (ikisi de buluta senkron)
- Hassas veri maskeleme (otomatik + manuel)
- Run detay ekranı (adım bazlı sonuç, healed etiketi, ekran görüntüsü)

**Dışarıda (v2+):**
- Çoklu tarayıcı desteği (Firefox/Safari)
- Native CI/CD entegrasyonları (sadece webhook/API stub)
- API testleri, mobil testler
- Veri odaklı çoklu satır test data (aynı senaryoyu N farklı veri satırıyla otomatik koşma) — MVP'de tek data seti/koşum yeterli
- Zamanlanmış koşum (cron) — MVP'de manuel tetikleme yeterli, sonraya bırakılabilir
- Shadow DOM / web component desteği
- SSO / kurumsal auth
- Google auth / sosyal giriş — Electron'da OAuth redirect akışı (özel URL şeması veya yerel sunucu) gerektirdiği için ek karmaşıklık; MVP'de sadece e-posta/şifre yeterli

## 8. Kapanan Kararlar (Bu İterasyonda Netleşti)

- **Kayıt UX**: Canlı adım önizleme paneli yok — sadelik ve teknik risk azaltma için. Kullanıcı senaryo adı + başlangıç URL'i girer, kaydı başlatır; pencerede hafif bir "kayıt yapılıyor" göstergesi bulunur. **Tarayıcı penceresini kapatmak** kaydı sonlandırır (ayrı durdur butonu yok). Ardından dashboard'da bir gözden geçirme ekranında adımlar listelenir ve kullanıcı burada inceleyip kaydeder.
- **Confidence skoru kullanımı**: Sadece **sabit sıralama** için kullanılır — çalışma zamanında adaylar skora göre sırayla denenir, ilk çalışan kullanılır. Skor bazlı karmaşık kombinasyon mantığı MVP kapsamı dışında.
- **Zamanlanmış koşum**: MVP'de yok, v2'ye bırakıldı (Bölüm 7'deki "Dışarıda" listesine taşındı, netlik için ayrıca teyit edildi).
- **File-type test data**: Kayıt sırasında uygulamanın kendi dosya seçicisi açılır, seçim otomatik Test Data'ya kaydedilir (bkz. 3.2, 3.4).

## 9. Paketleme ve Dağıtım

- **Hedef platform (MVP)**: Sadece **Windows** (`.exe` kurulum dosyası) — hedef kitlenin çoğu kurumsal QA ortamında Windows kullanıyor. macOS/Linux v2'ye bırakıldı.
- **Paketleme aracı**: `electron-builder`
- **Kod imzalama**: MVP'de **yok**. Kurulumda Windows'un "Bilinmeyen yayımcı" uyarısı görünecek, kullanıcı bunu geçmek zorunda kalacak. Bu bilinçli bir maliyet/hız tercihi — kod imzalama sertifikası (yıllık maliyet + doğrulama süreci) v2'de eklenecek.
- **Otomatik güncelleme**: MVP'de **var** — `electron-updater` ile. Kullanıcı yeni sürümü manuel indirip kurmak zorunda kalmaz, uygulama arka planda güncellenir. Güncelleme dosyalarının barındırılacağı bir yer gerekiyor (S3 veya GitHub Releases değerlendirilebilir).

Bu iterasyonla birlikte MVP gereksinim analizi **tamamlandı**. Bir sonraki adım: bu dokümanı ve `recorder-mekanizmasi-spec.md` dosyasını temel alan, kodlamaya başlamak için kullanılacak nihai teknik prompt.
