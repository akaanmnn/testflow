import type {
  DataBinding,
  LocatorCandidate,
  StepAction,
  StepMeta,
} from '@testflow/shared-types';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class StepDto {
  @IsInt()
  @Min(0)
  orderIndex!: number;

  @IsIn(['click', 'type', 'select', 'upload', 'navigate', 'assert'])
  action!: StepAction;

  /** null → ana doküman; iframe zinciri string dizisi. */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  frame?: string[] | null;

  /** Yapısal doğrulama servis katmanında — locator-engine sözleşmesine göre. */
  @IsArray()
  candidates!: LocatorCandidate[];

  @IsOptional()
  @IsString()
  value?: string | null;

  @IsOptional()
  @IsObject()
  dataBinding?: DataBinding | null;

  @IsBoolean()
  sensitive!: boolean;

  @IsObject()
  meta!: StepMeta;
}

export class CreateScenarioDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;

  @IsString()
  @MinLength(1)
  startUrl!: string;

  @IsOptional()
  @IsUUID()
  folderId?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsArray()
  @Type(() => StepDto)
  steps?: StepDto[];
}

export class UpdateScenarioDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  startUrl?: string;

  @IsOptional()
  @IsUUID()
  folderId?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  /** Verilirse adım listesi bütün olarak değiştirilir (sil/yeniden sırala bu yolla). */
  @IsOptional()
  @IsArray()
  @Type(() => StepDto)
  steps?: StepDto[];
}
