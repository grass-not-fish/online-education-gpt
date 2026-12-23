import { Injectable, Optional } from '@nestjs/common';

import { LocalFileStorage } from '../modules/uploads/infrastructure/local-file-storage';
import { UploadsRepository } from '../modules/uploads/uploads.repository';

@Injectable()
export class FileCleanupProcessor {
  constructor(
    private readonly storage: LocalFileStorage,
    @Optional() private readonly repository?: UploadsRepository,
  ) {}

  async process(job: { relativePath: string }) {
    const owner = await this.repository?.findByRelativePath(job.relativePath);
    if (
      !owner ||
      owner.status === 'rejected' ||
      owner.status === 'orphaned' ||
      owner.status === 'deleted'
    ) {
      await this.storage.delete(job.relativePath);
      if (owner?.status === 'orphaned') await this.repository?.markDeleted(owner.id);
    }
    await this.storage.clearCleanupIntentForPath(job.relativePath);
  }

  async reconcile(minimumAgeMs = 5 * 60_000) {
    const cutoff = Date.now() - minimumAgeMs;
    for (const intent of await this.storage.listCleanupIntents()) {
      if (new Date(intent.createdAt).getTime() > cutoff) continue;
      const owner = await this.repository?.findByRelativePath(intent.relativePath);
      if (
        !owner ||
        owner.status === 'rejected' ||
        owner.status === 'orphaned' ||
        owner.status === 'deleted'
      ) {
        await this.storage.delete(intent.relativePath);
      }
      await this.storage.clearCleanupIntent(intent.id);
    }
    await this.storage.cleanupTemporaryFilesOlderThan(new Date(cutoff));
    for (const orphan of (await this.repository?.findOrphaned(100)) ?? []) {
      await this.process({ relativePath: orphan.relativePath });
    }
  }
}
