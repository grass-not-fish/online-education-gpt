import request from 'supertest';
import { AttemptsService } from '../../src/modules/exams/attempts.service';
import { demoIds } from '../fixtures/ids';
import { createDemoApp, login, realE2e, responseBody, responseId } from './harness';

realE2e('saved exam answer and timeout', () => {
  let fixture: Awaited<ReturnType<typeof createDemoApp>>;
  beforeAll(async () => {
    fixture = await createDemoApp();
  });
  afterAll(async () => fixture.app.close());

  it('grades the saved answer once after deadline', async () => {
    const token = await login(fixture.app);
    const attempt = await request(fixture.app.getHttpServer())
      .post(`/api/exams/${demoIds.exam}/attempts`)
      .set('Authorization', token)
      .expect(201);
    const attemptId = responseId(attempt);
    await request(fixture.app.getHttpServer())
      .put(`/api/attempts/${attemptId}/answers/${demoIds.snapshot}`)
      .set('Authorization', token)
      .send({ selectedOptionIds: [demoIds.correctOption] })
      .expect(200);
    await fixture.prisma.examAttempt.update({
      where: { id: attemptId },
      data: { deadlineAt: new Date(Date.now() - 1000) },
    });
    const processor = fixture.app.get(AttemptsService);
    expect((await processor.submitOverdue(10)).processed).toBe(1);
    expect((await processor.submitOverdue(10)).processed).toBe(0);
    const result = await request(fixture.app.getHttpServer())
      .get(`/api/exam-attempts/${attemptId}`)
      .set('Authorization', token)
      .expect(200);
    const body = responseBody<{ status: string; score: number; submitSource: string }>(result);
    expect(body.status).toBe('auto_submitted');
    expect(body.score).toBe(10);
    expect(body.submitSource).toBe('timeout');
  });
});
