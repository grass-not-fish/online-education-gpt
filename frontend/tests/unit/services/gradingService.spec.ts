import { describe, expect, it } from 'vitest'

import { gradeExam, gradeQuestion } from '@/services/gradingService'
import type { Exam, ExamQuestionSnapshot } from '@/types/exam'

const single: ExamQuestionSnapshot = {
  id: 'single-1',
  type: 'single-choice',
  prompt: '单选题',
  options: [
    { id: 'A', label: 'A', content: '正确' },
    { id: 'B', label: 'B', content: '错误' },
  ],
  correctAnswer: ['A'],
  explanation: 'A 是正确答案。',
  score: 5,
  enabled: true,
  createdAt: '2026-11-17T00:00:00.000Z',
}

const multiple: ExamQuestionSnapshot = {
  id: 'multiple-1',
  type: 'multiple-choice',
  prompt: '多选题',
  options: [
    { id: 'A', label: 'A', content: '正确一' },
    { id: 'B', label: 'B', content: '干扰项' },
    { id: 'C', label: 'C', content: '正确二' },
  ],
  correctAnswer: ['A', 'C'],
  explanation: 'A、C 都要选择。',
  score: 10,
  enabled: true,
  createdAt: '2026-11-17T00:00:00.000Z',
}

const exam: Exam = {
  id: 'exam-grading',
  title: '计分测试',
  description: '验证精确匹配。',
  durationMinutes: 30,
  passScore: 10,
  totalScore: 15,
  status: 'published',
  questions: [single, multiple],
  createdAt: '2026-11-17T00:00:00.000Z',
}

describe('gradingService', () => {
  it('awards a single-choice score only for the sole correct option', () => {
    expect(gradeQuestion(single, ['A'])).toBe(5)
    expect(gradeQuestion(single, ['B'])).toBe(0)
    expect(gradeQuestion(single, ['A', 'B'])).toBe(0)
  })

  it('requires an exact multiple-choice match without partial credit', () => {
    expect(gradeQuestion(multiple, ['A', 'C'])).toBe(multiple.score)
    expect(gradeQuestion(multiple, ['C', 'A'])).toBe(multiple.score)
    expect(gradeQuestion(multiple, ['A'])).toBe(0)
    expect(gradeQuestion(multiple, ['A', 'B', 'C'])).toBe(0)
  })

  it('returns per-question details together with the final pass result', () => {
    const result = gradeExam(exam, {
      'single-1': ['A'],
      'multiple-1': ['A'],
    })

    expect(result).toEqual({
      score: 5,
      totalScore: 15,
      passed: false,
      details: [
        {
          questionId: 'single-1',
          answer: ['A'],
          correctAnswer: ['A'],
          score: 5,
          maxScore: 5,
          correct: true,
        },
        {
          questionId: 'multiple-1',
          answer: ['A'],
          correctAnswer: ['A', 'C'],
          score: 0,
          maxScore: 10,
          correct: false,
        },
      ],
    })
  })
})
