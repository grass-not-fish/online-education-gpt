import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminBlockedWordsController } from './admin-blocked-words.controller';
import { BlockedWordsService } from './blocked-words.service';
import { CommunityController } from './community.controller';
import { CommunityRepository } from './community.repository';
import { CommunityService } from './community.service';

@Module({
  imports: [AuthModule],
  controllers: [CommunityController, AdminBlockedWordsController],
  providers: [CommunityRepository, BlockedWordsService, CommunityService],
  exports: [CommunityService],
})
export class CommunityModule {}
