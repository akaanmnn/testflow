/**
 * @testflow/runner — paylaşılan koşum motoru.
 * Desktop "hızlı koşum" (Faz 5) ve bulut worker (Faz 6) aynı kodu kullanır.
 *
 * Medya politikası (Bölüm 3.6): video YOK; ekran görüntüsü YALNIZCA başarısız
 * adımda alınır. Bir adım başarısız olursa koşum durur, kalan adımlar
 * "skipped" işaretlenir (yarım akışa devam etmek yanıltıcı sonuç üretir).
 */
import * as fs from 'fs';
import * as path from 'path';
import type { Frame, Page } from 'playwright';
import type { LocatorStrategy, Step, StepResultStatus } from '@testflow/shared-types';
import { rewriteUrl } from './url';
import { ResolvedTestData, resolveTypeValue, resolveUploadPath } from './test-data';

export { rewriteUrl } from './url';
export { resolveTypeValue, resolveUploadPath } from './test-data';
export type { ResolvedTestData } from './test-data';

export interface ExecutedStepResult {
  orderIndex: number;
  stepId: string | null;
  status: StepResultStatus;
  healed: boolean;
  healedStrategy: LocatorStrategy | 'fuzzy' | null;
  errorMessage: string | null;
  /** Yalnızca başarısız adımda dolu (base64 png). */
  screenshotBase64: string | null;
}

export interface ExecuteOptions {
  page: Page;
  steps: Step[];
  startUrl: string;
  /** Seçilen ortamın base URL'i — verilirse tüm adres origin'leri değiştirilir. */
  baseUrl?: string | null;
  testData?: ResolvedTestData;
  onProgress?: (update: { orderIndex: number; status: StepResultStatus | 'running' }) => void;
  actionTimeoutMs?: number;
}

export interface ExecuteOutcome {
  status: 'passed' | 'failed';
  results: ExecutedStepResult[];
}

/** Çözümleyici köprüsünün (runner-inject) bundle içeriği. */
export function injectSource(): string {
  return fs.readFileSync(path.join(__dirname, 'runner-inject.js'), 'utf8');
}

interface MarkResult {
  found: boolean;
  via?: LocatorStrategy | 'fuzzy';
  healed?: boolean;
}

function frameOf(page: Page, step: Step): Frame {
  if (!step.frame || step.frame.length === 0) return page.mainFrame();
  const last = step.frame[step.frame.length - 1];
  const match = page.frames().find((f) => f !== page.mainFrame() && (f.name() === last || f.url() === last));
  if (!match) throw new Error('Bu adımın ait olduğu gömülü çerçeve sayfada bulunamadı.');
  return match;
}

async function locate(
  frame: Frame,
  step: Step,
  markId: string,
): Promise<{ selector: string; healed: boolean; via: LocatorStrategy | 'fuzzy' }> {
  const info = (await frame.evaluate(
    ({ candidates, context, markId }) => {
      const w = window as unknown as {
        __testflowResolveAndMark?: (c: unknown, x: unknown, m: string) => MarkResult;
      };
      if (!w.__testflowResolveAndMark) return { found: false };
      return w.__testflowResolveAndMark(candidates, context, markId);
    },
    { candidates: step.candidates, context: (step.meta as { context?: unknown }).context ?? {}, markId },
  )) as MarkResult;

  if (!info.found) {
    throw new Error('Sayfada bu adımın hedefi bulunamadı. Sayfa çok değişmiş olabilir.');
  }
  return {
    selector: `[data-testflow-target='${markId}']`,
    healed: info.healed ?? false,
    via: info.via ?? 'xpath',
  };
}

async function unmark(frame: Frame, markId: string): Promise<void> {
  await frame
    .evaluate((m) => {
      const w = window as unknown as { __testflowUnmark?: (m: string) => void };
      w.__testflowUnmark?.(m);
    }, markId)
    .catch(() => undefined); // navigasyonla kaybolan işaret sorun değil
}

export async function executeScenario(opts: ExecuteOptions): Promise<ExecuteOutcome> {
  const { page, steps, testData } = opts;
  const timeout = opts.actionTimeoutMs ?? 10_000;
  const results: ExecutedStepResult[] = [];
  let failed = false;

  await page.goto(rewriteUrl(opts.startUrl, opts.baseUrl), { timeout: 30_000 });

  for (const step of [...steps].sort((a, b) => a.orderIndex - b.orderIndex)) {
    if (failed) {
      results.push(base(step, 'skipped'));
      opts.onProgress?.({ orderIndex: step.orderIndex, status: 'skipped' });
      continue;
    }

    opts.onProgress?.({ orderIndex: step.orderIndex, status: 'running' });
    const markId = `s${step.orderIndex}-${Date.now()}`;

    try {
      let healed = false;
      let via: LocatorStrategy | 'fuzzy' | null = null;

      if (step.action === 'navigate') {
        await page.goto(rewriteUrl(step.value ?? '', opts.baseUrl), { timeout: 30_000 });
      } else if (step.action === 'assert') {
        // v1: hedefin sayfada bulunduğunu doğrular (manuel assert kaydı Faz 7 borç listesinde)
        if (step.candidates.length > 0) {
          const frame = frameOf(page, step);
          const loc = await locate(frame, step, markId);
          healed = loc.healed;
          via = loc.via;
          await unmark(frame, markId);
        }
      } else {
        const frame = frameOf(page, step);
        const loc = await locate(frame, step, markId);
        healed = loc.healed;
        via = loc.via;

        switch (step.action) {
          case 'click':
            await frame.click(loc.selector, { timeout });
            break;
          case 'type':
            await frame.fill(loc.selector, resolveTypeValue(step, testData), { timeout });
            break;
          case 'select':
            await frame.selectOption(loc.selector, step.value ?? '', { timeout });
            break;
          case 'upload':
            await frame.setInputFiles(loc.selector, resolveUploadPath(step, testData), { timeout });
            break;
        }
        await unmark(frame, markId);
      }

      results.push({ ...base(step, 'passed'), healed, healedStrategy: healed ? via : null });
      opts.onProgress?.({ orderIndex: step.orderIndex, status: 'passed' });
    } catch (err) {
      failed = true;
      // Medya politikası: SADECE başarısız adımda ekran görüntüsü.
      const shot = await page
        .screenshot({ type: 'png' })
        .then((b) => b.toString('base64'))
        .catch(() => null);
      results.push({
        ...base(step, 'failed'),
        errorMessage: err instanceof Error ? err.message : 'Bilinmeyen hata',
        screenshotBase64: shot,
      });
      opts.onProgress?.({ orderIndex: step.orderIndex, status: 'failed' });
    }
  }

  return { status: failed ? 'failed' : 'passed', results };
}

function base(step: Step, status: StepResultStatus): ExecutedStepResult {
  return {
    orderIndex: step.orderIndex,
    stepId: step.id ?? null,
    status,
    healed: false,
    healedStrategy: null,
    errorMessage: null,
    screenshotBase64: null,
  };
}
