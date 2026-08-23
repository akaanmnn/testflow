# TestFlow — IT Kurulum ve İşletme Rehberi (Üretim)

Bu doküman, TestFlow'u şirket içi bir sunucuda **üretime hazır** biçimde ayağa
kaldırmak ve analist bilgisayarlarına dağıtmak içindir. Analistlerin hiçbir
kurulum bilgisine ihtiyacı yoktur: yalnızca `.exe`'yi kurar ve kullanırlar.

---

## 1. Sunucu gereksinimleri

| Kaynak | Öneri |
|---|---|
| İşletim sistemi | Ubuntu 22.04 / 24.04 (veya Docker koşabilen herhangi bir Linux) |
| CPU / RAM | 2-4 çekirdek, 8 GB (worker sayısı arttıkça RAM artar) |
| Disk | 50 GB+ (ekran görüntüleri ve dosyalar burada birikir) |
| Ağ | Şirket ağından 443 (ve yönlendirme için 80) erişilebilir; sabit IP veya DNS adı (örn. `testflow.sirket.local`) |
| Yazılım | Docker + Docker Compose (`curl -fsSL https://get.docker.com | sh`) |

### 1.1 Kuruluma başlamadan toplanacak bilgiler (kontrol listesi)

- [ ] Sunucu IP/DNS adı (örn. testflow.sirket.local) ve SSH erişimi
- [ ] Bu ad için şirket CA'sından TLS sertifikası (fullchain + key)
- [ ] SMTP: sunucu adresi, port (25/587/465), STARTTLS/SSL, kimlik gerekli mi
      (kullanıcı/şifre), gönderen adres (örn. testflow@sirket.com)
- [ ] Git erişimi: repo private ise sunucudan clone için deploy token/erişim
- [ ] İmzasız exe politikası: AppLocker/SmartScreen istisnası gerekiyor mu

## 2. Kurulum (adım adım)

```bash
git clone https://github.com/akaanmnn/testflow.git && cd testflow
```

### 2.1 Zorunlu yapılandırma — docker-compose.yml içinde düzenleyin

| Değişken | Açıklama |
|---|---|
| `JWT_SECRET` | **Zorunlu.** Uzun, rastgele, gizli bir değer. Üretimde tanımsızsa backend bilerek AÇILMAZ. Üretmek için: `openssl rand -base64 48` |
| `APP_BASE_URL` | Davet maillerinde geçen bilgilendirme adresi (örn. `https://testflow.sirket.local`) |
| MinIO `MINIO_ROOT_USER/PASSWORD` ve backend/worker `S3_ACCESS_KEY/S3_SECRET_KEY` | Varsayılanları değiştirin (dört yerde tutarlı olmalı) |
| Postgres `POSTGRES_PASSWORD` + `DATABASE_URL` (backend ve worker) | Varsayılan şifreyi değiştirin (üç yerde tutarlı olmalı) |

### 2.2 SMTP (davet ve şifre sıfırlama mailleri)

Backend servisinin environment bölümüne ekleyin:

```yaml
      MAIL_TRANSPORT: smtp
      SMTP_HOST: mail.sirket.local     # şirket mail sunucunuz
      SMTP_PORT: "587"                 # 25/587 STARTTLS, 465 için SMTP_SECURE=true
      SMTP_SECURE: "false"
      SMTP_USER: ""                    # auth'suz iç relay ise ikisini de boş bırakın
      SMTP_PASS: ""
      MAIL_FROM: "TestFlow <testflow@sirket.com>"
```

> Test: kurulumdan sonra Ekip ekranından kendinize davet gönderin; mail
> düşmezse `docker compose logs backend` çıktısındaki SMTP hatasına bakın.

### 2.3 TLS sertifikası

Şirket CA'nızdan `testflow.sirket.local` için sertifika alın ve şu adlarla koyun:

```
deploy/certs/fullchain.pem
deploy/certs/privkey.pem
```

Hızlı deneme için (tarayıcı/istemci uyarı verir, üretimde kullanmayın):

```bash
mkdir -p deploy/certs && openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
  -keyout deploy/certs/privkey.pem -out deploy/certs/fullchain.pem \
  -subj "/CN=testflow.sirket.local"
```

### 2.4 Başlatma

```bash
docker compose up -d --build
docker compose ps        # postgres, redis, minio, backend, nginx, worker → running
```

**Bir defalık:** MinIO konsolundan (`http://SUNUCU:9001`, compose'daki
kullanıcı/şifre) `testflow` adında bucket oluşturun.

**Sağlık kontrolü:** `curl -k https://testflow.sirket.local/health` →
`{"status":"ok", ...}`. İzleme sisteminize bu ucu ekleyin.

## 3. Analist bilgisayarlarına dağıtım

### 3.1 Kurulum paketi üretimi (bir Windows makinede / CI'da)

```powershell
git clone https://github.com/akaanmnn/testflow.git; cd testflow
corepack enable; corepack prepare pnpm@9 --activate
pnpm install
pnpm --filter @testflow/desktop dist:win
# Çıktı: apps/desktop/release/TestFlow-Kurulum-<surum>.exe (+ latest.yml)
# Not: dist:win, Chromium'u otomatik indirip pakete gömer (~170MB) —
# analist makinesinde ek kurulum/indirme gerekmez.
```

Exe **jeneriktir** — içine hiçbir sunucu adresi gömülmez.

### 3.2 Sunucu adresinin analistlere ulaştırılması (iki yol)

**Yol A — Sıfır dokunuş (önerilen):** Aşağıdaki dosyayı GPO/Intune/betikle her
makinede `%APPDATA%\TestFlow\config.json` konumuna dağıtın:

```json
{
  "apiUrl": "https://testflow.sirket.local",
  "updateUrl": "https://testflow.sirket.local/updates"
}
```

Analist uygulamayı açtığında doğrudan giriş ekranını görür.

**Yol B — Dosya dağıtılamıyorsa:** Analist ilk açılışta tek seferlik "Sunucu
adresi" ekranı görür; adresi girer ("Bağlan ve Kaydet" bağlantıyı sınar),
bir daha sorulmaz.

> SmartScreen "bilinmeyen yayımcı" uyarısı için analist yönergesi:
> docs/kurulum-rehberi.md ("Ek bilgi → Yine de çalıştır").

### 3.3 Otomatik güncelleme

`config.json` içindeki `updateUrl`, `latest.yml` + kurulum exe'sinin durduğu
bir HTTP(S) dizinini gösterir. En kolayı nginx'e statik bir konum eklemek:

```nginx
    location /updates/ {
        alias /opt/testflow-updates/;   # dist:win çıktıları buraya kopyalanır
    }
```

Yeni sürüm süreci: `dist:win` → `release/` içindeki `TestFlow-Kurulum-*.exe`
ve `latest.yml` dosyalarını `/opt/testflow-updates/` altına kopyala → tüm
analist uygulamaları arka planda kendini günceller. Yeniden dağıtım yok.

## 4. İşletme rutini

- **Yedekleme (kritik):** `pgdata` (veritabanı) ve `minio` (dosyalar) Docker
  volume'lerini gece yedeğine alın; örnek:
  `docker exec <postgres-container> pg_dump -U testflow testflow > /backup/testflow-$(date +%F).sql`
  Arada bir geri dönüş tatbikatı yapın — dönülemeyen yedek, yedek değildir.
- **Güncelleme (sunucu):** `git pull && docker compose up -d --build`
- **Ölçek:** bulut koşumları yoğunlaşırsa `docker compose up -d --scale worker=3`
  (+ worker `WORKER_CONCURRENCY`)
- **Loglar:** `docker compose logs -f backend worker nginx`
- **Bilinen sınırlar / yol haritası:** docs/teknik-borc.md (migration'a geçiş,
  SSO, merkezi log/metrik vb.)

## 5. Sorun giderme

| Belirti | İlk bakılacak yer |
|---|---|
| Backend açılmıyor, "JWT_SECRET" hatası | compose'da JWT_SECRET tanımlayın (bilinçli üretim korumasıdır) |
| Davet maili gitmiyor | `docker compose logs backend` içindeki SMTP hatası; SMTP_HOST/PORT/SECURE üçlüsü |
| Analist "sunucuya ulaşılamadı" görüyor | İstemciden `https://adres/health` açılıyor mu; sertifika şirket CA'sında mı; 443 açık mı |
| Ekran görüntüleri görünmüyor | MinIO'da `testflow` bucket'ı var mı; S3_* değerleri dört serviste tutarlı mı |
| Bulut koşumu "Sırada" kalıyor | `docker compose logs worker`; Redis ayakta mı |
