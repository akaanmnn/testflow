import request from 'supertest';
import { createTestApp, TestContext } from './utils';

describe('CRUD + multi-tenant izolasyon', () => {
  let ctx: TestContext;
  let tokenA: string; // Workspace A admini
  let tokenB: string; // Workspace B admini (izolasyon testi için)

  beforeAll(async () => {
    ctx = await createTestApp();
    const http = request(ctx.app.getHttpServer());
    tokenA = (
      await http.post('/auth/register').send({ email: 'a@a.com', password: 'gizli123!' })
    ).body.accessToken;
    tokenB = (
      await http.post('/auth/register').send({ email: 'b@b.com', password: 'gizli123!' })
    ).body.accessToken;
  });
  afterAll(() => ctx.app.close());

  const http = () => request(ctx.app.getHttpServer());
  const asA = (r: request.Test) => r.set('Authorization', `Bearer ${tokenA}`);
  const asB = (r: request.Test) => r.set('Authorization', `Bearer ${tokenB}`);

  it('Environment CRUD happy-path', async () => {
    const created = await asA(http().post('/environments'))
      .send({ name: 'Staging', baseUrl: 'https://staging.acme.com' })
      .expect(201);

    await asA(http().patch(`/environments/${created.body.id}`))
      .send({ name: 'Staging 2' })
      .expect(200);

    const list = await asA(http().get('/environments')).expect(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].name).toBe('Staging 2');

    await asA(http().delete(`/environments/${created.body.id}`)).expect(200);
    const after = await asA(http().get('/environments')).expect(200);
    expect(after.body).toHaveLength(0);
  });

  it('Folder CRUD + silinince senaryolar klasörsüz kalır', async () => {
    const folder = await asA(http().post('/folders')).send({ name: 'Login testleri' }).expect(201);
    const scenario = await asA(http().post('/scenarios'))
      .send({ name: 'Login', startUrl: 'https://acme.com/login', folderId: folder.body.id })
      .expect(201);

    await asA(http().delete(`/folders/${folder.body.id}`)).expect(200);
    const after = await asA(http().get(`/scenarios/${scenario.body.id}`)).expect(200);
    expect(after.body.folderId).toBeNull();
  });

  it('Scenario CRUD: adımlarla oluşturma, adımları yeniden sıralama/silme, tag filtresi', async () => {
    const steps = [
      {
        orderIndex: 0,
        action: 'navigate',
        candidates: [],
        value: 'https://acme.com/login',
        sensitive: false,
        meta: {},
      },
      {
        orderIndex: 1,
        action: 'type',
        candidates: [
          { strategy: 'testid', value: "[data-testid='email']", confidence: 1.0 },
          { strategy: 'cssPath', value: 'form > input:nth-child(1)', confidence: 0.3 },
        ],
        value: 'ayse@acme.com',
        sensitive: false,
        meta: { tagName: 'input' },
      },
      {
        orderIndex: 2,
        action: 'click',
        candidates: [{ strategy: 'visibleText', value: "text='Giriş'", confidence: 0.6 }],
        sensitive: false,
        meta: { tagName: 'button', recordedText: 'Giriş' },
      },
    ];

    const created = await asA(http().post('/scenarios'))
      .send({ name: 'Login akışı', startUrl: 'https://acme.com/login', tags: ['smoke'], steps })
      .expect(201);
    expect(created.body.steps).toHaveLength(3);
    expect(created.body.steps[1].candidates[0].strategy).toBe('testid');

    // Adım sil + yeniden sırala: sadece click ve navigate kalsın, click öne geçsin
    const reordered = [
      { ...steps[2], orderIndex: 0 },
      { ...steps[0], orderIndex: 1 },
    ];
    const updated = await asA(http().patch(`/scenarios/${created.body.id}`))
      .send({ steps: reordered })
      .expect(200);
    expect(updated.body.steps).toHaveLength(2);
    expect(updated.body.steps[0].action).toBe('click');
    expect(updated.body.steps[1].action).toBe('navigate');

    const byTag = await asA(http().get('/scenarios?tag=smoke')).expect(200);
    expect(byTag.body).toHaveLength(1);
    const noTag = await asA(http().get('/scenarios?tag=regression')).expect(200);
    expect(noTag.body.map((s: { name: string }) => s.name)).not.toContain('Login akışı');
  });

  it('TestDataSet CRUD + hassas değer maskeleme', async () => {
    const created = await asA(http().post('/test-data-sets'))
      .send({
        name: 'Login verisi',
        entries: [
          { key: 'kullaniciAdi', type: 'text', value: 'ayse@acme.com', sensitive: false },
          { key: 'sifre', type: 'text', value: 'super-gizli', sensitive: true },
        ],
      })
      .expect(201);

    const sifre = created.body.entries.find((e: { key: string }) => e.key === 'sifre');
    expect(sifre.value).toBe('••••••'); // hassas değer yanıtta asla düz metin dönmez

    // Maskeli değer geri gönderilirse orijinal korunur
    const updated = await asA(http().patch(`/test-data-sets/${created.body.id}`))
      .send({ entries: created.body.entries })
      .expect(200);
    expect(
      updated.body.entries.find((e: { key: string }) => e.key === 'sifre').value,
    ).toBe('••••••');
  });

  it('multi-tenant izolasyon: B, A’nın kayıtlarını göremez/değiştiremez (404)', async () => {
    const scenario = await asA(http().post('/scenarios'))
      .send({ name: 'Gizli senaryo', startUrl: 'https://acme.com' })
      .expect(201);

    await asB(http().get(`/scenarios/${scenario.body.id}`)).expect(404);
    await asB(http().patch(`/scenarios/${scenario.body.id}`)).send({ name: 'x' }).expect(404);
    await asB(http().delete(`/scenarios/${scenario.body.id}`)).expect(404);

    const listB = await asB(http().get('/scenarios')).expect(200);
    expect(listB.body).toHaveLength(0);
  });

  it('tokensiz istekler 401 döner', async () => {
    await http().get('/scenarios').expect(401);
    await http().post('/environments').send({ name: 'x', baseUrl: 'https://x.com' }).expect(401);
  });
});
