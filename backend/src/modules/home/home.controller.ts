import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { FeaturedCourseDto, HomePromotionsDto } from './home.dto';
import { HomeService } from './home.service';

@Controller('/api/home')
export class HomeController {
  constructor(private readonly home: HomeService) {}

  @Get('featured')
  @ApiOkResponse({ type: FeaturedCourseDto, isArray: true })
  featured() {
    return this.home.featured();
  }

  @Get('promotions')
  @ApiOkResponse({ type: HomePromotionsDto })
  promotions() {
    return this.home.promotions();
  }
}
