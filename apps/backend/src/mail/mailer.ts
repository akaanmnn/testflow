export interface InviteMailParams {
  to: string;
  workspaceName: string;
  inviteUrl: string;
}

/** Mail taşıyıcı soyutlaması — testte yakalanabilir, üretimde SendGrid. */
export abstract class Mailer {
  abstract sendInvite(params: InviteMailParams): Promise<void>;
}
