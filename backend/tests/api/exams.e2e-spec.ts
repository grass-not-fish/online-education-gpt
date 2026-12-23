import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { configureApplication } from '../../src/main';
import { ConfigModule } from '../../src/core/config/config.module';
import { LoggingModule } from '../../src/core/logging/logging.module';
import { AccessTokenGuard } from '../../src/core/security/access-token.guard';
import { RolesGuard } from '../../src/core/security/roles.guard';
import { JwtService } from '../../src/core/security/jwt.service';
import { AdminQuestionsController } from '../../src/modules/exams/admin-questions.controller';
import { AdminExamsController } from '../../src/modules/exams/admin-exams.controller';
import { ExamsController } from '../../src/modules/exams/exams.controller';
import { QuestionsService } from '../../src/modules/exams/questions.service';
import { ExamsService } from '../../src/modules/exams/exams.service';
import { AttemptsService } from '../../src/modules/exams/attempts.service';

const id = '550e8400-e29b-41d4-a716-446655440101';
describe('exam API role and answer routes', () => {
  let app: NestFastifyApplication;
  let jwt: JwtService;
  const questions = { list: jest.fn(), detail: jest.fn(), create: jest.fn(), update: jest.fn() };
  const exams = {
    listAdmin: jest.fn(),
    adminDetail: jest.fn(),
    create: jest.fn(),
    publish: jest.fn(),
    listPublic: jest.fn(),
    detail: jest.fn(),
  };
  const attempts = {
    start: jest.fn(),
    saveAnswer: jest.fn(),
    submit: jest.fn(),
    userResult: jest.fn(),
    listUser: jest.fn(),
  };
  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule, LoggingModule],
      controllers: [AdminQuestionsController, AdminExamsController, ExamsController],
      providers: [
        AccessTokenGuard,
        RolesGuard,
        JwtService,
        { provide: QuestionsService, useValue: questions },
        { provide: ExamsService, useValue: exams },
        { provide: AttemptsService, useValue: attempts },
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
  const token = (role: 'admin' | 'user') => `Bearer ${jwt.signAccessToken({ id, role })}`;
  it('rejects user writes to the admin question bank', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/questions')
      .set('Authorization', token('user'))
      .send({
        type: 'single',
        stem: 'A?',
        explanation: 'A',
        score: 5,
        options: [
          { text: 'A', isCorrect: true },
          { text: 'B', isCorrect: false },
        ],
      })
      .expect(403);
  });
  it('routes idempotent answer saves and final answer submissions to the current user', async () => {
    attempts.saveAnswer.mockResolvedValue({ selectedOptionIds: [] });
    await request(app.getHttpServer())
      .put(`/api/attempts/${id}/answers/${id}`)
      .set('Authorization', token('user'))
      .send({ selectedOptionIds: [] })
      .expect(200);
    expect(attempts.saveAnswer).toHaveBeenCalledWith(id, id, id, []);
    attempts.submit.mockResolvedValue({ status: 'submitted', score: 5 });
    await request(app.getHttpServer())
      .post(`/api/attempts/${id}/submit`)
      .set('Authorization', token('user'))
      .send({ answers: [{ questionSnapshotId: id, selectedOptionIds: [] }] })
      .expect(201);
    expect(attempts.submit).toHaveBeenCalledWith(id, id, 'manual', [
      { questionSnapshotId: id, selectedOptionIds: [] },
    ]);
  });
  it('uses the bearer identity for the published list submission flag', async () => {
    exams.listPublic.mockResolvedValue({ items: [{ id, hasSubmitted: true }] });
    await request(app.getHttpServer())
      .get('/api/exams')
      .set('Authorization', token('user'))
      .expect(200);
    expect(exams.listPublic).toHaveBeenCalledWith(id);
  });
});
