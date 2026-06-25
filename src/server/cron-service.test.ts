import { afterEach, describe, expect, it, vi } from 'vitest'

import { parseSchedule } from './cron-service'

vi.mock('@/db/client', () => ({ db: {}, schema: {} }))

describe('cron-service parseSchedule', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns the next timestamp for supported schedules', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000)

    expect(parseSchedule('30 s')).toBe(1_700_000_030_000)
    expect(parseSchedule('5 min')).toBe(1_700_000_300_000)
    expect(parseSchedule('2 h')).toBe(1_700_007_200_000)
    expect(parseSchedule('1 day')).toBe(1_700_086_400_000)
    expect(parseSchedule('1 w')).toBe(1_700_604_800_000)
  })

  it('returns -1 for invalid or unsupported schedules', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000)

    expect(parseSchedule('')).toBe(-1)
    expect(parseSchedule('0 min')).toBe(-1)
    expect(parseSchedule('-1 min')).toBe(-1)
    expect(parseSchedule('every hour')).toBe(-1)
    expect(parseSchedule('1 month')).toBe(-1)
  })
})
