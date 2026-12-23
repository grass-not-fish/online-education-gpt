import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { validateExam } from './domain/question-policy';
import { ExamsRepository } from './exams.repository';

export interface CreateExamInput {
  title: string;
  description: string;
  durationMinutes: number;
  passScore: number;
  questionIds: string[];
}

@Injectable()
export class ExamsService {
  constructor(private readonly repository: ExamsRepository) {}
  listAdmin() {
    return this.repository.exams();
  }
  async adminDetail(id: string) {
    const exam = await this.repository.exam(id);
    if (!exam) throw new NotFoundException('Exam not found');
    return exam;
  }
  async create(input: CreateExamInput) {
    if (
      !input.title?.trim() ||
      !Number.isSafeInteger(input.durationMinutes) ||
      input.durationMinutes <= 0 ||
      !Array.isArray(input.questionIds) ||
      new Set(input.questionIds).size !== input.questionIds.length
    )
      throw new UnprocessableEntityException('Invalid exam');
    const questions = await this.repository.findQuestions(input.questionIds);
    if (questions.length !== input.questionIds.length || questions.some((q) => !q.enabled))
      throw new UnprocessableEntityException('Unavailable question');
    let totalScore: number;
    try {
      totalScore = validateExam(
        questions.map((q) => q.score),
        input.passScore,
      );
    } catch {
      throw new UnprocessableEntityException('Invalid pass score');
    }
    return this.repository.createExam({ ...input, totalScore });
  }
  async update(id: string, input: CreateExamInput) {
    return this.repository.transaction(async (tx) => {
      await this.repository.lockExam(tx, id);
      const exam = await this.repository.exam(id, tx);
      if (!exam) throw new NotFoundException('Exam not found');
      if (exam.status !== 'draft') throw new ConflictException('Published exam is immutable');
      if (
        !input.title?.trim() ||
        !Number.isSafeInteger(input.durationMinutes) ||
        input.durationMinutes <= 0 ||
        !Array.isArray(input.questionIds) ||
        new Set(input.questionIds).size !== input.questionIds.length
      )
        throw new UnprocessableEntityException('Invalid exam');
      const questions = await this.repository.findQuestions(input.questionIds, tx);
      if (questions.length !== input.questionIds.length || questions.some((q) => !q.enabled))
        throw new UnprocessableEntityException('Unavailable question');
      let totalScore: number;
      try {
        totalScore = validateExam(
          questions.map((q) => q.score),
          input.passScore,
        );
      } catch {
        throw new UnprocessableEntityException('Invalid pass score');
      }
      return this.repository.updateExam(tx, id, { ...input, totalScore });
    });
  }
  async publish(id: string) {
    return this.repository.transaction(async (tx) => {
      await this.repository.lockExam(tx, id);
      const exam = await this.repository.exam(id, tx);
      if (!exam) throw new NotFoundException('Exam not found');
      if (exam.status !== 'draft') throw new ConflictException('Exam already published');
      const questions = exam.questions.map((row) => row.question);
      if (questions.some((q) => !q.enabled))
        throw new UnprocessableEntityException('Unavailable question');
      let totalScore: number;
      try {
        totalScore = validateExam(
          questions.map((q) => q.score),
          exam.passScore,
        );
      } catch {
        throw new UnprocessableEntityException('Invalid pass score');
      }
      return this.repository.publish(
        tx,
        id,
        exam.questions.map((row) => ({
          sourceQuestionId: row.questionId,
          orderNo: row.orderNo,
          type: row.question.type,
          stem: row.question.stem,
          options: row.question.options.map((option) => ({ id: option.id, text: option.text })),
          correctOptionIds: row.question.options
            .filter((option) => option.isCorrect)
            .map((option) => option.id),
          explanation: row.question.explanation,
          score: row.question.score,
        })),
        totalScore,
      );
    });
  }
  async listPublic(userId?: string) {
    const exams = await this.repository.exams('published');
    return {
      items: await Promise.all(
        exams.map(async (exam) => ({
          id: exam.id,
          title: exam.title,
          description: exam.description,
          durationMinutes: exam.durationMinutes,
          totalScore: exam.totalScore,
          passScore: exam.passScore,
          hasSubmitted: userId
            ? ['submitted', 'auto_submitted'].includes(
                (await this.repository.attemptByExamUser(exam.id, userId))?.status ?? '',
              )
            : false,
        })),
      ),
      serverTime: new Date().toISOString(),
    };
  }
  async detail(id: string, userId?: string) {
    const exam = await this.repository.exam(id);
    if (!exam || exam.status !== 'published') throw new NotFoundException('Exam not found');
    const attempt = userId ? await this.repository.attemptByExamUser(id, userId) : null;
    return {
      id: exam.id,
      title: exam.title,
      description: exam.description,
      durationMinutes: exam.durationMinutes,
      totalScore: exam.totalScore,
      passScore: exam.passScore,
      hasSubmitted: attempt ? attempt.status !== 'in_progress' : false,
      questions: exam.snapshots.map((q) => ({
        id: q.id,
        orderNo: q.orderNo,
        type: q.type,
        stem: q.stem,
        options: q.options,
        score: q.score,
      })),
      serverTime: new Date().toISOString(),
    };
  }
}
