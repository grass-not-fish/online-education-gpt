import { createPinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'
import { createMemoryHistory, createRouter } from 'vue-router'
import { apiClient } from '@/api/client'
import CommunityDetailView from '@/views/user/CommunityDetailView.vue'

const original = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = original })
const author = { id: 'u1', nickname: '学员', avatarFileId: null }
const post = { id: 'p1', authorId: 'u1', author, content: '学习心得', imageFileId: null,
  createdAt: '2026-12-01T00:00:00Z', canDelete: false, likeCount: 1, liked: false,
  comments: [{ id: 'c1', postId: 'p1', authorId: 'u1', author, content: '评论',
    createdAt: '2026-12-01T00:00:00Z', canDelete: false, replies: [] }] }

describe('CommunityDetailView API', () => {
  it('sends guests to login from the comment and reply entries', async () => {
    apiClient.defaults.adapter = (async (config) => ({ config, data: post,
      status: 200, statusText: 'OK', headers: {} })) satisfies AxiosAdapter
    const router = createRouter({ history: createMemoryHistory(), routes: [
      { path: '/community/:id', component: CommunityDetailView },
      { path: '/login', component: { template: '<div>登录</div>' } },
    ] })
    await router.push('/community/p1')
    const wrapper = mount(CommunityDetailView, { global: { plugins: [createPinia(), router] } })
    await flushPromises()
    expect(wrapper.find('[data-comment-composer]').exists()).toBe(false)
    await wrapper.get('[data-comment-entry]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/login?redirect=/community/p1')
    wrapper.unmount()
  })
})
