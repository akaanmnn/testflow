import type { CaptureResult } from '@testflow/locator-engine';

/** Sayfadan (inject script) ana sürece gelen ham olay. */
export type PageEvent =
  | { kind: 'click'; capture: CaptureResult }
  | { kind: 'type'; capture: CaptureResult; value: string; sensitive: boolean }
  | { kind: 'select'; capture: CaptureResult; value: string; selectedText: string };

/** Kayıt bitiminde gözden geçirme ekranına giden taslak. */
export interface RecordingDraft {
  id: string;
  name: string;
  startUrl: string;
  createdAt: string;
  steps: DraftStep[];
}

/** Step (shared-types) ile aynı yapı; scenarioId backend kaydında atanır. */
export interface DraftStep {
  id: string;
  orderIndex: number;
  action: 'click' | 'type' | 'select' | 'upload' | 'navigate' | 'assert';
  frame: string[] | null;
  candidates: import('@testflow/shared-types').LocatorCandidate[];
  value: string | null;
  dataBinding: null;
  sensitive: boolean;
  meta: Record<string, unknown>;
}
