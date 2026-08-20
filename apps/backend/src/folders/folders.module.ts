import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FolderEntity } from '../entities/folder.entity';
import { ScenarioEntity } from '../entities/scenario.entity';
import { FoldersController } from './folders.controller';

@Module({
  imports: [TypeOrmModule.forFeature([FolderEntity, ScenarioEntity])],
  controllers: [FoldersController],
})
export class FoldersModule {}
