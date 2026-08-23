export interface InviteMailParams {
  to: string;
  workspaceName: string;
  /** Eski link akışıyla uyum için tutulur; yeni akışta bilgilendirme amaçlı. */
  inviteUrl: string;
}

export interface PasswordResetMailParams {
  to: string;
  /** 6 haneli, 15 dk geçerli tek kullanımlık kod. */
  code: string;
}

/** Mail taşıyıcı soyutlaması — console (dev), SMTP (şirket içi), SendGrid (SaaS). */
export abstract class Mailer {
  abstract sendInvite(params: InviteMailParams): Promise<void>;
  abstract sendPasswordReset(params: PasswordResetMailParams): Promise<void>;
}
