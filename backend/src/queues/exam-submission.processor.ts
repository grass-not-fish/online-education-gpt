import { Injectable, type OnApplicationShutdown, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue, Worker } from 'bullmq';
import { AttemptsService } from '../modules/exams/attempts.service';
import { redisConnection } from '../modules/uploads/upload-queue.service';

@Injectable()
export class ExamSubmissionProcessor {
  constructor(private readonly attempts: AttemptsService) {}
  process(job: { batchSize?: number; cursor?: string }) {
    return this.attempts.submitOverdue(job.batchSize ?? 100, job.cursor);
  }
}

@Injectable()
export class ExamSubmissionHost implements OnModuleInit, OnApplicationShutdown {
  private queue: Queue | undefined;
  private worker: Worker | undefined;
  private timer: NodeJS.Timeout | undefined;
  constructor(
    private readonly config: ConfigService,
    private readonly processor: ExamSubmissionProcessor,
  ) {}
  async onModuleInit() {
    if (process.env.WORKER_PROCESS !== '1') return;
    const connection = redisConnection(this.config.getOrThrow<string>('REDIS_URL'));
    this.queue = new Queue('exam-submission', { connection });
    this.worker = new Worker(
      'exam-submission',
      async (job) => {
        const data = job.data as { batchSize?: number; cursor?: string };
        const result = await this.processor.process(data);
        if (result.processed === (data.batchSize ?? 100) && result.cursor)
          await this.queue?.add('continue', {
            batchSize: data.batchSize ?? 100,
            cursor: result.cursor,
          });
        return result;
      },
      { connection },
    );
    await this.queue.upsertJobScheduler(
      'overdue-exam-scan',
      { every: 60_000 },
      { name: 'scan', data: { batchSize: 100 } },
    );
    this.timer = setInterval(() => {
      if (this.queue)
        void this.queue
          .upsertJobScheduler(
            'overdue-exam-scan',
            { every: 60_000 },
            { name: 'scan', data: { batchSize: 100 } },
          )
          .catch(() => undefined);
    }, 60_000);
    this.timer.unref();
  }
  async onApplicationShutdown() {
    if (this.timer) clearInterval(this.timer);
    await Promise.all([this.worker?.close(), this.queue?.close()]);
  }
}
