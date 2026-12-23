import { FileCleanupProcessor } from '../../../src/queues/file-cleanup.processor';

it('reconciles orphaned community images without a Redis cleanup job', async () => {
  const storage = {
    listCleanupIntents: jest.fn().mockResolvedValue([]),
    cleanupTemporaryFilesOlderThan: jest.fn(),
    delete: jest.fn(),
    clearCleanupIntentForPath: jest.fn(),
  };
  const orphan = { id: 'image-id', relativePath: '2026/12/01/image.png', status: 'orphaned' };
  const repository = {
    findOrphaned: jest.fn().mockResolvedValue([orphan]),
    findByRelativePath: jest.fn().mockResolvedValue(orphan),
    markDeleted: jest.fn(),
  };
  await new FileCleanupProcessor(storage as never, repository as never).reconcile();
  expect(storage.delete).toHaveBeenCalledWith(orphan.relativePath);
  expect(repository.markDeleted).toHaveBeenCalledWith(orphan.id);
});
