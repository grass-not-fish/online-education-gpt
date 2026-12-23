import { Injectable } from '@nestjs/common';

export interface GradeResult {
  score: number;
  answers: { questionSnapshotId: string; selectedOptionIds: string[]; score: number }[];
}

@Injectable()
export class GradingService {
  grade(
    snapshot: { id: string; score: number; correctOptionIds: string[] }[],
    savedAnswers: { questionSnapshotId: string; selectedOptionIds: string[] }[],
  ): GradeResult {
    const saved = new Map(
      savedAnswers.map((answer) => [answer.questionSnapshotId, answer.selectedOptionIds]),
    );
    const answers = snapshot.map((question) => {
      const selectedOptionIds = saved.get(question.id) ?? [];
      const correct = new Set(question.correctOptionIds);
      const exact =
        selectedOptionIds.length === correct.size &&
        new Set(selectedOptionIds).size === correct.size &&
        selectedOptionIds.every((id) => correct.has(id));
      return {
        questionSnapshotId: question.id,
        selectedOptionIds,
        score: exact ? question.score : 0,
      };
    });
    return { score: answers.reduce((sum, answer) => sum + answer.score, 0), answers };
  }
}
