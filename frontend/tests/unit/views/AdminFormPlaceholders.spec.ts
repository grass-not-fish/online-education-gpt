import { createPinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'
import { apiClient } from '@/api/client'
import { createMemoryHistory, createRouter } from 'vue-router'

import ExamCreateView from '@/views/admin/exams/ExamCreateView.vue'
import QuestionCreateView from '@/views/admin/exams/QuestionCreateView.vue'

const mountForm = async (component: object, path: string) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path, component },
      { path: '/admin/questions', component: { template: '<div />' } },
      { path: '/admin/exams', component: { template: '<div />' } },
    ],
  })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(component, { global: { plugins: [createPinia(), router] } })
  await flushPromises()
  return wrapper
}

const original = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = original })

describe('admin form placeholders', () => {
  beforeEach(() => {
    apiClient.defaults.adapter = (async (config) => ({ config, data: [], status: 200, statusText: 'OK', headers: {} })) satisfies AxiosAdapter
  })

  it('guides question authoring fields', async () => {
    const wrapper = await mountForm(QuestionCreateView, '/admin/questions/create')

    expect(wrapper.get('#question-prompt').attributes('placeholder')).toBe('请输入题干内容')
    expect(wrapper.get('input[aria-label="选项 A"]').attributes('placeholder')).toBe('请输入选项内容')
    expect(wrapper.get('#question-explanation').attributes('placeholder')).toBe('请输入答案解析（可选）')
    expect(wrapper.get('#question-score').attributes('placeholder')).toBe('例如：10')
  })

  it('guides exam authoring fields', async () => {
    const wrapper = await mountForm(ExamCreateView, '/admin/exams/create')

    expect(wrapper.get('#exam-title').attributes('placeholder')).toBe('请输入考试标题')
    expect(wrapper.get('#exam-description').attributes('placeholder')).toBe('说明考试范围与要求')
    expect(wrapper.get('#exam-duration').attributes('placeholder')).toBe('例如：60')
    expect(wrapper.get('#exam-pass').attributes('placeholder')).toBe('请输入及格分')
  })
})
