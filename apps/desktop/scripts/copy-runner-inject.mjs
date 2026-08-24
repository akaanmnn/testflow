/** Bundle sonrası __dirname = dist-electron; runner'ın sayfa-içi çözümleyici
 *  bundle'ı da oraya kopyalanır (injectSource __dirname'den okur). */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const desktop = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const src = path.join(desktop, '..', '..', 'packages', 'runner', 'dist', 'runner-inject.js');
const dst = path.join(desktop, 'dist-electron', 'runner-inject.js');
fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.copyFileSync(src, dst);
console.log('[copy-runner-inject] ok');
