import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ExamsRepository } from './exams.repository';
import { GradingService } from './grading.service';
import { isTerminalAttempt } from './domain/exam-state';

export interface FinalAnswer {
  questionSnapshotId: string;
  selectedOptionIds: string[];
}
export interface SubmissionResult {
  processed: number;
  cursor: string | null;
}
export const EXAM_CLOCK = Symbol('EXAM_CLOCK');

@Injectable()
export class AttemptsService {
  constructor(
    private readonly repository: ExamsRepository,
    private readonly grading: GradingService,
    @Inject(EXAM_CLOCK) private readonly clock: () => Date,
  ) {}

  async start(examId: string, userId: string) {
    const exam = await this.repository.exam(examId);
    if (!exam || exam.status !== 'published') throw new NotFoundException('Exam not found');
    const existing = await this.repository.attemptByExamUser(examId, userId);
    if (existing && isTerminalAttempt(existing.status))
      throw new ConflictException('Exam already submitted');
    const now = this.clock();
    const attempt = await this.repository.startAttempt(
      examId,
      userId,
      new Date(now.getTime() + exam.durationMinutes * 60_000),
    );
    if (isTerminalAttempt(attempt.status)) throw new ConflictException('Exam already submitted');
    return {
      id: attempt.id,
      examId,
      startedAt: attempt.startedAt,
      deadlineAt: attempt.deadlineAt,
      status: attempt.status,
      serverTime: now.toISOString(),
    };
  }

  async saveAnswer(
    id: string,
    userId: string,
    questionSnapshotId: string,
    selectedOptionIds: string[],
  ) {
    return this.repository.transaction(async (tx) => {
      await this.repository.lockAttempt(tx, id);
      const attempt = await this.repository.attempt(id, tx);
      if (!attempt) throw new NotFoundException('Attempt not found');
      if (attempt.userId !== userId) throw new ForbiddenException();
      if (attempt.status !== 'in_progress' || attempt.deadlineAt <= this.clock())
        throw new ConflictException('Answer deadline passed');
      this.validateAnswer(attempt.exam.snapshots, questionSnapshotId, selectedOptionIds);
      await this.repository.saveAnswer(tx, id, questionSnapshotId, selectedOptionIds);
      return { questionSnapshotId, selectedOptionIds, serverTime: this.clock().toISOString() };
    });
  }

  async submit(
    id: string,
    userId: string,
    source: 'manual' | 'timeout',
    finalAnswers: FinalAnswer[] = [],
  ) {
    return this.repository.transaction(async (tx) => {
      await this.repository.lockAttempt(tx, id);
      const attempt = await this.repository.attempt(id, tx);
      if (!attempt) throw new NotFoundException('Attempt not found');
      if (attempt.userId !== userId) throw new ForbiddenException();
      if (isTerminalAttempt(attempt.status)) return this.result(id, tx);
      const now = this.clock();
      if (source === 'timeout' && attempt.deadlineAt > now)
        throw new ConflictException('Attempt not overdue');
      if (
        !Array.isArray(finalAnswers) ||
        new Set(finalAnswers.map((a) => a.questionSnapshotId)).size !== finalAnswers.length
      )
        throw new UnprocessableEntityException('Invalid final answers');
      if (source === 'manual' && attempt.deadlineAt > now) {
        for (const answer of finalAnswers) {
          this.validateAnswer(
            attempt.exam.snapshots,
            answer.questionSnapshotId,
            answer.selectedOptionIds,
          );
          await this.repository.saveAnswer(
            tx,
            id,
            answer.questionSnapshotId,
            answer.selectedOptionIds,
          );
        }
      }
      const saved = await this.repository.attempt(id, tx);
      if (!saved) throw new NotFoundException('Attempt not found');
      const grade = this.grading.grade(saved.exam.snapshots, saved.answers);
      for (const answer of grade.answers) {
        if (saved.answers.some((a) => a.questionSnapshotId === answer.questionSnapshotId))
          await this.repository.setAnswerScore(tx, id, answer.questionSnapshotId, answer.score);
      }
      const actualSource = attempt.deadlineAt <= now ? 'timeout' : source;
      await this.repository.finish(
        tx,
        id,
        actualSource === 'timeout' ? 'auto_submitted' : 'submitted',
        actualSource,
        grade.score,
        grade.score >= attempt.exam.passScore,
        now,
      );
      return this.result(id, tx);
    });
  }

  async result(id: string, tx?: Parameters<ExamsRepository['attempt']>[1]) {
    const attempt = await this.repository.attempt(id, tx);
    if (!attempt) throw new NotFoundException('Attempt not found');
    return {
      id: attempt.id,
      examId: attempt.examId,
      status: attempt.status,
      deadlineAt: attempt.deadlineAt,
      submittedAt: attempt.submittedAt,
      score: attempt.score,
      passed: attempt.passed,
      submitSource: attempt.submitSource,
      questions: attempt.exam.snapshots.map((q) => ({
        id: q.id,
        stem: q.stem,
        options: q.options,
        score: q.score,
        selectedOptionIds:
          attempt.answers.find((a) => a.questionSnapshotId === q.id)?.selectedOptionIds ?? [],
        ...(isTerminalAttempt(attempt.status)
          ? {
              correctOptionIds: q.correctOptionIds,
              explanation: q.explanation,
              earnedScore: attempt.answers.find((a) => a.questionSnapshotId === q.id)?.score ?? 0,
            }
          : {}),
      })),
      serverTime: this.clock().toISOString(),
    };
  }

  async userResult(id: string, userId: string) {
    const attempt = await this.repository.attempt(id);
    if (!attempt) throw new NotFoundException('Attempt not found');
    if (attempt.userId !== userId) throw new ForbiddenException();
    return this.result(id);
  }
  async listUser(userId: string, page = 1, pageSize = 20) {
    const result = await this.repository.userAttempts(userId, page, pageSize);
    return { ...result, page, pageSize };
  }

  async submitOverdue(batchSize: number, cursor?: string): Promise<SubmissionResult> {
    const rows = await this.repository.transaction((tx) =>
      this.repository.overdueIds(tx, Math.max(1, Math.min(batchSize, 500)), cursor),
    );
    let processed = 0;
    for (const row of rows) {
      const attempt = await this.repository.attempt(row.id);
      if (!attempt) continue;
      try {
        await this.submit(row.id, attempt.userId, 'timeout');
        processed++;
      } catch (error) {
        if (!(error instanceof ConflictException)) throw error;
      }
    }
    return { processed, cursor: rows.at(-1)?.id ?? cursor ?? null };
  }

  private validateAnswer(
    snapshots: { id: string; type: 'single' | 'multiple'; options: unknown }[],
    id: string,
    selected: string[],
  ) {
    const snapshot = snapshots.find((q) => q.id === id);
    if (
      !snapshot ||
      !Array.isArray(selected) ||
      new Set(selected).size !== selected.length ||
      (snapshot.type === 'single' && selected.length > 1)
    )
      throw new UnprocessableEntityException('Invalid answer');
    const optionIds = new Set((snapshot.options as { id: string }[]).map((o) => o.id));
    if (selected.some((optionId) => !optionIds.has(optionId)))
      throw new UnprocessableEntityException('Invalid option');
  }
}
