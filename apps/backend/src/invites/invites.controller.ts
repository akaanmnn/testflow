import { Body, Controller, Get, NotFoundException, Param, Post, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { JwtPayload } from '@testflow/shared-types';
import { IsEmail } from 'class-validator';
import { randomBytes } from 'crypto';
import { Repository } from 'typeorm';
import { AdminGuard } from '../common/admin.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { InviteEntity } from '../entities/invite.entity';
import { WorkspaceEntity } from '../entities/workspace.entity';
import { Mailer } from '../mail/mailer';
import { ConfigService } from '@nestjs/config';

class CreateInviteDto {
  @IsEmail({}, { message: 'Geçerli bir e-posta adresi girin.' })
  email!: string;
}

@Controller('invites')
export class InvitesController {
  constructor(
    @InjectRepository(InviteEntity) private readonly invites: Repository<InviteEntity>,
    @InjectRepository(WorkspaceEntity) private readonly workspaces: Repository<WorkspaceEntity>,
    private readonly mailer: Mailer,
    private readonly config: ConfigService,
  ) {}

  /** Sadece admin davet gönderebilir (Bölüm 3.7). Bağlantı süresiz geçerli. */
  @UseGuards(JwtAuthGuard, AdminGuard)
  @Post()
  async create(@CurrentUser() user: JwtPayload, @Body() dto: CreateInviteDto) {
    const email = dto.email.toLowerCase().trim();
    const invite = await this.invites.save(
      this.invites.create({
        email,
        workspaceId: user.workspaceId,
        token: randomBytes(24).toString('base64url'),
      }),
    );

    const workspace = await this.workspaces.findOneByOrFail({ id: user.workspaceId });
    const base = this.config.get<string>('APP_BASE_URL') ?? 'http://localhost:5173';
    await this.mailer.sendInvite({
      to: email,
      workspaceName: workspace.name,
      inviteUrl: `${base}/invite/${invite.token}`,
    });

    // Token yanıtta dönmez — davet yalnızca e-posta üzerinden ulaşır.
    return { ok: true, email };
  }

  /** Davet linkine tıklayan kişinin kayıt formunu doldurması için (public). */
  @Get(':token')
  async info(@Param('token') token: string) {
    const invite = await this.invites.findOne({ where: { token } });
    if (!invite) throw new NotFoundException('Davet bağlantısı geçersiz.');
    const workspace = await this.workspaces.findOneByOrFail({ id: invite.workspaceId });
    return { email: invite.email, workspaceName: workspace.name };
  }
}
