# TestFlow Kurulum Rehberi (Windows)

## Kurulum
1. `TestFlow-Kurulum-x.y.z.exe` dosyasını indirin ve çalıştırın.
2. Kurulum dizinini onaylayın; kurulum bitince TestFlow açılır ve **giriş
   ekranı** karşılar. Hesabınız yoksa "Hesap oluştur"u kullanın; ekibinizden davet
   aldıysanız davetin geldiği e-posta adresiyle kayıt olun — ekibinize
   otomatik katılırsınız.
3. Kayıt tarayıcısı (Chromium) kurulum paketine gömülüdür — ek indirme veya
   kurulum gerekmez, çevrimdışı ortamda da çalışır.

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
TestFlow açılışta, IT ekibinizin belirlediği şirket içi güncelleme adresini
arka planda kontrol eder; yeni sürüm indiğinde sistem bildirimi görürsünüz ve
uygulama bir sonraki açılışta güncellenir. Elle bir şey yapmanız gerekmez.
(Güncelleme adresi kurulumda gelen yapılandırmadan okunur; adres tanımlı
değilse uygulama güncelleme denemez — bu bir hata değildir.)

## İlk açılışta "Sunucu adresi" ekranı görürseniz
IT ekibiniz yapılandırma dosyasını dağıtmadıysa uygulama ilk açılışta bir kez
sunucu adresini sorar. Yöneticinizin ilettiği adresi (örn.
https://testflow.sirket.local) yazıp "Bağlan ve Kaydet" deyin — bağlantı
sınanır ve bir daha sorulmaz.

## Ekibe katılım
Davet e-postası aldıysanız: uygulamayı kurun ve "Hesap oluştur" adımını
DAVETİN GELDİĞİ e-posta adresiyle tamamlayın — ekibinize otomatik
katılırsınız. Ayrıca bir bağlantı/kod girmeniz gerekmez.

## Şifrenizi unutursanız
Giriş ekranındaki "Şifremi unuttum" bağlantısı ile e-postanıza 6 haneli bir
kod gelir (15 dk geçerli); kod + yeni şifrenizle hesabınıza yeniden erişirsiniz.

---
*Sürüm çıkarma ve sunucu kurulumu (IT/geliştirici): docs/it-kurulum.md*
