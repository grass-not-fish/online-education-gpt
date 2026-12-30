import { apiClient } from './client'
import type { CreatePromotionInput, UpdatePromotionInput } from '@/services/promotionService'
import type { CreateCouponInput, UpdateCouponInput } from '@/services/couponService'
import type { CreateQuestionInput } from '@/services/questionService'
import type { CreateExamInput } from '@/services/examService'
import type { Promotion } from '@/types/promotion'
import type { CouponTemplate } from '@/types/commerce'
import type { Question, Exam } from '@/types/exam'
import type { BlockedWord } from '@/types/community'

type PromotionDto = { id: string; courseId: string; type: 'group-buy' | 'seckill'; price: number;
  startAt: string; endAt: string; version: number; createdAt: string; title?: string;
  state?: string; cancelledAt?: string | null; groupBuyRule?: { targetSize: number } | null;
  seckillRule?: { totalStock: number; remainingStock: number } | null }
export type AdminPromotion = Promotion & { version: number; state?: string }
const mapPromotion = (dto: PromotionDto): AdminPromotion => {
  const base = { id: dto.id, courseId: dto.courseId, title: dto.title ?? '', price: dto.price,
    startAt: dto.startAt, endAt: dto.endAt, createdAt: dto.createdAt, cancelled: Boolean(dto.cancelledAt),
    version: dto.version, state: dto.state }
  return dto.type === 'group-buy'
    ? { ...base, type: 'group-buy', targetSize: dto.groupBuyRule?.targetSize ?? 2 }
    : { ...base, type: 'seckill', totalStock: dto.seckillRule?.totalStock ?? 0,
      remainingStock: dto.seckillRule?.remainingStock ?? 0 }
}
const promotionPath = (id: string) => `/admin/promotions/${encodeURIComponent(id)}`
export const listAdminPromotions = async (): Promise<AdminPromotion[]> =>
  (await apiClient.get<{ items: PromotionDto[] }>('/admin/promotions')).data.items.map(mapPromotion)
export const createAdminPromotion = async (input: CreatePromotionInput, key: string): Promise<AdminPromotion> =>
  mapPromotion((await apiClient.post<PromotionDto>('/admin/promotions', {
    courseId: input.courseId, title: input.title, type: input.type, price: input.price,
    startAt: input.startAt, endAt: input.endAt,
    ...(input.type === 'group-buy' ? { targetSize: input.targetSize } : { totalStock: input.totalStock }),
  }, { headers: { 'Idempotency-Key': key } })).data)
export const updateAdminPromotion = async (id: string, courseId: string, input: UpdatePromotionInput,
  version: number): Promise<AdminPromotion> =>
  mapPromotion((await apiClient.patch<PromotionDto>(promotionPath(id), {
    courseId, title: input.title, type: input.type, price: input.price, startAt: input.startAt, endAt: input.endAt, version,
    ...(input.type === 'group-buy' ? { targetSize: input.targetSize } : { totalStock: input.totalStock }),
  })).data)
export const changeAdminPromotion = async (id: string, action: 'publish' | 'downlist' | 'cancel',
  version: number): Promise<AdminPromotion> =>
  mapPromotion((await apiClient.post<PromotionDto>(`${promotionPath(id)}/${action}`, { version })).data)

export type AdminCoupon = CouponTemplate & { version: number }
const couponPath = (id: string) => `/admin/coupon-templates/${encodeURIComponent(id)}`
export const listAdminCoupons = async (): Promise<AdminCoupon[]> =>
  (await apiClient.get<AdminCoupon[]>('/admin/coupon-templates')).data
export const getAdminCoupon = async (id: string): Promise<AdminCoupon> =>
  (await apiClient.get<AdminCoupon>(couponPath(id))).data
export const createAdminCoupon = async (input: CreateCouponInput, key: string): Promise<AdminCoupon> =>
  (await apiClient.post<AdminCoupon>('/admin/coupon-templates', input, { headers: { 'Idempotency-Key': key } })).data
export const updateAdminCoupon = async (id: string, input: UpdateCouponInput, version: number): Promise<AdminCoupon> =>
  (await apiClient.patch<AdminCoupon>(couponPath(id), input, { headers: { 'If-Match': String(version) } })).data
export const enableAdminCoupon = async (id: string, enabled: boolean, version: number): Promise<AdminCoupon> =>
  (await apiClient.post<AdminCoupon>(`${couponPath(id)}/${enabled ? 'enable' : 'disable'}`, undefined,
    { headers: { 'If-Match': String(version) } })).data

type QuestionDto = { id: string; type: 'single' | 'multiple'; stem: string; explanation: string;
  score: number; enabled: boolean; createdAt: string;
  options: Array<{ id: string; text: string; isCorrect: boolean }> }
const mapQuestion = (dto: QuestionDto): Question => ({ id: dto.id,
  type: dto.type === 'single' ? 'single-choice' : 'multiple-choice', prompt: dto.stem,
  explanation: dto.explanation, score: dto.score, enabled: dto.enabled, createdAt: dto.createdAt,
  options: dto.options.map((option, index) => ({ id: option.id, label: 'ABCDEF'[index] ?? String(index + 1), content: option.text })),
  correctAnswer: dto.options.filter((option) => option.isCorrect).map((option) => option.id),
}) as Question
const questionPath = (id: string) => `/admin/questions/${encodeURIComponent(id)}`
export const listAdminQuestions = async (): Promise<Question[]> =>
  (await apiClient.get<QuestionDto[]>('/admin/questions')).data.map(mapQuestion)
export const getAdminQuestion = async (id: string): Promise<Question> =>
  mapQuestion((await apiClient.get<QuestionDto>(questionPath(id))).data)
export const createAdminQuestion = async (input: CreateQuestionInput, key: string): Promise<Question> =>
  mapQuestion((await apiClient.post<QuestionDto>('/admin/questions', { type: input.type === 'single-choice' ? 'single' : 'multiple',
    stem: input.prompt, explanation: input.explanation, score: input.score, enabled: input.enabled,
    options: input.options.map((option) => ({ text: option.content, isCorrect: input.correctAnswer.includes(option.id) })),
  }, { headers: { 'Idempotency-Key': key } })).data)
export const enableAdminQuestion = async (id: string, enabled: boolean): Promise<Question> =>
  mapQuestion((await apiClient.patch<QuestionDto>(questionPath(id), { enabled })).data)
export const updateAdminQuestion = async (id: string, input: CreateQuestionInput): Promise<Question> =>
  mapQuestion((await apiClient.patch<QuestionDto>(questionPath(id), {
    stem: input.prompt, explanation: input.explanation, enabled: input.enabled,
    options: input.options.map((option) => ({ text: option.content, isCorrect: input.correctAnswer.includes(option.id) })),
  })).data)

type ExamDto = { id: string; title: string; description: string; durationMinutes: number; passScore: number;
  totalScore: number; status: 'draft' | 'published' | 'ended'; createdAt: string;
  questions: Array<{ questionId: string; question: QuestionDto }>;
  snapshots: Array<{ id: string; type: 'single' | 'multiple'; stem: string; options: Array<{ id: string; text: string }>;
    correctOptionIds: string[]; explanation: string; score: number }> }
const mapExam = (dto: ExamDto): Exam => ({ id: dto.id, title: dto.title, description: dto.description,
  durationMinutes: dto.durationMinutes, passScore: dto.passScore, totalScore: dto.totalScore,
  status: dto.status, createdAt: dto.createdAt,
  questions: dto.status === 'published' ? dto.snapshots.map((row) => ({ id: row.id,
    type: row.type === 'single' ? 'single-choice' : 'multiple-choice', prompt: row.stem,
    options: row.options.map((option, index) => ({ id: option.id, label: 'ABCDEF'[index] ?? String(index + 1), content: option.text })),
    correctAnswer: row.correctOptionIds, explanation: row.explanation, score: row.score,
    enabled: true, createdAt: dto.createdAt })) : dto.questions.map((row) => mapQuestion(row.question)),
})
const examPath = (id: string) => `/admin/exams/${encodeURIComponent(id)}`
export const listAdminExams = async (): Promise<Exam[]> =>
  (await apiClient.get<ExamDto[]>('/admin/exams')).data.map(mapExam)
export const getAdminExam = async (id: string): Promise<Exam> =>
  mapExam((await apiClient.get<ExamDto>(examPath(id))).data)
export const createAdminExam = async (input: CreateExamInput, key: string): Promise<Exam> =>
  mapExam((await apiClient.post<ExamDto>('/admin/exams', { title: input.title, description: input.description,
    durationMinutes: input.durationMinutes, passScore: input.passScore, questionIds: input.questionIds,
  }, { headers: { 'Idempotency-Key': key } })).data)
export const publishAdminExam = async (id: string): Promise<Exam> =>
  mapExam((await apiClient.post<ExamDto>(`${examPath(id)}/publish`)).data)
export const updateAdminExam = async (id: string, input: CreateExamInput): Promise<Exam> =>
  mapExam((await apiClient.patch<ExamDto>(examPath(id), { title: input.title, description: input.description,
    durationMinutes: input.durationMinutes, passScore: input.passScore, questionIds: input.questionIds,
  })).data)

type BlockedWordDto = { id: string; word: string; enabled: boolean; createdAt: string; version: number }
export type AdminBlockedWord = BlockedWord & { version: number }
const mapWord = (dto: BlockedWordDto): AdminBlockedWord =>
  ({ id: dto.id, value: dto.word, enabled: dto.enabled, createdAt: dto.createdAt, version: dto.version })
const wordPath = (id: string) => `/admin/blocked-words/${encodeURIComponent(id)}`
export const listAdminBlockedWords = async (): Promise<AdminBlockedWord[]> =>
  (await apiClient.get<{ items: BlockedWordDto[] }>('/admin/blocked-words')).data.items.map(mapWord)
export const createAdminBlockedWord = async (value: string, key: string): Promise<AdminBlockedWord> =>
  mapWord((await apiClient.post<BlockedWordDto>('/admin/blocked-words', { word: value },
    { headers: { 'Idempotency-Key': key } })).data)
export const enableAdminBlockedWord = async (id: string, enabled: boolean, version: number): Promise<AdminBlockedWord> =>
  mapWord((await apiClient.patch<BlockedWordDto>(wordPath(id), { enabled, version })).data)
export const updateAdminBlockedWord = async (id: string, word: string, version: number): Promise<AdminBlockedWord> =>
  mapWord((await apiClient.patch<BlockedWordDto>(wordPath(id), { word, version })).data)
export const deleteAdminBlockedWord = async (id: string): Promise<void> => {
  await apiClient.delete(wordPath(id))
}
