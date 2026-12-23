process.env.NODE_ENV ??= 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  process.env.DATABASE_URL ??
  'postgresql://education:education@localhost:5432/online_education?schema=public';
process.env.REDIS_URL ??= 'redis://localhost:6379';
process.env.JWT_SECRET ??= 'test-secret-with-at-least-32-characters';
process.env.UPLOAD_ROOT ??= './uploadFiles-test';
