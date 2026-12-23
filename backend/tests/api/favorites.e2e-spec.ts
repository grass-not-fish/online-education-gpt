import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';

import { configureApplication } from '../../src/main';
import { ConfigModule } from '../../src/core/config/config.module';
import { LoggingModule } from '../../src/core/logging/logging.module';
import { AccessTokenGuard } from '../../src/core/security/access-token.guard';
import { JwtService } from '../../src/core/security/jwt.service';
import { FavoritesController } from '../../src/modules/learning/favorites.controller';
import { FavoritesService } from '../../src/modules/learning/favorites.service';

const userId = '550e8400-e29b-41d4-a716-446655440101';
const courseId = '550e8400-e29b-41d4-a716-446655440001';

interface FavoriteSummaryBody {
  id: string;
  title: string;
  salePrice: number;
  userId?: string;
  courseId?: string;
  createdAt?: string;
  chapters?: unknown[];
  descriptionHtml?: string;
}

describe('favorites API', () => {
  let app: NestFastifyApplication;
  let jwt: JwtService;
  const favorites = { add: jest.fn(), remove: jest.fn(), list: jest.fn() };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule, LoggingModule],
      controllers: [FavoritesController],
      providers: [
        AccessTokenGuard,
        JwtService,
        { provide: FavoritesService, useValue: favorites },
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

  it('makes repeated PUT and DELETE calls return the same final state', async () => {
    favorites.add.mockResolvedValue({ favorited: true });
    favorites.remove.mockResolvedValue({ favorited: false });

    for (let attempt = 0; attempt < 2; attempt += 1) {
      await request(app.getHttpServer())
        .put(`/api/me/favorites/${courseId}`)
        .set('Authorization', authenticated())
        .expect(200, { favorited: true });
    }
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await request(app.getHttpServer())
        .delete(`/api/me/favorites/${courseId}`)
        .set('Authorization', authenticated())
        .expect(200, { favorited: false });
    }
  });

  it('returns course summaries instead of favorite relationship records', async () => {
    favorites.list.mockResolvedValue([
      {
        id: courseId,
        title: '收藏课程',
        type: 'article',
        coverFileId: null,
        summary: 'summary',
        instructor: 'teacher',
        originalPrice: 2000,
        salePrice: 1000,
      },
    ]);

    const response = await request(app.getHttpServer())
      .get('/api/me/favorites')
      .set('Authorization', authenticated())
      .expect(200);

    const body = response.body as FavoriteSummaryBody[];
    expect(body).toEqual([
      expect.objectContaining({ id: courseId, title: '收藏课程', salePrice: 1000 }),
    ]);
    expect(body[0]).not.toHaveProperty('userId');
    expect(body[0]).not.toHaveProperty('courseId');
    expect(body[0]).not.toHaveProperty('createdAt');
    expect(body[0]).not.toHaveProperty('chapters');
    expect(body[0]).not.toHaveProperty('descriptionHtml');
  });
});
