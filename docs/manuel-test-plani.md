# Uçtan Uca Manuel Test Senaryosu (Faz 7)

Amaç: kayıt → düzenleme → test data bağlama → yerel koşum → bulut koşum →
sonuç görüntüleme akışının tamamını gerçek ortamda doğrulamak.

## Ön hazırlık
1. `docker compose up postgres redis minio` (veya yerel Postgres+Redis) — MinIO
   kullanılacaksa `testflow` bucket'ını konsoldan (localhost:9001) oluşturun.
2. `apps/backend/.env` hazırlayın, `pnpm dev:backend`.
3. Worker: `pnpm --filter @testflow/worker build && node apps/worker/dist/main.js`
   (veya `docker compose up worker`).
4. Masaüstü: `pnpm --filter @testflow/desktop exec playwright install chromium`,
   ardından `pnpm dev:desktop`.

## Adımlar ve beklenen sonuçlar

| # | Yapılacak | Beklenen |
|---|---|---|
| 1 | Uygulamayı açın | Giriş/Hesap oluştur ekranı gelir |
| 2 | "Hesap oluştur" ile kayıt olun (ekip adı verin) | Dashboard açılır; Ekip ekranında kendiniz "Yönetici" rozetiyle görünürsünüz |
| 3 | Ekip ekranından ikinci bir e-posta davet edin | "Davet e-postası gönderildi" bildirimi; console mailer'da davet linki loglanır |
| 4 | (İkinci kullanıcı) daveti kayıt formuna yapıştırıp hesap açın | Aynı workspace'e "Üye" olarak katılır; ekip listesinde iki kişi görünür |
| 5 | Ortamlar → "Staging" adıyla test uygulamanızın adresini ekleyin | Listede görünür |
| 6 | Senaryolar → Yeni Senaryo → ad + başlangıç adresi → Kaydı Başlat | Chromium açılır, sağ üstte "● Kayıt yapılıyor" rozeti; canlı adım listesi YOK |
| 7 | Sayfada gezinin: bir alana yazın, bir şifre alanına yazın, bir seçim yapın, bir `input[type=file]`'a tıklayın | Dosya için OS penceresi DEĞİL uygulamanın seçicisi açılır; dosyayı seçin |
| 8 | Tarayıcı penceresini kapatın | Uygulama öne gelir, gözden geçirme ekranında adımlar Türkçe ve tekniksiz listelenir; şifre "••••••" |
| 9 | "Senaryo Olarak Kaydet" | Senaryo listesinde görünür; yüklediğiniz dosya otomatik "«senaryo adı» dosyaları" veri setine dönüşmüş, adım bağlanmıştır |
| 10 | Senaryoyu açın: bir adımı silin, iki adımın yerini değiştirin, yazma adımını bir test verisi alanına bağlayın, Kaydet | Değişiklikler tekrar açıldığında korunur; bağlı adımda "Veriye bağlı" çipi |
| 11 | "Çalıştır" → ortam + veri seti seçin → "Masaüstünde Çalıştır" | Chromium açılır; modalda adımlar gerçek zamanlı "Çalışıyor→Tamam" akar; bitince koşum detay ekranına düşersiniz |
| 12 | Koşum detayını inceleyin | Kaynak "Masaüstü"; UI değiştiyse ilgili adımda kehribar "İyileştirildi" çipi + açıklama |
| 13 | Aynı senaryoda "Bulutta Çalıştır" | "Sıraya alındı" bildirimi; Koşumlar ekranında önce "Sırada/Çalışıyor", worker bitirince "Başarılı/Başarısız", kaynak "Bulut" |
| 14 | Kasıtlı hata: hedef uygulamada bir butonun adını değiştirip tüm izlerini kaldırın, koşun | Adım "Başarısız", altında hata anının ekran görüntüsü; sonraki adımlar "Atlandı" |
| 15 | İkinci kullanıcı ile giriş yapın | Aynı senaryolar, veri setleri ve TÜM koşum geçmişi (yerel dahil) görünür |

## Kabul kriterleri (Bölüm 4 hızlı denetim)
- Hiçbir ekranda locator/XPath/selector kelimesi yok ✔
- Tüm ekranlar aynı bileşen dili (kart, çip, adım rayı) ✔
- Koşum ilerlemesi gerçek zamanlı ✔ (kayıtta canlı liste bilinçli olarak yok ✔)
- Klavye ile gezinme: Tab ile alanlar, Enter ile formlar, Esc ile modallar ✔
