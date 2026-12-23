import request from 'supertest';
import { createDemoApp, login, realE2e, responseBody, responseId } from './harness';

realE2e('community moderation', () => {
  let fixture: Awaited<ReturnType<typeof createDemoApp>>;
  beforeAll(async () => {
    fixture = await createDemoApp();
  });
  afterAll(async () => fixture.app.close());

  it('allows guest reading while rejecting blocked content at every write point', async () => {
    await request(fixture.app.getHttpServer()).get('/api/community/posts').expect(200);
    await request(fixture.app.getHttpServer())
      .post('/api/community/posts')
      .send({ content: '普通内容' })
      .expect(401);
    const token = await login(fixture.app);
    const blocked = await request(fixture.app.getHttpServer())
      .post('/api/community/posts')
      .set('Authorization', token)
      .send({ content: '包含违规词的帖子' })
      .expect(422);
    expect(responseBody<{ hitWords: string[] }>(blocked).hitWords).toContain('违规词');
    const post = await request(fixture.app.getHttpServer())
      .post('/api/community/posts')
      .set('Authorization', token)
      .send({ content: '正常学习讨论' })
      .expect(201);
    await request(fixture.app.getHttpServer())
      .post(`/api/community/posts/${responseId(post)}/comments`)
      .set('Authorization', token)
      .send({ content: '违规词' })
      .expect(422);
  });
});
