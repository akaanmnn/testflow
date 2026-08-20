import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { JwtPayload } from '@testflow/shared-types';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { randomUUID } from 'crypto';
import type { Response } from 'express';
import { CurrentUser } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { Storage } from '../storage/storage.service';

class UploadDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  fileName!: string;

  /** base64 içerik (Electron ana süreci dosyayı okuyup bu uca yükler). */
  @IsString()
  @MinLength(1)
  base64!: string;
}

const MAX_BYTES = 20 * 1024 * 1024; // 20MB — MVP sınırı

@UseGuards(JwtAuthGuard)
@Controller('files')
export class FilesController {
  constructor(private readonly storage: Storage) {}

  @Post()
  async upload(@CurrentUser() user: JwtPayload, @Body() dto: UploadDto) {
    const data = Buffer.from(dto.base64, 'base64');
    if (data.length === 0) throw new BadRequestException('Dosya içeriği boş.');
    if (data.length > MAX_BYTES) throw new BadRequestException('Dosya 20MB sınırını aşıyor.');
    const safeName = dto.fileName.replace(/[^\w.\-() ]+/g, '_');
    const key = `ws/${user.workspaceId}/uploads/${randomUUID()}-${safeName}`;
    await this.storage.put(key, data, 'application/octet-stream');
    return { key, fileName: safeName, size: data.length };
  }

  /** Tenant güvenliği: yalnızca kendi workspace önekindeki anahtarlar okunur. */
  @Get()
  async download(
    @CurrentUser() user: JwtPayload,
    @Query('key') key: string,
    @Res() res: Response,
  ) {
    if (!key) throw new BadRequestException('key parametresi gerekli.');
    if (!key.startsWith(`ws/${user.workspaceId}/`)) {
      throw new ForbiddenException('Bu dosyaya erişim yetkiniz yok.');
    }
    try {
      const { data, contentType } = await this.storage.get(key);
      res.setHeader('Content-Type', contentType);
      res.send(data);
    } catch {
      throw new NotFoundException('Dosya bulunamadı.');
    }
  }
}
