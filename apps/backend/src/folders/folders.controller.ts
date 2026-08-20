import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { JwtPayload } from '@testflow/shared-types';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { Repository } from 'typeorm';
import { CurrentUser } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { FolderEntity } from '../entities/folder.entity';
import { ScenarioEntity } from '../entities/scenario.entity';

class FolderDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;
}

@UseGuards(JwtAuthGuard)
@Controller('folders')
export class FoldersController {
  constructor(
    @InjectRepository(FolderEntity) private readonly repo: Repository<FolderEntity>,
    @InjectRepository(ScenarioEntity) private readonly scenarios: Repository<ScenarioEntity>,
  ) {}

  @Get()
  list(@CurrentUser() user: JwtPayload) {
    return this.repo.find({ where: { workspaceId: user.workspaceId }, order: { createdAt: 'ASC' } });
  }

  @Post()
  create(@CurrentUser() user: JwtPayload, @Body() dto: FolderDto) {
    return this.repo.save(this.repo.create({ name: dto.name.trim(), workspaceId: user.workspaceId }));
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FolderDto,
  ) {
    const folder = await this.repo.findOne({ where: { id, workspaceId: user.workspaceId } });
    if (!folder) throw new NotFoundException('Klasör bulunamadı.');
    folder.name = dto.name.trim();
    return this.repo.save(folder);
  }

  /** Klasör silinince içindeki senaryolar silinmez, klasörsüz kalır. */
  @Delete(':id')
  async remove(@CurrentUser() user: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    const folder = await this.repo.findOne({ where: { id, workspaceId: user.workspaceId } });
    if (!folder) throw new NotFoundException('Klasör bulunamadı.');
    await this.scenarios.update({ folderId: id, workspaceId: user.workspaceId }, { folderId: null });
    await this.repo.delete({ id, workspaceId: user.workspaceId });
    return { ok: true };
  }
}
