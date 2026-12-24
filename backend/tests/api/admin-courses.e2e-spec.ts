import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';

import { configureApplication } from '../../src/main';
import { ConfigModule } from '../../src/core/config/config.module';
import { LoggingModule } from '../../src/core/logging/logging.module';
import { AccessTokenGuard } from '../../src/core/security/access-token.guard';
import { JwtService } from '../../src/core/security/jwt.service';
import { RolesGuard } from '../../src/core/security/roles.guard';
import { RateLimitService } from '../../src/core/security/rate-limit.module';
import { AdminCoursesController } from '../../src/modules/courses/admin-courses.controller';
import { CoursesService } from '../../src/modules/courses/courses.service';
import { CoursesRepository } from '../../src/modules/courses/courses.repository';
import { HtmlSanitizer } from '../../src/modules/courses/infrastructure/html-sanitizer';
import type {
  ChapterRecord,
  CourseRecord,
  CourseWithChapters,
} from '../../src/modules/courses/domain/course.types';

interface AdminCourseBody {
  id: string;
  descriptionHtml: string;
  status: string;
  typeLocked: boolean;
  version: number;
  chapters: Array<{ id: string; order: number }>;
}

interface ErrorBody {
  code: string;
}

class MemoryCoursesRepository {
  readonly courses = new Map<string, CourseWithChapters>();
  readonly uploads = new Map<string, 'pending' | 'active' | 'rejected'>();
  private courseSequence = 0;
  private chapterSequence = 0;

  listAdmin() {
    const items = [...this.courses.values()].map((course) => ({
      ...course,
      chaptersCount: course.chapters.length,
    }));
    return Promise.resolve({ items, total: items.length });
  }

  findAdminById(id: string) {
    return Promise.resolve(this.courses.get(id) ?? null);
  }

  createCourse(input: Omit<CourseRecord, 'id' | 'createdAt' | 'updatedAt'>) {
    this.courseSequence += 1;
    const createdAt = new Date('2026-11-26T02:00:00.000Z');
    const record: CourseWithChapters = {
      ...input,
      id: `550e8400-e29b-41d4-a716-${String(this.courseSequence).padStart(12, '0')}`,
      createdAt,
      updatedAt: createdAt,
      chapters: [],
    };
    this.courses.set(record.id, record);
    return Promise.resolve(record);
  }

  saveCourse(course: CourseWithChapters, expectedVersion: number) {
    const current = this.courses.get(course.id);
    if (!current || current.version !== expectedVersion) return Promise.resolve(null);
    const saved = { ...course, version: expectedVersion + 1, updatedAt: new Date() };
    this.courses.set(saved.id, saved);
    return Promise.resolve(saved);
  }

  addChapter(courseId: string, chapter: Omit<ChapterRecord, 'id' | 'createdAt' | 'updatedAt'>) {
    const course = this.courses.get(courseId)!;
    this.chapterSequence += 1;
    const createdAt = new Date();
    const saved: ChapterRecord = {
      ...chapter,
      id: `550e8400-e29b-41d4-a716-${String(100 + this.chapterSequence).padStart(12, '0')}`,
      createdAt,
      updatedAt: createdAt,
    };
    const updated = {
      ...course,
      typeLocked: true,
      version: course.version + 1,
      chapters: [...course.chapters, saved],
    };
    this.courses.set(courseId, updated);
    return Promise.resolve(updated);
  }

  archiveChapter(courseId: string, chapterId: string) {
    const course = this.courses.get(courseId)!;
    const chapters = course.chapters
      .filter((chapter) => chapter.id !== chapterId)
      .map((chapter, index) => ({ ...chapter, orderNo: index + 1 }));
    const updated = { ...course, version: course.version + 1, chapters };
    this.courses.set(courseId, updated);
    return Promise.resolve(updated);
  }

  moveChapter(courseId: string, chapterId: string, direction: 'up' | 'down') {
    const course = this.courses.get(courseId)!;
    const chapters = [...course.chapters].sort((a, b) => a.orderNo - b.orderNo);
    const from = chapters.findIndex((chapter) => chapter.id === chapterId);
    const to = direction === 'up' ? from - 1 : from + 1;
    if (from >= 0 && to >= 0 && to < chapters.length) {
      [chapters[from], chapters[to]] = [chapters[to]!, chapters[from]!];
    }
    const updated = {
      ...course,
      version: course.version + 1,
      chapters: chapters.map((chapter, index) => ({ ...chapter, orderNo: index + 1 })),
    };
    this.courses.set(courseId, updated);
    return Promise.resolve(updated);
  }

  findUploadStatuses(ids: string[]) {
    return Promise.resolve(
      Object.fromEntries(ids.map((id) => [id, this.uploads.get(id) ?? 'rejected'])),
    );
  }

  findUploadReferences(ids: string[]) {
    return Promise.resolve(
      ids.flatMap((id) => {
        const status = this.uploads.get(id);
        return status
          ? [{ id, status, category: 'media', visibility: 'protected', mimeType: 'video/mp4' }]
          : [];
      }),
    );
  }
}

describe('admin courses API', () => {
  let app: NestFastifyApplication;
  let jwt: JwtService;
  let repository: MemoryCoursesRepository;

  beforeAll(async () => {
    repository = new MemoryCoursesRepository();
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule, LoggingModule],
      controllers: [AdminCoursesController],
      providers: [
        CoursesService,
        HtmlSanitizer,
        AccessTokenGuard,
        RolesGuard,
        { provide: RateLimitService, useValue: { consume: () => Promise.resolve(true) } },
        JwtService,
        { provide: CoursesRepository, useValue: repository },
        {
          provide: 'AUTH_OPTIONS',
          useValue: {
            jwtSecret: 'test-secret-with-at-least-32-characters',
            accessTokenTtlSeconds: 900,
            refreshTokenTtlSeconds: 2_592_000,
            nodeEnvironment: 'test',
          },
        },
      ],
    }).compile();
    jwt = moduleRef.get(JwtService);
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    configureApplication(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => app.close());

  const token = (role: 'admin' | 'user') =>
    jwt.signAccessToken({ id: '550e8400-e29b-41d4-a716-446655440010', role });

  it('protects every management endpoint with authentication and the admin role', async () => {
    await request(app.getHttpServer()).get('/api/admin/courses').expect(401);
    await request(app.getHttpServer())
      .get('/api/admin/courses')
      .set('Authorization', `Bearer ${token('user')}`)
      .expect(403);
  });

  it('creates a sanitized draft and rejects client supplied state', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/admin/courses')
      .set('Authorization', `Bearer ${token('admin')}`)
      .send({
        title: '课程一',
        type: 'article',
        coverFileId: null,
        summary: '摘要',
        descriptionHtml: '<p onclick="bad()">介绍</p><script>bad()</script>',
        instructor: '讲师',
        originalPrice: 2000,
        salePrice: 1000,
        status: 'published',
      })
      .expect(422);
    expect((response.body as ErrorBody).code).toBe('VALIDATION_FAILED');

    const created = await request(app.getHttpServer())
      .post('/api/admin/courses')
      .set('Authorization', `Bearer ${token('admin')}`)
      .send({
        title: '课程一',
        type: 'article',
        coverFileId: null,
        summary: '摘要',
        descriptionHtml: '<p onclick="bad()">介绍</p><script>bad()</script>',
        instructor: '讲师',
        originalPrice: 2000,
        salePrice: 1000,
      })
      .expect(201);
    const createdBody = created.body as AdminCourseBody;
    expect(createdBody).toMatchObject({ status: 'draft', typeLocked: false, version: 1 });
    expect(createdBody.descriptionHtml).toBe('<p>介绍</p>');
    const list = await request(app.getHttpServer())
      .get('/api/admin/courses')
      .set('Authorization', `Bearer ${token('admin')}`)
      .expect(200);
    const page = list.body as { items: unknown[]; total: number };
    expect(page.total).toBeGreaterThan(0);
    expect(page.items[0]).toMatchObject({ chaptersCount: 0, activePromotion: null, version: 1 });
    expect(page.items[0]).not.toHaveProperty('chapters');
    await request(app.getHttpServer())
      .patch(`/api/admin/courses/${createdBody.id}`)
      .set('Authorization', `Bearer ${token('admin')}`)
      .send({ title: '新标题' })
      .expect(428);
    await request(app.getHttpServer())
      .patch(`/api/admin/courses/${createdBody.id}`)
      .set('Authorization', `Bearer ${token('admin')}`)
      .set('If-Match', '"1"')
      .send({ descriptionHtml: null })
      .expect(422);
    const updated = await request(app.getHttpServer())
      .patch(`/api/admin/courses/${createdBody.id}`)
      .set('Authorization', `Bearer ${token('admin')}`)
      .set('If-Match', '"1"')
      .send({ instructor: '新讲师' })
      .expect(200);
    expect(updated.body).toMatchObject({ title: '课程一', instructor: '新讲师', version: 2 });
    await request(app.getHttpServer())
      .post(`/api/admin/courses/${createdBody.id}/offline`)
      .set('Authorization', `Bearer ${token('admin')}`)
      .set('If-Match', '"2"')
      .expect(409);
  });

  it('accepts omitted course introduction and details and allows clearing them', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/admin/courses')
      .set('Authorization', `Bearer ${token('admin')}`)
      .send({ title: '可选内容课程', type: 'video', instructor: '讲师', originalPrice: 1000, salePrice: 500 })
      .expect(201);
    expect(created.body).toMatchObject({ summary: '', descriptionHtml: '' });

    const cleared = await request(app.getHttpServer())
      .patch(`/api/admin/courses/${(created.body as AdminCourseBody).id}`)
      .set('Authorization', `Bearer ${token('admin')}`)
      .set('If-Match', '"1"')
      .send({ summary: '  ', descriptionHtml: '<p><br></p>' })
      .expect(200);
    expect(cleared.body).toMatchObject({ summary: '', descriptionHtml: '' });
  });

  it('locks course type on the first chapter and keeps chapter order continuous after moves', async () => {
    const course = [...repository.courses.values()][0]!;
    const first = await request(app.getHttpServer())
      .post(`/api/admin/courses/${course.id}/chapters`)
      .set('Authorization', `Bearer ${token('admin')}`)
      .set('If-Match', String(course.version))
      .send({ type: 'article', title: '第一章', contentHtml: '<p>正文</p>' })
      .expect(201);
    expect((first.body as AdminCourseBody).typeLocked).toBe(true);

    const second = await request(app.getHttpServer())
      .post(`/api/admin/courses/${course.id}/chapters`)
      .set('Authorization', `Bearer ${token('admin')}`)
      .set('If-Match', String((first.body as AdminCourseBody).version))
      .send({ type: 'article', title: '第二章', contentHtml: '<p>正文二</p>' })
      .expect(201);
    const secondId = (second.body as AdminCourseBody).chapters[1]!.id;
    const moved = await request(app.getHttpServer())
      .post(`/api/admin/courses/${course.id}/chapters/${secondId}/moves`)
      .set('Authorization', `Bearer ${token('admin')}`)
      .set('If-Match', String((second.body as AdminCourseBody).version))
      .send({ direction: 'up' })
      .expect(201);
    const movedBody = moved.body as Array<{ order: number }>;
    expect(movedBody.map((chapter) => chapter.order)).toEqual([1, 2]);

    await request(app.getHttpServer())
      .post(`/api/admin/courses/${course.id}/type`)
      .set('Authorization', `Bearer ${token('admin')}`)
      .set('If-Match', String(repository.courses.get(course.id)!.version))
      .send({ type: 'video' })
      .expect(422);
  });

  it('rejects publication while referenced media is pending and uses optimistic versions', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/admin/courses')
      .set('Authorization', `Bearer ${token('admin')}`)
      .send({
        title: '视频课',
        type: 'video',
        coverFileId: null,
        summary: '摘要',
        descriptionHtml: '<p>介绍</p>',
        instructor: '讲师',
        originalPrice: 2000,
        salePrice: 1000,
      })
      .expect(201);
    const createdBody = created.body as AdminCourseBody;
    const mediaId = '550e8400-e29b-41d4-a716-446655440099';
    await request(app.getHttpServer())
      .post(`/api/admin/courses/${createdBody.id}/chapters`)
      .set('Authorization', `Bearer ${token('admin')}`)
      .set('If-Match', String(createdBody.version))
      .send({ type: 'video', title: '第一章', mediaFileId: mediaId })
      .expect(422);
    repository.uploads.set(mediaId, 'pending');
    const withChapter = await request(app.getHttpServer())
      .post(`/api/admin/courses/${createdBody.id}/chapters`)
      .set('Authorization', `Bearer ${token('admin')}`)
      .set('If-Match', String(createdBody.version))
      .send({ type: 'video', title: '第一章', mediaFileId: mediaId })
      .expect(201);
    const withChapterBody = withChapter.body as AdminCourseBody;
    await request(app.getHttpServer())
      .post(`/api/admin/courses/${createdBody.id}/publish`)
      .set('Authorization', `Bearer ${token('admin')}`)
      .set('If-Match', String(withChapterBody.version))
      .expect(422);

    repository.uploads.set(mediaId, 'active');
    const published = await request(app.getHttpServer())
      .post(`/api/admin/courses/${createdBody.id}/publish`)
      .set('Authorization', `Bearer ${token('admin')}`)
      .set('If-Match', String(withChapterBody.version))
      .expect(201);
    const publishedBody = published.body as AdminCourseBody;
    expect(publishedBody.status).toBe('published');
    await request(app.getHttpServer())
      .post(`/api/admin/courses/${createdBody.id}/chapters`)
      .set('Authorization', `Bearer ${token('admin')}`)
      .set('If-Match', String(publishedBody.version))
      .send({ type: 'video', title: '下一章', mediaFileId: mediaId })
      .expect(409);

    await request(app.getHttpServer())
      .patch(`/api/admin/courses/${createdBody.id}`)
      .set('Authorization', `Bearer ${token('admin')}`)
      .set('If-Match', String(publishedBody.version))
      .send({ instructor: '新讲师' })
      .expect(422);
    await request(app.getHttpServer())
      .post(`/api/admin/courses/${createdBody.id}/offline`)
      .set('Authorization', `Bearer ${token('admin')}`)
      .set('If-Match', String(publishedBody.version - 1))
      .expect(409);
  });
});
