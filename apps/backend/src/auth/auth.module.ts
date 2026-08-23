import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PasswordResetEntity } from '../entities/password-reset.entity';
import { InviteEntity } from '../entities/invite.entity';
import { UserEntity } from '../entities/user.entity';
import { WorkspaceEntity } from '../entities/workspace.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity, WorkspaceEntity, InviteEntity, PasswordResetEntity])],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
