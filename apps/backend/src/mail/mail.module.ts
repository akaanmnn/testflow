import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConsoleMailer } from './console.mailer';
import { Mailer } from './mailer';
import { SendGridMailer } from './sendgrid.mailer';

@Global()
@Module({
  providers: [
    {
      provide: Mailer,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        config.get('MAIL_TRANSPORT') === 'sendgrid' ? new SendGridMailer(config) : new ConsoleMailer(),
    },
  ],
  exports: [Mailer],
})
export class MailModule {}
