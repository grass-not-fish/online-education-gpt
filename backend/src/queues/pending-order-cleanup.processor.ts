import { Injectable, type OnApplicationShutdown, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue, Worker } from 'bullmq';

import { OrdersService } from '../modules/orders/orders.service';
import { redisConnection } from '../modules/uploads/upload-queue.service';

@Injectable()
export class PendingOrderCleanupProcessor {
  constructor(private readonly orders: OrdersService) {}

  process(job: { cursor?: string; batchSize?: number }) {
    return this.orders.expirePending(job.batchSize ?? 100, job.cursor);
  }
}

@Injectable()
export class PendingOrderCleanupHost implements OnModuleInit, OnApplicationShutdown {
  private queue: Queue | undefined;
  private worker: Worker | undefined;

  constructor(
    private readonly config: ConfigService,
    private readonly processor: PendingOrderCleanupProcessor,
  ) {}

  async onModuleInit() {
    if (process.env.WORKER_PROCESS !== '1') return;
    const connection = redisConnection(this.config.getOrThrow<string>('REDIS_URL'));
    this.queue = new Queue('pending-order-cleanup', { connection });
    this.worker = new Worker(
      'pending-order-cleanup',
      async (job) => {
        const data = job.data as { cursor?: string; batchSize?: number };
        const batchSize = data.batchSize ?? 100;
        const result = await this.processor.process({ ...data, batchSize });
        if (result.processed === batchSize && result.cursor) {
          await this.queue?.add('continue', { cursor: result.cursor, batchSize });
        }
        return result;
      },
      { connection },
    );
    await this.queue.upsertJobScheduler(
      'pending-order-expiry-scan',
      { every: 60_000 },
      { name: 'scan', data: { batchSize: 100 } },
    );
  }

  async onApplicationShutdown() {
    await Promise.all([this.worker?.close(), this.queue?.close()]);
  }
}
