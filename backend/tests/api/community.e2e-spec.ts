import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { configureApplication } from '../../src/main';
import { ConfigModule } from '../../src/core/config/config.module';
import { LoggingModule } from '../../src/core/logging/logging.module';
import { AccessTokenGuard } from '../../src/core/security/access-token.guard';
import { RolesGuard } from '../../src/core/security/roles.guard';
import { JwtService } from '../../src/core/security/jwt.service';
import { CommunityController } from '../../src/modules/community/community.controller';
import { AdminBlockedWordsController } from '../../src/modules/community/admin-blocked-words.controller';
import { CommunityService } from '../../src/modules/community/community.service';
import { BlockedWordsService } from '../../src/modules/community/blocked-words.service';

const userId = '550e8400-e29b-41d4-a716-446655440101';
const postId = '550e8400-e29b-41d4-a716-446655440102';
describe('community API', () => {
  let app: NestFastifyApplication;
  let jwt: JwtService;
  const community = {
    listPosts: jest.fn(),
    detail: jest.fn(),
    mine: jest.fn(),
    createPost: jest.fn(),
    deletePost: jest.fn(),
    createComment: jest.fn(),
    deleteComment: jest.fn(),
    createReply: jest.fn(),
    deleteReply: jest.fn(),
    like: jest.fn(),
    unlike: jest.fn(),
  };
  const blocked = { list: jest.fn(), create: jest.fn(), update: jest.fn(), remove: jest.fn() };
  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule, LoggingModule],
      controllers: [CommunityController, AdminBlockedWordsController],
      providers: [
        AccessTokenGuard,
        RolesGuard,
        JwtService,
        { provide: CommunityService, useValue: community },
        { provide: BlockedWordsService, useValue: blocked },
        {
          provide: 'AUTH_OPTIONS',
          useValue: {
            jwtSecret: 'test-secret-with-at-least-32-characters',
            accessTokenTtlSeconds: 900,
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
  const token = (role: 'user' | 'admin') => `Bearer ${jwt.signAccessToken({ id: userId, role })}`;

  it('allows guest reads and rejects guest mutations', async () => {
    community.listPosts.mockResolvedValue({ items: [], page: 1, pageSize: 20, total: 0 });
    await request(app.getHttpServer()).get('/api/community/posts').expect(200);
    await request(app.getHttpServer())
      .post('/api/community/posts')
      .send({ content: 'Hello' })
      .expect(401);
    await request(app.getHttpServer()).delete(`/api/community/posts/${postId}`).expect(401);
    await request(app.getHttpServer()).put(`/api/community/posts/${postId}/like`).expect(401);
  });

  it('routes repeatable like and unlike actions to the signed-in user', async () => {
    community.like.mockResolvedValue({ liked: true, likeCount: 1 });
    community.unlike.mockResolvedValue({ liked: false, likeCount: 0 });
    for (let i = 0; i < 2; i += 1) {
      await request(app.getHttpServer())
        .put(`/api/community/posts/${postId}/like`)
        .set('Authorization', token('user'))
        .expect(200, { liked: true, likeCount: 1 });
    }
    await request(app.getHttpServer())
      .delete(`/api/community/posts/${postId}/like`)
      .set('Authorization', token('user'))
      .expect(200, { liked: false, likeCount: 0 });
    expect(community.like).toHaveBeenCalledWith(userId, postId);
    expect(community.unlike).toHaveBeenCalledWith(userId, postId);
  });

  it('uses token identity and rejects title/category fields', async () => {
    community.createPost.mockResolvedValue({ id: postId, content: 'Hello' });
    await request(app.getHttpServer())
      .post('/api/community/posts')
      .set('Authorization', token('user'))
      .send({ content: 'Hello' })
      .expect(201);
    expect(community.createPost).toHaveBeenCalledWith(userId, { content: 'Hello' });
    await request(app.getHttpServer())
      .post('/api/community/posts')
      .set('Authorization', token('user'))
      .send({ content: 'Hello', title: 'No' })
      .expect(422);
  });

  it('restricts blocked-word administration to admins', async () => {
    blocked.list.mockResolvedValue({ items: [] });
    await request(app.getHttpServer())
      .get('/api/admin/blocked-words')
      .set('Authorization', token('user'))
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/admin/blocked-words')
      .set('Authorization', token('admin'))
      .expect(200);
  });

  it('routes comments, replies, deletion, and current-user posts with token identity', async () => {
    community.createComment.mockResolvedValue({ id: postId });
    community.createReply.mockResolvedValue({ id: postId });
    community.mine.mockResolvedValue({ items: [], page: 1, pageSize: 20, total: 0 });
    await request(app.getHttpServer())
      .get('/api/me/posts')
      .set('Authorization', token('user'))
      .expect(200);
    expect(community.mine).toHaveBeenCalledWith(userId, undefined, undefined);
    await request(app.getHttpServer())
      .post(`/api/community/posts/${postId}/comments`)
      .set('Authorization', token('user'))
      .send({ content: 'Hello' })
      .expect(201);
    expect(community.createComment).toHaveBeenCalledWith(userId, postId, { content: 'Hello' });
    await request(app.getHttpServer())
      .post(`/api/community/comments/${postId}/replies`)
      .set('Authorization', token('user'))
      .send({ content: 'Reply' })
      .expect(201);
    expect(community.createReply).toHaveBeenCalledWith(userId, postId, { content: 'Reply' });
    for (const path of [`posts/${postId}`, `comments/${postId}`, `replies/${postId}`]) {
      await request(app.getHttpServer())
        .delete(`/api/community/${path}`)
        .set('Authorization', token('user'))
        .expect(200);
    }
    expect(community.deletePost).toHaveBeenCalledWith(userId, postId);
    expect(community.deleteComment).toHaveBeenCalledWith(userId, postId);
    expect(community.deleteReply).toHaveBeenCalledWith(userId, postId);
  });

  it('routes admin blocked-word creation and versioned update', async () => {
    blocked.create.mockResolvedValue({ id: postId, word: 'Spam' });
    blocked.update.mockResolvedValue({ id: postId, word: 'Spam', enabled: false });
    await request(app.getHttpServer())
      .post('/api/admin/blocked-words')
      .set('Authorization', token('admin'))
      .send({ word: 'Spam' })
      .expect(201);
    expect(blocked.create).toHaveBeenCalledWith('Spam');
    await request(app.getHttpServer())
      .patch(`/api/admin/blocked-words/${postId}`)
      .set('Authorization', token('admin'))
      .send({ enabled: false, version: 1 })
      .expect(200);
    expect(blocked.update).toHaveBeenCalledWith(postId, { enabled: false, version: 1 });
  });
});
