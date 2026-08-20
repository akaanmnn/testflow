# Recorder Mekanizması — Teknik Spesifikasyon (Taslak v1)

> Bu doküman, no-code test kayıt eklentisinin (Chrome Extension) ve self-healing locator motorunun implementasyonu için hazırlanan teknik prompt taslağıdır. Kod yazımına başlamadan önce birlikte iterasyon yapılacaktır.

## 1. Amaç

Kod bilmeyen bir QA kullanıcısının, bir web uygulamasında gerçekleştirdiği aksiyonları (tıklama, yazma, sayfa geçişi vb.) tıklayarak kaydetmesi ve bu kaydın arka planda **kırılmaya dayanıklı (self-healing)** bir test senaryosuna dönüşmesi.

Kullanıcı locator/selector kavramıyla hiç uğraşmaz — bu karmaşıklık tamamen sistem tarafından, kayıt anında otomatik olarak yönetilir.

## 2. Yakalanacak Aksiyon Tipleri (v1 kapsamı)

| Aksiyon | Tetikleyici DOM olayı | Notlar |
|---|---|---|
| `click` | `click` | Buton, link, checkbox, radio, herhangi bir tıklanabilir eleman |
| `type` | `input` + `blur` (debounce ile) | Metin alanları, textarea |
| `select` | `change` | `<select>` dropdown |
| `upload` | `click` üzerine `input[type=file]` tespiti | Native OS dialogu engellenir, uygulamanın kendi dosya seçicisi açılır — bkz. Bölüm 6 |
| `navigate` | `history.pushState` / tam sayfa yükleme dinleyicisi | SPA route değişimi + klasik navigasyon |
| `assert` | Kullanıcı sağ tık menüsünden manuel ekler | "Bunun göründüğünü doğrula" / "Bu metni doğrula" |
| `assert` (otomatik öneri) | Form submit sonrası veya URL değişimi sonrası | Sistem otomatik önerir, kullanıcı onaylar/reddeder — bkz. Bölüm 5 |

Kapsam dışı (v1): hover, drag&drop, klavye kısayolları, çoklu sekme/pencere.

## 3. Locator Yakalama Stratejisi (Self-Healing'in Temeli)

### 3.1 Öncelik Sırası

Her elemanda kayıt anında **aşağıdaki stratejilerin tamamı** denenir ve bulunanlar bir aday listesi (`candidates`) olarak saklanır. Sıra, çalışma zamanındaki deneme önceliğini belirler:

1. **`testid`** — `data-testid`, `data-test`, `data-cy`, `data-qa` attribute'larından biri varsa
2. **`ariaLabel`** — `aria-label` veya erişilebilir rol+isim (accessible name) varsa
3. **`stableId`** — `id` attribute'u var VE dinamik-id heuristiğini geçiyorsa (bkz. 3.2)
4. **`visibleText`** — Eleman buton/link/etiket ise, görünür metin içeriği (normalize edilmiş, kısaltılmış)
5. **`nameAttr`** — Form elemanlarında `name` attribute'u
6. **`cssPath`** — Yapısal CSS yolu (en yakın stabil ata + nth-child zinciri)
7. **`xpath`** — Son çare, mutlak XPath

### 3.2 Dinamik ID Tespiti (Heuristik)

Bir `id` şu kalıplardan birine uyuyorsa "dinamik" sayılır ve öncelik listesinde otomatik olarak geriye atılır:
- UUID formatı (`[0-9a-f]{8}-[0-9a-f]{4}-...`)
- Sondan başa doğru 4+ ardışık rakam (`input-83921`, `react-select-2-input`)
- Genel framework-üretimi kalıpları (`:r0:`, `ember123`, `mui-12`)

### 3.3 Çalışma Zamanı Davranışı (Self-Healing)

1. Kayıtlı `candidates` listesindeki ilk strateji denenir.
2. Eleman bulunamazsa veya birden fazla eşleşme dönerse, sıradaki stratejiye geçilir.
3. Hiçbiri çalışmazsa: kayıt anındaki komşu eleman bağlamı (parent metni, sibling sırası) kullanılarak **fuzzy match** denenir.
4. Bir strateji ilk denemede başarısız olup fallback ile bulunduysa, bu durum çalıştırma raporunda **"iyileştirildi" (healed)** etiketiyle kullanıcıya gösterilir — şeffaflık için önemli, kullanıcı neyin kırılıp otomatik düzeldiğini görmeli.
5. Tüm stratejiler başarısız olursa test adımı `failed` olarak işaretlenir, ekran görüntüsü + DOM snapshot raporda saklanır.

## 4. Veri Formatı (JSON Şema — Taslak)

```json
{
  "testId": "uuid",
  "steps": [
    {
      "stepId": "uuid",
      "action": "click",
      "frame": null,
      "candidates": [
        { "strategy": "testid", "value": "[data-testid='submit-btn']", "confidence": 1.0 },
        { "strategy": "ariaLabel", "value": "role=button[name='Gönder']", "confidence": 0.9 },
        { "strategy": "visibleText", "value": "text='Gönder'", "confidence": 0.6 },
        { "strategy": "cssPath", "value": "form > div:nth-child(3) > button", "confidence": 0.3 }
      ],
      "meta": { "tagName": "button", "recordedText": "Gönder" }
    }
  ]
}
```

`frame`: null ise ana dokümanda, değilse iframe içindeki elemanın çerçeve yolunu tutar (bkz. Bölüm 6).

`dataBinding` (opsiyonel): `type` veya `upload` aksiyonlarında, sabit değer yerine bir Test Data kaydına referans verildiğinde kullanılır — örn. `{ "testDataSetId": "uuid", "key": "kullaniciAdi" }`. Bu alan varsa çalışma zamanında sabit değer yerine bu kayıttan okunan veri kullanılır.

## 5. Otomatik Assertion Önerisi

Kullanıcı manuel assertion eklemek zorunda değil. Sistem şu iki kritik noktada **otomatik öneri** sunar (kullanıcı tek tıkla onaylar/reddeder, otomatik eklemez):

- **Form submit sonrası**: Sayfa değişti mi / bir başarı mesajı belirdi mi kontrolü öner
- **URL değişimi sonrası**: Yeni URL'nin beklenen pattern'e uyup uymadığını doğrulayan bir assertion öner

## 6. Zor Durumlar (v1 Kapsamına Dahil)

- **Standart HTML elemanları**: Tam destek
- **iframe içi elemanlar**: Destekleniyor — `candidates` yapısına `frame` alanı eklenir, frame'e ulaşmak için frame zinciri (nested iframe path) kaydedilir
- **Dosya yükleme (`input[type=file]`)**: OS'nin native dosya seçme penceresi otomasyon araçları tarafından görülemez. Bu yüzden tıklama algılandığında native dialog **engellenir**, bunun yerine uygulamanın kendi dosya seçicisi açılır. Seçilen dosya bir Test Data kaydına (file tipi) dönüştürülür; adımın `candidates` alanı yerine `dataBinding` alanı bu kayda referans verir. Çalışma zamanında worker, dosyayı indirip Playwright'ın `setInputFiles` metoduyla kullanır.
- Kapsam dışı (v2+): Shadow DOM / web component, drag&drop

## 7. Kararlar — Güncel Durum

Aşağıdaki noktalar `gereksinim-analizi.md` içinde netleştirildi, referans olarak buraya not düşülüyor:

- **UI akışı**: Kayıt sırasında canlı adım önizleme paneli yok — kullanıcı senaryo adı + başlangıç URL'i girer, kaydı başlatır, pencereyi kapattığında kayıt sonlanır ve adımlar bir gözden geçirme ekranında listelenir (bkz. gereksinim-analizi.md Bölüm 3.2, 8)
- **Hassas veri maskeleme**: `input type="password"` otomatik + kullanıcı manuel işaretleme (bkz. Bölüm 3.4)
- **Confidence skoru kullanımı**: Sadece sabit sıralama için, skor bazlı karmaşık mantık yok (bkz. gereksinim-analizi.md Bölüm 8)
- **Healed adımların gösterimi**: Run detay ekranında adım bazlı "iyileştirildi" etiketi ile gösterilir (bkz. Bölüm 3, gereksinim-analizi.md 3.6)
