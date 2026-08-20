import type { LocatorStrategy, RunSource, StepResultStatus } from '@testflow/shared-types';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

export class IngestStepResultDto {
  @IsInt()
  @Min(0)
  orderIndex!: number;

  @IsOptional()
  @IsUUID()
  stepId?: string | null;

  @IsIn(['passed', 'failed', 'skipped'])
  status!: StepResultStatus;

  @IsBoolean()
  healed!: boolean;

  @IsOptional()
  @IsString()
  healedStrategy?: LocatorStrategy | 'fuzzy' | null;

  @IsOptional()
  @IsString()
  errorMessage?: string | null;

  /** Yalnızca başarısız adımlarda beklenir (medya politikası). */
  @IsOptional()
  @IsString()
  screenshotBase64?: string | null;
}

/** Faz 5: tamamlanmış YEREL koşumun tek istekle senkronu — istisnasız her koşum. */
export class IngestRunDto {
  @IsUUID()
  scenarioId!: string;

  @IsOptional()
  @IsUUID()
  environmentId?: string | null;

  @IsOptional()
  @IsUUID()
  testDataSetId?: string | null;

  @IsIn(['local'])
  runSource!: RunSource;

  @IsIn(['passed', 'failed'])
  status!: 'passed' | 'failed';

  @IsISO8601()
  startedAt!: string;

  @IsISO8601()
  finishedAt!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => IngestStepResultDto)
  stepResults!: IngestStepResultDto[];
}

/** Faz 6: bulut koşumu tetikleme — kuyruğa alınır, worker çalıştırır. */
export class DispatchRunDto {
  @IsUUID()
  scenarioId!: string;

  @IsOptional()
  @IsUUID()
  environmentId?: string | null;

  @IsOptional()
  @IsUUID()
  testDataSetId?: string | null;
}
