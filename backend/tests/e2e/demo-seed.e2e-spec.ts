import { PasswordService } from '../../src/core/security/password.service';
import { assertSeedAllowed, demoSeed } from '../../src/seed/demo-seed';
import { demoIds } from '../fixtures/ids';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';

describe('demo seed guard and fixtures', () => {
  it('uses stable UUIDs for representative records', () => {
    for (const id of Object.values(demoIds)) {
      expect(id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    }
    expect(new Set(Object.values(demoIds)).size).toBe(Object.values(demoIds).length);
  });

  it('refuses nonempty data without reset and refuses production reset', () => {
    expect(() => assertSeedAllowed(true, false, 'development')).toThrow('non-empty');
    expect(() => assertSeedAllowed(true, true, 'production')).toThrow('production');
    expect(() => assertSeedAllowed(false, false, 'development')).not.toThrow();
  });

  it('exposes a transactional seed entry point and Argon2-compatible password service', async () => {
    expect(typeof demoSeed).toBe('function');
    const passwords = new PasswordService();
    const hash = await passwords.hash('Demo1234');
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(await passwords.verify(hash, 'Demo1234')).toBe(true);
  });
});

const databaseUrl = process.env.E2E_DATABASE_URL;
const databaseDescribe = databaseUrl ? describe : describe.skip;
databaseDescribe('demo seed against isolated PostgreSQL', () => {
  let prisma: PrismaClient;
  beforeAll(() => {
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl! }) });
  });
  afterAll(async () => prisma.$disconnect());

  it('seeds all display states and refuses a second run without reset', async () => {
    await demoSeed(prisma, { reset: true, environment: 'test' });
    expect(await prisma.course.groupBy({ by: ['status'], _count: true })).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ status: 'draft' }),
        expect.objectContaining({ status: 'published' }),
        expect.objectContaining({ status: 'downlisted' }),
      ]),
    );
    expect(await prisma.promotion.count()).toBe(2);
    expect(await prisma.examQuestionSnapshot.count()).toBe(1);
    expect(await prisma.post.count()).toBe(1);
    expect(await prisma.blockedWord.count()).toBe(1);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: demoIds.user } });
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    expect(await new PasswordService().verify(user.passwordHash, 'Demo1234')).toBe(true);
    await expect(demoSeed(prisma, { environment: 'test' })).rejects.toThrow('non-empty');
  });

  it('refuses databases containing only standalone exam or coupon data', async () => {
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE users, courses, questions, exams, coupon_templates, promotions, blocked_words, posts, upload_files RESTART IDENTITY CASCADE',
    );
    await prisma.exam.create({
      data: { title: 'existing', description: '', durationMinutes: 1, passScore: 1, totalScore: 1 },
    });
    await expect(demoSeed(prisma, { environment: 'test' })).rejects.toThrow('non-empty');
    await prisma.exam.deleteMany();
    await prisma.couponTemplate.create({
      data: {
        name: 'existing',
        amount: 1n,
        startAt: new Date(),
        endAt: new Date(Date.now() + 1000),
        totalQuantity: 1,
      },
    });
    await expect(demoSeed(prisma, { environment: 'test' })).rejects.toThrow('non-empty');
  });
});
