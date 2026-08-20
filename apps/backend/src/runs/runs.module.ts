import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EnvironmentEntity } from '../entities/environment.entity';
import { RunEntity } from '../entities/run.entity';
import { RunStepResultEntity } from '../entities/run-step-result.entity';
import { ScenarioEntity } from '../entities/scenario.entity';
import { UserEntity } from '../entities/user.entity';
import { TestDataSetEntity } from '../entities/test-data-set.entity';
import { RunsController } from './runs.controller';
import { RunsService } from './runs.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RunEntity,
      RunStepResultEntity,
      ScenarioEntity,
      EnvironmentEntity,
      UserEntity,
      TestDataSetEntity,
    ]),
  ],
  controllers: [RunsController],
  providers: [RunsService],
})
export class RunsModule {}
