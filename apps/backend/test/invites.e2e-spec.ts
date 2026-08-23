import request from 'supertest';
import { createTestApp, TestContext } from './utils';

/** Madde 3 — davet linki YOK: davet edilen e-postayla kayıt olan otomatik katılır. */
describe('Davet akışı (e-posta eşleşmeli)', () => {
  let ctx: TestContext;
  let adminToken: string;

  beforeAll(async () => {
    ctx = await createTestApp();
    const res = await request(ctx.app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'admin@acme.com', password: 'gizli123!', workspaceName: 'Acme QA' });
    adminToken = res.body.accessToken;
  });
  afterAll(() => ctx.app.close());

  const http = () => request(ctx.app.getHttpServer());

  it('admin davet gönderir; mail kuruluma + aynı e-postayla kayda yönlendirir, token SIZMAZ', async () => {
    const res = await http()
      .post('/invites')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'mehmet@acme.com' })
      .expect(201);

    expect(res.body).toEqual({ ok: true, email: 'mehmet@acme.com' });
    expect(ctx.mailer.sent).toHaveLength(1);
    expect(ctx.mailer.sent[0].to).toBe('mehmet@acme.com');
  });

  it('davetli AYNI e-postayla normal kayıt olur → otomatik member olarak katılır', async () => {
    const reg = await http()
      .post('/auth/register')
      .send({ email: 'mehmet@acme.com', password: 'gizli123!', name: 'Mehmet' })
      .expect(201);
    expect(reg.body.user.role).toBe('member');

    const members = await http()
      .get('/workspace/members')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(members.body.map((m: { email: string }) => m.email).sort()).toEqual([
      'admin@acme.com',
      'mehmet@acme.com',
    ]);
  });

  it('davetsiz e-posta kayıt olursa kendi çalışma alanını kurar (admin)', async () => {
    const reg = await http()
      .post('/auth/register')
      .send({ email: 'bagimsiz@baska.com', password: 'gizli123!' })
      .expect(201);
    expect(reg.body.user.role).toBe('admin');
    expect(reg.body.user.workspaceId).not.toBe(
      (await http().get('/workspace').set('Authorization', `Bearer ${adminToken}`)).body.id,
    );
  });

  it('birden çok davet varsa EN YENİSİ kazanır', async () => {
    // İkinci bir workspace + admin
    const other = await http()
      .post('/auth/register')
      .send({ email: 'admin2@beta.com', password: 'gizli123!', workspaceName: 'Beta QA' });
    const otherToken = other.body.accessToken;

    await http()
      .post('/invites')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'cifte@davet.com' })
      .expect(201);
    await new Promise((r) => setTimeout(r, 20)); // createdAt sıralaması netleşsin
    await http()
      .post('/invites')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ email: 'cifte@davet.com' })
      .expect(201);

    const reg = await http()
      .post('/auth/register')
      .send({ email: 'cifte@davet.com', password: 'gizli123!' })
      .expect(201);
    expect(reg.body.user.workspaceId).toBe(other.body.user.workspaceId); // en yeni: Beta
  });

  it('zaten kayıtlı e-postaya davet 409 döner (aynı ekip / başka ekip ayrımıyla)', async () => {
    const same = await http()
      .post('/invites')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'mehmet@acme.com' })
      .expect(409);
    expect(same.body.message).toContain('zaten ekibinizde');

    const cross = await http()
      .post('/invites')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'admin2@beta.com' })
      .expect(409);
    expect(cross.body.message).toContain('başka bir çalışma alanına kayıtlı');
  });

  it('member davet gönderemez (sadece admin)', async () => {
    const login = await http()
      .post('/auth/login')
      .send({ email: 'mehmet@acme.com', password: 'gizli123!' });
    await http()
      .post('/invites')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .send({ email: 'yeni@acme.com' })
      .expect(403);
  });
});
