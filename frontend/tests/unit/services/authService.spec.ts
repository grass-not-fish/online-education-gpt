import { afterEach, describe, expect, it } from 'vitest'
import { AxiosError, type AxiosAdapter } from 'axios'

import { apiClient, setAccessToken } from '@/api/client'
import { initializeAuth, login, logout, register } from '@/services/authService'
import { stopIdleSession } from '@/services/sessionIdle'

const user = { id: 'user-1', email: 'learner@example.com', nickname: '学员', avatarFileId: null, gender: 'undisclosed', role: 'user' }
const originalAdapter = apiClient.defaults.adapter
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
  setAccessToken(null)
  stopIdleSession()
  localStorage.clear()
})

describe('auth service API', () => {
  it('logs in through the API and keeps only a public user in memory', async () => {
    const paths: string[] = []
    apiClient.defaults.adapter = (async (config) => {
      paths.push(config.url ?? '')
      if (config.url === '/auth/login') {
        expect(config.data).toBe('{"email":"learner@example.com","password":"abc12345"}')
        return { config, data: { accessToken: 'token-1', user }, headers: {}, status: 200, statusText: 'OK' }
      }
      expect(config.headers.get('Authorization')).toBe('Bearer token-1')
      return { config, data: user, headers: {}, status: 200, statusText: 'OK' }
    }) satisfies AxiosAdapter
    const result = await login(' LEARNER@EXAMPLE.COM ', 'abc12345')
    expect(paths).toEqual(['/auth/login'])
    expect(result.user).toMatchObject({ id: 'user-1', gender: 'unspecified', avatar: '' })
    expect(result.user).not.toHaveProperty('password')
    expect(localStorage.length).toBe(0)
    await apiClient.get('/me')
  })

  it('registers through the backend without creating a session', async () => {
    apiClient.defaults.adapter = (async (config) => {
      expect(config.url).toBe('/auth/register')
      return { config, data: user, headers: {}, status: 201, statusText: 'Created' }
    }) satisfies AxiosAdapter
    expect(await register({ email: ' LEARNER@EXAMPLE.COM ', password: 'abc12345', nickname: ' 学员 ' })).toMatchObject({ email: 'learner@example.com', role: 'user' })
    expect(localStorage.length).toBe(0)
  })

  it('restores identity with refresh followed by /me', async () => {
    const paths: string[] = []
    apiClient.defaults.adapter = (async (config) => {
      paths.push(config.url ?? '')
      if (config.url === '/auth/refresh') return { config, data: { accessToken: 'new-token', user }, headers: {}, status: 200, statusText: 'OK' }
      expect(config.headers.get('Authorization')).toBe('Bearer new-token')
      return { config, data: user, headers: {}, status: 200, statusText: 'OK' }
    }) satisfies AxiosAdapter
    expect((await initializeAuth())?.nickname).toBe('学员')
    expect(paths).toEqual(['/auth/refresh', '/me'])
  })

  it('returns a guest when refresh fails', async () => {
    apiClient.defaults.adapter = (async (config) => {
      const response = { config, data: { code: 'UNAUTHORIZED', message: 'expired' }, headers: {}, status: 401, statusText: 'Unauthorized' }
      throw new AxiosError('expired', 'ERR_BAD_REQUEST', config, undefined, response)
    }) satisfies AxiosAdapter
    await expect(initializeAuth()).resolves.toBeNull()
  })

  it('logs out through the API without persisting a session', async () => {
    const paths: string[] = []
    apiClient.defaults.adapter = (async (config) => {
      paths.push(config.url ?? '')
      return { config, data: '', headers: {}, status: 204, statusText: 'No Content' }
    }) satisfies AxiosAdapter
    await logout()
    expect(paths).toEqual(['/auth/logout'])
    expect(localStorage.length).toBe(0)
  })
})
