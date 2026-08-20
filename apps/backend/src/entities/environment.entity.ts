import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('environments')
export class EnvironmentEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column()
  workspaceId!: string;

  @Column()
  name!: string;

  @Column()
  baseUrl!: string;

  @CreateDateColumn()
  createdAt!: Date;
}
