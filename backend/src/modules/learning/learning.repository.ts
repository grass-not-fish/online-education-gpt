import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../core/database/prisma.service';
import type { TransactionClient } from '../../core/database/transaction.types';
import type { CourseRecord } from '../courses/domain/course.types';
import type { LearningSnapshot } from './dto/learning-response.dto';

type StoredCourse = NonNullable<Awaited<ReturnType<PrismaService['course']['findUnique']>>>;

const mapCourse = (course: StoredCourse): CourseRecord => ({
  ...course,
  originalPrice: Number(course.originalPrice),
  salePrice: Number(course.salePrice),
  type: course.type,
  status: course.status,
});

@Injectable()
export class LearningRepository {
  constructor(private readonly prisma: PrismaService) {}

  findChapter(courseId: string, chapterId: string) {
    return this.prisma.chapter.findFirst({
      where: {
        id: chapterId,
        courseId,
        archivedAt: null,
        course: { status: { in: ['published', 'downlisted'] } },
      },
    });
  }

  async recordVisit(userId: string, courseId: string, chapterId: string) {
    return this.prisma.runInTransaction(async (transaction) => {
      const chapter = await transaction.chapter.findFirst({
        where: {
          id: chapterId,
          courseId,
          archivedAt: null,
          course: { status: { in: ['published', 'downlisted'] } },
        },
      });
      if (!chapter) return null;

      const now = new Date();
      const record = await transaction.learningRecord.upsert({
        where: { userId_courseId: { userId, courseId } },
        create: { userId, courseId, lastChapterId: chapterId, lastVisitedAt: now },
        update: { lastChapterId: chapterId, lastVisitedAt: now },
      });
      await transaction.learningVisit.upsert({
        where: { recordId_chapterId: { recordId: record.id, chapterId } },
        create: { recordId: record.id, chapterId, firstVisitedAt: now },
        update: {},
      });

      return this.snapshot(transaction, record.id);
    });
  }

  async listForUser(userId: string, page = 1, pageSize = 20) {
    const where = { userId, course: { entitlements: { some: { userId, revokedAt: null } } } };
    const [records, total] = await Promise.all([
      this.prisma.learningRecord.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { lastVisitedAt: 'desc' },
        include: {
          course: {
            include: { chapters: { where: { archivedAt: null }, orderBy: { orderNo: 'asc' } } },
          },
          visits: {
            where: { chapter: { archivedAt: null } },
            orderBy: { firstVisitedAt: 'asc' },
            select: { chapterId: true },
          },
        },
      }),
      this.prisma.learningRecord.count({ where }),
    ]);
    return { items: records.map((record) => this.mapSnapshot(record)), total };
  }

  async addFavorite(userId: string, courseId: string) {
    return this.prisma.runInTransaction(async (transaction) => {
      const course = await transaction.course.findFirst({
        where: { id: courseId, status: 'published' },
        select: { id: true },
      });
      if (!course) return false;
      await transaction.courseFavorite.upsert({
        where: { userId_courseId: { userId, courseId } },
        create: { userId, courseId },
        update: {},
      });
      return true;
    });
  }

  async removeFavorite(userId: string, courseId: string) {
    await this.prisma.courseFavorite.deleteMany({ where: { userId, courseId } });
  }

  async listFavorites(userId: string, page = 1, pageSize = 20) {
    const where = { userId, course: { status: 'published' as const } };
    const [favorites, total] = await Promise.all([
      this.prisma.courseFavorite.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: { course: true },
      }),
      this.prisma.courseFavorite.count({ where }),
    ]);
    return { items: favorites.map(({ course }) => mapCourse(course)), total };
  }

  private async snapshot(
    client: Pick<PrismaService, 'learningRecord'> | TransactionClient,
    recordId: string,
  ): Promise<LearningSnapshot> {
    const record = await client.learningRecord.findUniqueOrThrow({
      where: { id: recordId },
      include: {
        course: {
          include: { chapters: { where: { archivedAt: null }, orderBy: { orderNo: 'asc' } } },
        },
        visits: {
          where: { chapter: { archivedAt: null } },
          orderBy: { firstVisitedAt: 'asc' },
          select: { chapterId: true },
        },
      },
    });
    return this.mapSnapshot(record);
  }

  private mapSnapshot(record: {
    id: string;
    userId: string;
    courseId: string;
    lastChapterId: string | null;
    lastVisitedAt: Date;
    completedAt: Date | null;
    course: StoredCourse & { chapters: Array<{ id: string }> };
    visits: Array<{ chapterId: string }>;
  }): LearningSnapshot {
    return {
      id: record.id,
      userId: record.userId,
      courseId: record.courseId,
      lastChapterId: record.lastChapterId,
      lastVisitedAt: record.lastVisitedAt,
      completedAt: record.completedAt,
      activeChapterIds: record.course.chapters.map(({ id }) => id),
      visitedChapterIds: record.visits.map(({ chapterId: id }) => id),
      course: mapCourse(record.course),
    };
  }
}
