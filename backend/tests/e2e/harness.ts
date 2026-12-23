import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import type { Response } from 'supertest';

import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/core/database/prisma.service';
import { RedisService } from '../../src/core/redis/redis.module';
import { configureApplication } from '../../src/main';
import { demoMediaBytes, demoSeed } from '../../src/seed/demo-seed';

export const realE2e = process.env.E2E_DATABASE_URL ? describe : describe.skip;

export function responseBody<T>(response: Response): T {
  return response.body as T;
}

export function responseId(response: Response) {
  return responseBody<{ id: string }>(response).id;
}

export async function createDemoApp() {
  if (!process.env.E2E_DATABASE_URL) throw new Error('E2E_DATABASE_URL is required');
  if (!process.env.E2E_REDIS_URL || process.env.E2E_REDIS_URL !== process.env.REDIS_URL) {
    throw new Error('E2E_REDIS_URL must identify the isolated test Redis instance');
  }
  if (!process.env.UPLOAD_ROOT) throw new Error('UPLOAD_ROOT is required');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
  configureApplication(app);
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  await app.get(RedisService).command((client) => client.flushdb());
  const prisma = app.get(PrismaService);
  await demoSeed(prisma, { reset: true, environment: 'test' });
  await mkdir(join(process.env.UPLOAD_ROOT, 'demo'), { recursive: true });
  await writeFile(join(process.env.UPLOAD_ROOT, 'demo', 'lesson.wav'), demoMediaBytes);
  return { app, prisma, http: request(app.getHttpServer()) };
}

export async function login(app: NestFastifyApplication, email = 'student@demo.example') {
  const response = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ email, password: 'Demo1234' })
    .expect(200);
  return `Bearer ${responseBody<{ accessToken: string }>(response).accessToken}`;
}
