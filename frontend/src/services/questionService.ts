import type { Question, QuestionOption, QuestionType } from '@/types/exam'
export interface CreateQuestionInput {
  type: QuestionType
  prompt: string
  options: QuestionOption[]
  correctAnswer: string[]
  explanation: string
  score: number
  enabled: boolean
}

import { createAdminQuestion, enableAdminQuestion, getAdminQuestion, listAdminQuestions, updateAdminQuestion } from '@/api/adminDomains'
export const listQuestions = listAdminQuestions
export const getQuestion = async (id: string): Promise<Question | null> => getAdminQuestion(id)
export const createQuestion = (input: CreateQuestionInput, key: string = crypto.randomUUID()): Promise<Question> =>
  createAdminQuestion(input, key)
export const setQuestionEnabled = enableAdminQuestion
export const updateQuestion = updateAdminQuestion
