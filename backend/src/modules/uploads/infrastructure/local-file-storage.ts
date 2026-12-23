import { PayloadTooLargeException } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, lstatSync, realpathSync } from 'node:fs';
import { mkdir, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import type { CleanupIntent, SaveFileMetadata, SavedFile } from '../domain/upload.types';

function shanghaiDateParts(now: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return [value('year'), value('month'), value('day')];
}

export class LocalFileStorage {
  readonly uploadRoot: string;
  private readonly intentRoot: string;

  constructor(uploadRoot: string) {
    this.uploadRoot = resolve(uploadRoot);
    this.intentRoot = resolve(this.uploadRoot, '.cleanup-intents');
  }

  createRelativePath(extension: string, now = new Date()) {
    const normalizedExtension = extension.toLowerCase().replace(/^\./, '');
    if (!/^[a-z0-9]{1,16}$/.test(normalizedExtension)) throw new Error('invalid extension');
    return [...shanghaiDateParts(now), `${randomUUID()}.${normalizedExtension}`].join('/');
  }

  resolveInsideUploadRoot(relativePath: string) {
    if (
      isAbsolute(relativePath) ||
      /^[a-zA-Z]:[\\/]/.test(relativePath) ||
      relativePath.split(/[\\/]/).includes('..')
    ) {
      throw new Error('path resolves outside upload root');
    }
    const resolved = resolve(this.uploadRoot, relativePath);
    const relation = relative(this.uploadRoot, resolved);
    if (relation === '..' || relation.startsWith(`..${sep}`) || isAbsolute(relation)) {
      throw new Error('path resolves outside upload root');
    }
    return resolved;
  }

  async save(stream: Readable, metadata: SaveFileMetadata): Promise<SavedFile> {
    const relativePath = this.createRelativePath(metadata.extension, metadata.now);
    const absolutePath = this.resolveInsideUploadRoot(relativePath);
    const directory = dirname(absolutePath);
    const temporaryPath = resolve(directory, `.${randomUUID()}.tmp`);
    await this.ensureSafeDirectory(directory);
    const hash = createHash('sha256');
    let sizeBytes = 0;
    const meter = new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        sizeBytes += chunk.length;
        if (sizeBytes > metadata.maxBytes) {
          callback(
            new PayloadTooLargeException({
              code: 'UPLOAD_TOO_LARGE',
              message: '上传文件超过大小限制',
            }),
          );
          return;
        }
        hash.update(chunk);
        callback(null, chunk);
      },
    });
    try {
      await pipeline(stream, meter, createWriteStream(temporaryPath, { flags: 'wx' }));
      const cleanupIntentId = await this.recordCleanupIntent(relativePath);
      await rename(temporaryPath, absolutePath);
      return {
        relativePath,
        absolutePath,
        sizeBytes,
        sha256: hash.digest('hex'),
        cleanupIntentId,
      };
    } catch (error) {
      await rm(temporaryPath, { force: true }).catch(() => undefined);
      throw error;
    }
  }

  async delete(relativePath: string) {
    const absolutePath = this.resolveInsideUploadRoot(relativePath);
    if (!existsSync(absolutePath)) return;
    this.assertExistingPathInsideRoot(absolutePath);
    await rm(absolutePath, { force: true });
  }

  open(relativePath: string) {
    const realFile = this.resolveExistingInsideUploadRoot(relativePath);
    return { absolutePath: realFile, stream: createReadStream(realFile) };
  }

  resolveExistingInsideUploadRoot(relativePath: string) {
    const absolutePath = this.resolveInsideUploadRoot(relativePath);
    if (!existsSync(absolutePath)) throw new Error('upload file missing');
    return this.assertExistingPathInsideRoot(absolutePath);
  }

  async listFinalFiles() {
    if (!existsSync(this.uploadRoot)) return [];
    const flatten = async (directory: string): Promise<string[]> => {
      const entries = await readdir(directory, { withFileTypes: true });
      const nested = await Promise.all(
        entries.map((entry) => {
          const path = resolve(directory, entry.name);
          if (entry.name === '.cleanup-intents') return Promise.resolve([]);
          return entry.isDirectory()
            ? flatten(path)
            : Promise.resolve(entry.name.endsWith('.tmp') ? [] : [path]);
        }),
      );
      return nested.flat();
    };
    return flatten(this.uploadRoot);
  }

  async listCleanupIntents(): Promise<CleanupIntent[]> {
    if (!existsSync(this.intentRoot)) return [];
    const entries = await readdir(this.intentRoot, { withFileTypes: true });
    const intents = await Promise.all(
      entries
        .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
        .map(async (entry) => {
          const content = await import('node:fs/promises').then(({ readFile }) =>
            readFile(resolve(this.intentRoot, entry.name), 'utf8'),
          );
          return JSON.parse(content) as CleanupIntent;
        }),
    );
    return intents;
  }

  async cleanupTemporaryFilesOlderThan(cutoff: Date) {
    if (!existsSync(this.uploadRoot)) return;
    const visit = async (directory: string): Promise<void> => {
      for (const entry of await readdir(directory, { withFileTypes: true })) {
        if (entry.name === '.cleanup-intents') continue;
        const path = resolve(directory, entry.name);
        if (entry.isSymbolicLink()) continue;
        if (entry.isDirectory()) {
          await visit(path);
          continue;
        }
        if (!entry.name.endsWith('.tmp')) continue;
        const metadata = await stat(path);
        if (metadata.mtime <= cutoff) {
          this.assertExistingPathInsideRoot(path);
          await rm(path, { force: true });
        }
      }
    };
    await visit(this.uploadRoot);
  }

  async clearCleanupIntent(id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('invalid cleanup intent id');
    await rm(resolve(this.intentRoot, `${id}.json`), { force: true });
  }

  async clearCleanupIntentForPath(relativePath: string) {
    const intents = await this.listCleanupIntents();
    await Promise.all(
      intents
        .filter((intent) => intent.relativePath === relativePath)
        .map((intent) => this.clearCleanupIntent(intent.id)),
    );
  }

  async recordCleanupIntent(relativePath: string) {
    await this.ensureSafeDirectory(this.intentRoot);
    const id = randomUUID();
    const intent: CleanupIntent = { id, relativePath, createdAt: new Date().toISOString() };
    await writeFile(resolve(this.intentRoot, `${id}.json`), JSON.stringify(intent), {
      encoding: 'utf8',
      flag: 'wx',
      flush: true,
    });
    return id;
  }

  private async ensureSafeDirectory(directory: string) {
    await mkdir(this.uploadRoot, { recursive: true });
    if (lstatSync(this.uploadRoot).isSymbolicLink())
      throw new Error('path resolves outside upload root');
    const relation = relative(this.uploadRoot, directory);
    if (relation === '..' || relation.startsWith(`..${sep}`) || isAbsolute(relation)) {
      throw new Error('path resolves outside upload root');
    }
    let current = this.uploadRoot;
    for (const segment of relation.split(sep).filter(Boolean)) {
      current = resolve(current, segment);
      await mkdir(current).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== 'EEXIST') throw error;
      });
      if (lstatSync(current).isSymbolicLink()) throw new Error('path resolves outside upload root');
      this.assertExistingPathInsideRoot(current);
    }
  }

  private assertExistingPathInsideRoot(absolutePath: string) {
    const realRoot = realpathSync(this.uploadRoot);
    const realPath = realpathSync(absolutePath);
    const relation = relative(realRoot, realPath);
    if (relation === '..' || relation.startsWith(`..${sep}`) || isAbsolute(relation)) {
      throw new Error('path resolves outside upload root');
    }
    return realPath;
  }
}
