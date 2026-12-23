import { Global, Injectable, Module, ServiceUnavailableException } from '@nestjs/common';

import { RedisModule, RedisService } from '../redis/redis.module';

export type RateLimitPolicyName = 'authentication' | 'adminWrite' | 'upload' | 'highRiskCommerce';

export interface RateLimitPolicy {
  limit: number;
  windowMs: number;
  redisFailure: 'closed' | 'local-fallback';
}

export const RATE_LIMIT_POLICIES: Record<RateLimitPolicyName, RateLimitPolicy> = {
  authentication: { limit: 10, windowMs: 60_000, redisFailure: 'closed' },
  adminWrite: { limit: 60, windowMs: 60_000, redisFailure: 'local-fallback' },
  upload: { limit: 20, windowMs: 60_000, redisFailure: 'local-fallback' },
  highRiskCommerce: { limit: 30, windowMs: 60_000, redisFailure: 'local-fallback' },
};

interface LocalCounter {
  count: number;
  resetAt: number;
}

@Injectable()
export class RateLimitService {
  private readonly localCounters = new Map<string, LocalCounter>();

  constructor(private readonly redis: RedisService) {}

  async consume(policyName: RateLimitPolicyName, subject: string): Promise<boolean> {
    const policy = RATE_LIMIT_POLICIES[policyName];
    const key = `rate-limit:${policyName}:${subject}`;
    try {
      const count = await this.redis.command(async (client) => {
        const transaction = client.multi().incr(key).pexpire(key, policy.windowMs, 'NX');
        const result = await transaction.exec();
        const increment = result?.[0]?.[1];
        if (typeof increment !== 'number') throw new Error('Invalid Redis rate-limit result');
        return increment;
      });
      return count <= policy.limit;
    } catch {
      if (policy.redisFailure === 'closed') {
        throw new ServiceUnavailableException({
          code: 'RATE_LIMIT_UNAVAILABLE',
          message: '请求暂时无法处理',
        });
      }
      return this.consumeLocally(key, policy);
    }
  }

  private consumeLocally(key: string, policy: RateLimitPolicy) {
    const now = Date.now();
    const current = this.localCounters.get(key);
    const counter =
      !current || current.resetAt <= now ? { count: 0, resetAt: now + policy.windowMs } : current;
    counter.count += 1;
    this.localCounters.set(key, counter);
    return counter.count <= policy.limit;
  }
}

@Global()
@Module({
  imports: [RedisModule],
  providers: [RateLimitService],
  exports: [RateLimitService],
})
export class RateLimitModule {}
