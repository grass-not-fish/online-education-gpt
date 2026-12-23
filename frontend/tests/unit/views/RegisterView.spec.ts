import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { AxiosAdapter } from 'axios'

import { apiClient } from '@/api/client'
import RegisterView from '@/views/auth/RegisterView.vue'

describe('RegisterView', () => {
  const originalAdapter = apiClient.defaults.adapter
  afterEach(() => { apiClient.defaults.adapter = originalAdapter; localStorage.clear() })

  it('disables browser suggestions on every registration field', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/register', component: RegisterView }],
    })
    await router.push('/register')
    const wrapper = mount(RegisterView, {
      global: { plugins: [createPinia(), router] },
    })

    expect(wrapper.get('form').attributes('autocomplete')).toBe('off')
    for (const input of wrapper.findAll('input')) {
      expect(input.attributes('autocomplete')).toBe('off')
      expect(input.attributes('autocorrect')).toBe('off')
      expect(input.attributes('autocapitalize')).toBe('off')
      expect(input.attributes('spellcheck')).toBe('false')
    }
    expect(wrapper.get('[name="nickname"]').attributes('placeholder')).toBe('请输入昵称')
    expect(wrapper.get('[name="email"]').attributes('placeholder')).toBe('请输入邮箱')
    expect(wrapper.get('[name="password"]').attributes('placeholder')).toBe('请输入 8 位字母与数字')
    expect(wrapper.get('[name="confirmPassword"]').attributes('placeholder')).toBe('请再次输入密码')
    expect(wrapper.get('[name="password"]').attributes('maxlength')).toBe('8')
    expect(wrapper.get('[name="confirmPassword"]').attributes('maxlength')).toBe('8')
  })

  it('registers successfully, navigates to login, and does not auto-login', async () => {
    const paths: string[] = []
    apiClient.defaults.adapter = (async (config) => {
      paths.push(config.url ?? '')
      return { config, data: { id: 'u1', email: 'new-user@example.com', nickname: '新学员', avatarFileId: null, gender: 'undisclosed', role: 'user' }, headers: {}, status: 201, statusText: 'Created' }
    }) satisfies AxiosAdapter
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/register', component: RegisterView },
        { path: '/login', component: { template: '<div>登录页</div>' } },
      ],
    })
    await router.push('/register')

    const wrapper = mount(RegisterView, {
      global: { plugins: [createPinia(), router] },
    })

    await wrapper.get('[name="nickname"]').setValue('新学员')
    await wrapper.get('[name="email"]').setValue('new-user@example.com')
    await wrapper.get('[name="password"]').setValue('learn123')
    await wrapper.get('[name="confirmPassword"]').setValue('learn123')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(router.currentRoute.value.fullPath).toBe('/login')
    expect(paths).toEqual(['/auth/register'])
    expect(localStorage.getItem('zhixu.auth.v1')).toBeNull()
  })

  it('shows a validation message when password confirmation differs', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/register', component: RegisterView }],
    })
    await router.push('/register')
    const wrapper = mount(RegisterView, {
      global: { plugins: [createPinia(), router] },
    })

    await wrapper.get('[name="nickname"]').setValue('新学员')
    await wrapper.get('[name="email"]').setValue('new-user@example.com')
    await wrapper.get('[name="password"]').setValue('learn123')
    await wrapper.get('[name="confirmPassword"]').setValue('learn124')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('两次输入的密码不一致')
    expect(router.currentRoute.value.fullPath).toBe('/register')
  })
})
