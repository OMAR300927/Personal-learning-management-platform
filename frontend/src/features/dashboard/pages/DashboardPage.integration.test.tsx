import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getSaturdayWeekStart } from '../../../lib/date-week'
import { renderWithProviders } from '../../../test/test-utils'
import type { DashboardData } from '../types'
import { DashboardPage } from './DashboardPage'

const mockState = vi.hoisted(() => ({
  request: vi.fn(),
}))

vi.mock('../../../hooks/useApiClient', () => ({
  useApiClient: () => ({ request: mockState.request }),
}))

/** Returns the minimal dashboard response needed to render the page. */
function createDashboardResponse(weekStart: string, month: string): DashboardData {
  const [year, monthNumber] = month.split('-').map(Number)
  const finalDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  return {
    week: {
      start: weekStart,
      end: '',
      total_learning_hours: 0,
    },
    month: {
      start: `${month}-01`,
      end: `${month}-${String(finalDay).padStart(2, '0')}`,
      total_learning_hours: 0,
    },
    all_time_learning_hours: 0,
    paths: [],
    completed_tasks: 0,
    incomplete_tasks: 0,
    goals: [],
  }
}

/** Resolves the timezone and dashboard API routes with decoded test data. */
async function mockApiRequest<T>(
  path: string,
  decode: (payload: unknown) => T,
): Promise<T> {
  if (path === '/users/me/timezone') {
    return decode({ timezone: 'America/Los_Angeles' })
  }

  if (path.startsWith('/dashboard?')) {
    const url = new URL(path, 'http://localhost')
    const weekStart = url.searchParams.get('week')
    const month = url.searchParams.get('month')
    if (!weekStart || !month) {
      throw new Error('Dashboard request omitted its selected periods.')
    }
    return decode(createDashboardResponse(weekStart, month))
  }

  throw new Error(`Unexpected API request: ${path}`)
}

describe('DashboardPage API integration', () => {
  beforeEach(() => {
    mockState.request.mockReset()
    mockState.request.mockImplementation(mockApiRequest)
  })

  it('defaults the API request to current week and month in the user timezone', async () => {
    renderWithProviders(<DashboardPage />)

    expect(
      await screen.findByText('Weekly statistics'),
    ).toBeInTheDocument()

    const timeZone = 'America/Los_Angeles'
    const expectedWeek = getSaturdayWeekStart(new Date(), timeZone)
    const monthParts = new Intl.DateTimeFormat('en', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
    }).formatToParts(new Date())
    const year = monthParts.find((part) => part.type === 'year')?.value
    const month = monthParts.find((part) => part.type === 'month')?.value

    expect(mockState.request.mock.calls.map(([path]) => path)).toContain(
      `/dashboard?week=${expectedWeek}&month=${year}-${month}`,
    )
  })
})
