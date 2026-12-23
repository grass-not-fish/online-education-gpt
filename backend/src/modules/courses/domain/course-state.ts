import type {
  CourseEditableField,
  CourseStatus,
  CourseType,
  CourseWithChapters,
  UploadStatus,
} from './course.types';

export class CoursePolicyError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'CoursePolicyError';
  }
}

const invalid = (code: string, message: string): never => {
  throw new CoursePolicyError(code, message);
};

export function validateCoursePrices(originalPrice: number, salePrice: number) {
  if (
    !Number.isSafeInteger(originalPrice) ||
    !Number.isSafeInteger(salePrice) ||
    originalPrice < 0 ||
    salePrice < 0
  ) {
    invalid('INVALID_COURSE_PRICE', '课程价格必须是非负整数分');
  }
  if (salePrice > originalPrice) invalid('INVALID_COURSE_PRICE', '售价不能高于原价');
}

export function getChangedCourseFields(
  course: CourseWithChapters,
  patch: Partial<Pick<CourseWithChapters, CourseEditableField>>,
): CourseEditableField[] {
  return (Object.keys(patch) as CourseEditableField[]).filter(
    (field) => patch[field] !== undefined && patch[field] !== course[field],
  );
}

export function assertCourseFieldsEditable(
  course: Pick<CourseWithChapters, 'status' | 'typeLocked'>,
  fields: CourseEditableField[],
) {
  if (course.status === 'published') {
    invalid('COURSE_NOT_EDITABLE', '已发布课程不能修改');
  }
  if (course.status === 'downlisted') {
    const locked = new Set<CourseEditableField>(['title', 'type', 'originalPrice', 'salePrice']);
    if (fields.some((field) => locked.has(field))) {
      invalid('COURSE_FIELD_LOCKED', '已下架课程不能修改课程名称、类型或价格');
    }
  }
  if (course.typeLocked && fields.includes('type')) {
    invalid('COURSE_TYPE_LOCKED', '首个章节保存后不能修改课程类型');
  }
}

export function assertChapterType(courseType: CourseType, chapterType: CourseType) {
  if (courseType !== chapterType) {
    invalid('CHAPTER_TYPE_MISMATCH', '章节类型必须与课程类型一致');
  }
}

export function assertChapterMutable(status: CourseStatus) {
  if (status === 'published') {
    invalid('COURSE_CHAPTERS_NOT_EDITABLE', '已发布课程不能维护章节，请先下架');
  }
}

export function assertCourseTransition(from: CourseStatus, to: CourseStatus) {
  const allowed =
    (from === 'draft' && to === 'published') ||
    (from === 'published' && to === 'downlisted') ||
    (from === 'downlisted' && to === 'published');
  if (!allowed) invalid('INVALID_COURSE_TRANSITION', '课程状态迁移无效');
}

export function assertCoursePublishable(
  course: Pick<CourseWithChapters, 'chapters'>,
  uploadStatuses: Record<string, UploadStatus>,
) {
  const activeChapters = course.chapters
    .filter((chapter) => chapter.archivedAt === null)
    .sort((left, right) => left.orderNo - right.orderNo);
  if (activeChapters.some((chapter, index) => chapter.orderNo !== index + 1)) {
    invalid('INVALID_CHAPTER_ORDER', '章节顺序必须从 1 连续编号');
  }
  if (
    activeChapters.some(
      (chapter) => chapter.mediaFileId && uploadStatuses[chapter.mediaFileId] !== 'active',
    )
  ) {
    invalid('COURSE_MEDIA_NOT_ACTIVE', '课程引用的媒体尚未就绪');
  }
}
