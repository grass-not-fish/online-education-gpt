import { Injectable, NotFoundException } from '@nestjs/common';

import { courseSummary } from '../courses/dto/course-response.dto';
import { PageDto } from '../../common/dto/page.dto';
import { LearningRepository } from './learning.repository';

@Injectable()
export class FavoritesService {
  constructor(private readonly repository: LearningRepository) {}

  async add(userId: string, courseId: string) {
    if (!(await this.repository.addFavorite(userId, courseId))) {
      throw new NotFoundException({ code: 'COURSE_NOT_FOUND', message: '课程不存在' });
    }
    return { favorited: true };
  }

  async remove(userId: string, courseId: string) {
    await this.repository.removeFavorite(userId, courseId);
    return { favorited: false };
  }

  async list(userId: string, page = 1, pageSize = 20) {
    const result = await this.repository.listFavorites(userId, page, pageSize);
    return new PageDto(result.items.map(courseSummary), page, pageSize, result.total);
  }
}
