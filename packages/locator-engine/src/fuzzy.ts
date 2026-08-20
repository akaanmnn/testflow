import { normalizeText } from './text';
import type { NeighborContext } from './types';

/**
 * Son çare fuzzy match (spec 3.3 adım 3): kayıt anındaki komşu bağlamı
 * (ebeveyn metni, sibling sırası, elemanın kendi metni) ile skorlar.
 * Deterministik ve muhafazakâr: eşik altı veya berabere kalan skor → eşleşme yok
 * (yanlış elemana tıklamaktansa adımı failed bırakmak daha güvenli).
 */
export function fuzzyMatch(root: Document, context: NeighborContext): Element | null {
  const pool = Array.from(root.querySelectorAll(context.tagName));
  if (pool.length === 0) return null;

  let best: Element | null = null;
  let bestScore = 0;
  let tie = false;

  for (const el of pool) {
    let score = 0;

    // Elemanın kendi metni birebir aynı → en güçlü sinyal
    if (context.recordedText && normalizeText(el.textContent) === context.recordedText) {
      score += 3;
    }

    // Ebeveyn metni benzerliği (token kesişimi)
    const parentText = normalizeText(el.parentElement?.textContent, 120);
    if (context.parentText && parentText) {
      const a = new Set(context.parentText.toLowerCase().split(' '));
      const b = new Set(parentText.toLowerCase().split(' '));
      const inter = [...a].filter((t) => b.has(t)).length;
      const ratio = inter / Math.max(a.size, 1);
      if (ratio >= 0.5) score += 1;
    }

    // Sibling sırası aynı
    const parent = el.parentElement;
    const idx = parent ? Array.from(parent.children).indexOf(el) : 0;
    if (idx === context.siblingIndex) score += 1;

    if (score > bestScore) {
      bestScore = score;
      best = el;
      tie = false;
    } else if (score === bestScore && score > 0) {
      tie = true;
    }
  }

  // Eşik: en az 2 sinyal; belirsizlikte (beraberlik) eşleşme yok.
  return bestScore >= 2 && !tie ? best : null;
}
