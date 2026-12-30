import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Readable } from 'node:stream';

import type { CurrentUser } from '../users/domain/user.types';
import type {
  FileCleanupQueue,
  MediaInspectionQueue,
  OpenedUpload,
  UploadVisibility,
  SavedFile,
} from './domain/upload.types';
import { FileInspector } from './infrastructure/file-inspector';
import { LocalFileStorage } from './infrastructure/local-file-storage';
import { UploadsRepository } from './uploads.repository';

const IMAGE_LIMIT = 2 * 1024 * 1024;
const MEDIA_LIMIT = 1024 * 1024 * 1024;

async function readLimited(stream: Readable, limit: number) {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const rawChunk of stream) {
    const chunk = Buffer.isBuffer(rawChunk) ? rawChunk : Buffer.from(rawChunk as Uint8Array);
    total += chunk.length;
    if (total > limit) {
      throw new PayloadTooLargeException({
        code: 'UPLOAD_TOO_LARGE',
        message: '上传文件超过大小限制',
      });
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function assertNotTruncated(stream: Readable) {
  if ((stream as Readable & { truncated?: boolean }).truncated) {
    throw new PayloadTooLargeException({
      code: 'UPLOAD_TOO_LARGE',
      message: '上传文件超过大小限制',
    });
  }
}

async function replayWithPrefix(stream: Readable, prefixBytes = 16) {
  const iterator = stream[Symbol.asyncIterator]();
  const chunks: Buffer[] = [];
  let size = 0;
  while (size < prefixBytes) {
    const next = await iterator.next();
    if (next.done) break;
    const chunk = Buffer.from(next.value as Uint8Array);
    chunks.push(chunk);
    size += chunk.length;
  }
  const prefix = Buffer.concat(chunks);
  const replay = Readable.from(
    (async function* () {
      for (const chunk of chunks) yield chunk;
      for (;;) {
        const next = await iterator.next();
        if (next.done) break;
        yield next.value;
      }
    })(),
  );
  return { prefix, replay, close: () => iterator.return?.() };
}

@Injectable()
export class UploadsService {
  constructor(
    private readonly repository: UploadsRepository,
    private readonly storage: LocalFileStorage,
    private readonly inspector: FileInspector,
    @Inject('MEDIA_INSPECTION_QUEUE') private readonly mediaQueue: MediaInspectionQueue,
    @Inject('FILE_CLEANUP_QUEUE') private readonly cleanupQueue: FileCleanupQueue,
  ) {}

  async uploadImage(
    user: CurrentUser,
    stream: Readable,
    input: { originalName: string; visibility: UploadVisibility; maxDimension?: number },
  ) {
    const bytes = await readLimited(stream, IMAGE_LIMIT);
    assertNotTruncated(stream);
    const inspected = await this.inspector.inspectImage(bytes);
    if (
      input.maxDimension &&
      (inspected.width > input.maxDimension || inspected.height > input.maxDimension)
    ) {
      throw new UnprocessableEntityException({
        code: 'IMAGE_DIMENSIONS_EXCEEDED',
        message: `图片宽高不能超过 ${input.maxDimension} 像素`,
      });
    }
    const saved = await this.storage.save(Readable.from(bytes), {
      extension: inspected.extension,
      maxBytes: IMAGE_LIMIT,
    });
    return this.persistOrCleanup(saved, () =>
      this.repository.create({
        ownerId: user.id,
        category: 'image',
        relativePath: saved.relativePath,
        originalName: input.originalName,
        extension: inspected.extension,
        mimeType: inspected.mimeType,
        sizeBytes: saved.sizeBytes,
        sha256: saved.sha256,
        width: inspected.width,
        height: inspected.height,
        visibility: input.visibility,
        status: 'active',
      }),
    );
  }

  async uploadMedia(user: CurrentUser, stream: Readable, originalName: string) {
    const peeked = await replayWithPrefix(stream);
    let inspected;
    try {
      inspected = this.inspector.detect(peeked.prefix);
    } catch (error) {
      await peeked.close();
      throw error;
    }
    if (!inspected.mimeType.startsWith('audio/') && !inspected.mimeType.startsWith('video/')) {
      throw new ForbiddenException({ code: 'MEDIA_TYPE_REQUIRED', message: '仅允许音视频文件' });
    }
    const saved = await this.storage.save(peeked.replay, {
      extension: inspected.extension,
      maxBytes: MEDIA_LIMIT,
    });
    assertNotTruncated(stream);
    const record = await this.persistOrCleanup(saved, () =>
      this.repository.create({
        ownerId: user.id,
        category: 'media',
        relativePath: saved.relativePath,
        originalName,
        extension: inspected.extension,
        mimeType: inspected.mimeType,
        sizeBytes: saved.sizeBytes,
        sha256: saved.sha256,
        width: null,
        height: null,
        visibility: 'protected',
        status: 'pending',
      }),
    );
    void Promise.resolve()
      .then(() => this.mediaQueue.enqueueInspection(record.id))
      .catch(() => undefined);
    return record;
  }

  async getAdminRecord(id: string) {
    const record = await this.repository.findById(id);
    if (!record) throw new NotFoundException({ code: 'UPLOAD_NOT_FOUND', message: '文件不存在' });
    return record;
  }

  async openPublic(id: string): Promise<OpenedUpload> {
    const record = await this.getPublicRecord(id);
    const opened = this.storage.open(record.relativePath);
    return { ...opened, mimeType: record.mimeType };
  }

  async getPublicRecord(id: string) {
    const record = await this.getAdminRecord(id);
    if (record.visibility !== 'public' || record.status !== 'active') {
      throw new ForbiddenException({ code: 'FILE_ACCESS_DENIED', message: '无权读取此文件' });
    }
    return record;
  }

  async getProtectedRecord(id: string) {
    const record = await this.getAdminRecord(id);
    if (
      record.visibility !== 'protected' ||
      record.status !== 'active' ||
      record.category !== 'media'
    ) {
      throw new ForbiddenException({ code: 'FILE_ACCESS_DENIED', message: '无权读取此文件' });
    }
    return record;
  }

  async openProtected(id: string): Promise<OpenedUpload> {
    const record = await this.getProtectedRecord(id);
    const opened = this.storage.open(record.relativePath);
    return { ...opened, mimeType: record.mimeType };
  }

  private async persistOrCleanup<T>(saved: SavedFile, persist: () => Promise<T>) {
    try {
      const record = await persist();
      await this.storage.clearCleanupIntent(saved.cleanupIntentId).catch(() => undefined);
      return record;
    } catch (error) {
      try {
        await this.storage.delete(saved.relativePath);
        await this.storage.clearCleanupIntent(saved.cleanupIntentId);
      } catch {
        await Promise.resolve(this.cleanupQueue.enqueueCleanup(saved.relativePath)).catch(
          () => undefined,
        );
      }
      throw error;
    }
  }
}
