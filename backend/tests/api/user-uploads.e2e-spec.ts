import { HttpStatus } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import sharp from 'sharp';

import { configureApplication } from '../../src/main';
import { ConfigModule } from '../../src/core/config/config.module';
import { LoggingModule } from '../../src/core/logging/logging.module';
import { AccessTokenGuard } from '../../src/core/security/access-token.guard';
import { JwtService } from '../../src/core/security/jwt.service';
import { RateLimitService } from '../../src/core/security/rate-limit.module';
import { RolesGuard } from '../../src/core/security/roles.guard';
import type {
  CreateUploadRecord,
  UploadRecord,
} from '../../src/modules/uploads/domain/upload.types';
import { FileInspector } from '../../src/modules/uploads/infrastructure/file-inspector';
import { LocalFileStorage } from '../../src/modules/uploads/infrastructure/local-file-storage';
import { UploadsController } from '../../src/modules/uploads/uploads.controller';
import { UploadsRepository } from '../../src/modules/uploads/uploads.repository';
import { UploadsService } from '../../src/modules/uploads/uploads.service';

class MemoryUploadsRepository {
  readonly records = new Map<string, UploadRecord>();
  create(input: CreateUploadRecord): Promise<UploadRecord> {
    const record = {
      ...input,
      id: `550e8400-e29b-41d4-a716-${String(this.records.size + 1).padStart(12, '0')}`,
      durationSeconds: null,
      codec: null,
      rejectionReason: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.records.set(record.id, record);
    return Promise.resolve(record);
  }
  findById(id: string): Promise<UploadRecord | null> {
    return Promise.resolve(this.records.get(id) ?? null);
  }
}

describe('ordinary user image uploads API', () => {
  let app: NestFastifyApplication;
  let root: string;
  let repository: MemoryUploadsRepository;
  let jwt: JwtService;
  let png: Buffer;

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'user-uploads-'));
    png = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#ffffff' } })
      .png()
      .toBuffer();
    repository = new MemoryUploadsRepository();
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule, LoggingModule],
      controllers: [UploadsController],
      providers: [
        UploadsService,
        FileInspector,
        AccessTokenGuard,
        RolesGuard,
        { provide: LocalFileStorage, useValue: new LocalFileStorage(root) },
        { provide: UploadsRepository, useValue: repository },
        { provide: RateLimitService, useValue: { consume: () => Promise.resolve(true) } },
        { provide: 'MEDIA_INSPECTION_QUEUE', useValue: { enqueueInspection: jest.fn() } },
        { provide: 'FILE_CLEANUP_QUEUE', useValue: { enqueueCleanup: jest.fn() } },
        {
          provide: 'AUTH_OPTIONS',
          useValue: {
            jwtSecret: 'test-secret-with-at-least-32-characters',
            accessTokenTtlSeconds: 900,
            refreshTokenTtlSeconds: 2_592_000,
            nodeEnvironment: 'test',
          },
        },
        JwtService,
      ],
    }).compile();
    jwt = moduleRef.get(JwtService);
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    configureApplication(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });
  afterAll(async () => {
    await app.close();
    await rm(root, { recursive: true, force: true });
  });

  const token = (role: 'user' | 'admin') =>
    jwt.signAccessToken({ id: '550e8400-e29b-41d4-a716-446655440010', role });

  it('accepts an image from a learner and returns a public fileId', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/me/uploads/images')
      .set('Authorization', `Bearer ${token('user')}`)
      .field('visibility', 'protected')
      .attach('file', png, 'avatar.png')
      .expect(HttpStatus.CREATED);
    const fileId = (response.body as { fileId: string }).fileId;
    expect(fileId).toMatch(/^[0-9a-f-]{36}$/);
    expect(repository.records.get(fileId)).toMatchObject({
      category: 'image',
      visibility: 'public',
      status: 'active',
      ownerId: '550e8400-e29b-41d4-a716-446655440010',
    });
    await request(app.getHttpServer()).get(`/api/files/${fileId}`).expect(HttpStatus.OK);
    await request(app.getHttpServer())
      .get(`/api/admin/uploads/${fileId}`)
      .set('Authorization', `Bearer ${token('user')}`)
      .expect(HttpStatus.FORBIDDEN);
  });

  it('rejects guests and administrators at the learner endpoint', async () => {
    await request(app.getHttpServer())
      .post('/api/me/uploads/images')
      .attach('file', png, 'avatar.png')
      .expect(HttpStatus.UNAUTHORIZED);
    await request(app.getHttpServer())
      .post('/api/me/uploads/images')
      .set('Authorization', `Bearer ${token('admin')}`)
      .attach('file', png, 'avatar.png')
      .expect(HttpStatus.FORBIDDEN);
    await request(app.getHttpServer())
      .post('/api/admin/uploads/media')
      .set('Authorization', `Bearer ${token('user')}`)
      .attach('file', png, 'fake.mp3')
      .expect(HttpStatus.FORBIDDEN);
  });

  it('rejects oversized files, nonimages, and images outside the allowed dimensions', async () => {
    await request(app.getHttpServer())
      .post('/api/me/uploads/images')
      .set('Authorization', `Bearer ${token('user')}`)
      .attach('file', Buffer.concat([png, Buffer.alloc(2 * 1024 * 1024)]), 'large.png')
      .expect(HttpStatus.PAYLOAD_TOO_LARGE);
    await request(app.getHttpServer())
      .post('/api/me/uploads/images')
      .set('Authorization', `Bearer ${token('user')}`)
      .attach('file', Buffer.from('not an image'), 'fake.png')
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    const wide = await sharp({
      create: { width: 4097, height: 1, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer();
    await request(app.getHttpServer())
      .post('/api/me/uploads/images')
      .set('Authorization', `Bearer ${token('user')}`)
      .attach('file', wide, 'wide.png')
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
  });
});
