export type NodeEnvironment = 'development' | 'test' | 'production';

export interface Environment {
  NODE_ENV: NodeEnvironment;
  PORT: number;
  DATABASE_URL: string;
  REDIS_URL: string;
  JWT_SECRET: string;
  UPLOAD_ROOT: string;
  FILE_DELIVERY_MODE: 'nginx' | 'stream';
  CORS_ORIGIN?: string;
}

type RequiredEnvironmentKey = 'DATABASE_URL' | 'REDIS_URL' | 'JWT_SECRET' | 'UPLOAD_ROOT';

function requireNonEmpty(environment: Record<string, unknown>, key: RequiredEnvironmentKey) {
  const value = environment[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Missing required environment: ${key}`);
  }
  return value;
}

function requireUrl(value: string, key: 'DATABASE_URL' | 'REDIS_URL' | 'CORS_ORIGIN') {
  try {
    return new URL(value).toString();
  } catch {
    throw new Error(`Invalid URL in environment: ${key}`);
  }
}

function isNodeEnvironment(value: unknown): value is NodeEnvironment {
  return value === 'development' || value === 'test' || value === 'production';
}

export function validateEnvironment(raw: Record<string, unknown>): Environment {
  const databaseUrl = requireNonEmpty(raw, 'DATABASE_URL');
  const redisUrl = requireNonEmpty(raw, 'REDIS_URL');
  const jwtSecret = requireNonEmpty(raw, 'JWT_SECRET');
  const uploadRoot = requireNonEmpty(raw, 'UPLOAD_ROOT');
  const nodeEnvironment = raw.NODE_ENV ?? 'development';
  if (!isNodeEnvironment(nodeEnvironment)) {
    throw new Error('NODE_ENV must be development, test, or production');
  }
  const fileDeliveryMode =
    raw.FILE_DELIVERY_MODE ?? (nodeEnvironment === 'production' ? 'nginx' : 'stream');
  if (fileDeliveryMode !== 'nginx' && fileDeliveryMode !== 'stream') {
    throw new Error('FILE_DELIVERY_MODE must be nginx or stream');
  }

  const port = Number(raw.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }
  if (jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must contain at least 32 characters');
  }

  return {
    NODE_ENV: nodeEnvironment,
    PORT: port,
    DATABASE_URL: requireUrl(databaseUrl, 'DATABASE_URL'),
    REDIS_URL: requireUrl(redisUrl, 'REDIS_URL'),
    JWT_SECRET: jwtSecret,
    UPLOAD_ROOT: uploadRoot,
    FILE_DELIVERY_MODE: fileDeliveryMode,
    ...(typeof raw.CORS_ORIGIN === 'string' && raw.CORS_ORIGIN.trim() !== ''
      ? { CORS_ORIGIN: requireUrl(raw.CORS_ORIGIN, 'CORS_ORIGIN') }
      : {}),
  };
}
