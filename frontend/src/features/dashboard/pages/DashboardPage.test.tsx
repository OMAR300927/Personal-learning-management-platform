import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../test/test-utils'
import type { DashboardData } from '../types'
import { DashboardPage } from './DashboardPage'

const mockState = vi.hoisted(() => ({
  currentWeekStart: '2026-11-28',
  currentMonth: '2026-11',
  data: null as DashboardData | null,
  isLoading: false,
  error: null as Error | null,
  selectedPeriods: [] as Array<[string | null, string | null]>,
}))

vi.mock('../hooks/useDashboard', () => ({
  useDashboard: (weekStart: string | null, month: string | null) => {
    mockState.selectedPeriods.push([weekStart, month])
    return {
      currentWeekStart: mockState.currentWeekStart,
      currentMonth: mockState.currentMonth,
      timeZone: 'UTC',
      timezoneQuery: {
        isLoading: mockState.isLoading,
        error: mockState.error,
      },
      dashboardQuery: {
        data: mockState.data,
        isLoading: mockState.isLoading,
        error: mockState.error,
        refetch: vi.fn(),
      },
    }
  },
}))

/** Provides realistic dashboard metrics for page behavior tests. */
function createDashboardData(): DashboardData {
  return {
    week: {
      start: '2026-11-28',
      end: '2026-12-04',
      total_learning_hours: 6.5,
    },
    month: {
      start: '2026-11-01',
      end: '2026-11-30',
      total_learning_hours: 24,
    },
    all_time_learning_hours: 82.5,
    paths: [
      { id: 1, title: 'TypeScript', completion_percentage: 50 },
      { id: 2, title: 'Empty path', completion_percentage: null },
    ],
    completed_tasks: 3,
    incomplete_tasks: 4,
    goals: [
      {
        id: 10,
        learning_path_id: 1,
        goal_type: 'completed_tasks',
        scope: 'learning_path',
        target: 6,
        progress: 3,
        progress_percentage: 50,
      },
    ],
  }
}

describe('DashboardPage', () => {
  beforeEach(() => {
    mockState.currentWeekStart = '2026-11-28'
    mockState.currentMonth = '2026-11'
    mockState.data = createDashboardData()
    mockState.isLoading = false
    mockState.error = null
    mockState.selectedPeriods = []
  })

  it('shows dashboard metrics, path completion, and weekly goal progress', () => {
    renderWithProviders(<DashboardPage />)

    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
    expect(screen.getAllByText('6.5')).toHaveLength(2)
    expect(screen.getAllByText('24', { selector: 'p' })).toHaveLength(2)
    expect(screen.getByText('82.5')).toBeInTheDocument()
    expect(screen.getByText('completed')).toBeInTheDocument()
    expect(screen.getByText('4 incomplete')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'TypeScript completion' }))
      .toHaveAttribute('aria-valuenow', '50')
    expect(screen.getByText('N/A')).toBeInTheDocument()
    expect(screen.getByText('3 / 6 tasks')).toBeInTheDocument()
    expect(mockState.selectedPeriods[0]).toEqual([null, null])
  })

  it('navigates between weeks and calendar months independently', () => {
    renderWithProviders(<DashboardPage />)

    fireEvent.click(screen.getByRole('button', { name: 'Previous week' }))
    expect(mockState.selectedPeriods.at(-1)).toEqual(['2026-11-21', null])

    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }))
    expect(mockState.selectedPeriods.at(-1)).toEqual([
      '2026-11-21',
      '2026-10',
    ])
  })

  it('shows empty states that guide users to create paths and goals', () => {
    mockState.data = {
      ...createDashboardData(),
      paths: [],
      goals: [],
    }
    renderWithProviders(<DashboardPage />)

    expect(
      screen.getByText('Create a learning path to track your completion.'),
    ).toBeInTheDocument()
    expect(screen.getByText('No goals set for this week yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Set a weekly goal →' }))
      .toHaveAttribute('href', '/weekly-goals')
  })

  it('announces loading and failed requests accessibly', () => {
    mockState.isLoading = true
    const loadingView = renderWithProviders(<DashboardPage />)
    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading your learning overview...',
    )

    loadingView.unmount()
    mockState.isLoading = false
    mockState.error = new Error('Request failed')
    renderWithProviders(<DashboardPage />)

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your dashboard could not be loaded.',
    )
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
