import type { TestDataEntry } from '@testflow/shared-types';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Entries jsonb olarak tutulur (ayrı satır entity'si yerine) — MVP'de tek
 * data seti/koşum var, key sayısı düşük; atomik güncelleme basitleşir.
 */
@Entity('test_data_sets')
export class TestDataSetEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column()
  workspaceId!: string;

  @Column()
  name!: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  entries!: TestDataEntry[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
