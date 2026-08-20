import request from 'supertest';
import { DataSource } from 'typeorm';
import { RunEntity } from '../src/entities/run.entity';
import { RunStepResultEntity } from '../src/entities/run-step-result.entity';
import { createTestApp, TestContext } from './utils';

describe('Runs (salt-okunur uçlar)', () => {
  let ctx: TestContext;
  let token: string;
  let scenarioId: string;
  let runId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
    const http = request(ctx.app.getHttpServer());
    const reg = await http
      .post('/auth/register')
      .send({ email: 'r@r.com', password: 'gizli123!' });
    token = reg.body.accessToken;

    const sc = await http
      .post('/scenarios')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Login', startUrl: 'https://a.com' });
    scenarioId = sc.body.id;

    // Yazma API'si Faz 5'te — test verisi doğrudan veri katmanından eklenir
    const ds = ctx.app.get(DataSource);
    const run = await ds.getRepository(RunEntity).save({
      workspaceId: reg.body.user.workspaceId,
      scenarioId,
      environmentId: null,
      testDataSetId: null,
      runSource: 'local',
      status: 'failed',
      triggeredByUserId: reg.body.user.id,
      startedAt: new Date(),
      finishedAt: new Date(),
    });
    runId = run.id;
    await ds.getRepository(RunStepResultEntity).save([
      { runId, stepId: null, orderIndex: 0, status: 'passed', healed: true, healedStrategy: 'ariaLabel', errorMessage: null, screenshotKey: null },
      { runId, stepId: null, orderIndex: 1, status: 'failed', healed: false, healedStrategy: null, errorMessage: 'Öğe bulunamadı', screenshotKey: 'runs/x/1.png' },
    ]);
  });
  afterAll(() => ctx.app.close());

  it('liste: senaryo adı + tetikleyen + kaynak etiketiyle döner', async () => {
    const res = await request(ctx.app.getHttpServer())
      .get('/runs')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({
      scenarioName: 'Login',
      runSource: 'local',
      status: 'failed',
      triggeredByName: 'r@r.com',
    });
  });

  it('detay: adım sonuçları sıralı, healed etiketi ve ekran görüntüsü anahtarıyla', async () => {
    const res = await request(ctx.app.getHttpServer())
      .get(`/runs/${runId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body.stepResults).toHaveLength(2);
    expect(res.body.stepResults[0]).toMatchObject({ healed: true, healedStrategy: 'ariaLabel' });
    expect(res.body.stepResults[1]).toMatchObject({ status: 'failed', screenshotKey: 'runs/x/1.png' });
  });

  it('başka workspace koşumu göremez', async () => {
    const other = await request(ctx.app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'o@o.com', password: 'gizli123!' });
    await request(ctx.app.getHttpServer())
      .get(`/runs/${runId}`)
      .set('Authorization', `Bearer ${other.body.accessToken}`)
      .expect(404);
  });
});
