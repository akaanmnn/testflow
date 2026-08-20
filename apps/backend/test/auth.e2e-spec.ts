import request from 'supertest';
import { createTestApp, TestContext } from './utils';

describe('Auth (kayıt / giriş / me)', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.app.close());

  const http = () => request(ctx.app.getHttpServer());

  it('davetsiz kayıt: workspace oluşturur, kullanıcı admin olur, JWT döner', async () => {
    const res = await http()
      .post('/auth/register')
      .send({ email: 'ayse@acme.com', password: 'gizli123!', workspaceName: 'Acme QA' })
      .expect(201);

    expect(res.body.accessToken).toBeDefined();
    expect(res.body.user.role).toBe('admin');
    expect(res.body.user.workspaceId).toBeDefined();

    const ws = await http()
      .get('/workspace')
      .set('Authorization', `Bearer ${res.body.accessToken}`)
      .expect(200);
    expect(ws.body.name).toBe('Acme QA');
  });

  it('aynı e-posta ile ikinci kayıt 409 döner', async () => {
    await http()
      .post('/auth/register')
      .send({ email: 'ayse@acme.com', password: 'baska1234' })
      .expect(409);
  });

  it('doğru şifre ile giriş çalışır, yanlış şifre 401 döner', async () => {
    const ok = await http()
      .post('/auth/login')
      .send({ email: 'ayse@acme.com', password: 'gizli123!' })
      .expect(201);
    expect(ok.body.accessToken).toBeDefined();
    // Yanıt hiçbir yerde şifre/hash içermemeli
    expect(JSON.stringify(ok.body)).not.toContain('passwordHash');

    await http()
      .post('/auth/login')
      .send({ email: 'ayse@acme.com', password: 'yanlis' })
      .expect(401);
  });

  it('GET /auth/me token ile kimliği döner, tokensiz 401', async () => {
    const login = await http()
      .post('/auth/login')
      .send({ email: 'ayse@acme.com', password: 'gizli123!' });
    const me = await http()
      .get('/auth/me')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(200);
    expect(me.body.email).toBe('ayse@acme.com');

    await http().get('/auth/me').expect(401);
  });
});
