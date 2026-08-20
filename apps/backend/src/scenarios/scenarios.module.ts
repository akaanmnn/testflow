import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FolderEntity } from '../entities/folder.entity';
import { ScenarioEntity } from '../entities/scenario.entity';
import { StepEntity } from '../entities/step.entity';
import { ScenariosController } from './scenarios.controller';
import { ScenariosService } from './scenarios.service';

@Module({
  imports: [TypeOrmModule.forFeature([ScenarioEntity, StepEntity, FolderEntity])],
  controllers: [ScenariosController],
  providers: [ScenariosService],
})
export class ScenariosModule {}
