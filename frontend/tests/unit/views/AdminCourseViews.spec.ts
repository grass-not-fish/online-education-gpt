import { createPinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'
import { createMemoryHistory, createRouter } from 'vue-router'
import { apiClient } from '@/api/client'
import CourseListAdminView from '@/views/admin/courses/CourseListAdminView.vue'
import CourseWorkspaceView from '@/views/admin/courses/CourseWorkspaceView.vue'

const original = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = original })
const dto = { id: 'c1', title: '服务端课程', type: 'article', coverFileId: null,
  summary: '简介', descriptionHtml: '<p>说明</p>', instructor: '讲师', originalPrice: 1000,
  salePrice: 800, status: 'draft', createdAt: '', typeLocked: true, version: 2,
  chapters: [{ id: 'ch1', title: '第一章', order: 1, type: 'article', mediaFileId: null, contentHtml: '<p>内容</p>' }] }
const ok = (config: Parameters<AxiosAdapter>[0], data: unknown) =>
  ({ config, data, status: 200, statusText: 'OK', headers: {} })
const mountAt = async (path: string, component: object) => {
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/admin/courses', component: CourseListAdminView },
    { path: '/admin/courses/create', name: 'admin-course-create', component: CourseWorkspaceView },
    { path: '/admin/courses/:id', name: 'admin-course-detail', component: CourseWorkspaceView },
  ] })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(component, { global: { plugins: [createPinia(), router] } })
  await flushPromises()
  return wrapper
}

it('lists server courses with their chapter count and status', async () => {
  apiClient.defaults.adapter = (async (config) => ok(config, { items: [{ ...dto, chaptersCount: 1 }], total: 1, page: 1 })) satisfies AxiosAdapter
  const wrapper = await mountAt('/admin/courses', CourseListAdminView)
  expect(wrapper.text()).toContain('服务端课程')
  expect(wrapper.text()).toContain('1 个章节')
  expect(wrapper.text()).toContain('草稿')
})

it.each([
  ['draft', '发布', 'publish', 'published', '已发布'],
  ['published', '下架', 'offline', 'downlisted', '已下架'],
] as const)('shows %s course status action and updates the row', async (status, label, endpoint, nextStatus, nextLabel) => {
  const current = { ...dto, status, type: 'video', chapters: [] }
  const calls: string[] = []
  apiClient.defaults.adapter = (async (config) => {
    calls.push(`${config.method} ${config.url}`)
    if (config.url === '/admin/courses') return ok(config, { items: [{ ...current, chaptersCount: 0 }], total: 1, page: 1 })
    if (config.url === `/admin/courses/c1/${endpoint}`) {
      expect(config.headers?.['If-Match']).toBe('2')
      return ok(config, { ...current, status: nextStatus, version: 3 })
    }
    return ok(config, current)
  }) satisfies AxiosAdapter
  const wrapper = await mountAt('/admin/courses', CourseListAdminView)
  await wrapper.get('[data-course-status-action]').trigger('click')
  expect(wrapper.get('[role="dialog"]').text()).toContain(`${label}课程`)
  await wrapper.get('[data-confirm-action]').trigger('click')
  await flushPromises()

  expect(calls).toContain(`post /admin/courses/c1/${endpoint}`)
  expect(wrapper.get('tbody tr').text()).toContain(nextLabel)
  wrapper.unmount()
})

it('reads the versioned course and locks its type after the first chapter', async () => {
  apiClient.defaults.adapter = (async (config) => ok(config, dto)) satisfies AxiosAdapter
  const wrapper = await mountAt('/admin/courses/c1', CourseWorkspaceView)
  expect(wrapper.get('#course-title').element).toHaveProperty('value', '服务端课程')
  expect(wrapper.get('#course-type').attributes('disabled')).toBeDefined()
  expect(wrapper.text()).toContain('保存首个章节后，课程类型已锁定')
})

it('clears the chosen video file after saving a chapter', async () => {
  const videoCourse = { ...dto, type: 'video', typeLocked: false, chapters: [] }
  apiClient.defaults.adapter = (async (config) => {
    if (config.url === '/admin/uploads/media') return ok(config, { id: 'media-1' })
    if (config.method === 'post' && config.url === '/admin/courses/c1/chapters') {
      return ok(config, { ...videoCourse, typeLocked: true, version: 3,
        chapters: [{ id: 'ch2', title: '视频章节', order: 1, type: 'video', mediaFileId: 'media-1', contentHtml: null }] })
    }
    return ok(config, videoCourse)
  }) satisfies AxiosAdapter
  const wrapper = await mountAt('/admin/courses/c1?step=chapters', CourseWorkspaceView)
  const input = wrapper.get('#chapter-content')
  Object.defineProperty(input.element, 'files', {
    configurable: true,
    value: [new File(['video'], 'chapter.mp4', { type: 'video/mp4' })],
  })
  Object.defineProperty(input.element, 'value', {
    configurable: true,
    writable: true,
    value: 'C:\\fakepath\\chapter.mp4',
  })
  await input.trigger('change')
  await flushPromises()
  await wrapper.get('#chapter-title').setValue('视频章节')
  await wrapper.get('.chapter-form').trigger('submit')
  await wrapper.get('[data-confirm-action]').trigger('click')
  await flushPromises()

  expect((input.element as HTMLInputElement).value).toBe('')
  expect(wrapper.text()).not.toContain('媒体文件已上传')
  wrapper.unmount()
})
