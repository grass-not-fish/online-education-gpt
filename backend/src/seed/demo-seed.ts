import type { PrismaClient } from '../generated/prisma/client';
import { createHash } from 'node:crypto';
import { PasswordService } from '../core/security/password.service';
import { demoIds } from '../../tests/fixtures/ids';

export const demoMediaBytes = Buffer.from(
  '524946462400000057415645666d74201000000001000100401f0000803e0000020010006461746100000000',
  'hex',
);

export function assertSeedAllowed(nonEmpty: boolean, reset: boolean, environment: string) {
  if (reset && environment === 'production')
    throw new Error('Demo reset is forbidden in production');
  if (nonEmpty && !reset) throw new Error('Refusing to seed a non-empty database without --reset');
}

export async function demoSeed(
  prisma: PrismaClient,
  options: { reset?: boolean; environment?: string; now?: Date } = {},
) {
  const reset = options.reset ?? false;
  const environment = options.environment ?? process.env.NODE_ENV ?? 'development';
  if (reset && environment === 'production') assertSeedAllowed(false, true, environment);
  const now = options.now ?? new Date();
  const before = new Date(now.getTime() - 60 * 60_000);
  const after = new Date(now.getTime() + 30 * 24 * 60 * 60_000);
  const passwordHash = await new PasswordService().hash('Demo1234');

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(78122026)`;
    const nonEmpty =
      (await tx.user.count()) > 0 ||
      (await tx.course.count()) > 0 ||
      (await tx.couponTemplate.count()) > 0 ||
      (await tx.exam.count()) > 0 ||
      (await tx.question.count()) > 0 ||
      (await tx.post.count()) > 0 ||
      (await tx.blockedWord.count()) > 0;
    assertSeedAllowed(nonEmpty, reset, environment);
    if (reset) {
      await tx.$executeRawUnsafe(
        'TRUNCATE TABLE users, courses, questions, exams, coupon_templates, promotions, blocked_words, posts, upload_files RESTART IDENTITY CASCADE',
      );
    }

    await tx.user.createMany({
      data: [
        {
          id: demoIds.admin,
          email: 'admin@demo.example',
          nickname: '演示管理员',
          role: 'admin',
          passwordHash,
        },
        { id: demoIds.user, email: 'student@demo.example', nickname: '演示学员', passwordHash },
        {
          id: demoIds.secondUser,
          email: 'student2@demo.example',
          nickname: '第二位学员',
          passwordHash,
        },
      ],
    });
    await tx.uploadFile.create({
      data: {
        id: demoIds.media,
        ownerId: demoIds.admin,
        category: 'media',
        relativePath: 'demo/lesson.wav',
        originalName: 'lesson.wav',
        extension: 'wav',
        mimeType: 'audio/wav',
        sizeBytes: 44n,
        sha256: createHash('sha256').update(demoMediaBytes).digest('hex'),
        durationSeconds: 0,
        codec: 'pcm_s16le',
        visibility: 'protected',
        status: 'active',
      },
    });
    const baseCourse = {
      type: 'article' as const,
      summary: '演示课程，用于完整业务流程验收',
      descriptionHtml: '<p>欢迎来到知序课堂。</p>',
      instructor: '演示讲师',
      originalPrice: 9900n,
      salePrice: 5000n,
    };
    await tx.course.createMany({
      data: [
        { ...baseCourse, id: demoIds.draftCourse, title: '草稿课程', status: 'draft' },
        { ...baseCourse, id: demoIds.publishedCourse, title: '基础入门', status: 'published' },
        { ...baseCourse, id: demoIds.downlistedCourse, title: '已下架课程', status: 'downlisted' },
        { ...baseCourse, id: demoIds.groupCourse, title: '拼团课程', status: 'published' },
        { ...baseCourse, id: demoIds.seckillCourse, title: '秒杀课程', status: 'published' },
        {
          ...baseCourse,
          id: demoIds.audioCourse,
          title: '音频课程',
          type: 'audio',
          status: 'published',
        },
      ],
    });
    await tx.chapter.createMany({
      data: [
        {
          id: demoIds.chapterOne,
          courseId: demoIds.publishedCourse,
          title: '第一课',
          orderNo: 1,
          type: 'article',
          contentHtml: '<p>第一课内容。</p>',
        },
        {
          id: demoIds.chapterTwo,
          courseId: demoIds.publishedCourse,
          title: '第二课',
          orderNo: 2,
          type: 'article',
          contentHtml: '<p>第二课内容。</p>',
        },
        {
          id: demoIds.audioChapter,
          courseId: demoIds.audioCourse,
          title: '音频第一课',
          orderNo: 1,
          type: 'audio',
          mediaFileId: demoIds.media,
        },
        {
          courseId: demoIds.groupCourse,
          title: '拼团导论',
          orderNo: 1,
          type: 'article',
          contentHtml: '<p>拼团导论。</p>',
        },
        {
          courseId: demoIds.seckillCourse,
          title: '秒杀导论',
          orderNo: 1,
          type: 'article',
          contentHtml: '<p>秒杀导论。</p>',
        },
      ],
    });
    await tx.couponTemplate.create({
      data: {
        id: demoIds.coupon,
        name: '演示抵扣券',
        amount: 1000n,
        startAt: before,
        endAt: after,
        totalQuantity: 100,
        perUserLimit: 1,
        enabled: true,
        activationVersion: 1,
        courses: { create: [{ courseId: demoIds.publishedCourse }] },
      },
    });
    await tx.promotion.create({
      data: {
        id: demoIds.groupPromotion,
        courseId: demoIds.groupCourse,
        title: '双人拼团',
        type: 'group_buy',
        price: 2500n,
        startAt: before,
        endAt: after,
        groupBuyRule: { create: { targetSize: 2 } },
        groups: { create: { id: demoIds.group, creatorId: demoIds.user, expiresAt: after } },
      },
    });
    await tx.promotion.create({
      data: {
        id: demoIds.seckillPromotion,
        courseId: demoIds.seckillCourse,
        title: '限时秒杀',
        type: 'seckill',
        price: 2000n,
        startAt: before,
        endAt: after,
        seckillRule: { create: { totalStock: 2, remainingStock: 2 } },
      },
    });
    await tx.question.create({
      data: {
        id: demoIds.question,
        type: 'single',
        stem: '课程学习需要先做什么？',
        explanation: '先阅读章节。',
        score: 10,
        options: {
          create: [
            { id: demoIds.correctOption, orderNo: 1, text: '阅读章节', isCorrect: true },
            { id: demoIds.wrongOption, orderNo: 2, text: '直接交卷', isCorrect: false },
          ],
        },
      },
    });
    await tx.exam.create({
      data: {
        id: demoIds.exam,
        title: '演示考试',
        description: '单题演示考试',
        durationMinutes: 5,
        passScore: 10,
        totalScore: 10,
        status: 'published',
        publishedAt: now,
        questions: { create: { questionId: demoIds.question, orderNo: 1 } },
        snapshots: {
          create: {
            id: demoIds.snapshot,
            sourceQuestionId: demoIds.question,
            orderNo: 1,
            type: 'single',
            stem: '课程学习需要先做什么？',
            options: [
              { id: demoIds.correctOption, text: '阅读章节' },
              { id: demoIds.wrongOption, text: '直接交卷' },
            ],
            correctOptionIds: [demoIds.correctOption],
            explanation: '先阅读章节。',
            score: 10,
          },
        },
      },
    });
    await tx.post.create({
      data: { id: demoIds.post, authorId: demoIds.user, content: '欢迎交流学习心得。' },
    });
    await tx.blockedWord.create({
      data: { id: demoIds.blockedWord, word: '违规词', normalizedWord: '违规词' },
    });
    return { userId: demoIds.user, adminId: demoIds.admin };
  });
}
