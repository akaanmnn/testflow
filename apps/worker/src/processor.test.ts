/**
 * Processor entegrasyon testi: gerçek Postgres'e karşı, koşum motoru sahte.
 * (Gerçek tarayıcı koşumu runner E2E'de ayrıca doğrulandı.)
 */
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildProcessor, type CloudRunJob } from './processor';

const pool = new Pool({
  connectionString: 'postgres://testflow:testflow@localhost:5432/testflow_test',
});

const stored: Record<string, Buffer> = {};

describe('worker processor — Postgres + depo yazımları', () => {
  let runId: string;
  const workspaceId = '11111111-1111-1111-1111-111111111111';

  beforeAll(async () => {
    await pool.query(`CREATE TABLE IF NOT EXISTS workspaces (id uuid PRIMARY KEY, name varchar NOT NULL, "createdAt" timestamptz DEFAULT now())`);
    // Şema testflow_test'te backend testlerince kurulu; koşum satırını hazırla
    await pool.query(`INSERT INTO workspaces (id, name) VALUES ($1,'W') ON CONFLICT DO NOTHING`, [workspaceId]);
    const r = await pool.query(
      `INSERT INTO runs (id, "workspaceId", "scenarioId", "runSource", status, "triggeredByUserId", "createdAt")
       VALUES (gen_random_uuid(), $1, gen_random_uuid(), 'cloud', 'queued', gen_random_uuid(), now()) RETURNING id`,
      [workspaceId],
    );
    runId = r.rows[0].id;
  });
  afterAll(async () => {
    await pool.query(`DELETE FROM runs WHERE id = $1`, [runId]);
    await pool.end();
  });

  it('koşum sonucu: durum güncellenir, adım sonuçları yazılır, ekran görüntüsü depoya gider', async () => {
    const job: CloudRunJob = {
      runId,
      workspaceId,
      startUrl: 'https://a.com',
      baseUrl: null,
      steps: [],
      testData: null,
    };
    const processor = buildProcessor({
      execute: async () => ({
        status: 'failed',
        results: [
          { orderIndex: 0, stepId: null, status: 'passed', healed: true, healedStrategy: 'visibleText', errorMessage: null, screenshotBase64: null },
          { orderIndex: 1, stepId: null, status: 'failed', healed: false, healedStrategy: null, errorMessage: 'Öğe yok', screenshotBase64: Buffer.from('png!').toString('base64') },
        ],
      }),
      sql: (t, p) => pool.query(t, p as never),
      storagePut: async (key, data) => {
        stored[key] = data;
      },
    });

    await processor(job);

    const run = await pool.query(`SELECT status, "startedAt", "finishedAt" FROM runs WHERE id=$1`, [runId]);
    expect(run.rows[0].status).toBe('failed');
    expect(run.rows[0].startedAt).toBeTruthy();
    expect(run.rows[0].finishedAt).toBeTruthy();

    const rs = await pool.query(
      `SELECT * FROM run_step_results WHERE "runId"=$1 ORDER BY "orderIndex"`,
      [runId],
    );
    expect(rs.rows).toHaveLength(2);
    expect(rs.rows[0]).toMatchObject({ status: 'passed', healed: true, healedStrategy: 'visibleText' });
    const key = `ws/${workspaceId}/runs/${runId}/1.png`;
    expect(rs.rows[1].screenshotKey).toBe(key);
    expect(stored[key].toString()).toBe('png!'); // yalnızca başarısız adım depoya yazıldı
    expect(Object.keys(stored)).toHaveLength(1);
  });

  it('koşum çökerse run failed + açıklayıcı tek sonuç satırı yazılır', async () => {
    const r = await pool.query(
      `INSERT INTO runs (id, "workspaceId", "scenarioId", "runSource", status, "triggeredByUserId", "createdAt")
       VALUES (gen_random_uuid(), $1, gen_random_uuid(), 'cloud', 'queued', gen_random_uuid(), now()) RETURNING id`,
      [workspaceId],
    );
    const crashedRunId = r.rows[0].id;
    const processor = buildProcessor({
      execute: async () => {
        throw new Error('Tarayıcı başlatılamadı');
      },
      sql: (t, p) => pool.query(t, p as never),
      storagePut: async () => undefined,
    });
    await processor({ runId: crashedRunId, workspaceId, startUrl: 'x', baseUrl: null, steps: [], testData: null });
    const run = await pool.query(`SELECT status FROM runs WHERE id=$1`, [crashedRunId]);
    expect(run.rows[0].status).toBe('failed');
    const rs = await pool.query(`SELECT "errorMessage" FROM run_step_results WHERE "runId"=$1`, [crashedRunId]);
    expect(rs.rows[0].errorMessage).toContain('Tarayıcı');
    await pool.query(`DELETE FROM runs WHERE id=$1`, [crashedRunId]);
  });
});
