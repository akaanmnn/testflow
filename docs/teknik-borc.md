# Bilinen Eksikler / Teknik Borç (Faz 7)

## Güvenlik / veri
- **Şema yönetimi**: TypeORM `synchronize: true` — üretim öncesi migration'a
  geçilmeli (ilk migration + CI adımı).
- **Adım değerleri düz metin**: type adımlarının `value`'su (hassas işaretli
  olsa da) DB'de düz metin. UI/rapor maskeliyor; at-rest şifreleme v2.
- **JWT**: 7 gün tek token; refresh/iptal listesi yok. Üye çıkarılınca mevcut
  token süresi dolana dek geçerli — v2'de token sürümleme.
- **Şifre sıfırlama yok** (bilinçli MVP kapsamı — Faz 1 kararı).
- **/files erişimi** üyelik bazlı; nesne düzeyi izin yok (workspace önekiyle
  tenant-güvenli, MVP güven modeliyle uyumlu).

## Recorder / koşum
- **Manuel assertion kaydı**: sağ tık menüsü + otomatik öneri UI'ı (spec Bölüm
  2/5) henüz yok; runner `assert` adımını çalıştırabiliyor, üretimi eksik.
- **iframe çözünürlüğü** son çerçeve adı/URL eşleşmesiyle; derin zincir
  doğrulaması v2.
- **Aynı origin yeniden yazımı**: ortam değişimi origin bazlı; path-prefix'li
  ortamlar (örn. /app) desteklenmez.
- **Kayıt sırasında focus click'leri** adım olarak düşer (kullanıcı gözden
  geçirmede silebilir); akıllı birleştirme v2.
- **Worker S3 dosya erişimi** doğrudan S3 kimlik bilgisiyle; imzalı URL/kapsamlı
  kimlik v2.

## Paketleme / işletme
- **Kod imzalama yok** (Bölüm 9 kararı) — SmartScreen uyarısı; rehber:
  docs/kurulum-rehberi.md.
- ~~Chromium pakete gömülü değil~~ → ÇÖZÜLDÜ (kurumsal paket): dist:win
  Chromium'u indirip extraResources ile pakete gömer; analist tarafında
  indirme yok.
- **Rate limiting / audit log yok**.
- **Ölçeklenen liste uçlarında sayfalama yok** (runs 200 kayıtla sınırlı).
