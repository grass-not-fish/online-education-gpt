import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { RateLimitModule } from '../../core/security/rate-limit.module';
import { FileCleanupProcessor } from '../../queues/file-cleanup.processor';
import { MediaInspectionProcessor } from '../../queues/media-inspection.processor';
import { AuthModule } from '../auth/auth.module';
import { FileInspector } from './infrastructure/file-inspector';
import { LocalFileStorage } from './infrastructure/local-file-storage';
import { MediaProbe } from './infrastructure/media-probe';
import { UploadQueueService } from './upload-queue.service';
import { UploadWorkerHost } from './upload-worker.host';
import { UploadsController } from './uploads.controller';
import { UploadsRepository } from './uploads.repository';
import { UploadsService } from './uploads.service';

@Module({
  imports: [AuthModule, RateLimitModule],
  controllers: [UploadsController],
  providers: [
    UploadsRepository,
    UploadsService,
    FileInspector,
    MediaProbe,
    UploadQueueService,
    UploadWorkerHost,
    FileCleanupProcessor,
    MediaInspectionProcessor,
    {
      provide: LocalFileStorage,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new LocalFileStorage(config.getOrThrow<string>('UPLOAD_ROOT')),
    },
    { provide: 'MEDIA_INSPECTION_QUEUE', useExisting: UploadQueueService },
    { provide: 'FILE_CLEANUP_QUEUE', useExisting: UploadQueueService },
  ],
  exports: [UploadsService, UploadsRepository, MediaInspectionProcessor, FileCleanupProcessor],
})
export class UploadsModule {}
