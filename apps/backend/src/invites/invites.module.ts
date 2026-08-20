import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InviteEntity } from '../entities/invite.entity';
import { WorkspaceEntity } from '../entities/workspace.entity';
import { InvitesController } from './invites.controller';

@Module({
  imports: [TypeOrmModule.forFeature([InviteEntity, WorkspaceEntity])],
  controllers: [InvitesController],
})
export class InvitesModule {}
