import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import type { JwtPayload } from '@testflow/shared-types';
import { Queue } from 'bullmq';
import { Repository } from 'typeorm';
import { EnvironmentEntity } from '../entities/environment.entity';
import { RunEntity } from '../entities/run.entity';
import { RunStepResultEntity } from '../entities/run-step-result.entity';
import { ScenarioEntity } from '../entities/scenario.entity';
import { TestDataSetEntity } from '../entities/test-data-set.entity';
import { Storage } from '../storage/storage.service';

export const RUNS_QUEUE = 'testflow-runs';

/** Worker'a giden iş yükü — worker'ın ayrıca okuma yapmasına gerek kalmaz. */
export interface CloudRunJob {
  runId: string;
  workspaceId: string;
  startUrl: string;
  baseUrl: string | null;
  steps: unknown[];
  /** Çözülmüş (maskesiz) test verisi; file alanlarda storage anahtarı. */
  testData: Record<string, { type: 'text' | 'file'; value: string }> | null;
}

@Injectable()
export class RunsService {
  private queue: Queue | null = null;

  constructor(
    @InjectRepository(RunEntity) private readonly runs: Repository<RunEntity>,
    @InjectRepository(RunStepResultEntity)
    private readonly results: Repository<RunStepResultEntity>,
    @InjectRepository(ScenarioEntity) private readonly scenarios: Repository<ScenarioEntity>,
    @InjectRepository(EnvironmentEntity) private readonly envs: Repository<EnvironmentEntity>,
    @InjectRepository(TestDataSetEntity)
    private readonly dataSets: Repository<TestDataSetEntity>,
    private readonly storage: Storage,
    private readonly config: ConfigService,
  ) {}

  private getQueue(): Queue {
    if (!this.queue) {
      const url = new URL(this.config.get('REDIS_URL') ?? 'redis://localhost:6379');
      this.queue = new Queue(RUNS_QUEUE, {
        connection: { host: url.hostname, port: Number(url.port || 6379) },
      });
    }
    return this.queue;
  }

  /** Faz 5 — yerel koşum senkronu: run + adım sonuçları + hata ekran görüntüleri. */
  async ingestLocal(user: JwtPayload, dto: {
    scenarioId: string;
    environmentId?: string | null;
    testDataSetId?: string | null;
    status: 'passed' | 'failed';
    startedAt: string;
    finishedAt: string;
    stepResults: Array<{
      orderIndex: number;
      stepId?: string | null;
      status: 'passed' | 'failed' | 'skipped';
      healed: boolean;
      healedStrategy?: string | null;
      errorMessage?: string | null;
      screenshotBase64?: string | null;
    }>;
  }): Promise<RunEntity> {
    await this.assertScenario(user, dto.scenarioId);

    const run = await this.runs.save(
      this.runs.create({
        workspaceId: user.workspaceId,
        scenarioId: dto.scenarioId,
        environmentId: dto.environmentId ?? null,
        testDataSetId: dto.testDataSetId ?? null,
        runSource: 'local',
        status: dto.status,
        triggeredByUserId: user.sub,
        startedAt: new Date(dto.startedAt),
        finishedAt: new Date(dto.finishedAt),
      }),
    );

    for (const r of dto.stepResults) {
      let screenshotKey: string | null = null;
      if (r.status === 'failed' && r.screenshotBase64) {
        screenshotKey = `ws/${user.workspaceId}/runs/${run.id}/${r.orderIndex}.png`;
        await this.storage.put(screenshotKey, Buffer.from(r.screenshotBase64, 'base64'), 'image/png');
      }
      await this.results.save(
        this.results.create({
          runId: run.id,
          stepId: r.stepId ?? null,
          orderIndex: r.orderIndex,
          status: r.status,
          healed: r.healed,
          healedStrategy: (r.healedStrategy as RunStepResultEntity['healedStrategy']) ?? null,
          errorMessage: r.errorMessage ?? null,
          screenshotKey,
        }),
      );
    }
    return run;
  }

  /** Faz 6 — bulut koşumu: run satırı (queued) + BullMQ işi. */
  async dispatch(
    user: JwtPayload,
    dto: { scenarioId: string; environmentId?: string | null; testDataSetId?: string | null },
  ): Promise<RunEntity> {
    const scenario = await this.assertScenario(user, dto.scenarioId, true);

    let baseUrl: string | null = null;
    if (dto.environmentId) {
      const env = await this.envs.findOne({
        where: { id: dto.environmentId, workspaceId: user.workspaceId },
      });
      if (!env) throw new BadRequestException('Ortam bulunamadı.');
      baseUrl = env.baseUrl;
    }

    let testData: CloudRunJob['testData'] = null;
    if (dto.testDataSetId) {
      const set = await this.dataSets.findOne({
        where: { id: dto.testDataSetId, workspaceId: user.workspaceId },
      });
      if (!set) throw new BadRequestException('Test verisi bulunamadı.');
      testData = Object.fromEntries(
        set.entries.map((e) => [e.key, { type: e.type, value: e.value }]),
      );
    }

    const run = await this.runs.save(
      this.runs.create({
        workspaceId: user.workspaceId,
        scenarioId: dto.scenarioId,
        environmentId: dto.environmentId ?? null,
        testDataSetId: dto.testDataSetId ?? null,
        runSource: 'cloud',
        status: 'queued',
        triggeredByUserId: user.sub,
      }),
    );

    const job: CloudRunJob = {
      runId: run.id,
      workspaceId: user.workspaceId,
      startUrl: scenario.startUrl,
      baseUrl,
      steps: scenario.steps,
      testData,
    };
    try {
      await this.getQueue().add('run', job, { removeOnComplete: 100, removeOnFail: 100 });
    } catch {
      await this.runs.delete({ id: run.id });
      throw new ServiceUnavailableException(
        'Bulut koşum kuyruğuna şu anda ulaşılamıyor. Lütfen daha sonra tekrar deneyin.',
      );
    }
    return run;
  }

  private async assertScenario(user: JwtPayload, id: string, withSteps = false) {
    const scenario = await this.scenarios.findOne({
      where: { id, workspaceId: user.workspaceId },
      ...(withSteps ? { relations: { steps: true }, order: { steps: { orderIndex: 'ASC' as const } } } : {}),
    });
    if (!scenario) throw new NotFoundException('Senaryo bulunamadı.');
    return scenario;
  }
}
