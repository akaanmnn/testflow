import { randomUUID } from 'crypto';
import type { DraftStep, PageEvent, RecordingDraft } from './events';

/**
 * Kayıt oturumunun saf mantığı: olayları toplar, sıralar, navigasyonları
 * tekilleştirir ve kapanışta gözden geçirme taslağına dönüştürür.
 * Playwright/Electron'a bağımlı değil → birim testlenebilir.
 */
export class RecorderSession {
  private steps: DraftStep[] = [];
  private lastNavUrl: string | null = null;
  private startUrlSeen = false;

  constructor(
    private readonly name: string,
    private readonly startUrl: string,
  ) {}

  addPageEvent(event: PageEvent, framePath: string[] | null): void {
    const base = {
      id: randomUUID(),
      orderIndex: this.steps.length,
      frame: framePath,
      dataBinding: null as null,
    };

    switch (event.kind) {
      case 'click':
        this.steps.push({
          ...base,
          action: 'click',
          candidates: event.capture.candidates,
          value: null,
          sensitive: false,
          meta: { ...event.capture.context, context: event.capture.context },
        });
        break;
      case 'type':
        this.steps.push({
          ...base,
          action: 'type',
          candidates: event.capture.candidates,
          value: event.value,
          sensitive: event.sensitive,
          meta: { ...event.capture.context, context: event.capture.context },
        });
        break;
      case 'select':
        this.steps.push({
          ...base,
          action: 'select',
          candidates: event.capture.candidates,
          value: event.value,
          sensitive: false,
          meta: {
            ...event.capture.context,
            context: event.capture.context,
            recordedText: event.selectedText,
          },
        });
        break;
    }
  }

  /**
   * Navigasyon (tam sayfa + SPA, ana çerçeve). Kurallar:
   * - Başlangıç URL'ine ilk gidiş adım DEĞİLDİR (senaryo zaten oradan başlar)
   * - Ardışık aynı URL tekilleştirilir (framenavigated SPA'da çift tetiklenebilir)
   */
  addNavigation(url: string): void {
    if (!this.startUrlSeen) {
      this.startUrlSeen = true;
      this.lastNavUrl = url;
      return;
    }
    if (url === this.lastNavUrl) return;
    this.lastNavUrl = url;
    this.steps.push({
      id: randomUUID(),
      orderIndex: this.steps.length,
      action: 'navigate',
      frame: null,
      candidates: [],
      value: url,
      dataBinding: null,
      sensitive: false,
      meta: {},
    });
  }

  /**
   * Dosya yükleme (spec Bölüm 6): native dialog engellendi, uygulamanın kendi
   * seçicisiyle dosya seçildi. Dosya, senaryo kaydedilirken file-tipi Test Data
   * kaydına dönüştürülüp dataBinding'e bağlanacak (Faz 4/5) — o ana kadar yerel
   * yol meta.pendingUpload'da bekler. candidates elemanı bulmak için korunur,
   * dosya DEĞERİ dataBinding üzerinden gelecek.
   */
  addUpload(
    capture: { candidates: DraftStep['candidates']; context: unknown },
    filePath: string,
    fileName: string,
    framePath: string[] | null,
  ): void {
    this.steps.push({
      id: randomUUID(),
      orderIndex: this.steps.length,
      action: 'upload',
      frame: framePath,
      candidates: capture.candidates,
      value: null,
      dataBinding: null,
      sensitive: false,
      meta: { context: capture.context, pendingUpload: { path: filePath, name: fileName } },
    });
  }

  finalize(): RecordingDraft {
    return {
      id: randomUUID(),
      name: this.name,
      startUrl: this.startUrl,
      createdAt: new Date().toISOString(),
      steps: this.steps.map((s, i) => ({ ...s, orderIndex: i })),
    };
  }
}
