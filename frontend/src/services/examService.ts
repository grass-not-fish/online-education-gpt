import type { Exam, ExamStatus } from '@/types/exam'
export interface CreateExamInput {
  title: string
  description: string
  durationMinutes: number
  passScore: number
  status: ExamStatus
  questionIds: string[]
}

import { createAdminExam, getAdminExam, listAdminExams, publishAdminExam, updateAdminExam } from '@/api/adminDomains'
export const listExams = listAdminExams
export const getExam = async (id: string): Promise<Exam | null> => getAdminExam(id)
export const createExam = (input: CreateExamInput, key: string = crypto.randomUUID()): Promise<Exam> =>
  createAdminExam(input, key)
export const publishExam = publishAdminExam
export const updateExam = updateAdminExam

