import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** Madde 8 — Şifre sıfırlama kodu: 6 hane, 15 dk geçerli, tek kullanımlık. */
@Entity('password_resets')
export class PasswordResetEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column('uuid')
  userId!: string;

  /** Kod düz saklanmaz; bcrypt hash'i saklanır. */
  @Column('varchar')
  codeHash!: string;

  @Column('timestamptz')
  expiresAt!: Date;

  @Column('timestamptz', { nullable: true })
  usedAt!: Date | null;

  /** Kaba kuvvete karşı: 5 yanlış denemede kod geçersizleşir. */
  @Column('int', { default: 0 })
  attempts!: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
