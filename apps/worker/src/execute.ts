/** Gerçek koşum: Docker içindeki headless Chromium ile @testflow/runner. */
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { chromium } from 'playwright';
import { executeScenario, injectSource, type ResolvedTestData } from '@testflow/runner';
import type { CloudRunJob } from './processor';

/**
 * file-tipi test verisi worker'da depodan indirilir (spec 3.4). Local sürücüde
 * doğrudan diskten okunur; S3'te backend'in files ucu yerine doğrudan S3 GET
 * kullanmak yerine MVP'de backend API'siz kalmak için: local → disk, s3 →
 * job'a backend'in ürettiği imzalı erişim v2 borcu; şimdilik S3 GET eklendi.
 */
async function prepareTestData(job: CloudRunJob): Promise<ResolvedTestData | undefined> {
  if (!job.testData) return undefined;
  const out: ResolvedTestData = {};
  const tmp = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'testflow-worker-'));
  for (const [key, entry] of Object.entries(job.testData)) {
    if (entry.type === 'file') {
      const data = await readFromStorage(entry.value);
      const filePath = path.join(tmp, path.basename(entry.value));
      await fs.promises.writeFile(filePath, data);
      out[key] = { type: 'file', value: entry.value, filePath };
    } else {
      out[key] = { type: 'text', value: entry.value };
    }
  }
  return out;
}

async function readFromStorage(key: string): Promise<Buffer> {
  if (process.env.STORAGE_DRIVER === 's3') {
    const { GetObjectCommand, S3Client } = await import('@aws-sdk/client-s3');
    const client = new S3Client({
      region: process.env.S3_REGION ?? 'us-east-1',
      endpoint: process.env.S3_ENDPOINT || undefined,
      forcePathStyle: Boolean(process.env.S3_ENDPOINT),
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY ?? '',
        secretAccessKey: process.env.S3_SECRET_KEY ?? '',
      },
    });
    const res = await client.send(
      new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }),
    );
    return Buffer.from(await res.Body!.transformToByteArray());
  }
  const dir = process.env.STORAGE_DIR ?? './storage';
  return fs.promises.readFile(path.join(dir, key));
}

export async function executeCloudRun(job: CloudRunJob) {
  const testData = await prepareTestData(job);
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  try {
    const context = await browser.newContext();
    await context.addInitScript({ content: injectSource() });
    const page = await context.newPage();
    return await executeScenario({
      page,
      steps: job.steps,
      startUrl: job.startUrl,
      baseUrl: job.baseUrl,
      testData,
    });
  } finally {
    await browser.close().catch(() => undefined);
  }
}
