import request from 'supertest';
import { createTestApp, TestContext } from './utils';

describe('Run yazma uçları (Faz 5-6)', () => {
  let ctx: TestContext;
  let token: string;
  let scenarioId: string;

  beforeAll(async () => {
    process.env.STORAGE_DRIVER = 'local';
    process.env.STORAGE_DIR = '/tmp/testflow-test-storage';
    process.env.REDIS_URL = 'redis://localhost:6379';
    ctx = await createTestApp();
    const http = request(ctx.app.getHttpServer());
    const reg = await http.post('/auth/register').send({ email: 'run@r.com', password: 'gizli123!' });
    token = reg.body.accessToken;
    const sc = await http
      .post('/scenarios')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Login',
        startUrl: 'https://a.com',
        steps: [
          { orderIndex: 0, action: 'click', candidates: [{ strategy: 'visibleText', value: 'Giriş', confidence: 0.6 }], sensitive: false, meta: {} },
        ],
      });
    scenarioId = sc.body.id;
  });
  afterAll(() => ctx.app.close());

  const http = () => request(ctx.app.getHttpServer());
  const auth = (r: request.Test) => r.set('Authorization', `Bearer ${token}`);

  it('POST /runs: yerel koşum senkronu — hata ekran görüntüsü depoya yazılır ve geri servis edilir', async () => {
    const png = Buffer.from('fake-png-bytes').toString('base64');
    const res = await auth(http().post('/runs'))
      .send({
        scenarioId,
        runSource: 'local',
        status: 'failed',
        startedAt: new Date().toISOString(),
        finishedAt: new Date().toISOString(),
        stepResults: [
          { orderIndex: 0, status: 'failed', healed: true, healedStrategy: 'ariaLabel', errorMessage: 'Öğe bulunamadı', screenshotBase64: png },
        ],
      })
      .expect(201);
    expect(res.body.runSource).toBe('local');

    const detail = await auth(http().get(`/runs/${res.body.id}`)).expect(200);
    const sr = detail.body.stepResults[0];
    expect(sr).toMatchObject({ healed: true, healedStrategy: 'ariaLabel', status: 'failed' });
    expect(sr.screenshotKey).toContain(`runs/${res.body.id}/0.png`);

    // Görüntü tenant-güvenli uçtan okunabilmeli
    const img = await auth(http().get(`/files?key=${encodeURIComponent(sr.screenshotKey)}`)).expect(200);
    expect(Buffer.from(img.body).toString()).toBe('fake-png-bytes');
  });

  it('GET /files: başka workspace anahtarı 403 döner', async () => {
    const other = await http().post('/auth/register').send({ email: 'x2@x.com', password: 'gizli123!' });
    await http()
      .get(`/files?key=${encodeURIComponent('ws/BASKA-WS/runs/a/0.png')}`)
      .set('Authorization', `Bearer ${other.body.accessToken}`)
      .expect(403);
  });

  it('POST /files + GET /files gidiş-dönüşü çalışır', async () => {
    const up = await auth(http().post('/files'))
      .send({ fileName: 'veri.csv', base64: Buffer.from('a;b;c').toString('base64') })
      .expect(201);
    expect(up.body.key).toContain('/uploads/');
    const down = await auth(http().get(`/files?key=${encodeURIComponent(up.body.key)}`)).expect(200);
    expect(down.text ?? Buffer.from(down.body).toString()).toBe('a;b;c');
  });

  it('GET /test-data-sets/:id/resolved hassas değeri MASKESİZ döner (koşum için)', async () => {
    const set = await auth(http().post('/test-data-sets'))
      .send({ name: 'D', entries: [{ key: 'sifre', type: 'text', value: 'çok-gizli', sensitive: true }] })
      .expect(201);
    expect(set.body.entries[0].value).toBe('••••••'); // normal uç maskeli
    const resolved = await auth(http().get(`/test-data-sets/${set.body.id}/resolved`)).expect(200);
    expect(resolved.body.entries[0].value).toBe('çok-gizli');
  });

  it('POST /runs/dispatch: run satırı queued + kuyruğa iş düşer (runSource: cloud)', async () => {
    const res = await auth(http().post('/runs/dispatch')).send({ scenarioId }).expect(201);
    expect(res.body).toMatchObject({ status: 'queued', runSource: 'cloud' });

    const { Queue } = await import('bullmq');
    const q = new Queue('testflow-runs', { connection: { host: 'localhost', port: 6379 } });
    const counts = await q.getJobCounts('waiting', 'active', 'completed');
    expect(counts.waiting + counts.active + counts.completed).toBeGreaterThan(0);
    const jobs = await q.getJobs(['waiting']);
    const job = jobs.find((j) => j.data.runId === res.body.id);
    expect(job?.data).toMatchObject({ runId: res.body.id, startUrl: 'https://a.com' });
    expect(Array.isArray(job?.data.steps)).toBe(true);
    await q.obliterate({ force: true });
    await q.close();
  });
});
