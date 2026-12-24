import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { ElLoading } from 'element-plus'
import 'element-plus/theme-chalk/base.css'
import 'element-plus/theme-chalk/el-loading.css'
import type { ApiErrorDto, AuthSessionDto } from './dto'
import { expireIdleSession, hasIdleSessionExpired, recordSessionRequest } from '@/services/sessionIdle'

let accessToken: string | null = null
let refreshPromise: Promise<string> | null = null
let pendingRequests = 0
let loadingInstance: ReturnType<typeof ElLoading.service> | null = null
const loadingRequests = new WeakSet<InternalAxiosRequestConfig>()

const startLoading = (config: InternalAxiosRequestConfig): void => {
  loadingRequests.add(config)
  pendingRequests += 1
  if (pendingRequests === 1) {
    loadingInstance = ElLoading.service({ fullscreen: true, lock: true, text: '正在加载中...' })
  }
}

const finishLoading = (config?: InternalAxiosRequestConfig): void => {
  if (!config || !loadingRequests.delete(config)) return
  pendingRequests -= 1
  if (pendingRequests === 0) {
    loadingInstance?.close()
    loadingInstance = null
  }
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number | undefined,
    public readonly fieldErrors?: Record<string, string>,
    public readonly requestId?: string,
    public readonly hitWords?: string[],
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

const createRequestId = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`

const isFieldErrors = (value: unknown): value is Record<string, string> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) &&
  Object.values(value).every((message) => typeof message === 'string')

const toApiError = (error: AxiosError<ApiErrorDto>): ApiError => {
  const body = error.response?.data
  const status = error.response?.status
  const message = typeof body?.message === 'string'
    ? body.message
    : error.code === 'ECONNABORTED'
      ? '请求超时，请重试'
      : status ? `请求失败（${status}）` : '网络连接失败，请重试'
  return new ApiError(
    message,
    typeof body?.code === 'string' ? body.code : error.code === 'ECONNABORTED' ? 'TIMEOUT' : status ? 'HTTP_ERROR' : 'NETWORK_ERROR',
    status,
    isFieldErrors(body?.fieldErrors) ? body.fieldErrors : undefined,
    typeof body?.requestId === 'string' ? body.requestId : undefined,
    Array.isArray(body?.hitWords) && body.hitWords.every((word) => typeof word === 'string')
      ? body.hitWords : undefined,
  )
}

export const apiClient = axios.create({
  baseURL: '/api',
  timeout: 10_000,
  withCredentials: true,
})

apiClient.interceptors.request.use((config) => {
  if (config.url !== '/auth/logout' && config.url !== '/auth/login' && config.url !== '/auth/register') {
    if (hasIdleSessionExpired()) {
      expireIdleSession()
      return Promise.reject(new ApiError('登录状态已失效，请重新登录', 'SESSION_IDLE', 401))
    }
    if (accessToken) recordSessionRequest()
  }
  if (accessToken && config.url !== '/auth/refresh') config.headers.set('Authorization', `Bearer ${accessToken}`)
  else config.headers.delete('Authorization')
  if (!config.headers.has('X-Request-ID')) config.headers.set('X-Request-ID', createRequestId())
  if (['post', 'put', 'patch', 'delete'].includes(config.method?.toLowerCase() ?? '') &&
      !config.headers.has('Idempotency-Key')) {
    config.headers.set('Idempotency-Key', createRequestId())
  }
  startLoading(config)
  return config
})

const refreshAccessToken = (adapter?: InternalAxiosRequestConfig['adapter']): Promise<string> => {
  if (!refreshPromise) {
    refreshPromise = apiClient.post<AuthSessionDto>('/auth/refresh', undefined, { adapter })
      .then(({ data }) => {
        if (typeof data?.accessToken !== 'string' || !data.accessToken) {
          throw new ApiError('登录状态已失效，请重新登录', 'UNAUTHORIZED', 401)
        }
        setAccessToken(data.accessToken)
        return data.accessToken
      })
      .finally(() => { refreshPromise = null })
  }
  return refreshPromise
}

apiClient.interceptors.response.use(
  (response) => {
    finishLoading(response.config)
    if (response.status === 204) response.data = undefined
    return response
  },
  async (reason: unknown) => {
    if (!axios.isAxiosError<ApiErrorDto>(reason)) return Promise.reject(reason)
    const config = reason.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined
    try {
      const authPath = config?.url?.startsWith('/auth/')
      if (reason.response?.status === 401 && config?._retry) setAccessToken(null)
      if (reason.response?.status === 401 && config && !config._retry && !authPath) {
        config._retry = true
        try {
          const sentAuthorization = config.headers.get('Authorization')?.toString()
          if (!accessToken || sentAuthorization === `Bearer ${accessToken}`) {
            await refreshAccessToken(config.adapter)
          }
        } catch {
          setAccessToken(null)
          return Promise.reject(toApiError(reason))
        }
        return apiClient.request(config)
      }
      return Promise.reject(toApiError(reason))
    } finally {
      finishLoading(config)
    }
  },
)

export const setAccessToken = (token: string | null): void => {
  accessToken = token
}
