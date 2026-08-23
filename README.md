# TestFlow — Test Otomasyon Platformu (MVP)

Kod bilmeyen QA ekipleri için self-healing web test otomasyon platformu.
Gereksinimler: `docs/gereksinim-analizi.md` · Recorder tasarımı: `docs/recorder-mekanizmasi-spec.md`

# TestFlow — Test Otomasyon Platformu (MVP)

Kod bilmeyen QA ekipleri için self-healing web test otomasyon platformu.

Gereksinimler: `docs/gereksinim-analizi.md` · Recorder tasarımı: `docs/recorder-mekanizmasi-spec.md`

## Ekran Görüntüleri

### Login

![Login](docs/screenshots/login.png)

### Register

![Register](docs/screenshots/register.png)

### Dashboard

![Dashboard](docs/screenshots/dashboard.png)

### Scenarios

![Scenarios](docs/screenshots/scenarios.png)

### Scenario

![Scenario](docs/screenshots/scenario.png)

### Scenario Content

![Scenario Content](docs/screenshots/scenarioContent.png)

### Run

![Run](docs/screenshots/run.png)

## Monorepo Yapısı

```
/apps
  /desktop        → Electron + React masaüstü uygulaması (kayıt + dashboard)
  /backend        → Node.js + NestJS bulut backend
  /worker         → Bulut çalıştırma worker'ı (Playwright + Docker — Faz 6)
/packages
  /locator-engine → Self-healing locator motoru (desktop + worker paylaşır — Faz 2)
  /shared-types   → Ortak TypeScript tipleri (tek kaynak)
```

## Gereksinimler

- Node.js >= 20
- pnpm >= 9 (`corepack enable` veya `npm i -g pnpm`)

## Kurulum ve Çalıştırma (Faz 0)

```bash
pnpm install

# Tüm paketleri derle
pnpm build

# Backend: önce Postgres gerekli, sonra .env hazırlayıp başlatın
#   createdb testflow  (ve testler için: createdb testflow_test)
cp apps/backend/.env.example apps/backend/.env
pnpm dev:backend

# Backend entegrasyon testleri (testflow_test veritabanına karşı)
pnpm --filter @testflow/backend test

# Worker'ı başlat (şimdilik boşta bekleyen iskelet)
pnpm dev:worker

# Masaüstü uygulaması: ilk kurulumda kayıt tarayıcısını indirin
pnpm --filter @testflow/desktop exec playwright install chromium
pnpm dev:desktop
```

Diğer komutlar: `pnpm typecheck` · `pnpm lint` · `pnpm format`

## Faz Durumu

| Faz | Kapsam | Durum |
|---|---|---|
| 0 | Monorepo iskeleti, çalışan hello-world uygulamalar | ✅ Tamamlandı |
| 1 | Backend veri modeli, auth, davet, CRUD | ✅ Tamamlandı |
| 2 | Self-healing locator motoru | ✅ Tamamlandı |
| 3 | Electron recorder | ✅ Tamamlandı |
| 4 | Desktop dashboard UI | ✅ Tamamlandı |
| 5 | Yerel hızlı koşum + bulut senkron | ✅ Tamamlandı |
| 6 | Bulut çalıştırma worker'ı | ✅ Tamamlandı |
| 7 | Uçtan uca entegrasyon | ✅ Tamamlandı |
| 8 | Paketleme (Windows .exe) | ✅ Tamamlandı |

## Üretim kurulumu (şirket içi)

Sunucu kurulumu, SMTP, TLS, analist dağıtımı ve otomatik güncelleme için
adım adım rehber: **[docs/it-kurulum.md](docs/it-kurulum.md)**. Analist
yönergesi (SmartScreen vb.): [docs/kurulum-rehberi.md](docs/kurulum-rehberi.md).

## Başka makinede geliştirmeye devam etme

```bash
git clone https://github.com/akaanmnn/testflow.git && cd testflow
corepack enable && corepack prepare pnpm@9 --activate
pnpm kurulum                                      # install + tüm paketleri derler
docker compose up -d postgres redis               # veya yerel Postgres+Redis

# Terminal 1:
pnpm dev:backend      # gerekli paketleri kendisi derler; .env yoksa dev varsayılanlarıyla açılır

# Terminal 2 (ilk seferde tarayıcıyı indirin):
pnpm --filter @testflow/desktop exec playwright install chromium
pnpm dev:desktop      # gerekli paketleri kendisi derler

# (opsiyonel) bulut koşumları için Terminal 3:
pnpm dev:worker
```

Notlar: `apps/backend/.env.example` → `.env` kopyalayıp JWT_SECRET vermeniz
önerilir (vermezseniz geliştirme varsayılanı uyarıyla kullanılır). Testler:
`pnpm -r test` — backend testleri için Postgres'te `testflow_test`
veritabanı ve çalışan Redis gerekir.
