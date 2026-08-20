import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('folders')
export class FolderEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column()
  workspaceId!: string;

  @Column()
  name!: string;

  @CreateDateColumn()
  createdAt!: Date;
}
