import { ConflictException, Injectable } from '@nestjs/common';

import { PrismaService } from '../../core/database/prisma.service';
import type { TransactionClient } from '../../core/database/transaction.types';
import type { ChapterRecord, CourseRecord, CourseWithChapters } from './domain/course.types';

type StoredCourse = NonNullable<Awaited<ReturnType<PrismaService['course']['findUnique']>>>;
type StoredChapter = NonNullable<Awaited<ReturnType<PrismaService['chapter']['findUnique']>>>;

const mapChapter = (chapter: StoredChapter): ChapterRecord => ({
  ...chapter,
  type: chapter.type,
});

const mapCourse = (course: StoredCourse): CourseRecord => ({
  ...course,
  type: course.type,
  status: course.status,
  originalPrice: Number(course.originalPrice),
  salePrice: Number(course.salePrice),
});

const mapWithChapters = (
  course: StoredCourse & { chapters: StoredChapter[] },
): CourseWithChapters => ({
  ...mapCourse(course),
  chapters: course.chapters.map(mapChapter),
});

const activeChapterOrder = { orderNo: 'asc' as const };

@Injectable()
export class CoursesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listPublished(keyword: string | undefined, skip: number, take: number) {
    const where = {
      status: 'published' as const,
      ...(keyword ? { title: { contains: keyword, mode: 'insensitive' as const } } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.course.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take }),
      this.prisma.course.count({ where }),
    ]);
    return { items: items.map(mapCourse), total };
  }

  async findPublishedById(id: string) {
    const course = await this.prisma.course.findFirst({
      where: { id, status: 'published' },
      include: { chapters: { where: { archivedAt: null }, orderBy: activeChapterOrder } },
    });
    return course ? mapWithChapters(course) : null;
  }

  async listFeatured(limit: number) {
    const courses = await this.prisma.course.findMany({
      where: { status: 'published' },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return courses.map(mapCourse);
  }

  async listAdmin(keyword: string | undefined, skip: number, take: number) {
    const where = keyword ? { title: { contains: keyword, mode: 'insensitive' as const } } : {};
    const [courses, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        skip,
        take,
        include: { _count: { select: { chapters: { where: { archivedAt: null } } } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
      this.prisma.course.count({ where }),
    ]);
    return {
      items: courses.map((course) => ({
        ...mapCourse(course),
        chaptersCount: course._count.chapters,
      })),
      total,
    };
  }

  async findAdminById(id: string, client: TransactionClient = this.prisma) {
    const course = await client.course.findUnique({
      where: { id },
      include: { chapters: { where: { archivedAt: null }, orderBy: activeChapterOrder } },
    });
    return course ? mapWithChapters(course) : null;
  }

  async createCourse(input: Omit<CourseRecord, 'id' | 'createdAt' | 'updatedAt'>) {
    const course = await this.prisma.course.create({
      data: {
        ...input,
        originalPrice: BigInt(input.originalPrice),
        salePrice: BigInt(input.salePrice),
      },
    });
    return { ...mapCourse(course), chapters: [] };
  }

  async saveCourse(course: CourseWithChapters, expectedVersion: number) {
    const result = await this.prisma.course.updateMany({
      where: { id: course.id, version: expectedVersion },
      data: {
        title: course.title,
        type: course.type,
        coverFileId: course.coverFileId,
        summary: course.summary,
        descriptionHtml: course.descriptionHtml,
        instructor: course.instructor,
        originalPrice: BigInt(course.originalPrice),
        salePrice: BigInt(course.salePrice),
        status: course.status,
        typeLocked: course.typeLocked,
        version: { increment: 1 },
      },
    });
    return result.count === 1 ? this.findAdminById(course.id) : null;
  }

  async addChapter(
    courseId: string,
    input: Omit<ChapterRecord, 'id' | 'createdAt' | 'updatedAt'>,
    version?: number,
  ) {
    return this.prisma.runInTransaction(async (transaction) => {
      await this.claimChapterWrite(transaction, courseId, version, input.type);
      const orderNo =
        (await transaction.chapter.count({ where: { courseId, archivedAt: null } })) + 1;
      await transaction.chapter.create({ data: { ...input, orderNo } });
      return this.snapshot(transaction, courseId);
    });
  }

  async updateChapter(
    courseId: string,
    chapterId: string,
    data: Pick<ChapterRecord, 'title' | 'mediaFileId' | 'contentHtml'>,
    version: number,
  ) {
    return this.prisma.runInTransaction(async (transaction) => {
      await this.claimChapterWrite(transaction, courseId, version);
      await transaction.chapter.update({
        where: { id: chapterId, courseId, archivedAt: null },
        data: {
          title: data.title,
          mediaFileId: data.mediaFileId,
          contentHtml: data.contentHtml,
        },
      });
      return this.snapshot(transaction, courseId);
    });
  }

  async archiveChapter(courseId: string, chapterId: string, version?: number) {
    return this.prisma.runInTransaction(async (transaction) => {
      await this.claimChapterWrite(transaction, courseId, version);
      const chapters = await this.activeChapters(transaction, courseId);
      const target = chapters.find((chapter) => chapter.id === chapterId);
      if (!target) return this.snapshot(transaction, courseId);
      const { _min } = await transaction.chapter.aggregate({
        where: { courseId, archivedAt: { not: null } },
        _min: { orderNo: true },
      });
      await transaction.chapter.update({
        where: { id: chapterId },
        data: { archivedAt: new Date(), orderNo: (_min.orderNo ?? 0) - 1 },
      });
      const remaining = chapters.filter((chapter) => chapter.id !== chapterId);
      await this.writeContinuousOrder(transaction, remaining);
      return this.snapshot(transaction, courseId);
    });
  }

  async moveChapter(
    courseId: string,
    chapterId: string,
    direction: 'up' | 'down',
    version?: number,
  ) {
    return this.prisma.runInTransaction(async (transaction) => {
      await this.claimChapterWrite(transaction, courseId, version);
      const chapters = await this.activeChapters(transaction, courseId);
      const from = chapters.findIndex((chapter) => chapter.id === chapterId);
      const to = direction === 'up' ? from - 1 : from + 1;
      const moving = chapters[from];
      const adjacent = chapters[to];
      if (moving && adjacent) {
        await this.writeOrder(
          transaction,
          moving.id,
          await this.nextUnusedOrder(transaction, courseId),
        );
        await this.writeOrder(transaction, adjacent.id, moving.orderNo);
        await this.writeOrder(transaction, moving.id, adjacent.orderNo);
      }
      return this.snapshot(transaction, courseId);
    });
  }

  async findUploadStatuses(ids: string[]) {
    if (ids.length === 0) return {};
    const uploads = await this.prisma.uploadFile.findMany({
      where: { id: { in: ids } },
      select: { id: true, status: true },
    });
    return Object.fromEntries(uploads.map((upload) => [upload.id, upload.status]));
  }

  findUploadReferences(ids: string[]) {
    return this.prisma.uploadFile.findMany({
      where: { id: { in: ids } },
      select: { id: true, status: true, category: true, visibility: true, mimeType: true },
    });
  }

  private activeChapters(transaction: TransactionClient, courseId: string) {
    return transaction.chapter.findMany({
      where: { courseId, archivedAt: null },
      orderBy: activeChapterOrder,
    });
  }

  private async claimChapterWrite(
    transaction: TransactionClient,
    id: string,
    version: number | undefined,
    type?: ChapterRecord['type'],
  ) {
    const result = await transaction.course.updateMany({
      where: {
        id,
        status: { in: ['draft', 'downlisted'] },
        ...(version === undefined ? {} : { version }),
        ...(type === undefined ? {} : { type }),
      },
      data: { version: { increment: 1 }, ...(type === undefined ? {} : { typeLocked: true }) },
    });
    if (result.count !== 1) {
      throw new ConflictException({
        code: 'COURSE_VERSION_CONFLICT',
        message: '课程已被其他操作更新',
      });
    }
  }

  private async snapshot(transaction: TransactionClient, id: string): Promise<CourseWithChapters> {
    const course = await this.findAdminById(id, transaction);
    if (!course) throw new Error('Course missing after chapter write');
    return course;
  }

  private async nextUnusedOrder(transaction: TransactionClient, courseId: string) {
    const { _max } = await transaction.chapter.aggregate({
      where: { courseId },
      _max: { orderNo: true },
    });
    return (_max.orderNo ?? 0) + 1;
  }

  private writeOrder(transaction: TransactionClient, id: string, orderNo: number) {
    return transaction.chapter.update({ where: { id }, data: { orderNo } });
  }

  private async writeContinuousOrder(
    transaction: TransactionClient,
    chapters: Array<{ id: string; orderNo: number }>,
  ) {
    for (const [index, chapter] of chapters.entries()) {
      if (chapter.orderNo !== index + 1) await this.writeOrder(transaction, chapter.id, index + 1);
    }
  }
}
