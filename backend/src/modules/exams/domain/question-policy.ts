export interface QuestionInput {
  type: 'single' | 'multiple';
  stem: string;
  explanation: string;
  score: number;
  options: { id?: string; text: string; isCorrect: boolean }[];
}

export function validateQuestion(input: QuestionInput): void {
  if (
    !['single', 'multiple'].includes(input.type) ||
    !input.stem?.trim() ||
    !input.explanation?.trim() ||
    !Number.isSafeInteger(input.score) ||
    input.score <= 0 ||
    !Array.isArray(input.options) ||
    input.options.length < 2 ||
    input.options.length > 6 ||
    input.options.some((option) => !option.text?.trim())
  )
    throw new Error('Invalid question');
  const correct = input.options.filter((option) => option.isCorrect).length;
  if (input.type === 'single' ? correct !== 1 : correct < 2)
    throw new Error('Invalid correct options');
}

export function validateExam(scores: number[], passScore: number): number {
  const total = scores.reduce((sum, score) => sum + score, 0);
  if (
    !scores.length ||
    scores.some((score) => !Number.isSafeInteger(score) || score <= 0) ||
    !Number.isSafeInteger(passScore) ||
    passScore <= 0 ||
    passScore > total
  )
    throw new Error('Invalid exam score');
  return total;
}
