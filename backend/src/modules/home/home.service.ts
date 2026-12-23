import { Injectable } from '@nestjs/common';
import { CacheService } from '../../core/redis/cache.service';
import { CourseQueryService } from '../courses/course-query.service';
import { PromotionsService } from '../promotions/promotions.service';

@Injectable()
export class HomeService {
  constructor(
    private readonly courses: CourseQueryService,
    private readonly promotionsService: PromotionsService,
    private readonly cache: CacheService,
  ) {}

  featured() {
    return this.courses.featured();
  }

  async promotions() {
    const candidates = await this.cache.getOrLoad('home-promotions', 'promotions', 30, async () => {
      const [groups, seckills] = await Promise.all([
        this.promotionsService.listPublic('group_buy'),
        this.promotionsService.listPublic('seckill'),
      ]);
      return [...groups.items, ...seckills.items];
    });
    const now = new Date();
    const items = candidates
      .filter((item) => new Date(item.startAt) <= now && new Date(item.endAt) > now)
      .map((item) => ({ ...item, lifecycle: 'active' as const }));
    return { items, serverTime: now.toISOString() };
  }
}
