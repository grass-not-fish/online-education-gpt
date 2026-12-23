import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { validateQuestion, type QuestionInput } from './domain/question-policy';
import { ExamsRepository } from './exams.repository';

@Injectable()
export class QuestionsService {
  constructor(private readonly repository: ExamsRepository) {}
  list() {
    return this.repository.questions();
  }
  async detail(id: string) {
    const question = await this.repository.question(id);
    if (!question) throw new NotFoundException('Question not found');
    return question;
  }
  async create(input: QuestionInput & { enabled?: boolean }) {
    try {
      validateQuestion(input);
    } catch {
      throw new UnprocessableEntityException('Invalid question');
    }
    return this.repository.createQuestion({ ...input, enabled: input.enabled ?? true });
  }
  async update(id: string, patch: Partial<QuestionInput> & { enabled?: boolean; score?: never }) {
    const current = await this.detail(id);
    try {
      validateQuestion({
        type: current.type,
        stem: patch.stem ?? current.stem,
        explanation: patch.explanation ?? current.explanation,
        score: current.score,
        options: patch.options ?? current.options,
      });
    } catch {
      throw new UnprocessableEntityException('Invalid question');
    }
    return this.repository.updateQuestion(id, patch);
  }
}
