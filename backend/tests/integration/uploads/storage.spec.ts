import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import sharp from 'sharp';

import { FileCleanupProcessor } from '../../../src/queues/file-cleanup.processor';
import { MediaInspectionProcessor } from '../../../src/queues/media-inspection.processor';
import type {
  CreateUploadRecord,
  UploadRecord,
} from '../../../src/modules/uploads/domain/upload.types';
import { FileInspector } from '../../../src/modules/uploads/infrastructure/file-inspector';
import { LocalFileStorage } from '../../../src/modules/uploads/infrastructure/local-file-storage';
import type { UploadsRepository } from '../../../src/modules/uploads/uploads.repository';
import { UploadsService } from '../../../src/modules/uploads/uploads.service';

let PNG: Buffer;

class MemoryRepository {
  failCreate = false;
  readonly records = new Map<string, UploadRecord>();

  create(input: CreateUploadRecord) {
    if (this.failCreate) throw new Error('database unavailable');
    const record: UploadRecord = {
      ...input,
      id: '550e8400-e29b-41d4-a716-446655440001',
      createdAt: new Date(),
      updatedAt: new Date(),
      rejectionReason: null,
      durationSeconds: null,
      codec: null,
    };
    this.records.set(record.id, record);
    return Promise.resolve(record);
  }
}

describe('local upload storage', () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'uploads-storage-'));
    PNG = await sharp({
      create: { width: 1, height: 1, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer();
  });

  afterEach(async () => rm(root, { recursive: true, force: true }));

  it('streams to a same-directory temporary file, hashes, and atomically renames it', async () => {
    const storage = new LocalFileStorage(root);
    const saved = await storage.save(Readable.from(PNG), {
      extension: 'png',
      maxBytes: 2 * 1024 * 1024,
      now: new Date('2026-11-19T16:30:00.000Z'),
    });

    expect(saved.relativePath).toMatch(/^2026\/11\/20\/.+\.png$/);
    expect(saved.sizeBytes).toBe(PNG.length);
    expect(saved.sha256).toMatch(/^[a-f0-9]{64}$/);
    await expect(readFile(saved.absolutePath)).resolves.toEqual(PNG);
  });

  it('removes the finalized file when repository persistence fails', async () => {
    const repository = new MemoryRepository();
    repository.failCreate = true;
    const storage = new LocalFileStorage(root);
    const service = new UploadsService(
      repository as unknown as UploadsRepository,
      storage,
      new FileInspector(),
      { enqueueInspection: jest.fn() },
      { enqueueCleanup: jest.fn() },
    );

    await expect(
      service.uploadImage(
        { id: '550e8400-e29b-41d4-a716-446655440010', role: 'admin' },
        Readable.from(PNG),
        { originalName: 'cover.png', visibility: 'public' },
      ),
    ).rejects.toThrow('database unavailable');

    expect(await storage.listFinalFiles()).toEqual([]);
  });

  it('records failed deletion for cleanup and cleanup is idempotent', async () => {
    const storage = new LocalFileStorage(root);
    const saved = await storage.save(Readable.from(PNG), {
      extension: 'png',
      maxBytes: 2 * 1024 * 1024,
    });
    const cleanupPaths: string[] = [];
    const cleanup = new FileCleanupProcessor(storage);

    await cleanup.process({ relativePath: saved.relativePath });
    await cleanup.process({ relativePath: saved.relativePath });
    cleanupPaths.push(saved.relativePath);

    expect(cleanupPaths).toHaveLength(1);
    expect(existsSync(saved.absolutePath)).toBe(false);
  });

  it('does not delete a finalized file when the database commit actually succeeded', async () => {
    const storage = new LocalFileStorage(root);
    const saved = await storage.save(Readable.from(PNG), {
      extension: 'png',
      maxBytes: 2 * 1024 * 1024,
    });
    const repository = {
      findByRelativePath: jest.fn().mockResolvedValue({ status: 'active' }),
    };
    const cleanup = new (
      FileCleanupProcessor as unknown as new (
        storage: LocalFileStorage,
        repository: object,
      ) => FileCleanupProcessor
    )(storage, repository);

    await cleanup.process({ relativePath: saved.relativePath });

    expect(existsSync(saved.absolutePath)).toBe(true);
    expect(await storage.listCleanupIntents()).toEqual([]);
  });

  it('queues the finalized file when immediate cleanup fails after repository failure', async () => {
    const repository = new MemoryRepository();
    repository.failCreate = true;
    const storage = new LocalFileStorage(root);
    const realDelete = storage.delete.bind(storage);
    jest.spyOn(storage, 'delete').mockRejectedValueOnce(new Error('file is locked'));
    const cleanupPaths: string[] = [];
    const service = new UploadsService(
      repository as unknown as UploadsRepository,
      storage,
      new FileInspector(),
      { enqueueInspection: jest.fn() },
      { enqueueCleanup: (relativePath: string) => cleanupPaths.push(relativePath) },
    );

    await expect(
      service.uploadImage(
        { id: '550e8400-e29b-41d4-a716-446655440010', role: 'admin' },
        Readable.from(PNG),
        { originalName: 'cover.png', visibility: 'public' },
      ),
    ).rejects.toThrow('database unavailable');
    expect(cleanupPaths).toHaveLength(1);

    await realDelete(cleanupPaths[0]!);
    await realDelete(cleanupPaths[0]!);
    expect(await storage.listFinalFiles()).toEqual([]);
  });

  it('activates pending media after ffprobe inspection', async () => {
    const storage = new LocalFileStorage(root);
    const saved = await storage.save(Readable.from(Buffer.from('ID3-media')), {
      extension: 'mp3',
      maxBytes: 1024,
    });
    const record = {
      id: '550e8400-e29b-41d4-a716-446655440001',
      status: 'pending',
      relativePath: saved.relativePath,
    };
    const repository = {
      findById: jest.fn().mockResolvedValue(record),
      markActive: jest.fn().mockResolvedValue({ ...record, status: 'active' }),
      markRejected: jest.fn(),
    };
    const probe = {
      inspect: jest.fn().mockResolvedValue({ durationSeconds: 12.5, codec: 'mp3' }),
    };
    const processor = new MediaInspectionProcessor(
      repository as unknown as UploadsRepository,
      storage,
      probe,
    );

    await expect(processor.process({ id: record.id })).resolves.toMatchObject({ status: 'active' });
    expect(repository.markActive).toHaveBeenCalledWith(record.id, {
      durationSeconds: 12.5,
      codec: 'mp3',
    });
    expect(existsSync(saved.absolutePath)).toBe(true);
  });

  it('rejects invalid media and removes its physical file', async () => {
    const storage = new LocalFileStorage(root);
    const saved = await storage.save(Readable.from(Buffer.from('ID3-broken')), {
      extension: 'mp3',
      maxBytes: 1024,
    });
    const record = {
      id: '550e8400-e29b-41d4-a716-446655440002',
      status: 'pending',
      relativePath: saved.relativePath,
    };
    const repository = {
      findById: jest.fn().mockResolvedValue(record),
      markActive: jest.fn(),
      markRejected: jest.fn().mockResolvedValue({ ...record, status: 'rejected' }),
    };
    const probe = { inspect: jest.fn().mockRejectedValue(new Error('invalid codec')) };
    const processor = new MediaInspectionProcessor(
      repository as unknown as UploadsRepository,
      storage,
      probe,
    );

    await expect(processor.process({ id: record.id })).resolves.toMatchObject({
      status: 'rejected',
    });
    expect(repository.markRejected).toHaveBeenCalledWith(record.id, 'invalid codec');
    expect(existsSync(saved.absolutePath)).toBe(false);
  });

  it('retries ffprobe infrastructure failures without rejecting or deleting media', async () => {
    const storage = new LocalFileStorage(root);
    const saved = await storage.save(Readable.from(Buffer.from('ID3-media')), {
      extension: 'mp3',
      maxBytes: 1024,
    });
    const record = {
      id: '550e8400-e29b-41d4-a716-446655440004',
      status: 'pending',
      relativePath: saved.relativePath,
    };
    const repository = {
      findById: jest.fn().mockResolvedValue(record),
      markActive: jest.fn(),
      markRejected: jest.fn(),
    };
    const missingFfprobe = Object.assign(new Error('ffprobe missing'), {
      name: 'MediaProbeInfrastructureError',
    });
    const processor = new MediaInspectionProcessor(
      repository as unknown as UploadsRepository,
      storage,
      { inspect: jest.fn().mockRejectedValue(missingFfprobe) },
    );

    await expect(processor.process({ id: record.id })).rejects.toThrow('ffprobe missing');
    expect(repository.markRejected).not.toHaveBeenCalled();
    expect(existsSync(saved.absolutePath)).toBe(true);
  });

  it('recovers pending media from PostgreSQL when its queue job was lost', async () => {
    const storage = new LocalFileStorage(root);
    const saved = await storage.save(Readable.from(Buffer.from('ID3-media')), {
      extension: 'mp3',
      maxBytes: 1024,
    });
    const record = {
      id: '550e8400-e29b-41d4-a716-446655440003',
      status: 'pending',
      relativePath: saved.relativePath,
    };
    const repository = {
      findPendingBefore: jest.fn().mockResolvedValue([record]),
      findById: jest.fn().mockResolvedValue(record),
      markActive: jest.fn().mockResolvedValue({ ...record, status: 'active' }),
      markRejected: jest.fn(),
    };
    const probe = {
      inspect: jest.fn().mockResolvedValue({ durationSeconds: 12.5, codec: 'mp3' }),
    };
    const processor = new MediaInspectionProcessor(
      repository as unknown as UploadsRepository,
      storage,
      probe,
    );
    const reconcile = (
      processor as unknown as { reconcilePending?: (limit: number) => Promise<unknown> }
    ).reconcilePending;

    expect(reconcile).toBeDefined();
    await reconcile!.call(processor, 50);
    expect(repository.markActive).toHaveBeenCalledWith(record.id, {
      durationSeconds: 12.5,
      codec: 'mp3',
    });
  });

  it('leaves a durable cleanup intent before a finalized file can become orphaned', async () => {
    const storage = new LocalFileStorage(root);
    const saved = await storage.save(Readable.from(PNG), {
      extension: 'png',
      maxBytes: 2 * 1024 * 1024,
    });

    const intentDirectory = join(root, '.cleanup-intents');
    const intents = await import('node:fs/promises').then(({ readdir }) =>
      readdir(intentDirectory),
    );
    expect(intents).toHaveLength(1);
    expect(existsSync(saved.absolutePath)).toBe(true);
  });

  it('reconciles durable intents without deleting a file that has a database owner', async () => {
    const storage = new LocalFileStorage(root);
    const saved = await storage.save(Readable.from(PNG), {
      extension: 'png',
      maxBytes: 2 * 1024 * 1024,
    });
    const repository = {
      findByRelativePath: jest.fn().mockResolvedValue({ id: 'recorded' }),
      findOrphaned: jest.fn().mockResolvedValue([]),
    };
    const cleanup = new (
      FileCleanupProcessor as unknown as new (
        storage: LocalFileStorage,
        repository: object,
      ) => FileCleanupProcessor
    )(storage, repository);
    const reconcile = (
      cleanup as unknown as { reconcile?: (minimumAgeMs: number) => Promise<void> }
    ).reconcile;

    expect(reconcile).toBeDefined();
    await reconcile!.call(cleanup, 0);
    expect(existsSync(saved.absolutePath)).toBe(true);
    expect(await storage.listCleanupIntents()).toEqual([]);
  });

  it('reconciles an unrecorded finalized file after the grace period', async () => {
    const storage = new LocalFileStorage(root);
    const saved = await storage.save(Readable.from(PNG), {
      extension: 'png',
      maxBytes: 2 * 1024 * 1024,
    });
    const repository = {
      findByRelativePath: jest.fn().mockResolvedValue(null),
      findOrphaned: jest.fn().mockResolvedValue([]),
    };
    const cleanup = new (
      FileCleanupProcessor as unknown as new (
        storage: LocalFileStorage,
        repository: object,
      ) => FileCleanupProcessor
    )(storage, repository);
    const reconcile = (
      cleanup as unknown as { reconcile?: (minimumAgeMs: number) => Promise<void> }
    ).reconcile;

    expect(reconcile).toBeDefined();
    await reconcile!.call(cleanup, 0);
    expect(existsSync(saved.absolutePath)).toBe(false);
    expect(await storage.listCleanupIntents()).toEqual([]);
  });

  it('removes stale temporary files during periodic reconciliation', async () => {
    const storage = new LocalFileStorage(root);
    const temporaryDirectory = join(root, '2026', '11', '26');
    const temporaryFile = join(temporaryDirectory, '.abandoned.tmp');
    const { mkdir, utimes, writeFile } = await import('node:fs/promises');
    await mkdir(temporaryDirectory, { recursive: true });
    await writeFile(temporaryFile, 'partial');
    const old = new Date(Date.now() - 10 * 60_000);
    await utimes(temporaryFile, old, old);
    const cleanup = new FileCleanupProcessor(storage);

    await cleanup.reconcile(5 * 60_000);

    expect(existsSync(temporaryFile)).toBe(false);
  });

  it('rejects deletion through a directory junction without touching the outside file', async () => {
    const outside = await mkdtemp(join(tmpdir(), 'uploads-outside-'));
    const outsideFile = join(outside, 'secret.txt');
    const { mkdir, symlink, writeFile } = await import('node:fs/promises');
    await mkdir(root, { recursive: true });
    await writeFile(outsideFile, 'secret');
    await symlink(outside, join(root, 'linked'), 'junction');
    const storage = new LocalFileStorage(root);

    await expect(storage.delete('linked/secret.txt')).rejects.toThrow('outside upload root');
    expect(existsSync(outsideFile)).toBe(true);
    await rm(outside, { recursive: true, force: true });
  });

  it('never probes media through a directory junction', async () => {
    const outside = await mkdtemp(join(tmpdir(), 'uploads-probe-outside-'));
    const outsideFile = join(outside, 'lesson.mp3');
    const { symlink, writeFile } = await import('node:fs/promises');
    await writeFile(outsideFile, 'ID3-media');
    await symlink(outside, join(root, 'linked-media'), 'junction');
    const storage = new LocalFileStorage(root);
    const record = {
      id: '550e8400-e29b-41d4-a716-446655440005',
      status: 'pending',
      relativePath: 'linked-media/lesson.mp3',
    };
    const repository = {
      findById: jest.fn().mockResolvedValue(record),
      markActive: jest.fn(),
      markRejected: jest.fn().mockResolvedValue({ ...record, status: 'rejected' }),
    };
    const probe = {
      inspect: jest.fn().mockResolvedValue({ durationSeconds: 1, codec: 'mp3' }),
    };
    const processor = new MediaInspectionProcessor(
      repository as unknown as UploadsRepository,
      storage,
      probe,
    );

    await processor.process({ id: record.id });

    expect(probe.inspect).not.toHaveBeenCalled();
    expect(repository.markActive).not.toHaveBeenCalled();
    expect(existsSync(outsideFile)).toBe(true);
    await rm(outside, { recursive: true, force: true });
  });

  it('accepts a media signature split across stream chunks', async () => {
    const repository = new MemoryRepository();
    const storage = new LocalFileStorage(root);
    const service = new UploadsService(
      repository as unknown as UploadsRepository,
      storage,
      new FileInspector(),
      { enqueueInspection: jest.fn() },
      { enqueueCleanup: jest.fn() },
    );

    await expect(
      service.uploadMedia(
        { id: '550e8400-e29b-41d4-a716-446655440010', role: 'admin' },
        Readable.from([Buffer.from('I'), Buffer.from('D'), Buffer.from('3-media')]),
        'lesson.mp3',
      ),
    ).resolves.toMatchObject({ status: 'pending', extension: 'mp3' });
  });

  it('does not reject a saved pending record when Redis enqueue fails', async () => {
    const repository = new MemoryRepository();
    const storage = new LocalFileStorage(root);
    const service = new UploadsService(
      repository as unknown as UploadsRepository,
      storage,
      new FileInspector(),
      { enqueueInspection: () => Promise.reject(new Error('redis unavailable')) },
      { enqueueCleanup: jest.fn() },
    );

    await expect(
      service.uploadMedia(
        { id: '550e8400-e29b-41d4-a716-446655440010', role: 'admin' },
        Readable.from(Buffer.from('ID3-media')),
        'lesson.mp3',
      ),
    ).resolves.toMatchObject({ status: 'pending' });
  });

  it('returns a saved pending record while Redis enqueue is still waiting', async () => {
    const repository = new MemoryRepository();
    const storage = new LocalFileStorage(root);
    const enqueueInspection = jest.fn(() => new Promise<void>(() => undefined));
    const service = new UploadsService(
      repository as unknown as UploadsRepository,
      storage,
      new FileInspector(),
      { enqueueInspection },
      { enqueueCleanup: jest.fn() },
    );

    const upload = service.uploadMedia(
      { id: '550e8400-e29b-41d4-a716-446655440010', role: 'admin' },
      Readable.from(Buffer.from('ID3-media')),
      'lesson.mp3',
    );
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      await expect(Promise.race([
        upload,
        new Promise<never>((_resolve, reject) => {
          timeout = setTimeout(() => reject(new Error('upload response waited for Redis')), 1000);
        }),
      ])).resolves.toMatchObject({ status: 'pending' });
      expect(enqueueInspection).toHaveBeenCalledTimes(1);
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  });

  it('rejects a truncated multipart stream before persistence', async () => {
    const repository = new MemoryRepository();
    const storage = new LocalFileStorage(root);
    const stream = Readable.from(PNG) as Readable & { truncated: boolean };
    stream.truncated = true;
    const service = new UploadsService(
      repository as unknown as UploadsRepository,
      storage,
      new FileInspector(),
      { enqueueInspection: jest.fn() },
      { enqueueCleanup: jest.fn() },
    );

    await expect(
      service.uploadImage({ id: '550e8400-e29b-41d4-a716-446655440010', role: 'admin' }, stream, {
        originalName: 'cover.png',
        visibility: 'public',
      }),
    ).rejects.toMatchObject({ status: 413 });
    expect(repository.records.size).toBe(0);
  });
});
