/**
 * Bulut çalıştırma worker'ı (Faz 6): BullMQ kuyruğundan run isteği alır,
 * Docker container içinde headless Playwright ile çalıştırır, sonucu
 * Postgres + depoya (S3/local) yazar. Paralellik: WORKER_CONCURRENCY.
 */
import { Worker } from 'bullmq';
import { Pool } from 'pg';
import { executeCloudRun } from './execute';
import { buildProcessor, type CloudRunJob } from './processor';
import { createStorage } from './storage';

const QUEUE = 'testflow-runs';

function redisConnection() {
  const url = new URL(process.env.REDIS_URL ?? 'redis://localhost:6379');
  return { host: url.hostname, port: Number(url.port || 6379) };
}

async function main() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL ?? 'postgres://testflow:testflow@localhost:5432/testflow',
  });
  const storage = createStorage();
  const concurrency = Number(process.env.WORKER_CONCURRENCY ?? 2);

  const processor = buildProcessor({
    execute: executeCloudRun,
    sql: (text, params) => pool.query(text, params as never),
    storagePut: (key, data, contentType) => storage.put(key, data, contentType),
  });

  const worker = new Worker<CloudRunJob>(
    QUEUE,
    async (job) => {
      console.log(`[worker] koşum alındı: ${job.data.runId}`);
      await processor(job.data);
      console.log(`[worker] koşum tamamlandı: ${job.data.runId}`);
    },
    { connection: redisConnection(), concurrency },
  );

  worker.on('failed', (job, err) => {
    console.error(`[worker] iş başarısız: ${job?.data.runId ?? '?'} — ${err.message}`);
  });

  console.log(`[testflow-worker] hazır (kuyruk=${QUEUE}, eşzamanlılık=${concurrency}).`);

  const shutdown = async () => {
    await worker.close();
    await pool.end();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

void main();
