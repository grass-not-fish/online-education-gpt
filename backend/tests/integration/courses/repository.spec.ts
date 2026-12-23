import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../../../src/core/database/prisma.service';
import { CoursesRepository } from '../../../src/modules/courses/courses.repository';

describe('course repository transactions', () => {
  const prisma = new PrismaService(new ConfigService(process.env));
  const repository = new CoursesRepository(prisma);
  const createdIds: string[] = [];

  beforeAll(async () => prisma.$connect());

  afterEach(async () => {
    const ids = createdIds.splice(0);
    await prisma.$transaction([
      prisma.chapter.deleteMany({ where: { courseId: { in: ids } } }),
      prisma.course.deleteMany({ where: { id: { in: ids } } }),
    ]);
  });

  afterAll(async () => prisma.$disconnect());

  const createArticleCourse = async () => {
    const course = await prisma.course.create({
      data: {
        title: '事务课程',
        type: 'article',
        summary: 'summary',
        descriptionHtml: '<p>description</p>',
        instructor: 'teacher',
        originalPrice: 2147483648n,
        salePrice: 1000n,
      },
    });
    createdIds.push(course.id);
    return course;
  };

  const addArticleChapter = (courseId: string, title: string, version?: number) =>
    repository.addChapter(
      courseId,
      {
        courseId,
        title,
        orderNo: 1,
        type: 'article',
        mediaFileId: null,
        contentHtml: '<p>body</p>',
        archivedAt: null,
      },
      version,
    );

  it('keeps active chapter order continuous after archive, growth and another move', async () => {
    const course = await createArticleCourse();
    const first = await addArticleChapter(course.id, '第一章');
    const second = await addArticleChapter(course.id, '第二章');
    await repository.archiveChapter(course.id, first.chapters[0]!.id);
    await addArticleChapter(course.id, '第三章');
    const fourth = await addArticleChapter(course.id, '第四章');

    const moved = await repository.moveChapter(course.id, fourth.chapters[2]!.id, 'up');

    expect(moved.chapters.map((chapter) => chapter.orderNo)).toEqual([1, 2, 3]);
    expect(moved.chapters.map((chapter) => chapter.title)).toEqual(['第二章', '第四章', '第三章']);
    expect(new Set(moved.chapters.map((chapter) => chapter.id)).size).toBe(3);
    expect(second.typeLocked).toBe(true);
    expect(moved.originalPrice).toBe(2147483648);
  });

  it('does not add a chapter when the course was published after the service read it', async () => {
    const course = await createArticleCourse();
    await prisma.course.update({ where: { id: course.id }, data: { status: 'published' } });

    await expect(addArticleChapter(course.id, '竞态章节')).rejects.toMatchObject({
      response: { code: 'COURSE_VERSION_CONFLICT' },
    });
    await expect(prisma.chapter.count({ where: { courseId: course.id } })).resolves.toBe(0);
  });

  it('accepts only one chapter write for the same course version', async () => {
    const course = await createArticleCourse();
    const outcomes = await Promise.allSettled([
      addArticleChapter(course.id, '第一章', course.version),
      addArticleChapter(course.id, '另一章', course.version),
    ]);
    expect(outcomes.map((outcome) => outcome.status).sort()).toEqual(['fulfilled', 'rejected']);
    await expect(prisma.chapter.count({ where: { courseId: course.id } })).resolves.toBe(1);
  });
});
