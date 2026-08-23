import request from 'supertest';
import { createTestApp, TestContext } from './utils';

/** Madde 8 — şifre sıfırlama: 6 haneli kod, 15 dk, tek kullanım, 5 deneme. */
describe('Şifre sıfırlama', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
    await request(ctx.app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'unutkan@acme.com', password: 'eski-sifre1!' });
  });
  afterAll(() => ctx.app.close());

  const http = () => request(ctx.app.getHttpServer());

  it('kod istenir → mail yakalanır → yeni şifreyle sıfırlanır → yeni şifreyle giriş yapılır', async () => {
    await http().post('/auth/forgot-password').send({ email: 'unutkan@acme.com' }).expect(201);
    expect(ctx.mailer.resets).toHaveLength(1);
    const code = ctx.mailer.resets[0].code;
    expect(code).toMatch(/^\d{6}$/);

    await http()
      .post('/auth/reset-password')
      .send({ email: 'unutkan@acme.com', code, newPassword: 'yeni-sifre1!' })
      .expect(201);

    await http()
      .post('/auth/login')
      .send({ email: 'unutkan@acme.com', password: 'eski-sifre1!' })
      .expect(401); // eski şifre artık geçersiz
    await http()
      .post('/auth/login')
      .send({ email: 'unutkan@acme.com', password: 'yeni-sifre1!' })
      .expect(201);
  });

  it('kod tek kullanımlıktır — ikinci kez reddedilir', async () => {
    const code = ctx.mailer.resets[0].code;
    await http()
      .post('/auth/reset-password')
      .send({ email: 'unutkan@acme.com', code, newPassword: 'baska-sifre1!' })
      .expect(401);
  });

  it('yanlış kod 5 denemeden sonra doğru kodu da kilitler', async () => {
    await http().post('/auth/forgot-password').send({ email: 'unutkan@acme.com' }).expect(201);
    const code = ctx.mailer.resets[1].code;
    for (let i = 0; i < 5; i++) {
      await http()
        .post('/auth/reset-password')
        .send({ email: 'unutkan@acme.com', code: '000000', newPassword: 'xxxxxxxx' })
        .expect(401);
    }
    await http()
      .post('/auth/reset-password')
      .send({ email: 'unutkan@acme.com', code, newPassword: 'xxxxxxxx1!' })
      .expect(401); // doğru kod ama kilitli
  });

  it('kayıtsız e-posta için de aynı yanıt döner (hesap varlığı sızmaz), mail gitmez', async () => {
    const before = ctx.mailer.resets.length;
    await http().post('/auth/forgot-password').send({ email: 'gecersiz-eposta' }).expect(400); // geçersiz format
    await http().post('/auth/forgot-password').send({ email: 'yok@boyle.com' }).expect(201);
    expect(ctx.mailer.resets.length).toBe(before);
  });
});
