import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TestDataSetEntity } from '../entities/test-data-set.entity';
import { TestDataController } from './test-data.controller';

@Module({
  imports: [TypeOrmModule.forFeature([TestDataSetEntity])],
  controllers: [TestDataController],
})
export class TestDataModule {}
