import { createPinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'
import { createMemoryHistory, createRouter } from 'vue-router'
import { apiClient } from '@/api/client'
import { useAuthStore } from '@/stores/authStore'
import ExamTakingView from '@/views/user/ExamTakingView.vue'

const original = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = original })
const ok = (config: Parameters<AxiosAdapter>[0], data: unknown) =>
  ({ config, data, status: 200, statusText: 'OK', headers: {} })

it('restores saved answers and shows the server grade after submission', async () => {
  const paths: string[] = []
  apiClient.defaults.adapter = (async (config) => {
    paths.push(config.url ?? '')
    if (config.url === '/exams/e1') return ok(config, { id: 'e1', title: '测试', description: '',
      durationMinutes: 10, totalScore: 10, passScore: 6, questions: [{ id: 'q1', orderNo: 1,
        type: 'single', stem: '题目', options: [{ id: 'A', text: '选项 A' }], score: 10 }] })
    if (config.url === '/me/exam-attempts') return ok(config, { items: [{ id: 'a1', examId: 'e1', status: 'in_progress' }], total: 1 })
    if (config.url === '/exam-attempts/a1') return ok(config, { id: 'a1', examId: 'e1',
      status: 'in_progress', deadlineAt: '2099-01-01T00:00:00Z', serverTime: new Date().toISOString(),
      questions: [{ id: 'q1', selectedOptionIds: ['A'] }] })
    if (config.url === '/attempts/a1/submit') return ok(config, { id: 'a1', examId: 'e1',
      status: 'submitted', deadlineAt: '2099-01-01T00:00:00Z', serverTime: new Date().toISOString(),
      submittedAt: '2026-12-01', score: 10, passed: true, questions: [{ id: 'q1',
        selectedOptionIds: ['A'], correctOptionIds: ['A'], explanation: '服务端解析' }] })
    throw new Error(`Unexpected ${config.url}`)
  }) satisfies AxiosAdapter
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/exams/:id/take', component: ExamTakingView },
  ] })
  await router.push('/exams/e1/take')
  await router.isReady()
  const pinia = createPinia()
  const auth = useAuthStore(pinia)
  auth.session = { userId: 'u1', role: 'user', signedInAt: '' }
  const wrapper = mount(ExamTakingView, { global: { plugins: [pinia, router] } })
  await flushPromises()
  expect(wrapper.get('[data-answer-progress]').text()).toContain('1 / 1')
  await wrapper.get('[data-submit-exam]').trigger('click')
  await flushPromises()
  expect(wrapper.get('[data-exam-result]').text()).toContain('10 / 10')
  expect(wrapper.text()).toContain('服务端解析')
  expect(paths).toContain('/attempts/a1/submit')
  wrapper.unmount()
})
