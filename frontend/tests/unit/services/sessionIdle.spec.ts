import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { expireIdleSession, hasIdleSessionExpired, recordSessionRequest, setIdleSessionExpirationHandler, stopIdleSession } from '@/services/sessionIdle'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-23T00:00:00Z'))
  sessionStorage.clear()
})

afterEach(() => {
  stopIdleSession()
  setIdleSessionExpirationHandler(() => undefined)
  vi.useRealTimers()
})

describe('session inactivity', () => {
  it('expires 30 minutes after the last request', () => {
    const expired = vi.fn()
    setIdleSessionExpirationHandler(expired)
    recordSessionRequest()
    vi.advanceTimersByTime(20 * 60 * 1000)
    recordSessionRequest()
    vi.advanceTimersByTime(29 * 60 * 1000)
    expect(expired).not.toHaveBeenCalled()
    vi.advanceTimersByTime(60 * 1000)
    expect(expired).toHaveBeenCalledOnce()
    expect(hasIdleSessionExpired()).toBe(false)
  })

  it('detects an expired session after a page reload', () => {
    recordSessionRequest()
    vi.setSystemTime(new Date('2026-12-23T00:31:00Z'))
    expect(hasIdleSessionExpired()).toBe(true)
    expireIdleSession()
    expect(sessionStorage.length).toBe(0)
  })
})
