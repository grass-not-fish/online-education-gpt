import { afterEach, describe, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'

import { apiClient, setAccessToken } from '@/api/client'
import { uploadUserImage } from '@/services/imageUploadService'
import { updateUserProfile } from '@/services/authService'
import { createPostRequest } from '@/api/community'

const originalAdapter = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = originalAdapter; setAccessToken(null) })

describe('user image upload', () => {
  it('uploads multipart bytes before submitting an avatar fileId and mapped gender', async () => {
    const calls: string[] = []
    apiClient.defaults.adapter = (async (config) => {
      calls.push(config.url ?? '')
      if (config.url === '/me/uploads/images') {
        expect(config.data).toBeInstanceOf(FormData)
        expect((config.data as FormData).get('file')).toBeInstanceOf(File)
        return { config, data: { fileId: 'file-1' }, headers: {}, status: 201, statusText: 'Created' }
      }
      expect(JSON.parse(config.data as string)).toEqual({ nickname: '新昵称', gender: 'undisclosed', avatarFileId: 'file-1' })
      return { config, data: { id: 'user-1', email: 'user@example.com', nickname: '新昵称', avatarFileId: 'file-1', gender: 'undisclosed', role: 'user' }, headers: {}, status: 200, statusText: 'OK' }
    }) satisfies AxiosAdapter
    setAccessToken('token')
    const fileId = await uploadUserImage(new File([new Uint8Array([137, 80, 78, 71])], 'avatar.png', { type: 'image/png' }))
    const profile = await updateUserProfile('user-1', { nickname: ' 新昵称 ', gender: 'unspecified', avatarFileId: fileId })
    expect(profile).toMatchObject({ avatar: '/api/files/file-1', gender: 'unspecified' })
    expect(calls).toEqual(['/me/uploads/images', '/me/profile'])
  })

  it('uploads a post image before sending its fileId', async () => {
    const calls: string[] = []
    apiClient.defaults.adapter = (async (config) => {
      calls.push(config.url ?? '')
      if (config.url === '/me/uploads/images') return { config, data: { fileId: 'file-2' }, headers: {}, status: 201, statusText: 'Created' }
      expect(JSON.parse(config.data as string)).toEqual({ content: '学习笔记', imageFileId: 'file-2' })
      return { config, data: { id: 'post-1' }, headers: {}, status: 201, statusText: 'Created' }
    }) satisfies AxiosAdapter
    setAccessToken('token')
    const fileId = await uploadUserImage(new File(['image'], 'post.webp', { type: 'image/webp' }))
    expect(await createPostRequest('学习笔记', fileId)).toEqual({ id: 'post-1' })
    expect(calls).toEqual(['/me/uploads/images', '/community/posts'])
  })

  it('rejects unsupported and oversized files before network transfer', async () => {
    let calls = 0
    apiClient.defaults.adapter = (async (config) => { calls += 1; return { config, data: {}, headers: {}, status: 200, statusText: 'OK' } }) satisfies AxiosAdapter
    await expect(uploadUserImage(new File(['x'], 'x.txt', { type: 'text/plain' }))).rejects.toThrow('仅支持')
    await expect(uploadUserImage(new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'x.png', { type: 'image/png' }))).rejects.toThrow('2 MB')
    expect(calls).toBe(0)
  })
})
