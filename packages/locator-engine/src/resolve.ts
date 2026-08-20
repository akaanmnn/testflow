import type { LocatorCandidate, LocatorStrategy } from '@testflow/shared-types';
import { computeAccessibleName } from './accessible-name';
import { fuzzyMatch } from './fuzzy';
import { normalizeText } from './text';
import type { NeighborContext, ResolveResult } from './types';

const TEXT_TAGS = ['a', 'button', 'label', 'summary', "[role='button']", "[role='link']"];

/**
 * Tek stratejiyi çözer, eşleşen elemanları döner.
 * Kural (spec 3.3.2): 0 eşleşme VEYA 1'den fazla eşleşme → strateji başarısız.
 */
export function matchStrategy(root: Document, candidate: LocatorCandidate): Element[] {
  switch (candidate.strategy) {
    case 'testid':
    case 'stableId':
    case 'nameAttr':
    case 'cssPath': {
      try {
        return Array.from(root.querySelectorAll(candidate.value));
      } catch {
        return []; // bozuk seçici → başarısız strateji, motor çökmez
      }
    }
    case 'ariaLabel': {
      return Array.from(root.querySelectorAll('*')).filter(
        (el) => computeAccessibleName(el) === candidate.value,
      );
    }
    case 'visibleText': {
      const pool = Array.from(root.querySelectorAll(TEXT_TAGS.join(',')));
      return pool.filter((el) => normalizeText(el.textContent) === candidate.value);
    }
    case 'xpath': {
      try {
        const snap = root.evaluate(
          candidate.value,
          root,
          null,
          9 /* FIRST_ORDERED_NODE_TYPE */,
          null,
        );
        const node = snap.singleNodeValue;
        return node && node.nodeType === 1 ? [node as Element] : [];
      } catch {
        return [];
      }
    }
  }
}

/**
 * Self-healing çözümleyici (spec 3.3):
 * 1. candidates sabit sırayla denenir; tam olarak 1 eşleşme → bulundu.
 * 2. İlk (en öncelikli) aday dışındaki bir adayla bulunduysa → healed.
 * 3. Hiçbiri çalışmazsa komşu bağlamıyla fuzzy match denenir → healed.
 * 4. O da başarısızsa found:false — adım failed işaretlenir (rapor runner'da).
 */
export function resolveElement(
  root: Document,
  candidates: LocatorCandidate[],
  context: NeighborContext,
): ResolveResult {
  const failed: LocatorStrategy[] = [];

  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    const matches = matchStrategy(root, candidate);
    if (matches.length === 1) {
      return {
        found: true,
        element: matches[0],
        via: candidate.strategy,
        healed: i > 0,
        failedStrategies: failed,
      };
    }
    failed.push(candidate.strategy);
  }

  const fuzzy = fuzzyMatch(root, context);
  if (fuzzy) {
    return { found: true, element: fuzzy, via: 'fuzzy', healed: true, failedStrategies: failed };
  }

  return { found: false, healed: false, failedStrategies: failed, reason: 'no-match' };
}
