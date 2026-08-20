/**
 * Kuyruk işleyicisi — bağımlılıkları enjekte edilir (test edilebilirlik):
 * execute: gerçek Playwright koşumu; sql: Postgres; storage: ekran görüntüleri.
 * Sonuç Postgres + depoya yazılır, runSource zaten dispatch'te 'cloud' atanır.
 */
import type { ExecutedStepResult } from '@testflow/runner';
import type { Step } from '@testflow/shared-types';

export interface CloudRunJob {
  runId: string;
  workspaceId: string;
  startUrl: string;
  baseUrl: string | null;
  steps: Step[];
  testData: Record<string, { type: 'text' | 'file'; value: string }> | null;
}

export interface ProcessorDeps {
  execute: (job: CloudRunJob) => Promise<{ status: 'passed' | 'failed'; results: ExecutedStepResult[] }>;
  sql: (text: string, params?: unknown[]) => Promise<unknown>;
  storagePut: (key: string, data: Buffer, contentType: string) => Promise<void>;
}

export function buildProcessor(deps: ProcessorDeps) {
  return async function process(job: CloudRunJob): Promise<void> {
    const startedAt = new Date();
    await deps.sql(`UPDATE runs SET status = 'running', "startedAt" = $2 WHERE id = $1`, [
      job.runId,
      startedAt,
    ]);

    let status: 'passed' | 'failed' = 'failed';
    let results: ExecutedStepResult[] = [];
    let crashMessage: string | null = null;

    try {
      const outcome = await deps.execute(job);
      status = outcome.status;
      results = outcome.results;
    } catch (err) {
      crashMessage = err instanceof Error ? err.message : 'Koşum beklenmedik şekilde sonlandı.';
    }

    for (const r of results) {
      let screenshotKey: string | null = null;
      if (r.status === 'failed' && r.screenshotBase64) {
        // Medya politikası: yalnızca başarısız adımda ekran görüntüsü
        screenshotKey = `ws/${job.workspaceId}/runs/${job.runId}/${r.orderIndex}.png`;
        await deps.storagePut(screenshotKey, Buffer.from(r.screenshotBase64, 'base64'), 'image/png');
      }
      await deps.sql(
        `INSERT INTO run_step_results
           (id, "runId", "stepId", "orderIndex", status, healed, "healedStrategy", "errorMessage", "screenshotKey")
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8)`,
        [job.runId, r.stepId, r.orderIndex, r.status, r.healed, r.healedStrategy, r.errorMessage, screenshotKey],
      );
    }

    if (crashMessage) {
      await deps.sql(
        `INSERT INTO run_step_results
           (id, "runId", "stepId", "orderIndex", status, healed, "healedStrategy", "errorMessage", "screenshotKey")
         VALUES (gen_random_uuid(), $1, NULL, 0, 'failed', false, NULL, $2, NULL)`,
        [job.runId, crashMessage],
      );
    }

    await deps.sql(`UPDATE runs SET status = $2, "finishedAt" = $3 WHERE id = $1`, [
      job.runId,
      status,
      new Date(),
    ]);
  };
}
