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
import { IsOptional, IsString, IsUrl, MaxLength, MinLength } from 'class-validator';
import { Repository } from 'typeorm';
import { CurrentUser } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { EnvironmentEntity } from '../entities/environment.entity';

class CreateEnvironmentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @IsUrl({ require_tld: false }, { message: 'Geçerli bir adres girin (örn. https://staging.acme.com).' })
  baseUrl!: string;
}

class UpdateEnvironmentDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  baseUrl?: string;
}

@UseGuards(JwtAuthGuard)
@Controller('environments')
export class EnvironmentsController {
  constructor(
    @InjectRepository(EnvironmentEntity) private readonly repo: Repository<EnvironmentEntity>,
  ) {}

  @Get()
  list(@CurrentUser() user: JwtPayload) {
    return this.repo.find({ where: { workspaceId: user.workspaceId }, order: { createdAt: 'ASC' } });
  }

  @Post()
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateEnvironmentDto) {
    return this.repo.save(this.repo.create({ ...dto, workspaceId: user.workspaceId }));
  }

  @Get(':id')
  async get(@CurrentUser() user: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    const env = await this.repo.findOne({ where: { id, workspaceId: user.workspaceId } });
    if (!env) throw new NotFoundException('Ortam bulunamadı.');
    return env;
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEnvironmentDto,
  ) {
    const env = await this.get(user, id);
    Object.assign(env, dto);
    return this.repo.save(env);
  }

  @Delete(':id')
  async remove(@CurrentUser() user: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    await this.get(user, id);
    await this.repo.delete({ id, workspaceId: user.workspaceId });
    return { ok: true };
  }
}
