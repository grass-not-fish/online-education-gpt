import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import sharp from 'sharp';

import { FileInspector } from '../../../src/modules/uploads/infrastructure/file-inspector';
import { LocalFileStorage } from '../../../src/modules/uploads/infrastructure/local-file-storage';

const CORRUPT_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z8nAAAAAASUVORK5CYII=',
  'base64',
);

describe('upload paths and type detection', () => {
  const root = join(tmpdir(), 'upload-path-tests');
  const storage = new LocalFileStorage(root);

  it('uses the Shanghai calendar date, a UUID filename, and a server-derived extension', async () => {
    const png = await sharp({
      create: { width: 1, height: 1, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer();
    const inspected = await new FileInspector().inspectImage(png);
    const relativePath = storage.createRelativePath(
      inspected.extension,
      new Date('2026-11-19T16:30:00.000Z'),
    );

    expect(relativePath).toMatch(
      /^2026\/11\/20\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.png$/,
    );
  });

  it('rejects an image whose header parses but pixels cannot be fully decoded', async () => {
    await expect(new FileInspector().inspectImage(CORRUPT_PNG)).rejects.toMatchObject({
      response: { code: 'INVALID_IMAGE' },
    });
  });

  it.each(['../secret.txt', '..\\secret.txt', '/etc/passwd', 'C:\\Windows\\win.ini'])(
    'rejects traversal or absolute path %s',
    (candidate) => {
      expect(() => storage.resolveInsideUploadRoot(candidate)).toThrow('outside upload root');
    },
  );

  it('keeps resolved paths contained in the upload root', () => {
    const resolved = storage.resolveInsideUploadRoot(
      '2026/11/20/550e8400-e29b-41d4-a716-446655440000.png',
    );
    expect(relative(root, resolved)).toBe(
      join('2026', '11', '20', '550e8400-e29b-41d4-a716-446655440000.png'),
    );
  });

  it.each([
    ['jpeg', 'jpg', 'image/jpeg'],
    ['webp', 'webp', 'image/webp'],
  ] as const)('accepts decoded %s images', async (format, extension, mimeType) => {
    const bytes = await sharp({
      create: { width: 1, height: 1, channels: 3, background: '#ffffff' },
    })
      [format]()
      .toBuffer();

    await expect(new FileInspector().inspectImage(bytes)).resolves.toMatchObject({
      extension,
      mimeType,
      width: 1,
      height: 1,
    });
  });
});
