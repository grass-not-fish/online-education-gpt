import { afterEach, describe, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'
import { apiClient } from '@/api/client'
import { getPostThread, listPublishedPosts, togglePostLike } from '@/services/communityService'

const original = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = original })
const author = { id: 'u1', nickname: '学员', avatarFileId: null }
const post = { id: 'p1', authorId: 'u1', author, content: '学习心得', imageFileId: null,
  createdAt: '2026-12-01T00:00:00Z', canDelete: false, likeCount: 2, liked: true,
  _count: { comments: 1 }, comments: [{ id: 'c1', postId: 'p1', authorId: 'u1', author,
    content: '评论', createdAt: '2026-12-01T00:00:00Z', canDelete: false,
    replies: [{ id: 'r1', authorId: 'u1', author, targetUserId: 'u1', targetUser: author,
      content: '回复', createdAt: '2026-12-01T00:00:00Z', canDelete: false }] }] }

describe('community API service', () => {
  it('maps a paged feed without exposing liker IDs', async () => {
    apiClient.defaults.adapter = (async (config) => ({ config, data: { items: [post], page: 1, pageSize: 20, total: 1 },
      status: 200, statusText: 'OK', headers: {} })) satisfies AxiosAdapter
    const items = await listPublishedPosts()
    expect(items[0]).toMatchObject({ likeCount: 2, commentCount: 1, author: { nickname: '学员' } })
    expect(items[0]).not.toHaveProperty('likedBy')
  })
  it('keeps replies under one root comment', async () => {
    apiClient.defaults.adapter = (async (config) => ({ config, data: post,
      status: 200, statusText: 'OK', headers: {} })) satisfies AxiosAdapter
    const thread = await getPostThread('p1')
    expect(thread?.comments[0]?.replies[0]).toMatchObject({ commentId: 'c1', targetUserId: 'u1' })
  })
  it('uses explicit DELETE to remove a like', async () => {
    apiClient.defaults.adapter = (async (config) => {
      expect(config.method).toBe('delete')
      expect(config.url).toBe('/community/posts/p1/like')
      return { config, data: { liked: false, likeCount: 1 }, status: 200, statusText: 'OK', headers: {} }
    }) satisfies AxiosAdapter
    await expect(togglePostLike('p1', 'u1', true)).resolves.toEqual({ liked: false, likeCount: 1 })
  })
})
