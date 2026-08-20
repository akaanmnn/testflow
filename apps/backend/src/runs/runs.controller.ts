import { Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { JwtPayload } from '@testflow/shared-types';
import { Repository } from 'typeorm';
import { CurrentUser } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RunEntity } from '../entities/run.entity';
import { RunStepResultEntity } from '../entities/run-step-result.entity';
import { ScenarioEntity } from '../entities/scenario.entity';
import { EnvironmentEntity } from '../entities/environment.entity';
import { UserEntity } from '../entities/user.entity';
import { DispatchRunDto, IngestRunDto } from './runs.dto';
import { RunsService } from './runs.service';

/**
 * Faz 4: salt-okunur run uçları (dashboard'daki geçmiş/detay ekranları için).
 * Run yazma uçları Faz 5 (yerel koşum senkronu) ve Faz 6'da (bulut worker) gelir.
 */
@UseGuards(JwtAuthGuard)
@Controller('runs')
export class RunsController {
  constructor(
    @InjectRepository(RunEntity) private readonly runs: Repository<RunEntity>,
    @InjectRepository(RunStepResultEntity)
    private readonly results: Repository<RunStepResultEntity>,
    @InjectRepository(ScenarioEntity) private readonly scenarios: Repository<ScenarioEntity>,
    @InjectRepository(EnvironmentEntity) private readonly envs: Repository<EnvironmentEntity>,
    @InjectRepository(UserEntity) private readonly users: Repository<UserEntity>,
    private readonly service: RunsService,
  ) {}

  /** Faz 5: tamamlanan yerel koşumun senkronu — istisnasız her koşum buluta yazılır. */
  @Post()
  ingest(@CurrentUser() user: JwtPayload, @Body() dto: IngestRunDto) {
    return this.service.ingestLocal(user, dto);
  }

  /** Faz 6: bulut koşumu tetikleme (manuel — zamanlama MVP dışı). */
  @Post('dispatch')
  dispatch(@CurrentUser() user: JwtPayload, @Body() dto: DispatchRunDto) {
    return this.service.dispatch(user, dto);
  }

  /** Liste: durum, tarih, tetikleyen kullanıcı, ortam, kaynak (Bölüm 3.1). */
  @Get()
  async list(@CurrentUser() user: JwtPayload, @Query('scenarioId') scenarioId?: string) {
    const where: Record<string, string> = { workspaceId: user.workspaceId };
    if (scenarioId) where.scenarioId = scenarioId;
    const runs = await this.runs.find({ where, order: { createdAt: 'DESC' }, take: 200 });

    // İsim zenginleştirme (tek tek join yerine toplu okuma — liste küçük)
    const [scenarioList, envList, userList] = await Promise.all([
      this.scenarios.find({ where: { workspaceId: user.workspaceId }, select: ['id', 'name'] }),
      this.envs.find({ where: { workspaceId: user.workspaceId }, select: ['id', 'name'] }),
      this.users.find({ where: { workspaceId: user.workspaceId }, select: ['id', 'email', 'name'] }),
    ]);
    const sName = new Map(scenarioList.map((s) => [s.id, s.name]));
    const eName = new Map(envList.map((e) => [e.id, e.name]));
    const uName = new Map(userList.map((u) => [u.id, u.name || u.email]));

    return runs.map((r) => ({
      ...r,
      scenarioName: sName.get(r.scenarioId) ?? 'Silinmiş senaryo',
      environmentName: r.environmentId ? (eName.get(r.environmentId) ?? null) : null,
      triggeredByName: uName.get(r.triggeredByUserId) ?? 'Ayrılmış üye',
    }));
  }

  /** Detay: adım bazlı sonuç, healed etiketi, hata, ekran görüntüsü anahtarı. */
  @Get(':id')
  async get(@CurrentUser() user: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    const run = await this.runs.findOne({ where: { id, workspaceId: user.workspaceId } });
    if (!run) throw new NotFoundException('Koşum bulunamadı.');
    const stepResults = await this.results.find({
      where: { runId: id },
      order: { orderIndex: 'ASC' },
    });
    const scenario = await this.scenarios.findOne({
      where: { id: run.scenarioId, workspaceId: user.workspaceId },
      relations: { steps: true },
      order: { steps: { orderIndex: 'ASC' } },
    });
    return {
      ...run,
      scenarioName: scenario?.name ?? 'Silinmiş senaryo',
      steps: scenario?.steps ?? [],
      stepResults,
    };
  }
}
