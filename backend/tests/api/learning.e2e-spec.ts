import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';

import { configureApplication } from '../../src/main';
import { ConfigModule } from '../../src/core/config/config.module';
import { LoggingModule } from '../../src/core/logging/logging.module';
import { AccessTokenGuard } from '../../src/core/security/access-token.guard';
import { JwtService } from '../../src/core/security/jwt.service';
import { LearningController } from '../../src/modules/learning/learning.controller';
import { LearningService } from '../../src/modules/learning/learning.service';
import { UploadsService } from '../../src/modules/uploads/uploads.service';

const userId = '550e8400-e29b-41d4-a716-446655440101';
const courseId = '550e8400-e29b-41d4-a716-446655440001';
const chapterId = '550e8400-e29b-41d4-a716-446655440011';

describe('learning API', () => {
  let app: NestFastifyApplication;
  let jwt: JwtService;
  const learning = {
    chapterContent: jest.fn(),
    visit: jest.fn(),
    list: jest.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule, LoggingModule],
      controllers: [LearningController],
      providers: [
        AccessTokenGuard,
        JwtService,
        { provide: LearningService, useValue: learning },
        { provide: UploadsService, useValue: {} },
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
  beforeEach(() => jest.clearAllMocks());

  const authenticated = () => `Bearer ${jwt.signAccessToken({ id: userId, role: 'user' })}`;

  it('protects chapter bodies from guests', async () => {
    await request(app.getHttpServer())
      .get(`/api/courses/${courseId}/chapters/${chapterId}`)
      .expect(401);
    expect(learning.chapterContent).not.toHaveBeenCalled();
  });

  it('returns a purchased downlisted chapter body without exposing storage paths', async () => {
    learning.chapterContent.mockResolvedValue({
      id: chapterId,
      title: '已购下架课程章节',
      type: 'article',
      contentHtml: '<p>正文</p>',
      mediaFileId: null,
    });

    const response = await request(app.getHttpServer())
      .get(`/api/courses/${courseId}/chapters/${chapterId}`)
      .set('Authorization', authenticated())
      .expect(200);

    expect(response.body).toEqual({
      id: chapterId,
      title: '已购下架课程章节',
      type: 'article',
      contentHtml: '<p>正文</p>',
      mediaFileId: null,
    });
    expect(JSON.stringify(response.body)).not.toContain('relativePath');
    expect(learning.chapterContent).toHaveBeenCalledWith(userId, courseId, chapterId);
  });

  it('records a visit idempotently and lists current progress', async () => {
    const record = {
      id: '550e8400-e29b-41d4-a716-446655440201',
      courseId,
      visitedChapterIds: [chapterId],
      lastChapterId: chapterId,
      lastVisitedAt: '2026-11-27T02:00:00.000Z',
      completed: true,
      progress: { visited: 1, total: 1, percent: 100 },
    };
    learning.visit.mockResolvedValue(record);
    learning.list.mockResolvedValue([record]);

    await request(app.getHttpServer())
      .post(`/api/me/learning/${courseId}/chapters/${chapterId}/visit`)
      .set('Authorization', authenticated())
      .expect(201, record);
    await request(app.getHttpServer())
      .get('/api/me/learning')
      .set('Authorization', authenticated())
      .expect(200, [record]);

    expect(learning.visit).toHaveBeenCalledWith(userId, courseId, chapterId);
    expect(learning.list).toHaveBeenCalledWith(userId, 1, 20);
  });
});
