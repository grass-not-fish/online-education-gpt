import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { UploadsModule } from '../uploads/uploads.module';
import { CoursesModule } from '../courses/courses.module';
import { FavoritesController } from './favorites.controller';
import { FavoritesService } from './favorites.service';
import { EntitlementsModule } from './entitlements.module';
import { LearningController } from './learning.controller';
import { LearningRepository } from './learning.repository';
import { LearningService } from './learning.service';

@Module({
  imports: [AuthModule, CoursesModule, EntitlementsModule, UploadsModule],
  controllers: [LearningController, FavoritesController],
  providers: [LearningRepository, LearningService, FavoritesService],
  exports: [LearningService, FavoritesService],
})
export class LearningModule {}
