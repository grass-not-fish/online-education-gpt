import type { ChapterRecord, CourseRecord, CourseWithChapters } from '../domain/course.types';

export const chapterDirectory = (chapters: ChapterRecord[]) =>
  chapters
    .filter((chapter) => chapter.archivedAt === null)
    .sort((left, right) => left.orderNo - right.orderNo)
    .map((chapter) => ({ id: chapter.id, title: chapter.title, order: chapter.orderNo }));

export const courseSummary = (course: CourseRecord) => ({
  id: course.id,
  title: course.title,
  type: course.type,
  coverFileId: course.coverFileId,
  summary: course.summary,
  instructor: course.instructor,
  originalPrice: course.originalPrice,
  salePrice: course.salePrice,
  status: course.status,
  createdAt: course.createdAt,
});

export const adminCourseResponse = (course: CourseWithChapters) => ({
  ...course,
  chapters: course.chapters
    .filter((chapter) => chapter.archivedAt === null)
    .sort((left, right) => left.orderNo - right.orderNo)
    .map((chapter) => ({
      id: chapter.id,
      title: chapter.title,
      order: chapter.orderNo,
      type: chapter.type,
      mediaFileId: chapter.mediaFileId,
      contentHtml: chapter.contentHtml,
    })),
});
