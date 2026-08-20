/**
 * Kayıt sırasında her çerçeveye (frame) enjekte edilen script.
 * DOM olaylarını dinler, locator-engine ile aday listesi + komşu bağlamı
 * yakalar ve ana sürece __testflowEmit köprüsüyle iletir.
 *
 * Kullanıcıya hiçbir teknik detay gösterilmez — sadece üst çerçevede hafif
 * bir "● Kayıt yapılıyor" göstergesi vardır (canlı adım listesi YOK).
 */
import { capture } from '@testflow/locator-engine';

type EmitFn = (payload: unknown) => void;

declare global {
  interface Window {
    __testflowEmit?: EmitFn;
    __testflowCapture?: typeof capture;
    __testflowRecorderInit?: boolean;
  }
}

(function initRecorder() {
  if (window.__testflowRecorderInit) return;
  window.__testflowRecorderInit = true;

  // filechooser akışında ana sürecin eleman üzerinde capture çağırabilmesi için
  window.__testflowCapture = capture;

  const emit: EmitFn = (payload) => {
    try {
      window.__testflowEmit?.(payload);
    } catch {
      /* köprü henüz hazır değilse olay sessizce düşer */
    }
  };

  // ── "● Kayıt yapılıyor" göstergesi (sadece üst çerçeve) ──────────────────
  if (window === window.top) {
    const mount = () => {
      if (document.getElementById('__testflow-rec-badge')) return;
      const badge = document.createElement('div');
      badge.id = '__testflow-rec-badge';
      badge.textContent = '● Kayıt yapılıyor';
      badge.setAttribute(
        'style',
        [
          'position:fixed',
          'top:12px',
          'right:12px',
          'z-index:2147483647',
          'background:rgba(20,20,20,.85)',
          'color:#ff5f56',
          'font:600 12px/1 system-ui,sans-serif',
          'padding:8px 12px',
          'border-radius:999px',
          'pointer-events:none',
          'letter-spacing:.02em',
        ].join(';'),
      );
      document.documentElement.appendChild(badge);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mount);
    } else {
      mount();
    }
  }

  const isRecordable = (t: EventTarget | null): t is Element =>
    t instanceof Element && !t.id?.startsWith('__testflow');

  // ── click ────────────────────────────────────────────────────────────────
  document.addEventListener(
    'click',
    (e) => {
      if (!isRecordable(e.target)) return;
      const el = e.target as Element;
      // Dosya inputu: click adımı üretilmez — upload akışı filechooser
      // üzerinden ana süreçte yönetilir (spec Bölüm 6).
      const fileInput = el.closest("input[type='file']");
      if (fileInput) return;
      // select tıklamaları change olayıyla yakalanır
      if (el.closest('select')) return;
      emit({ kind: 'click', capture: capture(el) });
    },
    true,
  );

  // ── type: input + blur, debounce ile (spec Bölüm 2) ─────────────────────
  const TYPE_DEBOUNCE_MS = 600;
  const pending = new Map<Element, { timer: number; el: HTMLInputElement | HTMLTextAreaElement }>();

  const flush = (el: HTMLInputElement | HTMLTextAreaElement) => {
    const entry = pending.get(el);
    if (!entry) return;
    clearTimeout(entry.timer);
    pending.delete(el);
    const sensitive = el instanceof HTMLInputElement && el.type === 'password';
    emit({ kind: 'type', capture: capture(el), value: el.value, sensitive });
  };

  document.addEventListener(
    'input',
    (e) => {
      const el = e.target;
      if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
      if (el instanceof HTMLInputElement && ['file', 'checkbox', 'radio'].includes(el.type)) return;
      const prev = pending.get(el);
      if (prev) clearTimeout(prev.timer);
      const timer = window.setTimeout(() => flush(el), TYPE_DEBOUNCE_MS);
      pending.set(el, { timer, el });
    },
    true,
  );

  document.addEventListener(
    'blur',
    (e) => {
      const el = e.target;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) flush(el);
    },
    true,
  );

  // ── select (change) ──────────────────────────────────────────────────────
  document.addEventListener(
    'change',
    (e) => {
      const el = e.target;
      if (!(el instanceof HTMLSelectElement)) return;
      const selectedText = el.selectedOptions[0]?.textContent?.trim() ?? el.value;
      emit({ kind: 'select', capture: capture(el), value: el.value, selectedText });
    },
    true,
  );

  // NOT: Navigasyon (tam sayfa + SPA pushState) ana süreçte Playwright'ın
  // framenavigated olayıyla yakalanır — çift kayıt olmaması için burada
  // ayrıca history sarmalanmaz (karar: tek kaynak ana süreç).
})();
