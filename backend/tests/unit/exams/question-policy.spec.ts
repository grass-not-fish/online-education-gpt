import { validateQuestion, validateExam } from '../../../src/modules/exams/domain/question-policy';

const single = {
  type: 'single' as const,
  stem: 'Question?',
  explanation: 'Why',
  score: 5,
  options: [
    { id: 'a', text: 'A', isCorrect: true },
    { id: 'b', text: 'B', isCorrect: false },
  ],
};

describe('question and exam policy', () => {
  it('requires 2 to 6 options and one correct single-choice option', () => {
    expect(() => validateQuestion({ ...single, options: [single.options[0]!] })).toThrow();
    expect(() =>
      validateQuestion({ ...single, options: Array.from({ length: 7 }, () => single.options[0]!) }),
    ).toThrow();
    expect(() =>
      validateQuestion({
        ...single,
        options: single.options.map((o) => ({ ...o, isCorrect: true })),
      }),
    ).toThrow();
    expect(() => validateQuestion(single)).not.toThrow();
  });

  it('requires at least two correct multi-choice options and a positive fixed score', () => {
    expect(() =>
      validateQuestion({ ...single, type: 'multiple', options: single.options }),
    ).toThrow();
    expect(() => validateQuestion({ ...single, score: 0 })).toThrow();
    expect(() =>
      validateQuestion({
        ...single,
        type: 'multiple',
        options: single.options.map((o) => ({ ...o, isCorrect: true })),
      }),
    ).not.toThrow();
  });

  it('sums fixed question scores and bounds the pass score', () => {
    expect(validateExam([5, 7], 8)).toBe(12);
    expect(() => validateExam([5, 7], 0)).toThrow();
    expect(() => validateExam([5, 7], 13)).toThrow();
    expect(() => validateExam([], 1)).toThrow();
  });
});
