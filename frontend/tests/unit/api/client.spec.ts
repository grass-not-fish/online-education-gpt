import { afterEach, describe, expect, it } from 'vitest'
import { AxiosError, type AxiosAdapter } from 'axios'

import { ApiError, apiClient, setAccessToken } from '@/api/client'

describe('apiClient', () => {
  afterEach(() => setAccessToken(null))

  it('uses the API path and sends credentials with a bounded timeout', () => {
    expect(apiClient.defaults.baseURL).toBe('/api')
    expect(apiClient.defaults.withCredentials).toBe(true)
    expect(apiClient.defaults.timeout).toBe(10_000)
  })

  it('adds the in-memory access token to requests and removes it on logout', async () => {
    const headers: Array<string | undefined> = []
    const adapter: AxiosAdapter = async (config) => {
      headers.push(config.headers.get('Authorization')?.toString())
      return { config, data: { ok: true }, headers: {}, status: 200, statusText: 'OK' }
    }

    setAccessToken('test-token')
    await apiClient.get('/me', { adapter })
    setAccessToken(null)
    await apiClient.get('/me', { adapter })

    expect(headers).toEqual(['Bearer test-token', undefined])
  })

  it('adds request and idempotency IDs to writes and preserves caller headers', async () => {
    const adapter: AxiosAdapter = async (config) => {
      expect(config.headers.get('X-Request-ID')).toBeTruthy()
      expect(config.headers.get('Idempotency-Key')).toBe('operation-1')
      expect(config.headers.get('If-Match')).toBe('2')
      return { config, data: {}, headers: {}, status: 200, statusText: 'OK' }
    }

    await apiClient.post('/orders', {}, {
      adapter,
      headers: { 'Idempotency-Key': 'operation-1', 'If-Match': '2' },
    })
  })

  it('maps API error bodies to a typed error', async () => {
    const adapter: AxiosAdapter = async (config) => {
      const response = { config, data: { code: 'VALIDATION_FAILED', message: '请求字段校验失败', fieldErrors: { title: '必填' }, requestId: 'req-1' }, headers: {}, status: 422, statusText: 'Unprocessable Entity' }
      throw new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, undefined, response)
    }

    await expect(apiClient.post('/courses', {}, { adapter })).rejects.toMatchObject({
      name: 'ApiError',
      code: 'VALIDATION_FAILED',
      message: '请求字段校验失败',
      fieldErrors: { title: '必填' },
      requestId: 'req-1',
      status: 422,
    } satisfies Partial<ApiError>)
  })

  it('returns JSON data and normalizes a 204 response to undefined', async () => {
    const adapter: AxiosAdapter = async (config) => ({
      config, data: config.url === '/auth/logout' ? '' : { id: 'course-1' },
      headers: {}, status: config.url === '/auth/logout' ? 204 : 200, statusText: 'OK',
    })
    expect((await apiClient.get('/courses/course-1', { adapter })).data).toEqual({ id: 'course-1' })
    expect((await apiClient.post('/auth/logout', undefined, { adapter })).data).toBeUndefined()
  })

  it.each([
    ['ERR_NETWORK', 'NETWORK_ERROR', '网络连接失败，请重试'],
    ['ECONNABORTED', 'TIMEOUT', '请求超时，请重试'],
  ])('turns %s into an ApiError without replaying the request', async (axiosCode, code, message) => {
    let calls = 0
    const adapter: AxiosAdapter = async (config) => {
      calls += 1
      throw new AxiosError('failed', axiosCode, config)
    }
    await expect(apiClient.post('/orders', {}, { adapter })).rejects.toMatchObject({ code, message })
    expect(calls).toBe(1)
  })

  it('keeps the caller key through a 401 refresh and retries the write only once', async () => {
    const keys: string[] = []
    const adapter: AxiosAdapter = async (config) => {
      if (config.url === '/auth/refresh') return { config, data: { accessToken: 'fresh' }, headers: {}, status: 200, statusText: 'OK' }
      keys.push(config.headers.get('Idempotency-Key')?.toString() ?? '')
      if (keys.length === 1) {
        const response = { config, data: { code: 'UNAUTHORIZED', message: 'expired' }, headers: {}, status: 401, statusText: 'Unauthorized' }
        throw new AxiosError('expired', 'ERR_BAD_REQUEST', config, undefined, response)
      }
      return { config, data: { id: 'order-1' }, headers: {}, status: 201, statusText: 'Created' }
    }
    setAccessToken('old')
    expect((await apiClient.post('/orders', {}, { adapter, headers: { 'Idempotency-Key': 'logical-submit-1' } })).data).toEqual({ id: 'order-1' })
    expect(keys).toEqual(['logical-submit-1', 'logical-submit-1'])
  })

  it('preserves the second 401 and stops after one retry', async () => {
    const calls: string[] = []
    const adapter: AxiosAdapter = async (config) => {
      calls.push(config.url ?? '')
      if (config.url === '/auth/refresh') return { config, data: { accessToken: 'fresh' }, headers: {}, status: 200, statusText: 'OK' }
      const response = { config, data: { code: 'FORBIDDEN_AFTER_REFRESH', message: 'still denied' }, headers: {}, status: 401, statusText: 'Unauthorized' }
      throw new AxiosError('denied', 'ERR_BAD_REQUEST', config, undefined, response)
    }
    setAccessToken('old')
    await expect(apiClient.get('/me', { adapter })).rejects.toMatchObject({ code: 'FORBIDDEN_AFTER_REFRESH', message: 'still denied' })
    expect(calls).toEqual(['/me', '/auth/refresh', '/me'])
  })

  it('refreshes once for simultaneous expired-token requests and retries both', async () => {
    const calls: string[] = []
    const adapter: AxiosAdapter = async (config) => {
      calls.push(`${config.url}:${config.headers.get('Authorization') ?? ''}`)
      if (config.url === '/auth/refresh') {
        return { config, data: { accessToken: 'new-token' }, headers: {}, status: 200, statusText: 'OK' }
      }
      const authorized = config.headers.get('Authorization') === 'Bearer new-token'
      const response = { config, data: authorized ? { ok: true } : { code: 'UNAUTHORIZED', message: '未登录' }, headers: {}, status: authorized ? 200 : 401, statusText: authorized ? 'OK' : 'Unauthorized' }
      if (!authorized) throw new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, undefined, response)
      return response
    }

    setAccessToken('old-token')
    const responses = await Promise.all([
      apiClient.get('/me', { adapter }),
      apiClient.get('/courses/mine', { adapter }),
    ])

    expect(responses.map((response) => response.data)).toEqual([{ ok: true }, { ok: true }])
    expect(calls.filter((call) => call.startsWith('/auth/refresh:'))).toHaveLength(1)
    expect(calls.filter((call) => call.endsWith(':Bearer new-token'))).toHaveLength(2)
  })

  it('surfaces the original unauthorized error when refresh fails', async () => {
    const calls: string[] = []
    const adapter: AxiosAdapter = async (config) => {
      calls.push(config.url ?? '')
      const response = { config, data: { code: 'UNAUTHORIZED', message: '请先登录' }, headers: {}, status: 401, statusText: 'Unauthorized' }
      throw new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, undefined, response)
    }

    setAccessToken('expired-token')
    await expect(apiClient.get('/me', { adapter })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      message: '请先登录',
    })
    expect(calls).toEqual(['/me', '/auth/refresh'])
  })

  it('shows loading while requests are pending and closes after the last one', async () => {
    const finish: Array<() => void> = []
    const adapter: AxiosAdapter = (config) => new Promise((resolve) => {
      finish.push(() => resolve({ config, data: {}, headers: {}, status: 200, statusText: 'OK' }))
    })

    const first = apiClient.get('/courses', { adapter })
    const second = apiClient.get('/home/featured', { adapter })
    await vi.waitFor(() => expect(finish).toHaveLength(2))
    expect(document.querySelector('.el-loading-mask')?.textContent).toContain('正在加载中...')

    finish[0]!()
    await first
    expect(document.querySelector('.el-loading-mask')).not.toBeNull()

    finish[1]!()
    await second
    await vi.waitFor(() => expect(document.querySelector('.el-loading-mask')).toBeNull())
  })

  it('closes loading after a failed request', async () => {
    const adapter: AxiosAdapter = async (config) => {
      expect(document.querySelector('.el-loading-mask')?.textContent).toContain('正在加载中...')
      throw new AxiosError('Network Error', 'ERR_NETWORK', config)
    }

    await expect(apiClient.get('/courses', { adapter })).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
    await vi.waitFor(() => expect(document.querySelector('.el-loading-mask')).toBeNull())
  })
})
