/**
 * Madde 2 — Şirket SMTP sunucusu üzerinden mail gönderimi.
 * Auth'lu (SMTP_USER/SMTP_PASS) ve auth'suz iç relay'in ikisi de desteklenir.
 */
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { InviteMailParams, Mailer, PasswordResetMailParams } from './mailer';

@Injectable()
export class SmtpMailer extends Mailer {
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(config: ConfigService) {
    super();
    const user = config.get<string>('SMTP_USER');
    const pass = config.get<string>('SMTP_PASS');
    this.from = config.get<string>('MAIL_FROM') ?? 'TestFlow <testflow@localhost>';
    this.transporter = nodemailer.createTransport({
      host: config.getOrThrow<string>('SMTP_HOST'),
      port: Number(config.get('SMTP_PORT') ?? 587),
      secure: config.get('SMTP_SECURE') === 'true', // 465 için true, 587/25 için false (STARTTLS)
      ...(user && pass ? { auth: { user, pass } } : {}), // auth'suz iç relay desteği
    });
  }

  async sendInvite(p: InviteMailParams): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to: p.to,
      subject: `TestFlow — “${p.workspaceName}” ekibine davet edildiniz`,
      text: [
        `Merhaba,`,
        ``,
        `“${p.workspaceName}” ekibi sizi TestFlow'a davet etti.`,
        ``,
        `Katılmak için:`,
        `1. TestFlow uygulamasını bilgisayarınıza kurun (kurulum bağlantısını yöneticiniz iletecektir).`,
        `2. Uygulamayı açın ve BU e-posta adresiyle (${p.to}) "Hesap oluştur" adımını tamamlayın.`,
        ``,
        `Hesabınız otomatik olarak ekibinize bağlanacaktır.`,
      ].join('\n'),
    });
  }

  async sendPasswordReset(p: PasswordResetMailParams): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to: p.to,
      subject: 'TestFlow — Şifre sıfırlama kodunuz',
      text: [
        `Merhaba,`,
        ``,
        `TestFlow şifrenizi sıfırlamak için kodunuz: ${p.code}`,
        ``,
        `Kod 15 dakika geçerlidir. Bu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz.`,
      ].join('\n'),
    });
  }
}
