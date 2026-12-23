import { validateEnvironment } from '../../../src/core/config/env.schema';

const environment = {
  DATABASE_URL: 'postgresql://education:education@localhost:5432/online_education',
  REDIS_URL: 'redis://localhost:6379',
  JWT_SECRET: 'test-secret-with-at-least-32-characters',
  UPLOAD_ROOT: './uploadFiles-test',
};

describe('file delivery mode', () => {
  it('uses nginx for production and streams files for development', () => {
    expect(validateEnvironment({ ...environment, NODE_ENV: 'production' }).FILE_DELIVERY_MODE).toBe(
      'nginx',
    );
    expect(
      validateEnvironment({ ...environment, NODE_ENV: 'development' }).FILE_DELIVERY_MODE,
    ).toBe('stream');
  });

  it('streams files for the Vite preview even when the API runs in production mode', () => {
    expect(
      validateEnvironment({
        ...environment,
        NODE_ENV: 'production',
        FILE_DELIVERY_MODE: 'stream',
      }).FILE_DELIVERY_MODE,
    ).toBe('stream');
  });

  it('rejects unknown delivery modes', () => {
    expect(() => validateEnvironment({ ...environment, FILE_DELIVERY_MODE: 'other' })).toThrow(
      'FILE_DELIVERY_MODE must be nginx or stream',
    );
  });
});
