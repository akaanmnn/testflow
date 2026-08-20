import type {
  DataBinding,
  FramePath,
  LocatorCandidate,
  StepAction,
  StepMeta,
} from '@testflow/shared-types';
import { Column, Entity, Index, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { ScenarioEntity } from './scenario.entity';

@Entity('steps')
export class StepEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => ScenarioEntity, (s) => s.steps, { onDelete: 'CASCADE' })
  scenario!: ScenarioEntity;

  @Index()
  @Column()
  scenarioId!: string;

  @Column('int')
  orderIndex!: number;

  @Column({ type: 'varchar' })
  action!: StepAction;

  /** null → ana doküman; değilse iframe zinciri (spec Bölüm 6). */
  @Column({ type: 'jsonb', nullable: true })
  frame!: FramePath;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  candidates!: LocatorCandidate[];

  @Column({ type: 'text', nullable: true })
  value!: string | null;

  @Column({ type: 'jsonb', nullable: true })
  dataBinding!: DataBinding | null;

  @Column({ default: false })
  sensitive!: boolean;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  meta!: StepMeta;
}
