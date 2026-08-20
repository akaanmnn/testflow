import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { JwtPayload } from '@testflow/shared-types';
import { Repository } from 'typeorm';
import { FolderEntity } from '../entities/folder.entity';
import { ScenarioEntity } from '../entities/scenario.entity';
import { StepEntity } from '../entities/step.entity';
import { CreateScenarioDto, StepDto, UpdateScenarioDto } from './scenario.dto';

@Injectable()
export class ScenariosService {
  constructor(
    @InjectRepository(ScenarioEntity) private readonly scenarios: Repository<ScenarioEntity>,
    @InjectRepository(StepEntity) private readonly steps: Repository<StepEntity>,
    @InjectRepository(FolderEntity) private readonly folders: Repository<FolderEntity>,
  ) {}

  list(user: JwtPayload, folderId?: string, tag?: string) {
    const qb = this.scenarios
      .createQueryBuilder('s')
      .where('s.workspaceId = :ws', { ws: user.workspaceId })
      .orderBy('s.updatedAt', 'DESC');
    if (folderId) qb.andWhere('s.folderId = :folderId', { folderId });
    if (tag) qb.andWhere(':tag = ANY(s.tags)', { tag });
    return qb.getMany();
  }

  async get(user: JwtPayload, id: string): Promise<ScenarioEntity> {
    const scenario = await this.scenarios.findOne({
      where: { id, workspaceId: user.workspaceId },
      relations: { steps: true },
      order: { steps: { orderIndex: 'ASC' } },
    });
    if (!scenario) throw new NotFoundException('Senaryo bulunamadı.');
    return scenario;
  }

  async create(user: JwtPayload, dto: CreateScenarioDto): Promise<ScenarioEntity> {
    await this.assertFolder(user, dto.folderId);
    const scenario = await this.scenarios.save(
      this.scenarios.create({
        name: dto.name.trim(),
        startUrl: dto.startUrl,
        folderId: dto.folderId ?? null,
        tags: dto.tags ?? [],
        workspaceId: user.workspaceId,
      }),
    );
    if (dto.steps?.length) await this.replaceSteps(scenario.id, dto.steps);
    return this.get(user, scenario.id);
  }

  async update(user: JwtPayload, id: string, dto: UpdateScenarioDto): Promise<ScenarioEntity> {
    const scenario = await this.get(user, id);
    if (dto.folderId !== undefined) {
      await this.assertFolder(user, dto.folderId);
      scenario.folderId = dto.folderId ?? null;
    }
    if (dto.name !== undefined) scenario.name = dto.name.trim();
    if (dto.startUrl !== undefined) scenario.startUrl = dto.startUrl;
    if (dto.tags !== undefined) scenario.tags = dto.tags;
    await this.scenarios.save({
      id: scenario.id,
      name: scenario.name,
      startUrl: scenario.startUrl,
      folderId: scenario.folderId,
      tags: scenario.tags,
    });
    if (dto.steps !== undefined) await this.replaceSteps(id, dto.steps);
    return this.get(user, id);
  }

  async remove(user: JwtPayload, id: string) {
    await this.get(user, id);
    await this.scenarios.delete({ id, workspaceId: user.workspaceId });
    return { ok: true };
  }

  /** Adımlar bütün olarak değiştirilir — orderIndex normalize edilir. */
  private async replaceSteps(scenarioId: string, steps: StepDto[]) {
    await this.steps.delete({ scenarioId });
    const sorted = [...steps].sort((a, b) => a.orderIndex - b.orderIndex);
    await this.steps.save(
      sorted.map((s, i) =>
        this.steps.create({
          scenarioId,
          orderIndex: i,
          action: s.action,
          frame: s.frame ?? null,
          candidates: s.candidates ?? [],
          value: s.value ?? null,
          dataBinding: s.dataBinding ?? null,
          sensitive: s.sensitive,
          meta: s.meta ?? {},
        }),
      ),
    );
  }

  /** folderId verilmişse aynı workspace'te var olmalı (tenant sınırı). */
  private async assertFolder(user: JwtPayload, folderId?: string | null) {
    if (!folderId) return;
    const folder = await this.folders.findOne({
      where: { id: folderId, workspaceId: user.workspaceId },
    });
    if (!folder) throw new BadRequestException('Klasör bulunamadı.');
  }
}
