import { afterEach, describe, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'

import { apiClient, setAccessToken } from '@/api/client'
import { changePassword, login } from '@/services/authService'

const originalAdapter = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = originalAdapter; setAccessToken(null) })

describe('password change', () => {
  it('submits the current and new password, then signs in with the new password', async () => {
    const logins: string[] = []
    let changed = false
    apiClient.defaults.adapter = (async (config) => {
      const body = JSON.parse(config.data as string)
      if (config.url === '/me/password') {
        expect(config.headers.get('Authorization')).toBe('Bearer token-before')
        expect(body).toEqual({ currentPassword: 'OldPass1', newPassword: 'NewPass1' })
        changed = true
        return { config, data: {}, headers: {}, status: 204, statusText: 'No Content' }
      }
      expect(config.url).toBe('/auth/login')
      logins.push(body.password)
      expect(body.password === 'NewPass1' ? changed : !changed).toBe(true)
      return {
        config,
        data: { accessToken: changed ? 'token-after' : 'token-before', user: {
          id: 'user-1', email: 'user@example.com', nickname: '学员', avatarFileId: null,
          gender: 'undisclosed', role: 'user',
        } },
        headers: {}, status: 200, statusText: 'OK',
      }
    }) satisfies AxiosAdapter

    await login('user@example.com', 'OldPass1')
    await changePassword('user-1', 'OldPass1', 'NewPass1')
    const session = await login('user@example.com', 'NewPass1')
    expect(session.user.id).toBe('user-1')
    expect(logins).toEqual(['OldPass1', 'NewPass1'])
  })
})
