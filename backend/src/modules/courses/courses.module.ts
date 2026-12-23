import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { IdempotencyModule } from '../../core/idempotency/idempotency.module';
import { EntitlementService } from '../learning/entitlement.service';
import { EntitlementsModule } from '../learning/entitlements.module';
import { AdminCoursesController } from './admin-courses.controller';
import { AdminCourseRateLimitGuard } from './admin-course-rate-limit.guard';
import { CourseQueryService } from './course-query.service';
import { CoursesController } from './courses.controller';
import { CoursesRepository } from './courses.repository';
import { CoursesService } from './courses.service';
import { HtmlSanitizer } from './infrastructure/html-sanitizer';
import { ENTITLEMENT_PORT } from './ports/entitlement.port';

@Module({
  imports: [AuthModule, EntitlementsModule, IdempotencyModule],
  controllers: [CoursesController, AdminCoursesController],
  providers: [
    AdminCourseRateLimitGuard,
    CoursesRepository,
    CoursesService,
    CourseQueryService,
    HtmlSanitizer,
    { provide: ENTITLEMENT_PORT, useExisting: EntitlementService },
  ],
  exports: [CoursesRepository, CourseQueryService, HtmlSanitizer, ENTITLEMENT_PORT],
})
export class CoursesModule {}
