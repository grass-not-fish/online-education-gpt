import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, afterEach, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'
import { apiClient } from '@/api/client'
import { useExamStore } from '@/stores/examStore'

const original = apiClient.defaults.adapter
beforeEach(() => setActivePinia(createPinia()))
afterEach(() => { apiClient.defaults.adapter = original })
const ok = (config: Parameters<AxiosAdapter>[0], data: unknown) =>
  ({ config, data, status: 200, statusText: 'OK', headers: {} })

it('restores an in-progress attempt, saves a snapshot answer and submits only once', async () => {
  const calls: string[] = []
  let resolveSubmit: ((value: ReturnType<typeof ok>) => void) | undefined
  apiClient.defaults.adapter = (async (config) => {
    calls.push(config.url ?? '')
    if (config.url === '/exams/e1') return ok(config, { id: 'e1', title: '考试', description: '', durationMinutes: 10,
      totalScore: 5, passScore: 3, questions: [{ id: 'snapshot-1', orderNo: 1, type: 'single',
        stem: '题目', options: [{ id: 'option-1', text: 'A' }], score: 5 }] })
    if (config.url === '/me/exam-attempts') return ok(config, { items: [{ id: 'a1', examId: 'e1', status: 'in_progress' }], total: 1 })
    if (config.url === '/exam-attempts/a1') return ok(config, { id: 'a1', examId: 'e1', status: 'in_progress',
      deadlineAt: '2099-01-01T00:00:00Z', serverTime: '2026-12-01T00:00:00Z', questions: [
        { id: 'snapshot-1', selectedOptionIds: ['option-1'] }] })
    if (config.url === '/attempts/a1/answers/snapshot-1') return ok(config, { questionSnapshotId: 'snapshot-1', selectedOptionIds: ['option-1'] })
    if (config.url === '/attempts/a1/submit') return new Promise((resolve) => { resolveSubmit = resolve })
    throw new Error(`Unexpected ${config.url}`)
  }) satisfies AxiosAdapter
  const store = useExamStore()
  await store.loadExam('e1', 'u1')
  expect(store.currentAttempt?.id).toBe('a1')
  await store.saveAnswer('snapshot-1', ['option-1'])
  const first = store.submit('u1', { 'snapshot-1': ['option-1'] })
  await expect(store.submit('u1', {})).rejects.toThrow('正在交卷')
  expect(calls.filter((path) => path === '/attempts/a1/submit')).toHaveLength(1)
  resolveSubmit?.(ok({} as Parameters<AxiosAdapter>[0], { id: 'a1', examId: 'e1', status: 'submitted',
    score: 5, passed: true, submittedAt: '2026-12-01T00:01:00Z', questions: [] }))
  await expect(first).resolves.toMatchObject({ score: 5, passed: true })
})

it('reuses the submission key after a network timeout', async () => {
  const keys: string[] = []
  apiClient.defaults.adapter = (async (config) => {
    if (config.url === '/attempts/a1/submit') {
      keys.push(String(config.headers.get('Idempotency-Key')))
      if (keys.length === 1) throw new Error('timeout')
      return ok(config, { id: 'a1', examId: 'e1', status: 'submitted', score: 0, passed: false, questions: [] })
    }
    throw new Error(`Unexpected ${config.url}`)
  }) satisfies AxiosAdapter
  const store = useExamStore()
  store.currentAttempt = { id: 'a1', examId: 'e1', status: 'in_progress', deadlineAt: '2099-01-01',
    serverTime: '', submittedAt: null, score: null, passed: null, questions: [] }
  await expect(store.submit('u1', {})).rejects.toThrow('timeout')
  await expect(store.submit('u1', {})).resolves.toMatchObject({ status: 'submitted' })
  expect(keys[0]).toBeTruthy()
  expect(keys[1]).toBe(keys[0])
})
