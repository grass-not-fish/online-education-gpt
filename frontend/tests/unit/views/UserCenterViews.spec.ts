import { createPinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'
import { createMemoryHistory, createRouter } from 'vue-router'

import { apiClient, setAccessToken } from '@/api/client'
import { useAuthStore } from '@/stores/authStore'
import type { AuthSession } from '@/types/auth'
import FavoritesView from '@/views/user-center/FavoritesView.vue'
import PasswordView from '@/views/user-center/PasswordView.vue'
import ProfileView from '@/views/user-center/ProfileView.vue'
import StudyRecordsView from '@/views/user-center/StudyRecordsView.vue'

const session: AuthSession = {
  userId: 'user-demo',
  role: 'user',
  signedInAt: '2026-11-06T00:00:00.000Z',
}

const mountCenterView = async (component: object, path: string) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path, component },
      { path: '/courses', component: { template: '<div>课程列表</div>' } },
      { path: '/courses/:id', component: { template: '<div>课程详情</div>' } },
      { path: '/courses/:id/learn', component: { template: '<div>课程学习</div>' } },
    ],
  })
  await router.push(path)
  await router.isReady()
  const pinia = createPinia()
  const authStore = useAuthStore(pinia)
  authStore.session = session
  authStore.currentUser = { id: 'user-demo', email: 'user@example.com', nickname: '学员', avatar: '', gender: 'unspecified', role: 'user' }
  const wrapper = mount(component, { global: { plugins: [pinia, router] } })
  await flushPromises()
  return wrapper
}

describe('user center views', () => {
  const originalAdapter = apiClient.defaults.adapter
  afterEach(() => { apiClient.defaults.adapter = originalAdapter; setAccessToken(null) })
  beforeEach(() => {
  })

  it('shows learning progress and continues from the last visited chapter', async () => {
    apiClient.defaults.adapter = (async (config) => ({ config, data: { items: [{
      id: 'learning-user-center', courseId: 'course-typescript',
      course: { id: 'course-typescript', title: 'TypeScript 系统入门', type: 'video',
        coverFileId: null, summary: '简介', instructor: '讲师', originalPrice: 20000,
        salePrice: 10000, status: 'published', createdAt: '2026-11-06T00:00:00Z' },
      visitedChapterIds: ['chapter-ts-1'], lastChapterId: 'chapter-ts-1',
      lastVisitedAt: '2026-11-06T03:00:00.000Z', completed: false,
      progress: { visited: 1, total: 2, percent: 50 },
    }], page: 1, pageSize: 20, total: 1 }, headers: {}, status: 200, statusText: 'OK' })) satisfies AxiosAdapter

    const wrapper = await mountCenterView(StudyRecordsView, '/user/study-records')

    expect(wrapper.text()).toContain('TypeScript 系统入门')
    expect(wrapper.text()).toContain('50%')
    expect(wrapper.get('[data-continue-learning]').attributes('href')).toBe(
      '/courses/course-typescript/learn',
    )
  })

  it('lists only the current learner course favorites', async () => {
    apiClient.defaults.adapter = (async (config) => ({ config, data: { items: [{
      id: 'course-typescript', title: 'TypeScript 系统入门', type: 'video',
      coverFileId: null, summary: '简介', instructor: '讲师', originalPrice: 20000,
      salePrice: 10000, status: 'published', createdAt: '2026-11-06T00:00:00Z',
    }], page: 1, pageSize: 20, total: 1 }, headers: {}, status: 200, statusText: 'OK' })) satisfies AxiosAdapter

    const wrapper = await mountCenterView(FavoritesView, '/user/favorites')

    expect(wrapper.text()).toContain('TypeScript 系统入门')
    expect(wrapper.text()).not.toContain('结构化写作课')
  })

  it('keeps email read-only while saving the permitted profile fields', async () => {
    const calls: string[] = []
    apiClient.defaults.adapter = (async (config) => {
      calls.push(config.url ?? '')
      if (config.url === '/me/uploads/images') return { config, data: { fileId: 'file-1' }, headers: {}, status: 201, statusText: 'Created' }
      expect(JSON.parse(config.data as string)).toEqual({ nickname: '进阶学员', gender: 'undisclosed', avatarFileId: 'file-1' })
      return { config, data: { id: 'user-demo', email: 'user@example.com', nickname: '进阶学员', avatarFileId: 'file-1', gender: 'undisclosed', role: 'user' }, headers: {}, status: 200, statusText: 'OK' }
    }) satisfies AxiosAdapter
    const wrapper = await mountCenterView(ProfileView, '/user/profile')

    expect(wrapper.get('[data-profile-email]').attributes()).toHaveProperty('readonly')
    expect(wrapper.get('[data-profile-nickname]').attributes('placeholder')).toBe('请输入昵称')
    const avatarPicker = wrapper.get('[data-avatar-picker]')
    expect(avatarPicker.element.tagName).toBe('LABEL')
    expect(avatarPicker.find('[data-user-avatar]').exists()).toBe(true)
    expect(avatarPicker.find('[data-profile-avatar]').exists()).toBe(true)
    await wrapper.get('[data-profile-nickname]').setValue('进阶学员')
    const avatarInput = wrapper.get('[data-profile-avatar]')
    Object.defineProperty(avatarInput.element, 'files', { configurable: true, value: [new File(['image'], 'avatar.png', { type: 'image/png' })] })
    await avatarInput.trigger('change')
    expect(wrapper.text()).toContain('已选择：avatar.png')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('资料已保存')
    expect(wrapper.get('[data-avatar-picker] img').attributes('src')).toBe('/api/files/file-1')
    expect(calls).toEqual(['/me/uploads/images', '/me/profile'])
  })

  it('explains the expected values in password inputs', async () => {
    const wrapper = await mountCenterView(PasswordView, '/user/password')
    const fields = wrapper.findAll('input[type="password"]')

    expect(fields.map((field) => field.attributes('placeholder'))).toEqual([
      '请输入当前密码',
      '请输入 8 位字母与数字',
      '请再次输入新密码',
    ])
    expect(fields.map((field) => field.attributes('maxlength'))).toEqual(['8', '8', '8'])
    const visibilityButtons = wrapper.findAll('[data-password-visibility]')
    expect(visibilityButtons).toHaveLength(3)
    expect(visibilityButtons.every((button) => button.text() === '' && button.find('svg').exists())).toBe(true)
    await fields[1]!.setValue('Demo1234')
    await visibilityButtons[1]!.trigger('click')
    expect(fields.map((field) => field.attributes('type'))).toEqual(['password', 'text', 'password'])
    expect(fields[1]!.element).toHaveProperty('value', 'Demo1234')
    expect(visibilityButtons[1]!.attributes('aria-label')).toBe('隐藏新密码')
    await visibilityButtons[1]!.trigger('click')
    expect(fields[1]!.attributes('type')).toBe('password')
  })
})
