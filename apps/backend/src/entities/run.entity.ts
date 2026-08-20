import type { RunSource, RunStatus } from '@testflow/shared-types';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { RunStepResultEntity } from './run-step-result.entity';

/** Şema Faz 1'de tanımlanır; yazma/okuma API'leri Faz 5–6'da eklenecek. */
@Entity('runs')
export class RunEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column()
  workspaceId!: string;

  @Index()
  @Column()
  scenarioId!: string;

  @Column({ type: 'uuid', nullable: true })
  environmentId!: string | null;

  @Column({ type: 'uuid', nullable: true })
  testDataSetId!: string | null;

  @Column({ type: 'varchar' })
  runSource!: RunSource;

  @Column({ type: 'varchar', default: 'queued' })
  status!: RunStatus;

  @Column()
  triggeredByUserId!: string;

  @Column({ type: 'timestamptz', nullable: true })
  startedAt!: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  finishedAt!: Date | null;

  @OneToMany(() => RunStepResultEntity, (r) => r.run, { cascade: true })
  stepResults!: RunStepResultEntity[];

  @CreateDateColumn()
  createdAt!: Date;
}
