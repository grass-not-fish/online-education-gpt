import { Injectable } from '@nestjs/common';

import { LocalFileStorage } from '../modules/uploads/infrastructure/local-file-storage';
import {
  MediaProbe,
  MediaProbeInfrastructureError,
} from '../modules/uploads/infrastructure/media-probe';
import { UploadsRepository } from '../modules/uploads/uploads.repository';

@Injectable()
export class MediaInspectionProcessor {
  constructor(
    private readonly repository: UploadsRepository,
    private readonly storage: LocalFileStorage,
    private readonly probe: MediaProbe,
  ) {}

  async process(job: { id: string }) {
    const record = await this.repository.findById(job.id);
    if (!record || record.status !== 'pending') return record;
    try {
      const path = this.storage.resolveExistingInsideUploadRoot(record.relativePath);
      const metadata = await this.probe.inspect(path);
      return this.repository.markActive(record.id, metadata);
    } catch (error) {
      if (
        error instanceof MediaProbeInfrastructureError ||
        (error instanceof Error && error.name === 'MediaProbeInfrastructureError')
      ) {
        throw error;
      }
      const message = error instanceof Error ? error.message.slice(0, 500) : '媒体检测失败';
      const intentId = await this.storage.recordCleanupIntent(record.relativePath);
      const rejected = await this.repository.markRejected(record.id, message);
      await this.storage
        .delete(record.relativePath)
        .then(() => this.storage.clearCleanupIntent(intentId))
        .catch(() => undefined);
      return rejected;
    }
  }

  async reconcilePending(limit = 50) {
    const records = await this.repository.findPendingBefore(new Date(Date.now() - 60_000), limit);
    return Promise.all(records.map((record) => this.process({ id: record.id })));
  }
}
