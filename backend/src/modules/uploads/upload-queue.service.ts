import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';

export function redisConnection(redisUrl: string) {
  const url = new URL(redisUrl);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    ...(url.username ? { username: decodeURIComponent(url.username) } : {}),
    ...(url.password ? { password: decodeURIComponent(url.password) } : {}),
    ...(url.pathname.length > 1 ? { db: Number(url.pathname.slice(1)) } : {}),
    ...(url.protocol === 'rediss:' ? { tls: {} } : {}),
  };
}

@Injectable()
export class UploadQueueService implements OnModuleInit, OnModuleDestroy {
  private readonly media: Queue;
  private readonly cleanup: Queue;

  constructor(config: ConfigService) {
    const connection = redisConnection(config.getOrThrow<string>('REDIS_URL'));
    this.media = new Queue('media-inspection', { connection });
    this.cleanup = new Queue('file-cleanup', { connection });
  }

  enqueueInspection(id: string) {
    return this.media.add(
      'inspect',
      { id },
      { jobId: `media-${id}`, attempts: 3, backoff: { type: 'exponential', delay: 1000 } },
    );
  }

  enqueueCleanup(relativePath: string) {
    return this.cleanup.add(
      'delete',
      { relativePath },
      {
        jobId: `cleanup-${Buffer.from(relativePath).toString('base64url')}`,
        attempts: 10,
        backoff: { type: 'exponential', delay: 1000 },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    );
  }

  onModuleInit() {
    if (process.env.WORKER_PROCESS !== '1') return;
    void Promise.all([
      this.media.upsertJobScheduler(
        'media-pending-reconcile',
        { every: 60_000 },
        { name: 'reconcile', data: {} },
      ),
      this.cleanup.upsertJobScheduler(
        'file-intent-reconcile',
        { every: 60_000 },
        { name: 'reconcile', data: {} },
      ),
    ]).catch(() => undefined);
  }

  async onModuleDestroy() {
    await Promise.all([this.media.close(), this.cleanup.close()]);
  }
}
