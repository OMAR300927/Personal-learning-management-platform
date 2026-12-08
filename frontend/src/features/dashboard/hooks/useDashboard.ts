import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useApiClient } from '../../../hooks/useApiClient'
import { getSaturdayWeekStart } from '../../../lib/date-week'
import type { DashboardData, DashboardTimezone } from '../types'

/** Converts an API object payload into a typed value and rejects unexpected shapes. */
function decodeObject<T>(payload: unknown): T {
  if (typeof payload !== 'object' || payload === null) {
    throw new Error('The API returned an unexpected response.')
  }
  return payload as T
}

/** Formats a date in the selected timezone as a YYYY-MM calendar month. */
function getCalendarMonth(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date)
  const year = parts.find((part) => part.type === 'year')?.value
  const month = parts.find((part) => part.type === 'month')?.value
  if (!year || !month) {
    throw new Error('The current calendar month could not be determined.')
  }
  return `${year}-${month}`
}

/** Loads selected dashboard periods using the user's timezone for defaults. */
export function useDashboard(
  selectedWeekStart: string | null,
  selectedMonth: string | null,
) {
  const [now] = useState(() => new Date())
  const api = useApiClient()
  const timezoneQuery = useQuery({
    queryKey: ['learning-time', 'timezone'],
    queryFn: () =>
      api.request('/users/me/timezone', (payload) =>
        decodeObject<DashboardTimezone>(payload),
      ),
  })

  const timeZone = timezoneQuery.data?.timezone ?? null
  const currentWeekStart = timeZone
    ? getSaturdayWeekStart(now, timeZone)
    : null
  const currentMonth = timeZone ? getCalendarMonth(now, timeZone) : null
  const week = selectedWeekStart ?? currentWeekStart
  const month = selectedMonth ?? currentMonth
  const dashboardQuery = useQuery({
    queryKey: ['dashboard', week, month],
    enabled: week !== null && month !== null,
    queryFn: () => {
      if (week === null || month === null) {
        throw new Error('A dashboard week and month must be selected.')
      }
      return api.request(
        `/dashboard?week=${encodeURIComponent(week)}&month=${encodeURIComponent(month)}`,
        (payload) => decodeObject<DashboardData>(payload),
      )
    },
  })

  return {
    currentWeekStart,
    currentMonth,
    timeZone: timeZone ?? 'UTC',
    timezoneQuery,
    dashboardQuery,
  }
}
