import request from 'supertest';
import { demoIds } from '../fixtures/ids';
import { createDemoApp, login, realE2e, responseBody, responseId } from './harness';

realE2e('protected course media', () => {
  let fixture: Awaited<ReturnType<typeof createDemoApp>>;
  beforeAll(async () => {
    fixture = await createDemoApp();
  });
  afterAll(async () => fixture.app.close());

  it('streams only to an entitled learner and never exposes the upload directly', async () => {
    const url = `/api/courses/${demoIds.audioCourse}/chapters/${demoIds.audioChapter}/media`;
    await request(fixture.app.getHttpServer()).get(url).expect(401);
    await request(fixture.app.getHttpServer()).get(`/api/files/${demoIds.media}`).expect(403);
    const token = await login(fixture.app);
    await request(fixture.app.getHttpServer()).get(url).set('Authorization', token).expect(403);
    const quote = await request(fixture.app.getHttpServer())
      .post('/api/orders/quotes')
      .set('Authorization', token)
      .send({ courseId: demoIds.audioCourse })
      .expect(201);
    const order = await request(fixture.app.getHttpServer())
      .post('/api/orders')
      .set('Authorization', token)
      .set('Idempotency-Key', 'media-order')
      .send({ quoteId: responseId(quote) })
      .expect(201);
    await request(fixture.app.getHttpServer())
      .post(`/api/payments/${responseId(order)}/simulate`)
      .set('Authorization', token)
      .set('Idempotency-Key', 'media-pay')
      .expect(201);
    const stream = await request(fixture.app.getHttpServer())
      .get(url)
      .set('Authorization', token)
      .expect(200);
    expect(stream.headers['content-type']).toMatch(/^audio\/wav/);
    expect(responseBody<Buffer>(stream).length).toBe(44);
  });
});
