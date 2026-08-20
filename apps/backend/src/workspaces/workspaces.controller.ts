import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { JwtPayload } from '@testflow/shared-types';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { Repository } from 'typeorm';
import { AdminGuard } from '../common/admin.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { UserEntity } from '../entities/user.entity';
import { WorkspaceEntity } from '../entities/workspace.entity';

class UpdateWorkspaceDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;
}

/**
 * Kullanıcının tek workspace'i JWT'den gelir — id path'te taşınmaz,
 * başka workspace'e erişim yapısal olarak imkânsızdır.
 */
@UseGuards(JwtAuthGuard)
@Controller('workspace')
export class WorkspacesController {
  constructor(
    @InjectRepository(WorkspaceEntity) private readonly workspaces: Repository<WorkspaceEntity>,
    @InjectRepository(UserEntity) private readonly users: Repository<UserEntity>,
  ) {}

  @Get()
  get(@CurrentUser() user: JwtPayload) {
    return this.workspaces.findOneByOrFail({ id: user.workspaceId });
  }

  @UseGuards(AdminGuard)
  @Patch()
  async update(@CurrentUser() user: JwtPayload, @Body() dto: UpdateWorkspaceDto) {
    await this.workspaces.update({ id: user.workspaceId }, { name: dto.name.trim() });
    return this.workspaces.findOneByOrFail({ id: user.workspaceId });
  }

  /** Ekip listesi — sadece kabul etmiş üyeler görünür (bekleyen davetler değil). */
  @Get('members')
  members(@CurrentUser() user: JwtPayload) {
    return this.users.find({
      where: { workspaceId: user.workspaceId },
      select: ['id', 'email', 'name', 'role', 'createdAt'],
      order: { createdAt: 'ASC' },
    });
  }

  @UseGuards(AdminGuard)
  @Delete('members/:id')
  async removeMember(@CurrentUser() user: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    if (id === user.sub) {
      throw new BadRequestException('Kendi hesabınızı ekipten çıkaramazsınız.');
    }
    const target = await this.users.findOne({ where: { id, workspaceId: user.workspaceId } });
    if (!target) throw new NotFoundException('Üye bulunamadı.');
    await this.users.delete({ id, workspaceId: user.workspaceId });
    return { ok: true };
  }
}
