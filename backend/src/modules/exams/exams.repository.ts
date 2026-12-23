import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/database/prisma.service';
import type { TransactionClient, TransactionWork } from '../../core/database/transaction.types';
import type { QuestionInput } from './domain/question-policy';

export const questionInclude = { options: { orderBy: { orderNo: 'asc' as const } } };
export const examInclude = {
  questions: {
    orderBy: { orderNo: 'asc' as const },
    include: { question: { include: questionInclude } },
  },
  snapshots: { orderBy: { orderNo: 'asc' as const } },
};

@Injectable()
export class ExamsRepository {
  constructor(private readonly prisma: PrismaService) {}
  transaction<T>(work: TransactionWork<T>) {
    return this.prisma.runInTransaction(work);
  }

  createQuestion(input: QuestionInput & { enabled: boolean }) {
    return this.prisma.question.create({
      data: {
        type: input.type,
        stem: input.stem,
        explanation: input.explanation,
        score: input.score,
        enabled: input.enabled,
        options: {
          create: input.options.map((option, orderNo) => ({
            orderNo,
            text: option.text,
            isCorrect: option.isCorrect,
          })),
        },
      },
      include: questionInclude,
    });
  }
  question(id: string) {
    return this.prisma.question.findUnique({ where: { id }, include: questionInclude });
  }
  questions() {
    return this.prisma.question.findMany({
      include: questionInclude,
      orderBy: { createdAt: 'desc' },
    });
  }
  updateQuestion(id: string, input: Partial<QuestionInput> & { enabled?: boolean }) {
    return this.prisma.question.update({
      where: { id },
      data: {
        ...(input.stem !== undefined ? { stem: input.stem } : {}),
        ...(input.explanation !== undefined ? { explanation: input.explanation } : {}),
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
        ...(input.options
          ? {
              options: {
                deleteMany: {},
                create: input.options.map((option, orderNo) => ({
                  orderNo,
                  text: option.text,
                  isCorrect: option.isCorrect,
                })),
              },
            }
          : {}),
      },
      include: questionInclude,
    });
  }
  findQuestions(ids: string[], tx: TransactionClient = this.prisma) {
    return tx.question.findMany({ where: { id: { in: ids } }, include: questionInclude });
  }
  createExam(input: {
    title: string;
    description: string;
    durationMinutes: number;
    passScore: number;
    totalScore: number;
    questionIds: string[];
  }) {
    return this.prisma.exam.create({
      data: {
        title: input.title,
        description: input.description,
        durationMinutes: input.durationMinutes,
        passScore: input.passScore,
        totalScore: input.totalScore,
        questions: {
          create: input.questionIds.map((questionId, orderNo) => ({ questionId, orderNo })),
        },
      },
      include: examInclude,
    });
  }
  async updateExam(
    tx: TransactionClient,
    id: string,
    input: {
      title: string;
      description: string;
      durationMinutes: number;
      passScore: number;
      totalScore: number;
      questionIds: string[];
    },
  ) {
    await tx.examQuestion.deleteMany({ where: { examId: id } });
    await tx.examQuestion.createMany({
      data: input.questionIds.map((questionId, orderNo) => ({ examId: id, questionId, orderNo })),
    });
    return tx.exam.update({
      where: { id },
      data: {
        title: input.title,
        description: input.description,
        durationMinutes: input.durationMinutes,
        passScore: input.passScore,
        totalScore: input.totalScore,
        version: { increment: 1 },
      },
      include: examInclude,
    });
  }
  exam(id: string, tx: TransactionClient = this.prisma) {
    return tx.exam.findUnique({ where: { id }, include: examInclude });
  }
  exams(status?: 'draft' | 'published') {
    return this.prisma.exam.findMany({
      where: status ? { status } : {},
      include: examInclude,
      orderBy: { createdAt: 'desc' },
    });
  }
  async lockExam(tx: TransactionClient, id: string) {
    await tx.$queryRaw`SELECT id FROM exams WHERE id = ${id}::uuid FOR UPDATE`;
  }
  publish(
    tx: TransactionClient,
    id: string,
    rows: {
      sourceQuestionId: string;
      orderNo: number;
      type: 'single' | 'multiple';
      stem: string;
      options: { id: string; text: string }[];
      correctOptionIds: string[];
      explanation: string;
      score: number;
    }[],
    totalScore: number,
  ) {
    return tx.exam.update({
      where: { id },
      data: {
        status: 'published',
        publishedAt: new Date(),
        totalScore,
        version: { increment: 1 },
        snapshots: { create: rows },
      },
      include: examInclude,
    });
  }
  attemptByExamUser(examId: string, userId: string) {
    return this.prisma.examAttempt.findUnique({ where: { examId_userId: { examId, userId } } });
  }
  startAttempt(examId: string, userId: string, deadlineAt: Date) {
    return this.prisma.examAttempt.upsert({
      where: { examId_userId: { examId, userId } },
      create: { examId, userId, deadlineAt },
      update: {},
    });
  }
  async lockAttempt(tx: TransactionClient, id: string) {
    await tx.$queryRaw`SELECT id FROM exam_attempts WHERE id = ${id}::uuid FOR UPDATE`;
  }
  attempt(id: string, tx: TransactionClient = this.prisma) {
    return tx.examAttempt.findUnique({
      where: { id },
      include: { exam: { include: { snapshots: { orderBy: { orderNo: 'asc' } } } }, answers: true },
    });
  }
  saveAnswer(
    tx: TransactionClient,
    attemptId: string,
    questionSnapshotId: string,
    selectedOptionIds: string[],
  ) {
    return tx.examAnswer.upsert({
      where: { attemptId_questionSnapshotId: { attemptId, questionSnapshotId } },
      create: { attemptId, questionSnapshotId, selectedOptionIds },
      update: { selectedOptionIds },
    });
  }
  setAnswerScore(
    tx: TransactionClient,
    attemptId: string,
    questionSnapshotId: string,
    score: number,
  ) {
    return tx.examAnswer.updateMany({ where: { attemptId, questionSnapshotId }, data: { score } });
  }
  finish(
    tx: TransactionClient,
    id: string,
    status: 'submitted' | 'auto_submitted',
    source: 'manual' | 'timeout',
    score: number,
    passed: boolean,
    submittedAt: Date,
  ) {
    return tx.examAttempt.update({
      where: { id },
      data: { status, submitSource: source, score, passed, submittedAt },
    });
  }
  overdueIds(tx: TransactionClient, limit: number, cursor?: string) {
    return tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM exam_attempts WHERE status = 'in_progress' AND deadline_at <= CURRENT_TIMESTAMP AND (${cursor ?? null}::uuid IS NULL OR id > ${cursor ?? null}::uuid) ORDER BY id LIMIT ${limit} FOR UPDATE SKIP LOCKED`;
  }
  async userAttempts(userId: string, page = 1, pageSize = 20) {
    const where = { userId };
    const [items, total] = await Promise.all([
      this.prisma.examAttempt.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { exam: true },
        orderBy: { startedAt: 'desc' },
      }),
      this.prisma.examAttempt.count({ where }),
    ]);
    return { items, total };
  }
}
