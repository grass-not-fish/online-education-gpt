import { Module } from '@nestjs/common';

import { ConfigModule } from './core/config/config.module';
import { DatabaseModule } from './core/database/database.module';
import { LoggingModule } from './core/logging/logging.module';
import { RedisModule } from './core/redis/redis.module';
import { RateLimitModule } from './core/security/rate-limit.module';
import { HealthModule } from './modules/health/health.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { CoursesModule } from './modules/courses/courses.module';
import { LearningModule } from './modules/learning/learning.module';
import { CouponsModule } from './modules/coupons/coupons.module';
import { OrdersModule } from './modules/orders/orders.module';
import { PromotionsModule } from './modules/promotions/promotions.module';
import { ExamsModule } from './modules/exams/exams.module';
import { CommunityModule } from './modules/community/community.module';
import { HomeModule } from './modules/home/home.module';
import { AdminDashboardModule } from './modules/admin-dashboard/admin-dashboard.module';

@Module({
  imports: [
    ConfigModule,
    LoggingModule,
    DatabaseModule,
    RedisModule,
    RateLimitModule,
    AuthModule,
    UsersModule,
    UploadsModule,
    CoursesModule,
    LearningModule,
    CouponsModule,
    OrdersModule,
    PromotionsModule,
    ExamsModule,
    CommunityModule,
    HomeModule,
    AdminDashboardModule,
    HealthModule,
  ],
})
export class AppModule {}
