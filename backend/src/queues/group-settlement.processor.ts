import { Injectable, type OnApplicationShutdown, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue, Worker } from 'bullmq';

import { SettlementService } from '../modules/promotions/settlement.service';
import { redisConnection } from '../modules/uploads/upload-queue.service';
import { installGroupSettlementScheduler } from './schedulers';

@Injectable()
export class GroupSettlementProcessor {
  constructor(private readonly settlement: SettlementService) {}
  process(job: { cursor?: string; batchSize?: number }) {
    return this.settlement.settleExpiredGroups(job.batchSize ?? 100, job.cursor);
  }
}

@Injectable()
export class GroupSettlementHost implements OnModuleInit, OnApplicationShutdown {
  private queue: Queue | undefined;
  private worker: Worker | undefined;
  private reconciliationTimer: NodeJS.Timeout | undefined;

  constructor(
    private readonly config: ConfigService,
    private readonly processor: GroupSettlementProcessor,
  ) {}

  async onModuleInit() {
    if (process.env.WORKER_PROCESS !== '1') return;
    const connection = redisConnection(this.config.getOrThrow<string>('REDIS_URL'));
    this.queue = new Queue('group-settlement', { connection });
    this.worker = new Worker(
      'group-settlement',
      async (job) => {
        const data = job.data as { cursor?: string; batchSize?: number };
        const result = await this.processor.process(data);
        if (result.processed === (data.batchSize ?? 100) && result.cursor) {
          await this.queue?.add('continue', {
            cursor: result.cursor,
            batchSize: data.batchSize ?? 100,
          });
        }
        return result;
      },
      { connection },
    );
    await installGroupSettlementScheduler(this.queue);
    this.reconciliationTimer = setInterval(() => {
      if (this.queue) void installGroupSettlementScheduler(this.queue).catch(() => undefined);
    }, 60_000);
    this.reconciliationTimer.unref();
  }

  async onApplicationShutdown() {
    if (this.reconciliationTimer) clearInterval(this.reconciliationTimer);
    await Promise.all([this.worker?.close(), this.queue?.close()]);
  }
}
