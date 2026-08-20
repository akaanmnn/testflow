import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { StepEntity } from './step.entity';

@Entity('scenarios')
export class ScenarioEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column()
  workspaceId!: string;

  @Column()
  name!: string;

  @Column()
  startUrl!: string;

  @Column({ type: 'uuid', nullable: true })
  folderId!: string | null;

  /**
   * Etiketler basit string dizisi olarak tutulur (ayrı Tag entity'si yerine) —
   * MVP'de etiketin kendi meta verisi yok; gruplama/filtreleme için yeterli.
   */
  @Column('text', { array: true, default: '{}' })
  tags!: string[];

  @OneToMany(() => StepEntity, (s) => s.scenario, { cascade: true })
  steps!: StepEntity[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
