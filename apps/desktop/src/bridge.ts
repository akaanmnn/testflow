/** Preload'un window.testflow üzerinden açtığı API'nin renderer tipi. */
import type { RecordingDraft } from '../electron/recorder/events';

export interface RunProgress {
  orderIndex: number;
  status: 'running' | 'passed' | 'failed' | 'skipped';
}

export interface AppConfig {
  apiUrl: string | null;
  updateUrl: string | null;
}

export interface TestflowBridge {
  getConfig(): Promise<AppConfig>;
  setConfig(patch: Partial<AppConfig>): Promise<AppConfig>;
  startRecording(args: { name: string; startUrl: string }): Promise<{ ok: boolean }>;
  onRecordingFinished(cb: (draft: RecordingDraft) => void): () => void;
  pickFile(): Promise<{ path: string; name: string } | null>;
  readFile(path: string): Promise<{ base64: string }>;
  runLocal(args: {
    apiBase: string;
    token: string;
    scenarioId: string;
    environmentId?: string | null;
    testDataSetId?: string | null;
  }): Promise<{ runId: string }>;
  onRunProgress(cb: (u: RunProgress) => void): () => void;
}

export function bridge(): TestflowBridge {
  return (window as unknown as { testflow: TestflowBridge }).testflow;
}

export type { RecordingDraft };
export type DraftStep = RecordingDraft['steps'][number];
