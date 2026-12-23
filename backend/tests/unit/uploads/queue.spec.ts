import { redisConnection } from '../../../src/modules/uploads/upload-queue.service';

describe('upload queue connection', () => {
  it('preserves Redis ACL credentials, database, and TLS', () => {
    expect(redisConnection('rediss://worker:secret@example.com:6380/2')).toMatchObject({
      host: 'example.com',
      port: 6380,
      username: 'worker',
      password: 'secret',
      db: 2,
      tls: {},
    });
  });
});
