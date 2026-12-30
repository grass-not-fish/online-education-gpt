import { afterEach, describe, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'

import { apiClient } from '@/api/client'
import { uploadAdminImageRequest, uploadAdminMediaRequest } from '@/api/uploads'

const originalAdapter = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = originalAdapter })

describe('admin image upload', () => {
  it('sends public visibility before the file so the server can expose the cover preview', async () => {
    apiClient.defaults.adapter = (async (config) => {
      expect(config.url).toBe('/admin/uploads/images')
      expect(config.data).toBeInstanceOf(FormData)
      expect(Array.from((config.data as FormData).keys())).toEqual(['visibility', 'file'])
      expect((config.data as FormData).get('visibility')).toBe('public')
      return { config, data: { id: 'file-1' }, headers: {}, status: 201, statusText: 'Created' }
    }) satisfies AxiosAdapter

    await expect(uploadAdminImageRequest(new File(['image'], 'cover.png', { type: 'image/png' }))).resolves.toBe('file-1')
  })
})

describe('admin media upload', () => {
  it('allows a large video upload to continue beyond the default request timeout', async () => {
    apiClient.defaults.adapter = (async (config) => {
      expect(config.url).toBe('/admin/uploads/media')
      expect(config.timeout).toBe(0)
      expect((config.data as FormData).get('file')).toBeInstanceOf(File)
      return { config, data: { id: 'media-1' }, headers: {}, status: 201, statusText: 'Created' }
    }) satisfies AxiosAdapter

    await expect(uploadAdminMediaRequest(new File(['video'], 'lesson.mp4', { type: 'video/mp4' }))).resolves.toBe('media-1')
    expect(apiClient.defaults.timeout).toBe(10_000)
  })
})
