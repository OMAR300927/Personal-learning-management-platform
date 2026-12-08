import { describe, expect, it } from 'vitest'
import {
  addCalendarDays,
  formatDateTimeInput,
  getSaturdayWeekBounds,
  getSaturdayWeekStart,
  parseApiDate,
  zonedDateTimeToDate,
} from './date-week'

describe('date-week helpers', () => {
  it('finds Saturday week boundaries in the requested timezone', () => {
    const instant = new Date('2026-11-28T08:30:00.000Z')

    expect(getSaturdayWeekStart(instant, 'America/Los_Angeles')).toBe(
      '2026-11-28',
    )
    expect(addCalendarDays('2026-11-28', 6)).toBe('2026-12-04')
  })

  it('uses timezone-aware boundaries across daylight-saving changes', () => {
    const bounds = getSaturdayWeekBounds('2026-03-28', 'Europe/London')

    expect(bounds.end.getTime() - bounds.start.getTime()).toBe(
      167 * 60 * 60 * 1000,
    )
  })

  it('converts and formats local input values as absolute instants', () => {
    const date = zonedDateTimeToDate(
      '2026-06-01T09:30',
      'America/New_York',
    )

    expect(date.toISOString()).toBe('2026-06-01T13:30:00.000Z')
    expect(formatDateTimeInput(date, 'America/New_York')).toBe(
      '2026-06-01T09:30',
    )
  })

  it('treats timezone-less API timestamps as UTC', () => {
    expect(parseApiDate('2026-06-01T13:30:00').toISOString()).toBe(
      '2026-06-01T13:30:00.000Z',
    )
  })
})
