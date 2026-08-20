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
import type { JwtPayload, TestDataEntryType } from '@testflow/shared-types';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Repository } from 'typeorm';
import { CurrentUser } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { TestDataSetEntity } from '../entities/test-data-set.entity';

class TestDataEntryDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  key!: string;

  @IsIn(['text', 'file'])
  type!: TestDataEntryType;

  /** text → değer; file → S3 obje anahtarı (dosya yükleme akışı Faz 5'te). */
  @IsString()
  value!: string;

  @IsOptional()
  @IsString()
  fileName?: string;

  @IsBoolean()
  sensitive!: boolean;
}

class CreateTestDataSetDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TestDataEntryDto)
  entries!: TestDataEntryDto[];
}

class UpdateTestDataSetDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TestDataEntryDto)
  entries?: TestDataEntryDto[];
}

/** Hassas entry değerleri API yanıtlarında maskelenir — düz metin sadece koşum anında worker'a açılır (Faz 5/6). */
function maskSensitive(set: TestDataSetEntity): TestDataSetEntity {
  return {
    ...set,
    entries: set.entries.map((e) => (e.sensitive ? { ...e, value: '••••••' } : e)),
  };
}

@UseGuards(JwtAuthGuard)
@Controller('test-data-sets')
export class TestDataController {
  constructor(
    @InjectRepository(TestDataSetEntity) private readonly repo: Repository<TestDataSetEntity>,
  ) {}

  @Get()
  async list(@CurrentUser() user: JwtPayload) {
    const sets = await this.repo.find({
      where: { workspaceId: user.workspaceId },
      order: { createdAt: 'ASC' },
    });
    return sets.map(maskSensitive);
  }

  @Post()
  async create(@CurrentUser() user: JwtPayload, @Body() dto: CreateTestDataSetDto) {
    const saved = await this.repo.save(this.repo.create({ ...dto, workspaceId: user.workspaceId }));
    return maskSensitive(saved);
  }

  @Get(':id')
  async get(@CurrentUser() user: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    return maskSensitive(await this.find(user, id));
  }

  /**
   * Koşum için çözülmüş (maskesiz) değerler. Normal uçlar hassas değerleri
   * maskeler; koşum motoru gerçek değere ihtiyaç duyar. Workspace üyeleri
   * zaten testi çalıştırma yetkisine sahiptir (MVP güven modeli).
   */
  @Get(':id/resolved')
  async resolved(@CurrentUser() user: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.find(user, id);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTestDataSetDto,
  ) {
    const set = await this.find(user, id);
    if (dto.name !== undefined) set.name = dto.name;
    if (dto.entries !== undefined) {
      // Maskeli placeholder geri yazılmasın: değeri '••••••' gelen hassas
      // entry'lerde mevcut değer korunur.
      set.entries = dto.entries.map((e) => {
        if (e.sensitive && e.value === '••••••') {
          const prev = set.entries.find((p) => p.key === e.key);
          return { ...e, value: prev?.value ?? '' };
        }
        return e;
      });
    }
    return maskSensitive(await this.repo.save(set));
  }

  @Delete(':id')
  async remove(@CurrentUser() user: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    await this.find(user, id);
    await this.repo.delete({ id, workspaceId: user.workspaceId });
    return { ok: true };
  }

  private async find(user: JwtPayload, id: string): Promise<TestDataSetEntity> {
    const set = await this.repo.findOne({ where: { id, workspaceId: user.workspaceId } });
    if (!set) throw new NotFoundException('Test verisi bulunamadı.');
    return set;
  }
}
