/**
 * @testflow/shared-types
 *
 * Tüm katmanların (desktop, backend, worker) paylaştığı ortak TypeScript tipleri.
 * Veri modeli kaynağı: gereksinim-analizi.md Bölüm 5.
 * Locator/step yapıları: recorder-mekanizmasi-spec.md Bölüm 3–4.
 */

export const SHARED_TYPES_VERSION = '0.2.0';

// ─── Temel enum'lar ────────────────────────────────────────────────────────────

/** Koşumun nereden tetiklendiği — her run kaydında zorunlu etiket. */
export type RunSource = 'local' | 'cloud';

export type UserRole = 'admin' | 'member';

/** recorder-mekanizmasi-spec.md Bölüm 2 — v1 aksiyon tipleri. */
export type StepAction = 'click' | 'type' | 'select' | 'upload' | 'navigate' | 'assert';

/**
 * recorder-mekanizmasi-spec.md Bölüm 3.1 — locator stratejileri.
 * Dizideki sıra, çalışma zamanındaki deneme önceliğidir.
 */
export type LocatorStrategy =
  | 'testid'
  | 'ariaLabel'
  | 'stableId'
  | 'visibleText'
  | 'nameAttr'
  | 'cssPath'
  | 'xpath';

export type RunStatus = 'queued' | 'running' | 'passed' | 'failed' | 'canceled';

export type StepResultStatus = 'passed' | 'failed' | 'skipped';

export type TestDataEntryType = 'text' | 'file';

// ─── Locator / Step yapıları (spec Bölüm 4 JSON şeması) ───────────────────────

export interface LocatorCandidate {
  strategy: LocatorStrategy;
  /** Playwright uyumlu locator ifadesi, örn. "[data-testid='submit-btn']" */
  value: string;
  /** Sadece sabit sıralama için kullanılır (gereksinim-analizi.md Bölüm 8). */
  confidence: number;
}

/** iframe içi elemanlar için frame zinciri; null → ana doküman. */
export type FramePath = string[] | null;

/** type/upload adımlarında sabit değer yerine Test Data referansı. */
export interface DataBinding {
  testDataSetId: string;
  key: string;
}

export interface StepMeta {
  tagName?: string;
  recordedText?: string;
  /** Otomatik assertion önerisinden mi geldi (spec Bölüm 5). */
  suggested?: boolean;
  [k: string]: unknown;
}

export interface Step {
  id: string;
  scenarioId: string;
  orderIndex: number;
  action: StepAction;
  frame: FramePath;
  /** navigate/assert gibi aksiyonlarda boş olabilir. */
  candidates: LocatorCandidate[];
  /** type aksiyonunda yazılan sabit değer, navigate'te URL vb. */
  value: string | null;
  /** Varsa çalışma zamanında `value` yerine bu kayıttan okunur. */
  dataBinding: DataBinding | null;
  /** Hassas alan (password otomatik + manuel işaretleme) — değer maskelenir. */
  sensitive: boolean;
  meta: StepMeta;
}

// ─── Varlıklar (gereksinim-analizi.md Bölüm 5) ────────────────────────────────

export interface Workspace {
  id: string;
  name: string;
  createdAt: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  workspaceId: string;
  createdAt: string;
}

export interface Environment {
  id: string;
  workspaceId: string;
  name: string;
  baseUrl: string;
  createdAt: string;
}

export interface Folder {
  id: string;
  workspaceId: string;
  name: string;
  createdAt: string;
}

export interface Scenario {
  id: string;
  workspaceId: string;
  name: string;
  startUrl: string;
  folderId: string | null;
  tags: string[];
  steps?: Step[];
  createdAt: string;
  updatedAt: string;
}

export interface TestDataEntry {
  key: string;
  type: TestDataEntryType;
  /** text → değer; file → S3 obje anahtarı (yükleme Faz 5'te). */
  value: string;
  /** Orijinal dosya adı (sadece file tipi için). */
  fileName?: string;
  sensitive: boolean;
}

export interface TestDataSet {
  id: string;
  workspaceId: string;
  name: string;
  entries: TestDataEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface Run {
  id: string;
  workspaceId: string;
  scenarioId: string;
  environmentId: string | null;
  testDataSetId: string | null;
  runSource: RunSource;
  status: RunStatus;
  triggeredByUserId: string;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
}

export interface RunStepResult {
  id: string;
  runId: string;
  stepId: string | null;
  orderIndex: number;
  status: StepResultStatus;
  /** Fallback ile bulunduysa true — raporda "iyileştirildi" etiketi. */
  healed: boolean;
  /** Healed ise hangi stratejiyle bulunduğu. */
  healedStrategy: LocatorStrategy | null;
  errorMessage: string | null;
  /** Sadece başarısız adımlarda dolu — S3 obje anahtarı (medya politikası, Bölüm 3.6). */
  screenshotKey: string | null;
}

// ─── JWT payload (backend ↔ desktop sözleşmesi) ───────────────────────────────

export interface JwtPayload {
  sub: string; // userId
  workspaceId: string;
  role: UserRole;
  email: string;
}
