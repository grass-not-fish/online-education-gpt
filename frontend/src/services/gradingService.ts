import type {
  Exam,
  ExamAnswers,
  ExamQuestionSnapshot,
  ExamResult,
} from '@/types/exam'

const normalizeAnswers = (answers: string[]): string[] =>
  [...new Set(answers)].sort((left, right) => left.localeCompare(right))

export const gradeQuestion = (
  question: ExamQuestionSnapshot,
  answer: string[] = [],
): number => {
  const selected = normalizeAnswers(answer)
  const correct = normalizeAnswers(question.correctAnswer)
  if (
    selected.length !== correct.length ||
    selected.some((optionId, index) => optionId !== correct[index])
  ) {
    return 0
  }
  return question.score
}

export const gradeExam = (exam: Exam, answers: ExamAnswers): ExamResult => {
  const details = exam.questions.map((question) => {
    const answer = normalizeAnswers(answers[question.id] ?? [])
    const score = gradeQuestion(question, answer)
    return {
      questionId: question.id,
      answer,
      correctAnswer: [...question.correctAnswer],
      score,
      maxScore: question.score,
      correct: score === question.score,
    }
  })
  const score = details.reduce((total, detail) => total + detail.score, 0)
  return {
    score,
    totalScore: exam.totalScore,
    passed: score >= exam.passScore,
    details,
  }
}
