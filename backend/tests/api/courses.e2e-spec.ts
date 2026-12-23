import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';

import { configureApplication } from '../../src/main';
import { ConfigModule } from '../../src/core/config/config.module';
import { LoggingModule } from '../../src/core/logging/logging.module';
import { CoursesController } from '../../src/modules/courses/courses.controller';
import { CourseQueryService } from '../../src/modules/courses/course-query.service';
import { HomeController } from '../../src/modules/home/home.controller';
import { HomeService } from '../../src/modules/home/home.service';
import { CacheService } from '../../src/core/redis/cache.service';
import { CoursesRepository } from '../../src/modules/courses/courses.repository';
import {
  ENTITLEMENT_PORT,
  NO_COURSE_ENTITLEMENT,
} from '../../src/modules/courses/ports/entitlement.port';
import { JwtService } from '../../src/core/security/jwt.service';
import type { CourseWithChapters } from '../../src/modules/courses/domain/course.types';
import { HtmlSanitizer } from '../../src/modules/courses/infrastructure/html-sanitizer';

const now = new Date('2026-11-26T02:00:00.000Z');
const published: CourseWithChapters = {
  id: '550e8400-e29b-41d4-a716-446655440001',
  title: '公开课程',
  type: 'article',
  coverFileId: null,
  summary: 'summary',
  descriptionHtml:
    '<p onclick="steal()">safe</p><script>alert(1)</script><a href="javascript:bad()">bad</a>',
  instructor: 'teacher',
  originalPrice: 2000,
  salePrice: 1000,
  status: 'published',
  typeLocked: true,
  version: 3,
  createdAt: now,
  updatedAt: now,
  chapters: [
    {
      id: '550e8400-e29b-41d4-a716-446655440011',
      courseId: '550e8400-e29b-41d4-a716-446655440001',
      title: '第一章',
      orderNo: 1,
      type: 'article',
      mediaFileId: null,
      contentHtml: '<p>secret body</p>',
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    },
  ],
};
const draft: CourseWithChapters = {
  ...published,
  id: '550e8400-e29b-41d4-a716-446655440002',
  title: '草稿课程',
  status: 'draft',
};

interface PublicSummaryBody {
  id: string;
  title: string;
  descriptionHtml?: string;
  typeLocked?: boolean;
  enrollmentCount?: number;
}

interface PublicListBody {
  items: PublicSummaryBody[];
  page: number;
  pageSize: number;
  total: number;
}

interface PublicDetailBody extends PublicSummaryBody {
  descriptionHtml: string;
  chapters: Array<{ id: string; title: string; order: number }>;
}

class PublicCoursesRepository {
  listPublished(keyword: string | undefined, skip: number, take: number) {
    const matches = [published].filter((item) => !keyword || item.title.includes(keyword));
    return Promise.resolve({ items: matches.slice(skip, skip + take), total: matches.length });
  }

  findPublishedById(id: string) {
    return Promise.resolve(id === published.id ? published : null);
  }

  listFeatured(limit: number) {
    return Promise.resolve(
      Array.from({ length: 7 }, (_, index) => ({ ...published, id: String(index) })).slice(
        0,
        limit,
      ),
    );
  }
}

describe('public courses API', () => {
  let app: NestFastifyApplication;
  let jwt: JwtService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule, LoggingModule],
      controllers: [CoursesController, HomeController],
      providers: [
        CourseQueryService,
        HtmlSanitizer,
        JwtService,
        {
          provide: CacheService,
          useValue: {
            getOrLoad: (_key: string, _tag: string, _ttl: number, load: () => Promise<unknown>) =>
              load(),
          },
        },
        {
          provide: HomeService,
          useFactory: (queries: CourseQueryService) => ({ featured: () => queries.featured() }),
          inject: [CourseQueryService],
        },
        {
          provide: 'AUTH_OPTIONS',
          useValue: { jwtSecret: 'test-secret', accessTokenTtlSeconds: 900 },
        },
        { provide: CoursesRepository, useClass: PublicCoursesRepository },
        {
          provide: ENTITLEMENT_PORT,
          useValue: {
            getEntitlement: (userId: string | null) =>
              Promise.resolve(
                userId === published.id
                  ? {
                      purchased: true,
                      learningAvailable: true,
                      pendingGroup: false,
                      source: 'regular_purchase',
                    }
                  : NO_COURSE_ENTITLEMENT,
              ),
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

  it('returns only published summaries in a paged response', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/courses?page=1&pageSize=20')
      .expect(200);
    const body = response.body as PublicListBody;
    expect(body).toMatchObject({ page: 1, pageSize: 20, total: 1 });
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({ id: published.id, title: '公开课程' });
    expect(body.items[0]).not.toHaveProperty('descriptionHtml');
    expect(body.items[0]).not.toHaveProperty('typeLocked');
    expect(body.items[0]).not.toHaveProperty('enrollmentCount');
    expect(body.items.some((item) => item.id === draft.id)).toBe(false);
  });

  it('returns a sanitized published detail with directory metadata but no chapter body', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/courses/${published.id}`)
      .expect(200);
    const body = response.body as PublicDetailBody;
    expect(body.descriptionHtml).toContain('<p>safe</p>');
    expect(body.descriptionHtml).not.toMatch(/script|onclick|javascript:/i);
    expect(body.chapters).toEqual([{ id: published.chapters[0]!.id, title: '第一章', order: 1 }]);
    expect(JSON.stringify(body)).not.toContain('secret body');
    expect(body).not.toHaveProperty('typeLocked');
    expect(body).toHaveProperty('entitlement', NO_COURSE_ENTITLEMENT);
  });

  it('looks up entitlement for the authenticated viewer', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/courses/${published.id}`)
      .set('Authorization', `Bearer ${jwt.signAccessToken({ id: published.id, role: 'user' })}`)
      .expect(200);
    expect(response.body).toHaveProperty('entitlement', {
      purchased: true,
      learningAvailable: true,
      pendingGroup: false,
      source: 'regular_purchase',
    });
  });

  it('never exposes draft or downlisted courses through the public detail route', async () => {
    await request(app.getHttpServer()).get(`/api/courses/${draft.id}`).expect(404);
  });

  it('selects visibility from stored status rather than a client supplied clock', async () => {
    await request(app.getHttpServer()).get('/api/courses?now=1999-01-01T00:00:00.000Z').expect(422);
  });

  it('returns at most six published courses for the featured endpoint', async () => {
    const response = await request(app.getHttpServer()).get('/api/home/featured').expect(200);
    const body = response.body as PublicSummaryBody[];
    expect(body).toHaveLength(6);
    expect(body[0]).not.toHaveProperty('descriptionHtml');
  });
});
