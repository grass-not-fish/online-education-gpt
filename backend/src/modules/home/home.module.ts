import { Module } from '@nestjs/common';
import { CoursesModule } from '../courses/courses.module';
import { PromotionsModule } from '../promotions/promotions.module';
import { HomeController } from './home.controller';
import { HomeService } from './home.service';

@Module({
  imports: [CoursesModule, PromotionsModule],
  controllers: [HomeController],
  providers: [HomeService],
})
export class HomeModule {}
