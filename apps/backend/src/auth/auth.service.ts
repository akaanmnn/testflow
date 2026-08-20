import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import type { JwtPayload } from '@testflow/shared-types';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { InviteEntity } from '../entities/invite.entity';
import { UserEntity } from '../entities/user.entity';
import { WorkspaceEntity } from '../entities/workspace.entity';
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
    private readonly jwt: JwtService,
  ) {}

  /**
   * Davetsiz kayıt: yeni Workspace oluşturulur, kullanıcı admin olur (Bölüm 3.7).
   * inviteToken varsa: workspace oluşturulmaz, kullanıcı davet edilen
   * workspace'e member olarak eklenir.
   */
  async register(dto: RegisterDto): Promise<AuthResult> {
    const email = dto.email.toLowerCase().trim();

    const existing = await this.users.findOne({ where: { email } });
    if (existing) {
      // Bir kullanıcı sadece bir workspace'e ait olabilir (MVP kuralı).
      throw new ConflictException(
        dto.inviteToken
          ? 'Bu e-posta zaten başka bir çalışma alanına kayıtlı. MVP sürümünde bir hesap yalnızca tek çalışma alanına ait olabilir.'
          : 'Bu e-posta ile zaten bir hesap var. Giriş yapmayı deneyin.',
      );
    }

    let workspaceId: string;
    let role: 'admin' | 'member';

    if (dto.inviteToken) {
      const invite = await this.invites.findOne({ where: { token: dto.inviteToken } });
      if (!invite) throw new NotFoundException('Davet bağlantısı geçersiz.');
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

    return this.issueToken(user);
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
