/**
 * dist:win öncesi: Chromium'u paket içine gömülecek yerel klasöre indirir.
 * Analist makinesinde indirme/kurulum GEREKMEZ — tamamen çevrimdışı çalışır.
 */
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import path from 'path';

const desktopDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const browsersDir = path.join(desktopDir, 'browsers');

console.log(`[fetch-browsers] Chromium indiriliyor → ${browsersDir}`);
execSync('npx playwright install chromium', {
  stdio: 'inherit',
  cwd: desktopDir,
  env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: browsersDir },
});
console.log('[fetch-browsers] tamam.');
