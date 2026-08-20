import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { WorkspaceEntity } from './workspace.entity';

/**
 * Davet kaydı. Süresiz geçerli (MVP), durum takibi yok — kabul edilen kişi
 * users tablosunda görünür, davet kaydı sadece token→workspace eşlemesi tutar.
 */
@Entity('invites')
export class InviteEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index({ unique: true })
  @Column()
  token!: string;

  @Column()
  email!: string;

  @ManyToOne(() => WorkspaceEntity, { onDelete: 'CASCADE' })
  workspace!: WorkspaceEntity;

  @Index()
  @Column()
  workspaceId!: string;

  @CreateDateColumn()
  createdAt!: Date;
}
