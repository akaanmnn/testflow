# TestFlow Kurulum Rehberi (Windows)

## Kurulum
1. `TestFlow-Kurulum-x.y.z.exe` dosyasını indirin ve çalıştırın.
2. Kurulum dizinini onaylayın; kurulum bitince TestFlow açılır ve **giriş
   ekranı** karşılar. Hesabınız yoksa "Hesap oluştur"u kullanın; ekibinizden davet
   aldıysanız davetin geldiği e-posta adresiyle kayıt olun — ekibinize
   otomatik katılırsınız.
3. İlk senaryo kaydınızda uygulama, kayıt tarayıcısını (Chromium) bir defaya
   mahsus indirir (~150MB). İnternet bağlantısı gerektirir; kurulum paketine
   gömülmesi yol haritasındadır (bkz. docs/teknik-borc.md).

## "Bilinmeyen yayımcı" uyarısı hakkında
TestFlow MVP sürümü **kod imzalama sertifikası içermez** (bilinçli kapsam
kararı). Bu nedenle Windows SmartScreen kurulumda şu uyarıyı gösterebilir:

> "Windows kişisel bilgisayarınızı korudu — Tanınmayan uygulama başlatılmak istendi"

Bu, dosyanın zararlı olduğu anlamına gelmez; yalnızca imzasız olduğunu
belirtir. Devam etmek için:

1. Uyarı penceresinde **"Ek bilgi"** (More info) bağlantısına tıklayın.
2. Açılan görünümde **"Yine de çalıştır"** (Run anyway) düğmesine basın.

Dosyayı yalnızca ekibinizin paylaştığı resmi bağlantıdan indirdiyseniz bu
adımlar güvenlidir. İmzalı sürüm yayınlandığında bu uyarı kalkacaktır.

## Otomatik güncellemeler
TestFlow açılışta arka planda yeni sürüm kontrolü yapar; güncelleme indiğinde
sistem bildirimi görürsünüz ve uygulama bir sonraki kapatılışta güncellenir.
Elle bir şey yapmanız gerekmez.

### Güncelleme dağıtım kanalı: neden GitHub Releases?
MVP için **GitHub Releases** öneriyor ve varsayılan olarak yapılandırıyoruz:

- electron-updater'ın birinci sınıf desteklediği sağlayıcıdır: `latest.yml` +
  kurulum dosyasını `electron-builder --publish` tek komutla üretir/yükler;
  ayrıca bir sunucu, bucket politikası veya CDN yapılandırması gerekmez.
- Ücretsizdir ve sürüm geçmişi/artefakt saklama otomatiktir.
- Alternatif olan **S3/CloudFront**, özel alan adı ve indirme metriği gibi
  ihtiyaçlar doğduğunda mantıklıdır; ancak bucket erişim politikası, `latest.yml`
  yönetimi ve maliyet takibi ekler. Kapalı kaynak dağıtımda GitHub'ın private
  repo release'leri işletme hesabıyla yine kullanılabilir.

Geçiş gerekirse `apps/desktop/package.json > build.publish` alanında provider
değiştirmek yeterlidir; uygulama kodu değişmez.

## Sürüm çıkarma (geliştirici notu)
```bash
# Windows makinede veya Windows runner'lı CI'da:
pnpm --filter @testflow/desktop dist:win        # release/ altına .exe üretir
# GitHub Releases'e yayınlamak için: GH_TOKEN=... electron-builder --win --publish always
```
Not: NSIS hedefi Linux/macOS üzerinde ancak Wine ile üretilebilir; önerilen yol
Windows CI runner'dır.
