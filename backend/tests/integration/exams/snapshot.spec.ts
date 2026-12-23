import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../src/core/database/prisma.service';
import { ExamsRepository } from '../../../src/modules/exams/exams.repository';
import { QuestionsService } from '../../../src/modules/exams/questions.service';
import { ExamsService } from '../../../src/modules/exams/exams.service';
import { AttemptsService } from '../../../src/modules/exams/attempts.service';
import { GradingService } from '../../../src/modules/exams/grading.service';

describe('published exam snapshot and saved answers', () => {
  let prisma: PrismaService;
  let questions: QuestionsService;
  let exams: ExamsService;
  let attempts: AttemptsService;
  let userId: string;

  beforeAll(async () => {
    prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
    await prisma.$connect();
    const repository = new ExamsRepository(prisma);
    questions = new QuestionsService(repository);
    exams = new ExamsService(repository);
    attempts = new AttemptsService(repository, new GradingService(), () => new Date());
    userId = (
      await prisma.user.create({
        data: { email: `exam-${Date.now()}@test.local`, nickname: 'Exam', passwordHash: 'hash' },
      })
    ).id;
  });
  afterAll(async () => prisma.$disconnect());

  it('freezes the question and overwrites saved answers before the deadline', async () => {
    const question = await questions.create({
      type: 'single',
      stem: 'Original?',
      explanation: 'Original reason',
      score: 5,
      enabled: true,
      options: [
        { text: 'yes', isCorrect: true },
        { text: 'no', isCorrect: false },
      ],
    });
    const exam = await exams.create({
      title: 'Snapshot',
      description: '',
      durationMinutes: 30,
      passScore: 5,
      questionIds: [question.id],
    });
    await exams.update(exam.id, {
      title: 'Snapshot',
      description: '',
      durationMinutes: 30,
      passScore: 5,
      questionIds: [question.id],
    });
    await exams.publish(exam.id);
    await expect(
      exams.update(exam.id, {
        title: 'Changed title',
        description: '',
        durationMinutes: 30,
        passScore: 5,
        questionIds: [question.id],
      }),
    ).rejects.toThrow();
    await questions.update(question.id, {
      stem: 'Changed?',
      explanation: 'Changed reason',
      options: [
        { text: 'yes', isCorrect: false },
        { text: 'no', isCorrect: true },
      ],
    });
    const detail = await exams.detail(exam.id, userId);
    expect(detail.questions[0]!.stem).toBe('Original?');
    expect(detail.questions[0]).not.toHaveProperty('correctOptionIds');
    const attempt = await attempts.start(exam.id, userId);
    const snapshotId = detail.questions[0]!.id;
    const originalCorrectId = question.options[0]!.id;
    await attempts.saveAnswer(attempt.id, userId, snapshotId, [question.options[1]!.id]);
    await attempts.saveAnswer(attempt.id, userId, snapshotId, [originalCorrectId]);
    const result = await attempts.submit(attempt.id, userId, 'manual', [
      { questionSnapshotId: snapshotId, selectedOptionIds: [originalCorrectId] },
    ]);
    expect(result.score).toBe(5);
    expect(result.questions[0]!.explanation).toBe('Original reason');
    await expect(attempts.saveAnswer(attempt.id, userId, snapshotId, [])).rejects.toThrow();

    const lastBatchUser = await prisma.user.create({
      data: { email: `batch-${Date.now()}@test.local`, nickname: 'Batch', passwordHash: 'hash' },
    });
    const lastBatchAttempt = await attempts.start(exam.id, lastBatchUser.id);
    const lastBatchResult = await attempts.submit(lastBatchAttempt.id, lastBatchUser.id, 'manual', [
      { questionSnapshotId: snapshotId, selectedOptionIds: [originalCorrectId] },
    ]);
    expect(lastBatchResult.score).toBe(5);

    const overdueUser = await prisma.user.create({
      data: {
        email: `deadline-${Date.now()}@test.local`,
        nickname: 'Deadline',
        passwordHash: 'hash',
      },
    });
    const overdueAttempt = await attempts.start(exam.id, overdueUser.id);
    await prisma.examAttempt.update({
      where: { id: overdueAttempt.id },
      data: { deadlineAt: new Date(Date.now() - 1000) },
    });
    await expect(
      attempts.saveAnswer(overdueAttempt.id, overdueUser.id, snapshotId, [originalCorrectId]),
    ).rejects.toThrow();
  });
});
