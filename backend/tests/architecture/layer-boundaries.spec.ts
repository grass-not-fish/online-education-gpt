import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

function findTypeScriptFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory()
      ? findTypeScriptFiles(path)
      : extname(entry.name) === '.ts'
        ? [path]
        : [];
  });
}

function findForbiddenImports(fileNamePattern: RegExp, forbiddenPattern: RegExp): string[] {
  const sourceRoot = join(process.cwd(), 'src');
  if (!existsSync(sourceRoot)) return [];

  return findTypeScriptFiles(sourceRoot)
    .filter((file) => fileNamePattern.test(file))
    .filter((file) => forbiddenPattern.test(readFileSync(file, 'utf8')))
    .map((file) => relative(process.cwd(), file).replaceAll('\\', '/'));
}

describe('layer boundaries', () => {
  it('forbids controllers from importing PrismaService or Prisma client', () => {
    expect(
      findForbiddenImports(/\.controller\.ts$/, /PrismaService|@prisma\/client|generated\/prisma/),
    ).toEqual([]);
  });

  it('keeps domain files independent from frameworks and infrastructure', () => {
    expect(
      findForbiddenImports(
        /[\\/]domain[\\/].*\.ts$/,
        /@nestjs|@prisma|ioredis|bullmq|generated\/prisma/,
      ),
    ).toEqual([]);
  });
});
