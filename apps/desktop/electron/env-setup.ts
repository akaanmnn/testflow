/**
 * DİKKAT: Bu modül main.ts'nin İLK import'u olmalı.
 * Playwright, PLAYWRIGHT_BROWSERS_PATH'i modül YÜKLENİRKEN okur; bu yüzden
 * ortam değişkeni, playwright'ı import eden herhangi bir modülden (local-run,
 * recorder) önce ayarlanmalıdır. Import'lar bildirim sırasıyla yüklendiği için
 * bu dosyanın ilk sırada olması yeterlidir.
 */
import { app } from 'electron';
import * as path from 'path';

if (app.isPackaged) {
  // Paketli sürümde Chromium kurulum paketine gömülüdür (resources/browsers).
  process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(process.resourcesPath, 'browsers');
}
