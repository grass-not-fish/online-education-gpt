import { writeFile } from 'node:fs/promises';
import { format, resolveConfig } from 'prettier';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from '../src/app.module';
import { createApiDocument } from '../src/common/openapi';

async function main() {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter());
  try {
    const document = createApiDocument(app);
    await writeFile(
      'openapi.json',
      await format(JSON.stringify(document), {
        ...(await resolveConfig('openapi.json')),
        parser: 'json',
      }),
      'utf8',
    );
  } finally {
    await app.close();
  }
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
