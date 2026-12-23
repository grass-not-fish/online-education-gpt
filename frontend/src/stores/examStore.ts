import { defineStore } from 'pinia'
import { getAttemptRequest, getExamRequest, listAllAttemptsRequest, listExamRequest,
  saveAnswerRequest, startAttemptRequest, submitAttemptRequest } from '@/api/exams'
import type { AttemptDto, ExamDetailDto, ExamSummaryDto } from '@/api/exams'

export const useExamStore = defineStore('exam', {
  state: () => ({
    exams: [] as ExamSummaryDto[],
    currentExam: null as ExamDetailDto | null,
    currentAttempt: null as AttemptDto | null,
    loading: false,
    submitting: false,
    submitKey: null as string | null,
    errorMessage: '',
  }),
  actions: {
    async loadPublished(): Promise<void> {
      this.loading = true
      this.errorMessage = ''
      try { this.exams = await listExamRequest() }
      catch (error) { this.errorMessage = error instanceof Error ? error.message : '考试列表读取失败' }
      finally { this.loading = false }
    },
    async loadExam(examId: string, userId?: string): Promise<void> {
      this.loading = true
      this.errorMessage = ''
      this.currentExam = null
      this.currentAttempt = null
      this.submitKey = null
      try {
        this.currentExam = await getExamRequest(examId)
        if (userId) {
          const attempts = await listAllAttemptsRequest()
          const existing = attempts.find((item) => item.examId === examId)
          if (existing) this.currentAttempt = await getAttemptRequest(existing.id)
        }
      } catch (error) { this.errorMessage = error instanceof Error ? error.message : '考试读取失败' }
      finally { this.loading = false }
    },
    async start(): Promise<void> {
      if (!this.currentExam || this.currentAttempt) return
      try {
        const started = await startAttemptRequest(this.currentExam.id)
        this.currentAttempt = await getAttemptRequest(started.id)
      } catch (error) {
        this.errorMessage = error instanceof Error ? error.message : '无法开始考试'
        throw error
      }
    },
    async saveAnswer(questionId: string, selectedOptionIds: string[]): Promise<void> {
      if (!this.currentAttempt || this.currentAttempt.status !== 'in_progress') throw new Error('答题已结束')
      await saveAnswerRequest(this.currentAttempt.id, questionId, selectedOptionIds)
      const question = this.currentAttempt.questions.find((item) => item.id === questionId)
      if (question) question.selectedOptionIds = [...selectedOptionIds]
    },
    async submit(_userId: string, answers: Record<string, string[]>): Promise<AttemptDto> {
      if (!this.currentAttempt) throw new Error('请先开始考试')
      if (this.submitting) throw new Error('正在交卷')
      if (this.currentAttempt.status !== 'in_progress') return this.currentAttempt
      this.submitting = true
      this.errorMessage = ''
      try {
        this.submitKey ??= crypto.randomUUID()
        this.currentAttempt = await submitAttemptRequest(this.currentAttempt.id, answers, this.submitKey)
        return this.currentAttempt
      } catch (error) {
        this.errorMessage = error instanceof Error ? error.message : '交卷失败，请重试'
        throw error
      } finally { this.submitting = false }
    },
  },
})

