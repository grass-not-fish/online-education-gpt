import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { AxiosAdapter } from 'axios'

import { apiClient } from '@/api/client'
import { useAuthStore } from '@/stores/authStore'
import LoginView from '@/views/auth/LoginView.vue'

describe('LoginView', () => {
  it('disables browser input suggestions without changing field semantics', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/login', component: LoginView }],
    })
    await router.push('/login')
    const wrapper = mount(LoginView, { global: { plugins: [createPinia(), router] } })

    expect(wrapper.get('form').attributes('autocomplete')).toBe('off')
    for (const selector of ['[name="email"]', '[name="password"]']) {
      const input = wrapper.get(selector)
      expect(input.attributes('autocomplete')).toBe('off')
      expect(input.attributes('autocorrect')).toBe('off')
      expect(input.attributes('autocapitalize')).toBe('off')
      expect(input.attributes('spellcheck')).toBe('false')
    }
    expect(wrapper.get('[name="email"]').attributes('type')).toBe('email')
    expect(wrapper.get('[name="password"]').attributes('type')).toBe('password')
    expect(wrapper.get('[name="email"]').attributes('placeholder')).toBe('请输入邮箱')
    expect(wrapper.get('[name="password"]').attributes('placeholder')).toBe('请输入 8 位密码')
    expect(wrapper.get('[name="password"]').attributes('maxlength')).toBe('8')
    await wrapper.get('[name="password"]').setValue('Demo1234')
    const visibilityButton = wrapper.get('[data-password-visibility]')
    expect(visibilityButton.attributes('aria-label')).toBe('显示密码')
    expect(visibilityButton.text()).toBe('')
    expect(visibilityButton.find('svg').exists()).toBe(true)
    await visibilityButton.trigger('click')
    expect(wrapper.get('[name="password"]').attributes('type')).toBe('text')
    expect(wrapper.get('[name="password"]').element).toHaveProperty('value', 'Demo1234')
    expect(visibilityButton.attributes('aria-label')).toBe('隐藏密码')
    await visibilityButton.trigger('click')
    expect(wrapper.get('[name="password"]').attributes('type')).toBe('password')
  })

  it('logs in through the API and follows a safe user redirect', async () => {
    const originalAdapter = apiClient.defaults.adapter
    const paths: string[] = []
    apiClient.defaults.adapter = (async (config) => {
      paths.push(config.url ?? '')
      return { config, data: { accessToken: 'token-1', user: { id: 'u1', email: 'user@example.com', nickname: '学员', avatarFileId: null, gender: 'undisclosed', role: 'user' } }, headers: {}, status: 200, statusText: 'OK' }
    }) satisfies AxiosAdapter
    try {
      const router = createRouter({ history: createMemoryHistory(), routes: [
        { path: '/login', component: LoginView },
        { path: '/checkout/course-1', component: { template: '<div />' } },
      ] })
      await router.push('/login?redirect=/checkout/course-1')
      const pinia = createPinia()
      const wrapper = mount(LoginView, { global: { plugins: [pinia, router] } })
      await wrapper.get('[name="email"]').setValue('user@example.com')
      await wrapper.get('[name="password"]').setValue('abc12345')
      await wrapper.get('form').trigger('submit')
      await flushPromises()
      expect(paths).toEqual(['/auth/login'])
      expect(router.currentRoute.value.fullPath).toBe('/checkout/course-1')
      expect(useAuthStore(pinia).currentUser).not.toHaveProperty('password')
      expect(localStorage.getItem('zhixu.auth.v1')).toBeNull()
    } finally {
      apiClient.defaults.adapter = originalAdapter
      localStorage.clear()
    }
  })
})
