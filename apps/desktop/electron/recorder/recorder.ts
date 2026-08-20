/**
 * Kayıt orkestrasyonu (ana süreç): Playwright ile kontrollü Chromium açar,
 * inject script'i tüm çerçevelere yükler, sayfadan gelen olayları toplar,
 * dosya seçiciyi Electron'a yönlendirir; kullanıcı TARAYICI PENCERESİNİ
 * KAPATTIĞINDA kayıt otomatik sonlanır (ayrı durdur butonu yok).
 */
import { dialog } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import { chromium, type Browser, type Frame } from 'playwright';
import type { PageEvent, RecordingDraft } from './events';
import { RecorderSession } from './session';

const INJECT_PATH = path.join(__dirname, '..', 'recorder-inject.js');

export interface StartRecordingOptions {
  name: string;
  startUrl: string;
  onFinished: (draft: RecordingDraft) => void;
}

/** iframe zinciri: ana çerçeve → hedef çerçeve (url tabanlı yol). */
function framePathOf(frame: Frame): string[] | null {
  const chain: string[] = [];
  let f: Frame | null = frame;
  while (f && f.parentFrame()) {
    chain.unshift(f.name() || f.url());
    f = f.parentFrame();
  }
  return chain.length ? chain : null;
}

export async function startRecording(opts: StartRecordingOptions): Promise<void> {
  const session = new RecorderSession(opts.name, opts.startUrl);
  const injectSource = fs.readFileSync(INJECT_PATH, 'utf8');

  const browser: Browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({ viewport: null });

  // Sayfadan gelen olay köprüsü — frame bilgisi Playwright'tan gelir,
  // inject script'in çerçeve konumunu bilmesi gerekmez.
  await context.exposeBinding('__testflowEmit', (source, payload: PageEvent) => {
    session.addPageEvent(payload, framePathOf(source.frame));
  });

  await context.addInitScript({ content: injectSource });

  const page = await context.newPage();

  // Navigasyon: tam sayfa + SPA (framenavigated her ikisinde de tetiklenir).
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) session.addNavigation(frame.url());
  });

  // Dosya yükleme (spec Bölüm 6): Playwright filechooser'ı yakaladığında
  // native OS dialogu zaten AÇILMAZ — yerine Electron'un kendi seçicisi açılır.
  page.on('filechooser', async (fc) => {
    const result = await dialog.showOpenDialog({
      title: 'Yüklenecek dosyayı seçin',
      properties: ['openFile'],
    });
    if (result.canceled || result.filePaths.length === 0) return;

    const filePath = result.filePaths[0];
    await fc.setFiles(filePath); // kayıt sırasında akışın devamı için input doldurulur

    // Elemanın aday listesi sayfa bağlamındaki motorla yakalanır
    const el = fc.element();
    const capture = (await el.evaluate((node: Node) => {
      const w = window as unknown as { __testflowCapture?: (n: Element) => unknown };
      return w.__testflowCapture && node instanceof Element
        ? w.__testflowCapture(node)
        : { candidates: [], context: {} };
    })) as { candidates: RecordingDraft['steps'][number]['candidates']; context: unknown };

    session.addUpload(capture, filePath, path.basename(filePath), framePathOf(fc.page().mainFrame()));
  });

  // Pencere kapanınca kayıt sonlanır → dashboard'a dönüş + gözden geçirme
  const finish = async () => {
    const draft = session.finalize();
    opts.onFinished(draft);
    await browser.close().catch(() => undefined);
  };
  page.on('close', () => void finish());

  await page.goto(opts.startUrl).catch(async (err) => {
    await browser.close().catch(() => undefined);
    throw err;
  });
}
