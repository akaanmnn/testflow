import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import type { JwtPayload } from '@testflow/shared-types';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { InviteEntity } from '../entities/invite.entity';
import { PasswordResetEntity } from '../entities/password-reset.entity';
import { UserEntity } from '../entities/user.entity';
import { WorkspaceEntity } from '../entities/workspace.entity';
import { Mailer } from '../mail/mailer';
import { LoginDto, RegisterDto } from './auth.dto';

export interface AuthResult {
  accessToken: string;
  user: { id: string; email: string; name: string; role: string; workspaceId: string };
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserEntity) private readonly users: Repository<UserEntity>,
    @InjectRepository(WorkspaceEntity) private readonly workspaces: Repository<WorkspaceEntity>,
    @InjectRepository(InviteEntity) private readonly invites: Repository<InviteEntity>,
    @InjectRepository(PasswordResetEntity)
    private readonly resets: Repository<PasswordResetEntity>,
    private readonly mailer: Mailer,
    private readonly jwt: JwtService,
  ) {}

  /**
   * Kayıt (Madde 3 — davet linki YOK, e-posta eşleşmesi VAR):
   * - Bu e-postaya bekleyen davet varsa (birden çoksa EN YENİSİ) kullanıcı
   *   o çalışma alanına "member" olarak katılır; davet kaydı temizlenir.
   * - Davet yoksa yeni çalışma alanı açılır, kullanıcı "admin" olur.
   */
  async register(dto: RegisterDto): Promise<AuthResult> {
    const email = dto.email.toLowerCase().trim();

    const existing = await this.users.findOne({ where: { email } });
    if (existing) {
      throw new ConflictException('Bu e-posta ile zaten bir hesap var. Giriş yapmayı deneyin.');
    }

    const invite = await this.invites.findOne({
      where: { email },
      order: { createdAt: 'DESC' }, // kural: en yeni davet geçerli
    });

    let workspaceId: string;
    let role: 'admin' | 'member';

    if (invite) {
      workspaceId = invite.workspaceId;
      role = 'member';
    } else {
      const ws = await this.workspaces.save(
        this.workspaces.create({ name: dto.workspaceName?.trim() || `${email} çalışma alanı` }),
      );
      workspaceId = ws.id;
      role = 'admin';
    }

    const user = await this.users.save(
      this.users.create({
        email,
        name: dto.name?.trim() ?? '',
        passwordHash: await bcrypt.hash(dto.password, 10),
        role,
        workspaceId,
      }),
    );

    if (invite) {
      // Kabul edilen ve aynı adrese ait eski davetler temizlenir
      await this.invites.delete({ email });
    }

    return this.issueToken(user);
  }

  /**
   * Madde 8 — Şifre sıfırlama, 1. adım: 6 haneli kod e-postaya gönderilir.
   * Hesabın var olup olmadığı yanıttan anlaşılamaz (bilgi sızdırmama).
   */
  async forgotPassword(rawEmail: string): Promise<{ ok: true }> {
    const email = rawEmail.toLowerCase().trim();
    const user = await this.users.findOne({ where: { email } });
    if (user) {
      const code = String(Math.floor(100000 + Math.random() * 900000)); // 6 hane
      await this.resets.delete({ userId: user.id }); // önceki kodlar geçersiz
      await this.resets.save(
        this.resets.create({
          userId: user.id,
          codeHash: await bcrypt.hash(code, 10),
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
          usedAt: null,
          attempts: 0,
        }),
      );
      await this.mailer.sendPasswordReset({ to: email, code });
    }
    return { ok: true };
  }

  /** Madde 8 — 2. adım: kod + yeni şifre. Kod tek kullanımlık, 5 deneme hakkı. */
  async resetPassword(rawEmail: string, code: string, newPassword: string): Promise<{ ok: true }> {
    const email = rawEmail.toLowerCase().trim();
    const generic = new UnauthorizedException('Kod hatalı veya süresi dolmuş. Yeni kod isteyin.');

    const user = await this.users.findOne({ where: { email } });
    if (!user) throw generic;

    const reset = await this.resets.findOne({
      where: { userId: user.id },
      order: { createdAt: 'DESC' },
    });
    if (!reset || reset.usedAt || reset.expiresAt < new Date() || reset.attempts >= 5) {
      throw generic;
    }

    if (!(await bcrypt.compare(code, reset.codeHash))) {
      reset.attempts += 1;
      await this.resets.save(reset);
      throw generic;
    }

    reset.usedAt = new Date();
    await this.resets.save(reset);
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await this.users.save(user);
    return { ok: true };
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const email = dto.email.toLowerCase().trim();
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.email = :email', { email })
      .getOne();

    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('E-posta veya şifre hatalı.');
    }
    return this.issueToken(user);
  }

  private async issueToken(user: UserEntity): Promise<AuthResult> {
    const payload: JwtPayload = {
      sub: user.id,
      workspaceId: user.workspaceId,
      role: user.role,
      email: user.email,
    };
    return {
      accessToken: await this.jwt.signAsync(payload),
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        workspaceId: user.workspaceId,
      },
    };
  }
}
