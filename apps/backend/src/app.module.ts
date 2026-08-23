import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import * as entities from './entities';
import { EnvironmentsModule } from './environments/environments.module';
import { FoldersModule } from './folders/folders.module';
import { InvitesModule } from './invites/invites.module';
import { FilesModule } from './files/files.module';
import { MailModule } from './mail/mail.module';
import { StorageModule } from './storage/storage.module';
import { RunsModule } from './runs/runs.module';
import { ScenariosModule } from './scenarios/scenarios.module';
import { TestDataModule } from './test-data/test-data.module';
import { WorkspacesModule } from './workspaces/workspaces.module';

/**
 * ORM tercihi: TypeORM (Prisma yerine).
 * Gerekçe: (1) NestJS ile birinci sınıf entegrasyon (@nestjs/typeorm, DI ile
 * Repository enjeksiyonu) — Nest'in decorator/modül mimarisine doğal uyum;
 * (2) ayrı codegen adımı ve platforma özgü binary engine yok → monorepo build
 * zinciri ve kısıtlı CI ortamları sadeleşir; (3) jsonb/text[] gibi Postgres
 * tiplerine doğrudan decorator desteği. Prisma'nın DX avantajı kabul, ancak
 * Nest-yerlisi yapı bu projede daha az sürtünme üretiyor.
 *
 * NOT: MVP'de şema `synchronize: true` ile yönetiliyor (dev hızı). Üretim
 * öncesi TypeORM migration'a geçiş teknik borç listesinde (Faz 7).
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.get<string>('DATABASE_URL') ?? 'postgres://testflow:testflow@127.0.0.1:5432/testflow',
        entities: Object.values(entities),
        synchronize: true,
        dropSchema: config.get('DB_DROP_SCHEMA') === 'true',
      }),
    }),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        // Üretimde zorunlu; geliştirmede uyarıyla varsayılan (Madde 4).
        secret: (() => {
          const secret = config.get<string>('JWT_SECRET');
          if (secret) return secret;
          if (process.env.NODE_ENV === 'production') {
            throw new Error(
              'JWT_SECRET tanımlı değil. Üretimde güçlü ve gizli bir JWT_SECRET zorunludur (docker-compose/.env).',
            );
          }
          console.warn(
            '[uyari] JWT_SECRET tanimli degil — gelistirme varsayilani kullaniliyor. Uretimde mutlaka ayarlayin.',
          );
          return 'dev-secret-testflow';
        })(),
        signOptions: { expiresIn: '7d' },
      }),
    }),
    MailModule,
    StorageModule,
    FilesModule,
    AuthModule,
    InvitesModule,
    WorkspacesModule,
    EnvironmentsModule,
    FoldersModule,
    ScenariosModule,
    RunsModule,
    TestDataModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
