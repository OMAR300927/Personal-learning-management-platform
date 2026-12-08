import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addCalendarDays, getSaturdayWeekStart } from '../../../lib/date-week'
import { renderWithProviders } from '../../../test/test-utils'
import type {
  WeeklyGoalDraft,
  WeeklyGoalProgress,
} from '../types'
import { WeeklyGoalsPage } from './WeeklyGoalsPage'

const mockState = vi.hoisted(() => ({
  currentWeek: '',
  paths: [] as Array<{ id: number; title: string; position: number }>,
  goals: [] as WeeklyGoalProgress[],
  request: vi.fn(),
}))

vi.mock('../../../hooks/useApiClient', () => ({
  useApiClient: () => ({ request: mockState.request }),
}))

/** Resolves mocked API routes and preserves goals for dashboard refreshes. */
async function mockApiRequest(
  path: string,
  decode: (payload: unknown) => unknown,
  init: RequestInit = {},
): Promise<unknown> {
  if (path === '/learning-paths') {
    return decode(mockState.paths)
  }

  if (path === '/learning-paths/7') {
    return decode({ stages: [{ id: 3 }] })
  }

  if (path === '/learning-paths/7/stages/3/tasks') {
    return decode([])
  }

  if (path === '/users/me/timezone') {
    return decode({ timezone: 'UTC' })
  }

  if (path.startsWith('/dashboard?week=')) {
    return decode({
      week: {
        start: mockState.currentWeek,
        end: addCalendarDays(mockState.currentWeek, 6),
        total_learning_hours: 0,
      },
      all_time_learning_hours: 0,
      goals: mockState.goals,
    })
  }

  if (path === '/weekly-goals' && init.method === 'POST') {
    const draft = JSON.parse(String(init.body)) as WeeklyGoalDraft
    const goal: WeeklyGoalProgress = {
      ...draft,
      id: 1,
      progress: 0,
      progress_percentage: 0,
    }
    mockState.goals.push(goal)
    return decode(goal)
  }

  throw new Error(`Unexpected API request: ${path}`)
}

describe('WeeklyGoalsPage data refresh', () => {
  beforeEach(() => {
    mockState.currentWeek = getSaturdayWeekStart(new Date(), 'UTC')
    mockState.paths = []
    mockState.goals = []
    mockState.request.mockReset()
    mockState.request.mockImplementation(mockApiRequest)
  })

  it('shows a newly created goal without changing weeks or reloading', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WeeklyGoalsPage />)

    await user.click(await screen.findByRole('button', { name: 'Create goal' }))
    await user.type(screen.getByLabelText('Target hours'), '5')
    await user.click(screen.getByRole('button', { name: 'Save goal' }))

    expect(
      await screen.findByRole('heading', { name: 'Learning hours' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('No goals set for this week yet.')).toBeNull()
  })

  it('blocks path task goals when task-count queries find an empty path', async () => {
    mockState.paths = [{ id: 7, title: 'Empty path', position: 0 }]
    const user = userEvent.setup()
    renderWithProviders(<WeeklyGoalsPage />)

    await user.click(await screen.findByRole('button', { name: 'Create goal' }))
    await user.selectOptions(
      screen.getByLabelText('Goal type'),
      'completed_tasks',
    )
    await user.selectOptions(
      screen.getByLabelText('Goal scope'),
      'learning_path',
    )

    expect(
      await screen.findByText(
        'Add at least one task to this path before setting a completed-task goal.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save goal' })).toBeDisabled()
    expect(
      mockState.request.mock.calls.some(([path]) => path === '/weekly-goals'),
    ).toBe(false)
  })
})
