import type { LocatorCandidate, LocatorStrategy } from '@testflow/shared-types';

/**
 * Kayıt anında elemanın komşu bağlamı — tüm stratejiler başarısız olursa
 * fuzzy match bu bilgiyle yapılır (spec Bölüm 3.3, adım 3).
 */
export interface NeighborContext {
  tagName: string;
  /** Ebeveyn elemanın normalize edilmiş, kısaltılmış metni. */
  parentText: string;
  /** Elemanın ebeveyni içindeki (element) sıra indeksi. */
  siblingIndex: number;
  /** Elemanın kendi normalize edilmiş metni. */
  recordedText: string;
}

export interface CaptureResult {
  candidates: LocatorCandidate[];
  context: NeighborContext;
}

/** Fuzzy match, kayıtlı stratejilerden biri olmadığı için ayrı etiketlenir. */
export type ResolvedVia = LocatorStrategy | 'fuzzy';

export type ResolveResult =
  | {
      found: true;
      element: Element;
      /** Elemanı bulan strateji. */
      via: ResolvedVia;
      /**
       * İlk (en öncelikli) aday başarısız olup eleman fallback ile bulunduysa
       * true — raporda "iyileştirildi" etiketi (spec 3.3.4).
       */
      healed: boolean;
      /** Denenip başarısız olan stratejiler (şeffaflık/rapor için). */
      failedStrategies: LocatorStrategy[];
    }
  | {
      found: false;
      healed: false;
      failedStrategies: LocatorStrategy[];
      /** Adım failed işaretlenir; ekran görüntüsü + DOM snapshot runner'ın işi. */
      reason: 'no-match';
    };
