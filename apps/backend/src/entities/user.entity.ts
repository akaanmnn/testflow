import type { UserRole } from '@testflow/shared-types';
import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { WorkspaceEntity } from './workspace.entity';

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index({ unique: true })
  @Column()
  email!: string;

  /** Asla düz metin şifre saklanmaz/loglanmaz — bcrypt hash. */
  @Column({ select: false })
  passwordHash!: string;

  @Column({ default: '' })
  name!: string;

  @Column({ type: 'varchar' })
  role!: UserRole;

  @ManyToOne(() => WorkspaceEntity, { onDelete: 'CASCADE' })
  workspace!: WorkspaceEntity;

  @Index()
  @Column()
  workspaceId!: string;

  @CreateDateColumn()
  createdAt!: Date;
}
