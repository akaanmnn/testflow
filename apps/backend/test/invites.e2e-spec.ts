import request from 'supertest';
import { createTestApp, TestContext } from './utils';

describe('Davet akışı', () => {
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

  it('admin davet gönderir; e-posta yakalanır ve token yanıt gövdesinde SIZMAZ', async () => {
    const res = await http()
      .post('/invites')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'mehmet@acme.com' })
      .expect(201);

    expect(res.body).toEqual({ ok: true, email: 'mehmet@acme.com' });
    expect(ctx.mailer.sent).toHaveLength(1);
    expect(ctx.mailer.sent[0].to).toBe('mehmet@acme.com');
    expect(ctx.mailer.sent[0].inviteUrl).toContain('/invite/');
  });

  it('davet bilgisi public endpoint ile okunur (kayıt formu ön-doldurma)', async () => {
    const token = ctx.mailer.sent[0].inviteUrl.split('/invite/')[1];
    const res = await http().get(`/invites/${token}`).expect(200);
    expect(res.body).toEqual({ email: 'mehmet@acme.com', workspaceName: 'Acme QA' });
  });

  it('davetli kayıt olur → aynı workspace’e member olarak eklenir ve ekip listesinde görünür', async () => {
    const token = ctx.mailer.sent[0].inviteUrl.split('/invite/')[1];
    const reg = await http()
      .post('/auth/register')
      .send({ email: 'mehmet@acme.com', password: 'gizli123!', inviteToken: token, name: 'Mehmet' })
      .expect(201);

    expect(reg.body.user.role).toBe('member');

    const members = await http()
      .get('/workspace/members')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const emails = members.body.map((m: { email: string }) => m.email).sort();
    expect(emails).toEqual(['admin@acme.com', 'mehmet@acme.com']);
  });

  it('zaten başka workspace üyesi olan e-posta daveti kabul edemez (anlamlı 409)', async () => {
    // Başka bir workspace'in sahibi:
    await http()
      .post('/auth/register')
      .send({ email: 'dis@firma.com', password: 'gizli123!' })
      .expect(201);

    // Acme admin'i onu davet ediyor:
    await http()
      .post('/invites')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'dis@firma.com' })
      .expect(201);
    const inviteUrl = ctx.mailer.sent[ctx.mailer.sent.length - 1].inviteUrl;
    const token = inviteUrl.split('/invite/')[1];

    const res = await http()
      .post('/auth/register')
      .send({ email: 'dis@firma.com', password: 'gizli123!', inviteToken: token })
      .expect(409);
    expect(res.body.message).toContain('başka bir çalışma alanına');
  });

  it('member rolü davet gönderemez (403), geçersiz token 404', async () => {
    const login = await http()
      .post('/auth/login')
      .send({ email: 'mehmet@acme.com', password: 'gizli123!' });
    await http()
      .post('/invites')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .send({ email: 'yeni@acme.com' })
      .expect(403);

    await http().get('/invites/olmayan-token').expect(404);
  });
});
