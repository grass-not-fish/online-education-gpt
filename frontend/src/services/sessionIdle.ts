const IDLE_LIMIT_MS = 30 * 60 * 1000
const LAST_REQUEST_KEY = 'zhixu.auth.lastRequest'

let timeout: ReturnType<typeof setTimeout> | null = null
let onExpire: (() => void) | null = null

const lastRequest = (): number | null => {
  const value = Number(sessionStorage.getItem(LAST_REQUEST_KEY))
  return Number.isFinite(value) && value > 0 ? value : null
}

export const hasIdleSessionExpired = (): boolean => {
  const last = lastRequest()
  return last !== null && Date.now() - last >= IDLE_LIMIT_MS
}

export const stopIdleSession = (): void => {
  if (timeout) clearTimeout(timeout)
  timeout = null
  sessionStorage.removeItem(LAST_REQUEST_KEY)
}

export const expireIdleSession = (): void => {
  if (!hasIdleSessionExpired()) return
  stopIdleSession()
  onExpire?.()
}

export const recordSessionRequest = (): void => {
  if (timeout) clearTimeout(timeout)
  sessionStorage.setItem(LAST_REQUEST_KEY, String(Date.now()))
  timeout = setTimeout(expireIdleSession, IDLE_LIMIT_MS)
}

export const setIdleSessionExpirationHandler = (handler: () => void): void => {
  onExpire = handler
}
