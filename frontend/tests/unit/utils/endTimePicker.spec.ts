import { describe, expect, it } from 'vitest'

import { endTimePickerLimits, startTimePickerLimits } from '@/utils/endTimePicker'

describe('activity time picker limits', () => {
  it('blocks dates and clock times before now on the start picker', () => {
    const now = () => new Date('2026-12-23T10:25:00+08:00')
    let start = ''
    const limits = startTimePickerLimits(() => start, now)

    expect(limits.disabledDate(new Date(2026, 11, 22))).toBe(true)
    expect(limits.disabledDate(new Date(2026, 11, 23))).toBe(false)
    expect(limits.disabledHours()).toContain(9)
    expect(limits.disabledMinutes(10)).toContain(25)
    start = '2026-12-24T09:00'
    expect(limits.disabledHours()).toEqual([])
    expect(limits.disabledMinutes(10)).toEqual([])
  })

  it('blocks end dates and clock times at or before the start', () => {
    const start = () => '2026-12-23T10:25'
    let end = ''
    const limits = endTimePickerLimits(start, () => end)

    expect(limits.disabledDate(new Date(2026, 11, 22))).toBe(true)
    expect(limits.disabledHours()).toContain(9)
    expect(limits.disabledMinutes(10)).toContain(25)
    end = '2026-12-24T09:00'
    expect(limits.disabledHours()).toEqual([])
    expect(limits.disabledMinutes(10)).toEqual([])
  })
})
