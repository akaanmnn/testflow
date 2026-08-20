import { Injectable, Logger } from '@nestjs/common';
import { InviteMailParams, Mailer } from './mailer';

/** Dev/test taşıyıcısı — e-postayı loglar, gerçek gönderim yapmaz. */
@Injectable()
export class ConsoleMailer extends Mailer {
  private readonly logger = new Logger('Mailer');

  async sendInvite({ to, workspaceName, inviteUrl }: InviteMailParams): Promise<void> {
    this.logger.log(`[console] Davet e-postası → ${to} | workspace: ${workspaceName} | ${inviteUrl}`);
  }
}
