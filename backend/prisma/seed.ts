import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { demoMediaBytes, demoSeed } from '../src/seed/demo-seed';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

async function main() {
  const reset = process.argv.includes('--reset');
  if (reset && process.env.NODE_ENV === 'production') {
    throw new Error('Demo reset is forbidden in production');
  }
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  try {
    const result = await demoSeed(prisma, { reset });
    const uploadRoot = process.env.UPLOAD_ROOT;
    if (!uploadRoot) throw new Error('UPLOAD_ROOT is required');
    await mkdir(join(uploadRoot, 'demo'), { recursive: true });
    await writeFile(join(uploadRoot, 'demo', 'lesson.wav'), demoMediaBytes);
    console.log(`Demo seed created: ${result.adminId}, ${result.userId}`);
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
