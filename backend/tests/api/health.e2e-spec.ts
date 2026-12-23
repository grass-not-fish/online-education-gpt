import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';

import { AppModule } from '../../src/app.module';
import { configureApplication } from '../../src/main';
import { validateEnvironment } from '../../src/core/config/env.schema';

describe('foundation API', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    configureApplication(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns liveness without checking external services', async () => {
    await request(app.getHttpServer()).get('/health/live').expect(200, { status: 'ok' });
  });

  it('returns readiness only when PostgreSQL is reachable', async () => {
    await request(app.getHttpServer()).get('/health/ready').expect(200, { status: 'ready' });
  });

  it('maps framework errors to the public error contract', async () => {
    const response = await request(app.getHttpServer())
      .get('/route-that-does-not-exist')
      .set('X-Request-ID', 'request-123')
      .expect(404);

    expect(response.body).toEqual({
      code: 'NOT_FOUND',
      message: 'Cannot GET /route-that-does-not-exist',
      requestId: 'request-123',
    });
    expect(response.body).not.toHaveProperty('stack');
  });

  it.each(['DATABASE_URL', 'REDIS_URL', 'JWT_SECRET', 'UPLOAD_ROOT'] as const)(
    'rejects startup when %s is missing',
    (key) => {
      const environment = {
        DATABASE_URL: 'postgresql://education:education@localhost:5432/online_education',
        REDIS_URL: 'redis://localhost:6379',
        JWT_SECRET: 'test-secret-with-at-least-32-characters',
        UPLOAD_ROOT: './uploadFiles-test',
      };
      delete environment[key];

      expect(() => validateEnvironment(environment)).toThrow(
        `Missing required environment: ${key}`,
      );
    },
  );
});
