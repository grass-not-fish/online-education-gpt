import { afterEach, describe, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'

import { apiClient } from '@/api/client'
import { uploadAdminImageRequest } from '@/api/uploads'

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
