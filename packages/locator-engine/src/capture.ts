import type { LocatorCandidate, LocatorStrategy } from '@testflow/shared-types';
import { computeAccessibleName } from './accessible-name';
import { isDynamicId } from './dynamic-id';
import { escapeAttrValue, normalizeText } from './text';
import type { CaptureResult, NeighborContext } from './types';

/** Spec 3.1 — sıra çalışma zamanı deneme önceliğidir; skorlar sabittir. */
export const STRATEGY_ORDER: LocatorStrategy[] = [
  'testid',
  'ariaLabel',
  'stableId',
  'visibleText',
  'nameAttr',
  'cssPath',
  'xpath',
];

export const STRATEGY_CONFIDENCE: Record<LocatorStrategy, number> = {
  testid: 1.0,
  ariaLabel: 0.9,
  stableId: 0.8,
  visibleText: 0.6,
  nameAttr: 0.5,
  cssPath: 0.3,
  xpath: 0.1,
};

const TESTID_ATTRS = ['data-testid', 'data-test', 'data-cy', 'data-qa'];
const TEXT_TAGS = new Set(['a', 'button', 'label', 'summary']);
const NAME_TAGS = new Set(['input', 'select', 'textarea', 'button']);

/**
 * Kayıt anında elemandan aday listesi üretir (spec 3.1): stratejilerin TAMAMI
 * denenir, bulunanlar öncelik sırasıyla saklanır. cssPath ve xpath her zaman
 * üretildiği için liste asla boş dönmez.
 */
export function captureCandidates(el: Element): LocatorCandidate[] {
  const out: LocatorCandidate[] = [];
  const push = (strategy: LocatorStrategy, value: string) =>
    out.push({ strategy, value, confidence: STRATEGY_CONFIDENCE[strategy] });

  // 1) testid
  for (const attr of TESTID_ATTRS) {
    const v = el.getAttribute(attr);
    if (v) {
      push('testid', `[${attr}='${escapeAttrValue(v)}']`);
      break;
    }
  }

  // 2) ariaLabel (erişilebilir isim)
  const accName = computeAccessibleName(el);
  if (accName) push('ariaLabel', accName);

  // 3) stableId — dinamik id heuristiğini geçenler.
  //    Dinamik id "geriye atılır" (spec 3.2): tekrar koşumda değeri sıfıra
  //    yakın olduğu ve kuyruğu zaten cssPath/xpath kapladığı için listeden
  //    tamamen çıkarılır — 3.1'in "id var VE heuristiği geçiyorsa" koşuluyla tutarlı.
  const id = el.getAttribute('id');
  if (id && !isDynamicId(id)) push('stableId', `[id='${escapeAttrValue(id)}']`);

  // 4) visibleText — buton/link/etiket türü elemanlar
  const tag = el.tagName.toLowerCase();
  const role = el.getAttribute('role');
  if (TEXT_TAGS.has(tag) || role === 'button' || role === 'link') {
    const text = normalizeText(el.textContent);
    if (text) push('visibleText', text);
  }

  // 5) nameAttr — form elemanları
  if (NAME_TAGS.has(tag)) {
    const name = el.getAttribute('name');
    if (name) push('nameAttr', `${tag}[name='${escapeAttrValue(name)}']`);
  }

  // 6) cssPath — en yakın stabil ata + nth-child zinciri
  push('cssPath', buildCssPath(el));

  // 7) xpath — son çare, mutlak yol
  push('xpath', buildXPath(el));

  return out;
}

/** Fuzzy match için komşu bağlamı (spec 3.3 adım 3). */
export function captureContext(el: Element): NeighborContext {
  const parent = el.parentElement;
  return {
    tagName: el.tagName.toLowerCase(),
    parentText: normalizeText(parent?.textContent, 120),
    siblingIndex: parent ? Array.from(parent.children).indexOf(el) : 0,
    recordedText: normalizeText(el.textContent),
  };
}

export function capture(el: Element): CaptureResult {
  return { candidates: captureCandidates(el), context: captureContext(el) };
}

/** En yakın stabil ataya (stabil id veya testid) kadar nth-child zinciri. */
export function buildCssPath(el: Element): string {
  const segments: string[] = [];
  let node: Element | null = el;

  while (node && node.tagName.toLowerCase() !== 'html') {
    const tag = node.tagName.toLowerCase();

    // Stabil ata bulunduysa zincir oradan başlar
    if (node !== el) {
      for (const attr of TESTID_ATTRS) {
        const v = node.getAttribute(attr);
        if (v) return `[${attr}='${escapeAttrValue(v)}'] > ${segments.join(' > ')}`;
      }
      const id = node.getAttribute('id');
      if (id && !isDynamicId(id)) {
        return `[id='${escapeAttrValue(id)}'] > ${segments.join(' > ')}`;
      }
    }

    const parent: Element | null = node.parentElement;
    if (parent) {
      const index = Array.from(parent.children).indexOf(node) + 1;
      segments.unshift(`${tag}:nth-child(${index})`);
    } else {
      segments.unshift(tag);
    }
    node = parent;
  }
  return segments.join(' > ');
}

/** Mutlak XPath (son çare). */
export function buildXPath(el: Element): string {
  const parts: string[] = [];
  let node: Element | null = el;
  while (node) {
    const tag = node.tagName.toLowerCase();
    const parent: Element | null = node.parentElement;
    if (!parent) {
      parts.unshift(tag);
      break;
    }
    const sameTag = Array.from(parent.children).filter(
      (c) => c.tagName === node!.tagName,
    );
    const index = sameTag.indexOf(node) + 1;
    parts.unshift(sameTag.length > 1 ? `${tag}[${index}]` : tag);
    node = parent;
  }
  return '/' + parts.join('/');
}
