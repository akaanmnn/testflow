import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InviteMailParams, Mailer, PasswordResetMailParams } from './mailer';

/**
 * SendGrid taşıyıcısı (üretim).
 *
 * Tercih gerekçesi (SendGrid vs Postmark vs SES):
 * - SES en ucuz ama AWS hesabı + domain doğrulama + sandbox'tan çıkış süreci
 *   gerektirir → MVP için kurulum sürtünmesi yüksek.
 * - Postmark transactional teslimatta çok iyi ama ücretsiz katmanı dar.
 * - SendGrid: tek API anahtarıyla dakikalar içinde çalışır, ücretsiz katman
 *   (100 mail/gün) davet hacmi için fazlasıyla yeterli → MVP tercihi.
 * Soyutlama (Mailer) sayesinde ileride SES'e geçiş tek sınıf değişikliğidir.
 *
 * SDK yerine doğrudan HTTP API kullanılır — ek bağımlılık yok.
 */
@Injectable()
export class SendGridMailer extends Mailer {
  constructor(private readonly config: ConfigService) {
    super();
  }

  async sendInvite({ to, workspaceName, inviteUrl }: InviteMailParams): Promise<void> {
    const apiKey = this.config.get<string>('SENDGRID_API_KEY');
    const from = this.config.get<string>('MAIL_FROM') ?? 'noreply@testflow.example';
    if (!apiKey) throw new Error('SENDGRID_API_KEY tanımlı değil.');

    const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: to }] }],
        from: { email: from, name: 'TestFlow' },
        subject: `${workspaceName} ekibine davet edildiniz`,
        content: [
          {
            type: 'text/plain',
            value:
              `${workspaceName} çalışma alanına davet edildiniz.\n\n` +
              `Katılmak için hesabınızı oluşturun: ${inviteUrl}\n`,
          },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`SendGrid gönderimi başarısız: ${res.status} ${await res.text()}`);
    }
  }

  async sendPasswordReset(p: PasswordResetMailParams): Promise<void> {
    const apiKey = this.config.get<string>('SENDGRID_API_KEY');
    const from = this.config.get<string>('MAIL_FROM') ?? 'noreply@testflow.example';
    if (!apiKey) throw new Error('SENDGRID_API_KEY tanimli degil.');
    const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: p.to }] }],
        from: { email: from, name: 'TestFlow' },
        subject: 'TestFlow - Sifre sifirlama kodunuz',
        content: [
          {
            type: 'text/plain',
            value: `Sifre sifirlama kodunuz: ${p.code}\n\nKod 15 dakika gecerlidir. Bu istegi siz yapmadiysaniz yok sayin.\n`,
          },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`SendGrid gonderimi basarisiz: ${res.status} ${await res.text()}`);
    }
  }
}
