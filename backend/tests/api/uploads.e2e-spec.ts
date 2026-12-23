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

let PNG: Buffer;
const MP3 = Buffer.concat([
  Buffer.from('ID3\u0004\u0000\u0000\u0000\u0000\u0000\u0000'),
  Buffer.alloc(32),
]);

class MemoryUploadsRepository {
  readonly records = new Map<string, UploadRecord>();
  private sequence = 0;

  create(input: CreateUploadRecord) {
    this.sequence += 1;
    const now = new Date();
    const record: UploadRecord = {
      ...input,
      id: `550e8400-e29b-41d4-a716-${String(this.sequence).padStart(12, '0')}`,
      rejectionReason: null,
      durationSeconds: null,
      codec: null,
      createdAt: now,
      updatedAt: now,
    };
    this.records.set(record.id, record);
    return Promise.resolve(record);
  }

  findById(id: string) {
    return Promise.resolve(this.records.get(id) ?? null);
  }
}

class MemoryRateLimit {
  allow = true;
  consume = jest.fn(() => Promise.resolve(this.allow));
}

describe('uploads API', () => {
  let app: NestFastifyApplication;
  let root: string;
  let repository: MemoryUploadsRepository;
  let rateLimit: MemoryRateLimit;
  let jwt: JwtService;
  let storage: LocalFileStorage;

  beforeAll(async () => {
    PNG = await sharp({
      create: { width: 1, height: 1, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer();
    root = await mkdtemp(join(tmpdir(), 'uploads-api-'));
    repository = new MemoryUploadsRepository();
    rateLimit = new MemoryRateLimit();
    storage = new LocalFileStorage(root);
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule, LoggingModule],
      controllers: [UploadsController],
      providers: [
        UploadsService,
        FileInspector,
        AccessTokenGuard,
        RolesGuard,
        { provide: LocalFileStorage, useValue: storage },
        { provide: UploadsRepository, useValue: repository },
        { provide: RateLimitService, useValue: rateLimit },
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

  const token = (role: 'admin' | 'user') =>
    jwt.signAccessToken({ id: '550e8400-e29b-41d4-a716-446655440010', role });

  it('requires authentication and the admin role for upload', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/uploads/images')
      .attach('file', PNG, 'cover.png')
      .expect(HttpStatus.UNAUTHORIZED);
    await request(app.getHttpServer())
      .post('/api/admin/uploads/images')
      .set('Authorization', `Bearer ${token('user')}`)
      .attach('file', PNG, 'cover.png')
      .expect(HttpStatus.FORBIDDEN);
  });

  it('accepts a decoded image, ignores a spoofed extension, and serves public covers', async () => {
    const uploaded = await request(app.getHttpServer())
      .post('/api/admin/uploads/images')
      .set('Authorization', `Bearer ${token('admin')}`)
      .field('visibility', 'public')
      .attach('file', PNG, 'spoofed.exe')
      .expect(HttpStatus.CREATED);

    expect(uploaded.body).toMatchObject({ status: 'active', originalName: 'spoofed.exe' });
    const record = repository.records.get((uploaded.body as { id: string }).id);
    expect(record?.extension).toBe('png');
    await request(app.getHttpServer())
      .get(`/api/files/${(uploaded.body as { id: string }).id}`)
      .expect(HttpStatus.OK)
      .expect('Content-Type', 'image/png');
  });

  it('rejects invalid image bytes and files larger than 2 MiB', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/uploads/images')
      .set('Authorization', `Bearer ${token('admin')}`)
      .attach('file', Buffer.from('not an image'), 'fake.png')
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    await request(app.getHttpServer())
      .post('/api/admin/uploads/images')
      .set('Authorization', `Bearer ${token('admin')}`)
      .attach('file', Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]), 'large.png')
      .expect(HttpStatus.PAYLOAD_TOO_LARGE);
  });

  it('denies public access to protected lesson media', async () => {
    const uploaded = await request(app.getHttpServer())
      .post('/api/admin/uploads/media')
      .set('Authorization', `Bearer ${token('admin')}`)
      .attach('file', MP3, 'lesson.mp3')
      .expect(HttpStatus.CREATED);
    expect(uploaded.body).toMatchObject({ status: 'pending' });

    await request(app.getHttpServer())
      .get(`/api/files/${(uploaded.body as { id: string }).id}`)
      .expect(HttpStatus.FORBIDDEN);
  });

  it('reports rejected media through the admin status endpoint', async () => {
    const record = await repository.create({
      ownerId: '550e8400-e29b-41d4-a716-446655440010',
      category: 'media',
      relativePath: '2026/11/20/rejected.mp3',
      originalName: 'rejected.mp3',
      extension: 'mp3',
      mimeType: 'audio/mpeg',
      sizeBytes: 32,
      sha256: '0'.repeat(64),
      width: null,
      height: null,
      visibility: 'protected',
      status: 'rejected',
    });

    const response = await request(app.getHttpServer())
      .get(`/api/admin/uploads/${record.id}`)
      .set('Authorization', `Bearer ${token('admin')}`)
      .expect(HttpStatus.OK);
    expect((response.body as { status: string }).status).toBe('rejected');
  });

  it('returns 429 before storage is called', async () => {
    rateLimit.allow = false;
    const save = jest.spyOn(storage, 'save');
    await request(app.getHttpServer())
      .post('/api/admin/uploads/images')
      .set('Authorization', `Bearer ${token('admin')}`)
      .attach('file', PNG, 'cover.png')
      .expect(HttpStatus.TOO_MANY_REQUESTS);
    rateLimit.allow = true;
    expect(save).not.toHaveBeenCalled();
    save.mockRestore();
  });
});

describe('production upload delivery', () => {
  it('returns an internal Nginx redirect without opening an application stream', async () => {
    const uploads = {
      getPublicRecord: jest.fn().mockResolvedValue({
        relativePath: '2026/11/26/cover image.png',
        mimeType: 'image/png',
      }),
      openPublic: jest.fn(() => {
        throw new Error('must not open in production');
      }),
    };
    const response = { header: jest.fn() };
    const controller = new (
      UploadsController as unknown as new (
        uploads: object,
        rateLimit: object,
        config: object,
      ) => UploadsController
    )(
      uploads,
      { consume: jest.fn() },
      { get: (key: string) => (key === 'NODE_ENV' ? 'production' : undefined) },
    );

    await expect(
      controller.readPublic('550e8400-e29b-41d4-a716-446655440001', response as never),
    ).resolves.toBeUndefined();
    expect(response.header).toHaveBeenCalledWith(
      'X-Accel-Redirect',
      '/internal-uploads/2026/11/26/cover%20image.png',
    );
    expect(uploads.openPublic).not.toHaveBeenCalled();
  });
});
