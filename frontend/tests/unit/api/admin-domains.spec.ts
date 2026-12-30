import { AxiosError, type AxiosAdapter } from 'axios'
import { afterEach, expect, it } from 'vitest'
import { apiClient } from '@/api/client'
import { createPromotion, updatePromotion } from '@/services/promotionService'
import { setCouponEnabled } from '@/services/couponService'
import { createQuestion, updateQuestion } from '@/services/questionService'
import { createExam, getExam, updateExam } from '@/services/examService'
import { createBlockedWord, listBlockedWords, updateBlockedWord } from '@/services/blockedWordService'

const original = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = original })
const response = (config: Parameters<AxiosAdapter>[0], data: unknown) =>
  ({ config, data, status: 200, statusText: 'OK', headers: {} })

it('sends promotion version on edit', async () => {
  const calls: Array<{ url?: string; body: Record<string, unknown> }> = []
  apiClient.defaults.adapter = (async (config) => {
    const body = JSON.parse(config.data as string) as Record<string, unknown>
    calls.push({ url: config.url, body })
    return response(config, { id: 'p1', courseId: 'c1', type: 'group-buy', price: 100,
      version: 2, startAt: '', endAt: '', groupBuyRule: { targetSize: 2 }, lifecycle: 'upcoming' })
  }) satisfies AxiosAdapter
  await createPromotion({ courseId: 'c1', type: 'group-buy', title: '拼团', price: 100,
    targetSize: 2, startAt: '2027-01-01T00:00:00Z', endAt: '2027-01-02T00:00:00Z' })
  await updatePromotion('p1', { type: 'group-buy', title: '拼团', price: 100,
    targetSize: 2, startAt: '2027-01-01T00:00:00Z', endAt: '2027-01-02T00:00:00Z' })
  expect(calls[0]).toMatchObject({ url: '/admin/promotions', body: { title: '拼团' } })
  expect(calls[1]).toMatchObject({ url: '/admin/promotions/p1', body: { version: 2, courseId: 'c1', title: '拼团' } })
})

it('sends coupon version through If-Match', async () => {
  const calls: Array<{ url?: string; match: unknown }> = []
  apiClient.defaults.adapter = (async (config) => {
    calls.push({ url: config.url, match: config.headers.get('If-Match') })
    return response(config, { id: 'cp1', version: 4, enabled: true })
  }) satisfies AxiosAdapter
  await setCouponEnabled('cp1', true, 3)
  expect(calls).toEqual([{ url: '/admin/coupon-templates/cp1/enable', match: '3' }])
})

it('maps question answers to backend option flags', async () => {
  let body: Record<string, unknown> = {}
  apiClient.defaults.adapter = (async (config) => {
    body = JSON.parse(config.data as string) as Record<string, unknown>
    return response(config, { id: 'q1', type: 'single', stem: '题目', explanation: '', score: 2,
      enabled: true, createdAt: '', options: [{ id: 'x', text: '甲', isCorrect: true }, { id: 'y', text: '乙', isCorrect: false }] })
  }) satisfies AxiosAdapter
  const question = await createQuestion({ type: 'single-choice', prompt: '题目', explanation: '', score: 2,
    enabled: true, correctAnswer: ['A'], options: [{ id: 'A', label: 'A', content: '甲' }, { id: 'B', label: 'B', content: '乙' }] })
  expect(body).toMatchObject({ type: 'single', stem: '题目', options: [{ text: '甲', isCorrect: true }, { text: '乙', isCorrect: false }] })
  expect(question.correctAnswer).toEqual(['x'])
})

it('creates an exam draft and reads the server snapshot', async () => {
  let body: Record<string, unknown> = {}
  apiClient.defaults.adapter = (async (config) => {
    body = JSON.parse(config.data as string) as Record<string, unknown>
    return response(config, { id: 'e1', title: '考试', description: '', durationMinutes: 30,
      passScore: 1, totalScore: 2, status: 'draft', createdAt: '', questions: [], snapshots: [] })
  }) satisfies AxiosAdapter
  const exam = await createExam({ title: '考试', description: '', durationMinutes: 30,
    passScore: 1, status: 'draft', questionIds: ['q1'] })
  expect(body).toEqual({ title: '考试', description: '', durationMinutes: 30, passScore: 1, questionIds: ['q1'] })
  expect(exam.status).toBe('draft')
})

it('creates a blocked word through admin API', async () => {
  let body: Record<string, unknown> = {}
  apiClient.defaults.adapter = (async (config) => {
    body = JSON.parse(config.data as string) as Record<string, unknown>
    return response(config, { id: 'w1', word: 'spam', enabled: true, version: 1, createdAt: '' })
  }) satisfies AxiosAdapter
  const word = await createBlockedWord('spam')
  expect(body).toEqual({ word: 'spam' })
  expect(word.value).toBe('spam')
})

it('edits a question without resubmitting its fixed score', async () => {
  let body: Record<string, unknown> = {}
  apiClient.defaults.adapter = (async (config) => {
    body = JSON.parse(config.data as string) as Record<string, unknown>
    return response(config, { id: 'q1', type: 'single', stem: '新题干', explanation: '', score: 2,
      enabled: true, createdAt: '', options: [{ id: 'x', text: '甲', isCorrect: true }, { id: 'y', text: '乙', isCorrect: false }] })
  }) satisfies AxiosAdapter
  await updateQuestion('q1', { type: 'single-choice', prompt: '新题干', explanation: '', score: 99,
    enabled: true, correctAnswer: ['A'], options: [{ id: 'A', label: 'A', content: '甲' }, { id: 'B', label: 'B', content: '乙' }] })
  expect(body).toMatchObject({ stem: '新题干', options: [{ text: '甲', isCorrect: true }, { text: '乙', isCorrect: false }] })
  expect(body).not.toHaveProperty('score')
})

it('updates an exam draft with ordered question IDs', async () => {
  let body: Record<string, unknown> = {}
  apiClient.defaults.adapter = (async (config) => {
    body = JSON.parse(config.data as string) as Record<string, unknown>
    return response(config, { id: 'e1', title: '新版', description: '', durationMinutes: 30,
      passScore: 1, totalScore: 2, status: 'draft', createdAt: '', questions: [], snapshots: [] })
  }) satisfies AxiosAdapter
  await updateExam('e1', { title: '新版', description: '', durationMinutes: 30,
    passScore: 1, status: 'draft', questionIds: ['q2', 'q1'] })
  expect(body).toEqual({ title: '新版', description: '', durationMinutes: 30, passScore: 1,
    questionIds: ['q2', 'q1'] })
})

it('reads published exam answers from frozen snapshots', async () => {
  apiClient.defaults.adapter = (async (config) => response(config, { id: 'e1', title: '考试',
    description: '', durationMinutes: 30, passScore: 1, totalScore: 2, status: 'published',
    createdAt: '', questions: [{ questionId: 'q1', question: { id: 'q1', type: 'single', stem: '后来改的题目',
      explanation: '', score: 2, enabled: true, createdAt: '', options: [] } }],
    snapshots: [{ id: 's1', type: 'single', stem: '发布时题目', explanation: '原解析', score: 2,
      options: [{ id: 'o1', text: '甲' }], correctOptionIds: ['o1'] }] })) satisfies AxiosAdapter
  const exam = await getExam('e1')
  expect(exam?.questions[0]).toMatchObject({ id: 's1', prompt: '发布时题目',
    correctAnswer: ['o1'], explanation: '原解析' })
})

it('surfaces a forbidden admin response', async () => {
  apiClient.defaults.adapter = (async (config) => {
    const denied = { config, status: 403, statusText: 'Forbidden', headers: {},
      data: { code: 'FORBIDDEN', message: '无权访问' } }
    throw new AxiosError('Forbidden', 'ERR_BAD_REQUEST', config, undefined, denied)
  }) satisfies AxiosAdapter
  await expect(createBlockedWord('new')).rejects.toMatchObject({ status: 403, message: '无权访问' })
})

it('renames a blocked word using the server version', async () => {
  const calls: Array<{ url?: string; body?: Record<string, unknown> }> = []
  apiClient.defaults.adapter = (async (config) => {
    calls.push({ url: config.url, body: config.data ? JSON.parse(config.data as string) as Record<string, unknown> : undefined })
    return response(config, config.method === 'get' ? { items: [{ id: 'w1', word: '旧词', enabled: true,
      version: 2, createdAt: '' }] } : { id: 'w1', word: '新词', enabled: true, version: 3, createdAt: '' })
  }) satisfies AxiosAdapter
  await listBlockedWords()
  const word = await updateBlockedWord('w1', '新词')
  expect(calls[1]).toMatchObject({ url: '/admin/blocked-words/w1', body: { word: '新词', version: 2 } })
  expect(word.value).toBe('新词')
})
