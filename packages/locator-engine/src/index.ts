/**
 * @testflow/locator-engine
 *
 * Self-healing locator yakalama + çözümleme motoru (spec: recorder-mekanizmasi-spec.md).
 * UI'dan bağımsız saf DOM mantığı — desktop (kayıt) ve worker (koşum) tarafından
 * paylaşılır; tarayıcı sayfası içine enjekte edilerek de çalışır.
 */
export const LOCATOR_ENGINE_VERSION = '0.2.0';

export { isDynamicId } from './dynamic-id';
export {
  capture,
  captureCandidates,
  captureContext,
  buildCssPath,
  buildXPath,
  STRATEGY_ORDER,
  STRATEGY_CONFIDENCE,
} from './capture';
export { resolveElement, matchStrategy } from './resolve';
export { fuzzyMatch } from './fuzzy';
export { computeAccessibleName } from './accessible-name';
export { normalizeText } from './text';
export type { CaptureResult, NeighborContext, ResolveResult, ResolvedVia } from './types';
