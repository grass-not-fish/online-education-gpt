import { Injectable, type OnApplicationShutdown, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker } from 'bullmq';

import { FileCleanupProcessor } from '../../queues/file-cleanup.processor';
import { MediaInspectionProcessor } from '../../queues/media-inspection.processor';
import { redisConnection } from './upload-queue.service';

@Injectable()
export class UploadWorkerHost implements OnModuleInit, OnApplicationShutdown {
  private readonly workers: Worker[] = [];

  constructor(
    private readonly config: ConfigService,
    private readonly media: MediaInspectionProcessor,
    private readonly cleanup: FileCleanupProcessor,
  ) {}

  onModuleInit() {
    if (process.env.WORKER_PROCESS !== '1') return;
    const connection = redisConnection(this.config.getOrThrow<string>('REDIS_URL'));
    this.workers.push(
      new Worker(
        'media-inspection',
        (job) =>
          typeof (job.data as { id?: unknown }).id === 'string'
            ? this.media.process(job.data as { id: string })
            : this.media.reconcilePending(),
        { connection },
      ),
      new Worker(
        'file-cleanup',
        (job) =>
          typeof (job.data as { relativePath?: unknown }).relativePath === 'string'
            ? this.cleanup.process(job.data as { relativePath: string })
            : this.cleanup.reconcile(),
        { connection },
      ),
    );
  }

  async onApplicationShutdown() {
    await Promise.all(this.workers.map((worker) => worker.close()));
  }
}
