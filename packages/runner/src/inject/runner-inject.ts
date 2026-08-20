/**
 * Koşum sırasında sayfaya enjekte edilen çözümleyici köprüsü.
 * resolveElement sayfa içinde koşar; bulunan eleman geçici bir işaret
 * attribute'u ile işaretlenir, Playwright aksiyonu bu işaret üzerinden yapar.
 */
import { resolveElement } from '@testflow/locator-engine';

declare global {
  interface Window {
    __testflowResolveAndMark?: (
      candidates: unknown,
      context: unknown,
      markId: string,
    ) => { found: boolean; via?: string; healed?: boolean };
    __testflowUnmark?: (markId: string) => void;
  }
}

(function init() {
  if (window.__testflowResolveAndMark) return;

  window.__testflowResolveAndMark = (candidates, context, markId) => {
    const res = resolveElement(
      document,
      candidates as Parameters<typeof resolveElement>[1],
      context as Parameters<typeof resolveElement>[2],
    );
    if (!res.found) return { found: false };
    res.element.setAttribute('data-testflow-target', markId);
    return { found: true, via: res.via, healed: res.healed };
  };

  window.__testflowUnmark = (markId) => {
    document
      .querySelectorAll(`[data-testflow-target='${markId}']`)
      .forEach((el) => el.removeAttribute('data-testflow-target'));
  };
})();
