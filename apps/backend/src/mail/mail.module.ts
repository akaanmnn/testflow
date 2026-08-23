import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConsoleMailer } from './console.mailer';
import { Mailer } from './mailer';
import { SendGridMailer } from './sendgrid.mailer';
import { SmtpMailer } from './smtp.mailer';

@Global()
@Module({
  providers: [
    {
      provide: Mailer,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const transport = config.get('MAIL_TRANSPORT');
        if (transport === 'sendgrid') return new SendGridMailer(config);
        if (transport === 'smtp') return new SmtpMailer(config); // Madde 2: şirket SMTP'si
        return new ConsoleMailer();
      },
    },
  ],
  exports: [Mailer],
})
export class MailModule {}
