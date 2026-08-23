import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { InviteMailParams, Mailer, PasswordResetMailParams } from '../src/mail/mailer';

/** Testte gönderilen davet maillerini yakalar — token buradan okunur. */
export class CapturingMailer extends Mailer {
  sent: InviteMailParams[] = [];
  resets: PasswordResetMailParams[] = [];
  async sendInvite(params: InviteMailParams): Promise<void> {
    this.sent.push(params);
  }
  async sendPasswordReset(params: PasswordResetMailParams): Promise<void> {
    this.resets.push(params);
  }
}

export interface TestContext {
  app: INestApplication;
  mailer: CapturingMailer;
}

export async function createTestApp(): Promise<TestContext> {
  process.env.DATABASE_URL =
    process.env.TEST_DATABASE_URL ?? 'postgres://testflow:testflow@localhost:5432/testflow_test';
  process.env.JWT_SECRET = 'test-secret';
  process.env.MAIL_TRANSPORT = 'console';
  process.env.DB_DROP_SCHEMA = 'true'; // her test dosyası temiz şema ile başlar

  const mailer = new CapturingMailer();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(Mailer)
    .useValue(mailer)
    .compile();

  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();
  return { app, mailer };
}
