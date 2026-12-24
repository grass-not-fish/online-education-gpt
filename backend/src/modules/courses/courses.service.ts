import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  UnprocessableEntityException,
} from '@nestjs/common';

import { CoursesRepository } from './courses.repository';
import type { ChapterCreateDto, ChapterMoveDto, ChapterUpdateDto } from './dto/chapter.dto';
import type { CourseCreateDto } from './dto/course-create.dto';
import type { CourseTypeDto, CourseUpdateDto } from './dto/course-update.dto';
import { adminCourseResponse, chapterDirectory, courseSummary } from './dto/course-response.dto';
import { PageDto } from '../../common/dto/page.dto';
import { CacheService } from '../../core/redis/cache.service';
import {
  assertChapterMutable,
  assertChapterType,
  assertCourseFieldsEditable,
  assertCoursePublishable,
  assertCourseTransition,
  CoursePolicyError,
  getChangedCourseFields,
  validateCoursePrices,
} from './domain/course-state';
import type { CourseWithChapters } from './domain/course.types';
import { HtmlSanitizer } from './infrastructure/html-sanitizer';

@Injectable()
export class CoursesService {
  private readonly logger = new Logger(CoursesService.name);
  constructor(
    private readonly repository: CoursesRepository,
    private readonly sanitizer: HtmlSanitizer,
    @Optional() private readonly cache?: CacheService,
  ) {}

  async listAdmin(keyword: string | undefined, page: number, pageSize: number) {
    const result = await this.repository.listAdmin(keyword, (page - 1) * pageSize, pageSize);
    return new PageDto(
      result.items.map((course) => ({
        ...courseSummary(course),
        version: course.version,
        chaptersCount: course.chaptersCount,
        activePromotion: null,
      })),
      page,
      pageSize,
      result.total,
    );
  }

  async getAdmin(id: string) {
    return adminCourseResponse(await this.requireCourse(id));
  }

  async create(input: CourseCreateDto) {
    this.enforcePolicy(() => validateCoursePrices(input.originalPrice, input.salePrice));
    await this.validateUploadReference(input.coverFileId, 'image');
    const course = await this.repository.createCourse({
      ...input,
      summary: input.summary ?? '',
      coverFileId: input.coverFileId ?? null,
      descriptionHtml: await this.cleanOptionalRichText(input.descriptionHtml),
      status: 'draft',
      typeLocked: false,
      version: 1,
    });
    return adminCourseResponse(course);
  }

  async update(id: string, patch: CourseUpdateDto, version: number) {
    const course = await this.requireCourse(id, version);
    const fields = getChangedCourseFields(course, patch);
    const originalPrice = patch.originalPrice ?? course.originalPrice;
    const salePrice = patch.salePrice ?? course.salePrice;
    this.enforcePolicy(() => {
      assertCourseFieldsEditable(course, fields);
      validateCoursePrices(originalPrice, salePrice);
    });
    await this.validateUploadReference(patch.coverFileId, 'image');
    const updated: CourseWithChapters = {
      ...course,
      ...Object.fromEntries(fields.map((field) => [field, patch[field]])),
      descriptionHtml:
        patch.descriptionHtml === undefined
          ? course.descriptionHtml
          : await this.cleanOptionalRichText(patch.descriptionHtml),
    };
    return adminCourseResponse(await this.saveVersioned(updated, version));
  }

  async changeType(id: string, input: CourseTypeDto, version: number) {
    const course = await this.requireCourse(id, version);
    this.enforcePolicy(() => assertCourseFieldsEditable(course, ['type']));
    return adminCourseResponse(await this.saveVersioned({ ...course, type: input.type }, version));
  }

  async addChapter(id: string, input: ChapterCreateDto, version: number) {
    const course = await this.requireCourse(id, version);
    this.enforcePolicy(() => {
      assertChapterMutable(course.status);
      assertChapterType(course.type, input.type);
    });
    this.assertChapterPayload(input.type, input.mediaFileId, input.contentHtml);
    await this.validateUploadReference(input.mediaFileId, input.type);
    const updated = await this.repository.addChapter(
      id,
      {
        courseId: id,
        title: input.title.trim(),
        orderNo: course.chapters.length + 1,
        type: input.type,
        mediaFileId: input.mediaFileId ?? null,
        contentHtml: input.contentHtml ? await this.cleanRichText(input.contentHtml) : null,
        archivedAt: null,
      },
      version,
    );
    return adminCourseResponse(updated);
  }

  async updateChapter(id: string, chapterId: string, input: ChapterUpdateDto, version: number) {
    const course = await this.requireCourse(id, version);
    this.enforcePolicy(() => assertChapterMutable(course.status));
    const chapter = course.chapters.find((candidate) => candidate.id === chapterId);
    if (!chapter) throw new NotFoundException({ code: 'CHAPTER_NOT_FOUND', message: '章节不存在' });
    const mediaFileId = input.mediaFileId ?? chapter.mediaFileId ?? undefined;
    const contentHtml = input.contentHtml ?? chapter.contentHtml ?? undefined;
    this.assertChapterPayload(chapter.type, mediaFileId, contentHtml);
    await this.validateUploadReference(mediaFileId, chapter.type);
    const updated = await this.repository.updateChapter(
      id,
      chapterId,
      {
        title: input.title?.trim() ?? chapter.title,
        mediaFileId: chapter.type === 'article' ? null : (mediaFileId ?? null),
        contentHtml:
          chapter.type === 'article' && contentHtml ? await this.cleanRichText(contentHtml) : null,
      },
      version,
    );
    return adminCourseResponse(updated);
  }

  async archiveChapter(id: string, chapterId: string, version: number) {
    const course = await this.requireCourse(id, version);
    this.enforcePolicy(() => assertChapterMutable(course.status));
    if (!course.chapters.some((chapter) => chapter.id === chapterId)) {
      throw new NotFoundException({ code: 'CHAPTER_NOT_FOUND', message: '章节不存在' });
    }
    return adminCourseResponse(await this.repository.archiveChapter(id, chapterId, version));
  }

  async moveChapter(id: string, chapterId: string, input: ChapterMoveDto, version: number) {
    const course = await this.requireCourse(id, version);
    this.enforcePolicy(() => assertChapterMutable(course.status));
    if (!course.chapters.some((chapter) => chapter.id === chapterId)) {
      throw new NotFoundException({ code: 'CHAPTER_NOT_FOUND', message: '章节不存在' });
    }
    const updated = await this.repository.moveChapter(id, chapterId, input.direction, version);
    return { directory: chapterDirectory(updated.chapters), version: updated.version };
  }

  publish(id: string, version: number, actorId: string) {
    return this.transition(id, version, 'published', actorId);
  }

  offline(id: string, version: number, actorId: string) {
    return this.transition(id, version, 'downlisted', actorId);
  }

  private async transition(
    id: string,
    version: number,
    status: 'published' | 'downlisted',
    actorId: string,
  ) {
    const course = await this.requireCourse(id, version);
    const event = {
      event: 'course.status_transition',
      courseId: id,
      actorId,
      from: course.status,
      to: status,
    };
    try {
      assertCourseTransition(course.status, status);
    } catch (error) {
      if (!(error instanceof CoursePolicyError)) throw error;
      this.logger.warn({ ...event, result: 'rejected', reason: error.code });
      throw new ConflictException({ code: error.code, message: error.message });
    }
    if (status === 'published') {
      const ids = [
        course.coverFileId,
        ...course.chapters.map((chapter) => chapter.mediaFileId),
      ].filter((value): value is string => Boolean(value));
      const statuses = await this.repository.findUploadStatuses(ids);
      this.enforcePolicy(() => assertCoursePublishable(course, statuses));
      if (course.coverFileId && statuses[course.coverFileId] !== 'active') {
        throw new UnprocessableEntityException({
          code: 'COURSE_MEDIA_NOT_ACTIVE',
          message: '课程引用的媒体尚未就绪',
        });
      }
      await this.validateUploadReference(course.coverFileId, 'image');
      await Promise.all(
        course.chapters.map((chapter) =>
          this.validateUploadReference(chapter.mediaFileId, chapter.type),
        ),
      );
    }
    const updated = await this.saveVersioned({ ...course, status }, version);
    await Promise.all([this.cache?.invalidate('courses'), this.cache?.invalidate('promotions')]);
    this.logger.log({ ...event, result: 'applied', version: updated.version });
    return adminCourseResponse(updated);
  }

  private async validateUploadReference(
    id: string | null | undefined,
    kind: 'image' | CourseWithChapters['type'],
  ) {
    if (!id) return;
    await this.validateUploadReferences([id], kind);
  }

  private async validateUploadReferences(
    ids: string[],
    kind: 'image' | CourseWithChapters['type'],
  ) {
    if (!ids.length) return;
    const uploads = await this.repository.findUploadReferences(ids);
    const image = kind === 'image';
    if (
      uploads.length !== ids.length ||
      uploads.some(
        (upload) =>
          !upload.mimeType.startsWith(kind + '/') ||
          (image
            ? upload.category !== 'image' ||
              upload.visibility !== 'public' ||
              upload.status !== 'active'
            : upload.category !== 'media' ||
              upload.visibility !== 'protected' ||
              !['pending', 'active'].includes(upload.status)),
      )
    ) {
      throw new UnprocessableEntityException({
        code: 'INVALID_COURSE_FILE',
        message: '课程引用的文件不可用或类型不匹配',
      });
    }
  }

  private async cleanOptionalRichText(value: string | undefined) {
    if (!value || (!value.replace(/<[^>]+>|&nbsp;/gi, '').trim() && !/<img\b/i.test(value))) return '';
    return this.cleanRichText(value);
  }

  private async cleanRichText(value: string) {
    const html = this.sanitizer.sanitize(value);
    if (this.sanitizer.exceedsTableLimit(html)) {
      throw new UnprocessableEntityException({
        code: 'COURSE_TABLE_LIMIT',
        message: '表格最多 20 行、20 列，且不能嵌套',
      });
    }
    const images = this.sanitizer.imageIds(html);
    if (!images.length && !html.replace(/<[^>]+>|&nbsp;/gi, '').trim()) {
      throw new UnprocessableEntityException({
        code: 'EMPTY_COURSE_CONTENT',
        message: '富文本内容不能为空',
      });
    }
    await this.validateUploadReferences(images, 'image');
    return html;
  }

  private async requireCourse(id: string, version?: number) {
    const course = await this.repository.findAdminById(id);
    if (!course) throw new NotFoundException({ code: 'COURSE_NOT_FOUND', message: '课程不存在' });
    if (version !== undefined && course.version !== version) {
      throw new ConflictException({
        code: 'COURSE_VERSION_CONFLICT',
        message: '课程已被其他操作更新',
      });
    }
    return course;
  }

  private async saveVersioned(course: CourseWithChapters, version: number) {
    const saved = await this.repository.saveCourse(course, version);
    if (!saved) {
      throw new ConflictException({
        code: 'COURSE_VERSION_CONFLICT',
        message: '课程已被其他操作更新',
      });
    }
    return saved;
  }

  private assertChapterPayload(
    type: CourseWithChapters['type'],
    mediaFileId: string | undefined,
    contentHtml: string | undefined,
  ) {
    const valid =
      type === 'article'
        ? Boolean(contentHtml) && !mediaFileId
        : Boolean(mediaFileId) && !contentHtml;
    if (!valid) {
      throw new UnprocessableEntityException({
        code: 'INVALID_CHAPTER_CONTENT',
        message: type === 'article' ? '图文章节必须提供正文' : '音视频章节必须提供媒体文件',
      });
    }
  }

  private enforcePolicy(work: () => void) {
    try {
      work();
    } catch (error) {
      if (error instanceof CoursePolicyError) {
        if (error.code === 'COURSE_CHAPTERS_NOT_EDITABLE') {
          throw new ConflictException({ code: error.code, message: error.message });
        }
        throw new UnprocessableEntityException({ code: error.code, message: error.message });
      }
      throw error;
    }
  }
}
