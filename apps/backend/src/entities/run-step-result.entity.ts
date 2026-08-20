import type { LocatorStrategy, StepResultStatus } from '@testflow/shared-types';
import { Column, Entity, Index, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { RunEntity } from './run.entity';

@Entity('run_step_results')
export class RunStepResultEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => RunEntity, (r) => r.stepResults, { onDelete: 'CASCADE' })
  run!: RunEntity;

  @Index()
  @Column()
  runId!: string;

  @Column({ type: 'uuid', nullable: true })
  stepId!: string | null;

  @Column('int')
  orderIndex!: number;

  @Column({ type: 'varchar' })
  status!: StepResultStatus;

  @Column({ default: false })
  healed!: boolean;

  @Column({ type: 'varchar', nullable: true })
  healedStrategy!: LocatorStrategy | null;

  @Column({ type: 'text', nullable: true })
  errorMessage!: string | null;

  /** Sadece başarısız adımlarda dolu (medya politikası — Bölüm 3.6). */
  @Column({ type: 'varchar', nullable: true })
  screenshotKey!: string | null;
}
