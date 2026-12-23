import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../src/core/database/prisma.service';
import { ExamsRepository } from '../../../src/modules/exams/exams.repository';
import { QuestionsService } from '../../../src/modules/exams/questions.service';
import { ExamsService } from '../../../src/modules/exams/exams.service';
import { AttemptsService } from '../../../src/modules/exams/attempts.service';
import { GradingService } from '../../../src/modules/exams/grading.service';

describe('manual and timeout submission race', () => {
  let prisma: PrismaService;
  beforeAll(async () => {
    prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
    await prisma.$connect();
  });
  afterAll(async () => prisma.$disconnect());

  it('commits one terminal attempt and recovers a lost timeout job from PostgreSQL', async () => {
    const repository = new ExamsRepository(prisma);
    const questions = new QuestionsService(repository);
    const exams = new ExamsService(repository);
    const attempts = new AttemptsService(repository, new GradingService(), () => new Date());
    const user = await prisma.user.create({
      data: { email: `race-${Date.now()}@test.local`, nickname: 'Race', passwordHash: 'hash' },
    });
    const q = await questions.create({
      type: 'single',
      stem: 'A?',
      explanation: 'A',
      score: 5,
      enabled: true,
      options: [
        { text: 'A', isCorrect: true },
        { text: 'B', isCorrect: false },
      ],
    });
    const exam = await exams.create({
      title: 'Race',
      description: '',
      durationMinutes: 1,
      passScore: 5,
      questionIds: [q.id],
    });
    await exams.publish(exam.id);
    const attempt = await attempts.start(exam.id, user.id);
    const snapshotId = (
      await prisma.examQuestionSnapshot.findFirstOrThrow({ where: { examId: exam.id } })
    ).id;
    await attempts.saveAnswer(attempt.id, user.id, snapshotId, [q.options[0]!.id]);
    await prisma.examAttempt.update({
      where: { id: attempt.id },
      data: { deadlineAt: new Date(Date.now() - 1000) },
    });
    await Promise.allSettled([
      attempts.submit(attempt.id, user.id, 'manual'),
      attempts.submit(attempt.id, user.id, 'timeout'),
    ]);
    const first = await prisma.examAttempt.findUniqueOrThrow({
      where: { id: attempt.id },
      include: { answers: true },
    });
    expect(first.score).toBe(5);
    expect(first.answers).toHaveLength(1);
    expect(['submitted', 'auto_submitted']).toContain(first.status);
    await attempts.submitOverdue(100);
    const second = await prisma.examAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    expect(second.submittedAt).toEqual(first.submittedAt);

    const lostJobUser = await prisma.user.create({
      data: { email: `lost-${Date.now()}@test.local`, nickname: 'Lost', passwordHash: 'hash' },
    });
    const lostJobAttempt = await attempts.start(exam.id, lostJobUser.id);
    await prisma.examAttempt.update({
      where: { id: lostJobAttempt.id },
      data: { deadlineAt: new Date(Date.now() - 1000) },
    });
    await attempts.submitOverdue(100);
    const recovered = await attempts.userResult(lostJobAttempt.id, lostJobUser.id);
    expect(recovered.status).toBe('auto_submitted');
    expect(recovered.score).toBe(0);
    expect(recovered.questions[0]!.earnedScore).toBe(0);
    await attempts.submitOverdue(100);
    const unchanged = await attempts.userResult(lostJobAttempt.id, lostJobUser.id);
    expect(unchanged.submittedAt).toEqual(recovered.submittedAt);
  });
});
