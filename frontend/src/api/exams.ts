import { apiClient } from './client'
import type { Page } from './dto'

export interface ExamSummaryDto {
  id: string; title: string; description: string; durationMinutes: number
  totalScore: number; passScore: number; hasSubmitted: boolean
}
export interface ExamQuestionDto {
  id: string; orderNo: number; type: 'single' | 'multiple'; stem: string
  options: Array<{ id: string; text: string }>; score: number
}
export interface ExamDetailDto extends ExamSummaryDto { questions: ExamQuestionDto[]; serverTime: string }
export interface AttemptDto {
  id: string; examId: string; status: 'in_progress' | 'submitted' | 'auto_submitted'
  deadlineAt: string; serverTime: string; submittedAt: string | null
  score: number | null; passed: boolean | null
  questions: Array<{ id: string; selectedOptionIds: string[]; correctOptionIds?: string[]; explanation?: string }>
}
export const listExamRequest = async (): Promise<ExamSummaryDto[]> =>
  (await apiClient.get<{ items: ExamSummaryDto[] }>('/exams')).data.items
export const getExamRequest = async (id: string): Promise<ExamDetailDto> =>
  (await apiClient.get<ExamDetailDto>(`/exams/${encodeURIComponent(id)}`)).data
export const startAttemptRequest = async (examId: string): Promise<{ id: string; deadlineAt: string; serverTime: string }> =>
  (await apiClient.post<{ id: string; deadlineAt: string; serverTime: string }>(`/exams/${encodeURIComponent(examId)}/attempts`)).data
export const saveAnswerRequest = async (attemptId: string, questionId: string, selectedOptionIds: string[]): Promise<void> => {
  await apiClient.put(`/attempts/${encodeURIComponent(attemptId)}/answers/${encodeURIComponent(questionId)}`, { selectedOptionIds })
}
export const submitAttemptRequest = async (attemptId: string, answers: Record<string, string[]>, key: string): Promise<AttemptDto> =>
  (await apiClient.post<AttemptDto>(`/attempts/${encodeURIComponent(attemptId)}/submit`, {
    answers: Object.entries(answers).map(([questionSnapshotId, selectedOptionIds]) => ({ questionSnapshotId, selectedOptionIds })),
  }, { headers: { 'Idempotency-Key': key } })).data
export const listAttemptsRequest = async (page = 1): Promise<Page<{ id: string; examId: string; status: string; score: number | null; passed: boolean | null; submittedAt: string | null }>> =>
  (await apiClient.get<Page<{ id: string; examId: string; status: string; score: number | null; passed: boolean | null; submittedAt: string | null }>>('/me/exam-attempts', { params: { page, pageSize: 20 } })).data
export const listAllAttemptsRequest = async (): Promise<Awaited<ReturnType<typeof listAttemptsRequest>>['items']> => {
  const items: Awaited<ReturnType<typeof listAttemptsRequest>>['items'] = []
  for (let page = 1; ; page += 1) {
    const response = await listAttemptsRequest(page)
    items.push(...response.items)
    if (!response.items.length || items.length >= response.total) return items
  }
}
export const getAttemptRequest = async (id: string): Promise<AttemptDto> =>
  (await apiClient.get<AttemptDto>(`/exam-attempts/${encodeURIComponent(id)}`)).data
