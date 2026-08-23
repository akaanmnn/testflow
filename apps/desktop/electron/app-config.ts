/**
 * Madde 1 — Çalışma zamanı yapılandırması.
 * Sunucu adresi exe'ye GÖMÜLMEZ; şu sırayla çözülür:
 *   1. %APPDATA%/TestFlow/config.json  (IT, GPO/Intune ile dağıtabilir)
 *   2. Geliştirme modunda VITE_API_URL / localhost:3000 (renderer tarafında)
 *   3. Hiçbiri yoksa: ilk açılışta kullanıcıya bir kez sorulur, buraya yazılır.
 * Aynı dosyadan updateUrl da okunur (Madde 6 — şirket içi otomatik güncelleme).
 */
import { app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';

export interface AppConfig {
  /** Backend API adresi, örn. https://testflow.sirket.local */
  apiUrl: string | null;
  /** electron-updater generic feed adresi (latest.yml + exe'nin durduğu dizin) */
  updateUrl: string | null;
}

function configPath(): string {
  return path.join(app.getPath('userData'), 'config.json');
}

export function readConfig(): AppConfig {
  try {
    const raw = fs.readFileSync(configPath(), 'utf8');
    const parsed = JSON.parse(raw) as Partial<AppConfig>;
    return {
      apiUrl: typeof parsed.apiUrl === 'string' && parsed.apiUrl.trim() ? parsed.apiUrl.trim() : null,
      updateUrl:
        typeof parsed.updateUrl === 'string' && parsed.updateUrl.trim() ? parsed.updateUrl.trim() : null,
    };
  } catch {
    return { apiUrl: null, updateUrl: null };
  }
}

export function writeConfig(patch: Partial<AppConfig>): AppConfig {
  const current = readConfig();
  const next: AppConfig = { ...current, ...patch };
  fs.mkdirSync(path.dirname(configPath()), { recursive: true });
  fs.writeFileSync(configPath(), JSON.stringify(next, null, 2), 'utf8');
  return next;
}
