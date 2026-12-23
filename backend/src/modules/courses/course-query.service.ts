import { Inject, Injectable, NotFoundException } from '@nestjs/common';

import { PageDto } from '../../common/dto/page.dto';
import { CoursesRepository } from './courses.repository';
import { chapterDirectory, courseSummary } from './dto/course-response.dto';
import { HtmlSanitizer } from './infrastructure/html-sanitizer';
import { ENTITLEMENT_PORT, type EntitlementPort } from './ports/entitlement.port';
import { CacheService } from '../../core/redis/cache.service';

@Injectable()
export class CourseQueryService {
  constructor(
    private readonly repository: CoursesRepository,
    private readonly sanitizer: HtmlSanitizer,
    @Inject(ENTITLEMENT_PORT) private readonly entitlements: EntitlementPort,
    private readonly cache: CacheService,
  ) {}

  async listPublished(keyword: string | undefined, page: number, pageSize: number) {
    const result = await this.cache.getOrLoad(
      `courses:${keyword ?? ''}:${page}:${pageSize}`,
      'courses',
      45,
      () => this.repository.listPublished(keyword, (page - 1) * pageSize, pageSize),
    );
    return new PageDto(result.items.map(courseSummary), page, pageSize, result.total);
  }

  async getPublished(id: string, userId: string | null) {
    const course = await this.repository.findPublishedById(id);
    if (!course) throw new NotFoundException({ code: 'COURSE_NOT_FOUND', message: '课程不存在' });
    return {
      ...courseSummary(course),
      descriptionHtml: this.sanitizer.sanitize(course.descriptionHtml),
      chapters: chapterDirectory(course.chapters),
      entitlement: await this.entitlements.getEntitlement(userId, id),
    };
  }

  async featured() {
    return this.cache.getOrLoad('featured', 'courses', 45, async () =>
      (await this.repository.listFeatured(6)).map(courseSummary),
    );
  }
}
