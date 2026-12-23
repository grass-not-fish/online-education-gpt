import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';

import { HtmlSanitizer } from '../courses/infrastructure/html-sanitizer';
import { learningResponse } from './dto/learning-response.dto';
import { EntitlementService } from './entitlement.service';
import { PageDto } from '../../common/dto/page.dto';
import { LearningRepository } from './learning.repository';

export const calculateProgress = (activeChapterIds: string[], visitedChapterIds: string[]) => {
  const visited = new Set(visitedChapterIds);
  const currentVisited = activeChapterIds.filter((id) => visited.has(id));
  const total = activeChapterIds.length;
  return {
    visited: currentVisited.length,
    total,
    percent: total === 0 ? 0 : Math.round((currentVisited.length / total) * 100),
    completed: total > 0 && currentVisited.length === total,
    visitedChapterIds: currentVisited,
  };
};

@Injectable()
export class LearningService {
  constructor(
    private readonly repository: LearningRepository,
    private readonly entitlements: EntitlementService,
    private readonly sanitizer: HtmlSanitizer,
  ) {}

  async chapterContent(userId: string, courseId: string, chapterId: string) {
    await this.requireEntitlement(userId, courseId);
    const chapter = await this.repository.findChapter(courseId, chapterId);
    if (!chapter) {
      throw new NotFoundException({ code: 'CHAPTER_NOT_FOUND', message: '章节不存在' });
    }
    return {
      id: chapter.id,
      title: chapter.title,
      type: chapter.type,
      contentHtml: chapter.contentHtml ? this.sanitizer.sanitize(chapter.contentHtml) : null,
      mediaFileId: chapter.mediaFileId,
    };
  }

  async visit(userId: string, courseId: string, chapterId: string) {
    await this.requireEntitlement(userId, courseId);
    const snapshot = await this.repository.recordVisit(userId, courseId, chapterId);
    if (!snapshot) {
      throw new NotFoundException({ code: 'CHAPTER_NOT_FOUND', message: '章节不存在' });
    }
    return learningResponse(
      snapshot,
      calculateProgress(snapshot.activeChapterIds, snapshot.visitedChapterIds),
    );
  }

  async list(userId: string, page = 1, pageSize = 20) {
    const result = await this.repository.listForUser(userId, page, pageSize);
    return new PageDto(
      result.items.map((snapshot) =>
        learningResponse(
          snapshot,
          calculateProgress(snapshot.activeChapterIds, snapshot.visitedChapterIds),
        ),
      ),
      page,
      pageSize,
      result.total,
    );
  }

  private async requireEntitlement(userId: string, courseId: string) {
    if (!(await this.entitlements.canLearn(userId, courseId)).learningAvailable) {
      throw new ForbiddenException({ code: 'LEARNING_FORBIDDEN', message: '尚未获得课程学习权限' });
    }
  }
}
