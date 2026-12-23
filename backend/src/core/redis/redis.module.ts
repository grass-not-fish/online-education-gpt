import { Global, Injectable, Logger, Module, type OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import IORedis from 'ioredis';
import { CacheService } from './cache.service';

@Injectable()
export class RedisService implements OnApplicationShutdown {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: IORedis;

  constructor(config: ConfigService) {
    this.client = new IORedis(config.getOrThrow<string>('REDIS_URL'), {
      enableReadyCheck: true,
      lazyConnect: true,
      maxRetriesPerRequest: 1,
    });
    this.client.on('error', (error: Error) => {
      this.logger.warn(
        `Redis unavailable; callers will apply their configured fallback: ${error.message}`,
      );
    });
  }

  async command<T>(operation: (client: IORedis) => Promise<T>): Promise<T> {
    if (this.client.status === 'wait') await this.client.connect();
    return operation(this.client);
  }

  async onApplicationShutdown() {
    if (this.client.status !== 'end')
      await this.client.quit().catch(() => this.client.disconnect());
  }
}

@Global()
@Module({
  providers: [RedisService, CacheService],
  exports: [RedisService, CacheService],
})
export class RedisModule {}
