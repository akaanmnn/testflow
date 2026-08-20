/**
 * Faz 5 — yerel "hızlı koşum": masaüstünde Playwright ile tek seferlik çalışır,
 * sonuç İSTİSNASIZ backend'e senkronize edilir (runSource: local).
 * Medya politikası: video yok, yalnızca başarısız adımda ekran görüntüsü.
 */
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { chromium } from 'playwright';
import {
  executeScenario,
  injectSource,
  type ResolvedTestData,
} from '@testflow/runner';
import type { Step } from '@testflow/shared-types';

export interface LocalRunArgs {
  apiBase: string;
  token: string;
  scenarioId: string;
  environmentId?: string | null;
  testDataSetId?: string | null;
  onProgress: (u: { orderIndex: number; status: string }) => void;
}

async function apiGet<T>(args: LocalRunArgs, p: string): Promise<T> {
  const res = await fetch(`${args.apiBase}${p}`, {
    headers: { Authorization: `Bearer ${args.token}` },
  });
  if (!res.ok) throw new Error(`Sunucudan veri alınamadı (${res.status}).`);
  return (await res.json()) as T;
}

export async function runLocal(args: LocalRunArgs): Promise<{ runId: string }> {
  const scenario = await apiGet<{ startUrl: string; steps: Step[] }>(
    args,
    `/scenarios/${args.scenarioId}`,
  );

  let baseUrl: string | null = null;
  if (args.environmentId) {
    const env = await apiGet<{ baseUrl: string }>(args, `/environments/${args.environmentId}`);
    baseUrl = env.baseUrl;
  }

  // Test verisi: çözülmüş değerler; file alanlar geçici dizine indirilir
  let testData: ResolvedTestData | undefined;
  if (args.testDataSetId) {
    const set = await apiGet<{ entries: { key: string; type: 'text' | 'file'; value: string; fileName?: string }[] }>(
      args,
      `/test-data-sets/${args.testDataSetId}/resolved`,
    );
    testData = {};
    const tmp = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'testflow-run-'));
    for (const e of set.entries) {
      if (e.type === 'file') {
        const res = await fetch(`${args.apiBase}/files?key=${encodeURIComponent(e.value)}`, {
          headers: { Authorization: `Bearer ${args.token}` },
        });
        if (!res.ok) throw new Error(`“${e.key}” dosyası indirilemedi.`);
        const filePath = path.join(tmp, e.fileName ?? e.key);
        await fs.promises.writeFile(filePath, Buffer.from(await res.arrayBuffer()));
        testData[e.key] = { type: 'file', value: e.value, filePath };
      } else {
        testData[e.key] = { type: 'text', value: e.value };
      }
    }
  }

  const startedAt = new Date().toISOString();
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({ viewport: null });
  await context.addInitScript({ content: injectSource() });
  const page = await context.newPage();

  let outcome;
  try {
    outcome = await executeScenario({
      page,
      steps: scenario.steps,
      startUrl: scenario.startUrl,
      baseUrl,
      testData,
      onProgress: args.onProgress,
    });
  } finally {
    await browser.close().catch(() => undefined);
  }

  // Senkron — istisnasız her koşum buluta yazılır
  const res = await fetch(`${args.apiBase}/runs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${args.token}` },
    body: JSON.stringify({
      scenarioId: args.scenarioId,
      environmentId: args.environmentId ?? null,
      testDataSetId: args.testDataSetId ?? null,
      runSource: 'local',
      status: outcome.status,
      startedAt,
      finishedAt: new Date().toISOString(),
      stepResults: outcome.results,
    }),
  });
  if (!res.ok) throw new Error('Koşum tamamlandı ancak sonuç buluta yazılamadı.');
  const run = (await res.json()) as { id: string };
  return { runId: run.id };
}
