import { Inject, Injectable, Logger, forwardRef } from '@nestjs/common';
import { RedisService } from './redis.module';

@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);

  constructor(@Inject(forwardRef(() => RedisService)) private readonly redis: RedisService) {}

  async getOrLoad<T>(
    key: string,
    tag: string,
    ttlSeconds: number,
    load: () => Promise<T>,
  ): Promise<T> {
    const cacheKey = `public-cache:${key}`;
    try {
      const cached = await this.redis.command((client) => client.get(cacheKey));
      if (cached !== null) return JSON.parse(cached) as T;
    } catch (error) {
      this.logger.warn(`Cache read failed: ${String(error)}`);
    }
    const value = await load();
    try {
      await this.redis.command(async (client) => {
        await client.set(cacheKey, JSON.stringify(value), 'EX', ttlSeconds);
        await client.sadd(`public-cache-tag:${tag}`, cacheKey);
        await client.expire(`public-cache-tag:${tag}`, ttlSeconds + 60);
      });
    } catch (error) {
      this.logger.warn(`Cache write failed: ${String(error)}`);
    }
    return value;
  }

  async invalidate(tag: string): Promise<void> {
    try {
      await this.redis.command(async (client) => {
        const tagKey = `public-cache-tag:${tag}`;
        const keys = await client.smembers(tagKey);
        await client.del(...keys, tagKey);
      });
    } catch (error) {
      this.logger.warn(`Cache invalidation failed: ${String(error)}`);
    }
  }
}
