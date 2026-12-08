import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addCalendarDays, getSaturdayWeekStart } from '../../../lib/date-week'
import { renderWithProviders } from '../../../test/test-utils'
import type { WeeklyGoalProgress } from '../types'
import { WeeklyGoalsPage } from './WeeklyGoalsPage'

const mockState = vi.hoisted(() => ({
  currentWeek: '',
  goals: [] as WeeklyGoalProgress[],
  pathTaskCounts: {} as Record<number, number>,
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
}))

vi.mock('../hooks/useWeeklyGoals', () => ({
  useWeeklyGoals: (weekStart: string | null) => ({
    pathsQuery: {
      data: [{ id: 7, title: 'Frontend Development', position: 0 }],
      isLoading: false,
      isError: false,
      error: null,
    },
    timezoneQuery: {
      data: { timezone: 'UTC' },
      isLoading: false,
      isError: false,
      error: null,
    },
    pathTaskCounts: mockState.pathTaskCounts,
    pathTaskCountsLoading: false,
    pathTaskCountsError: null,
    currentWeekStart: mockState.currentWeek,
    dashboardQuery: {
      data: {
        week: {
          start: weekStart ?? mockState.currentWeek,
          end: addCalendarDays(weekStart ?? mockState.currentWeek, 6),
          total_learning_hours: 3.5,
        },
        all_time_learning_hours: 52.25,
        goals: mockState.goals,
      },
      isLoading: false,
      error: null,
    },
    createGoal: {
      mutate: mockState.create,
      reset: vi.fn(),
      error: null,
      isPending: false,
    },
    updateGoal: {
      mutate: mockState.update,
      reset: vi.fn(),
      error: null,
      isPending: false,
    },
    deleteGoal: {
      mutate: mockState.remove,
      reset: vi.fn(),
      error: null,
      isPending: false,
    },
  }),
}))

/** Returns a current-week goal fixture for page behavior tests. */
function createGoal(overrides: Partial<WeeklyGoalProgress> = {}): WeeklyGoalProgress {
  return {
    id: 1,
    learning_path_id: null,
    goal_type: 'learning_hours',
    scope: 'overall',
    target: 5,
    progress: 3,
    progress_percentage: 60,
    ...overrides,
  }
}

describe('WeeklyGoalsPage', () => {
  beforeEach(() => {
    mockState.currentWeek = getSaturdayWeekStart(new Date(), 'UTC')
    mockState.goals = []
    mockState.pathTaskCounts = { 7: 2 }
    mockState.create.mockReset()
    mockState.update.mockReset()
    mockState.remove.mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('creates a path-specific completed-task goal', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WeeklyGoalsPage />)

    await user.click(screen.getByRole('button', { name: 'Create goal' }))
    await user.selectOptions(
      screen.getByLabelText('Goal type'),
      'completed_tasks',
    )
    await user.selectOptions(
      screen.getByLabelText('Goal scope'),
      'learning_path',
    )
    await user.selectOptions(
      screen.getByLabelText('Learning path'),
      '7',
    )
    expect(
      screen.getByText(
        '2 tasks in this path. This goal tracks the full task count automatically.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByLabelText('Target tasks')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save goal' }))

    expect(mockState.create).toHaveBeenCalledWith(
      {
        goal_type: 'completed_tasks',
        scope: 'learning_path',
        learning_path_id: 7,
        target: 2,
      },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('displays the current path task count as the goal target', () => {
    mockState.goals = [
      createGoal({
        goal_type: 'completed_tasks',
        scope: 'learning_path',
        learning_path_id: 7,
        progress: 2,
        target: 4,
        progress_percentage: 50,
      }),
    ]
    renderWithProviders(<WeeklyGoalsPage />)

    expect(screen.getByText('2 / 4 tasks')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
  })

  it('updates the target of an existing current-week goal', async () => {
    mockState.goals = [createGoal()]
    const user = userEvent.setup()
    renderWithProviders(<WeeklyGoalsPage />)

    await user.click(screen.getByRole('button', { name: 'Edit' }))
    const targetInput = screen.getByLabelText('Target hours')
    await user.clear(targetInput)
    await user.type(targetInput, '8')
    await user.click(screen.getByRole('button', { name: 'Save goal' }))

    expect(mockState.update).toHaveBeenCalledWith(
      { id: 1, target: 8 },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('accepts a learning-hour target of exactly 168 hours', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WeeklyGoalsPage />)

    await user.click(screen.getByRole('button', { name: 'Create goal' }))
    const targetInput = screen.getByLabelText('Target hours')
    expect(targetInput).toHaveAttribute('max', '168')
    await user.type(targetInput, '168')
    await user.click(screen.getByRole('button', { name: 'Save goal' }))

    expect(mockState.create).toHaveBeenCalledWith(
      expect.objectContaining({ target: 168 }),
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('rejects learning-hour targets above 168 hours', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WeeklyGoalsPage />)

    await user.click(screen.getByRole('button', { name: 'Create goal' }))
    await user.type(screen.getByLabelText('Target hours'), '169')
    await user.click(screen.getByRole('button', { name: 'Save goal' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Learning-hour goals cannot exceed 168 hours per week.',
    )
    expect(mockState.create).not.toHaveBeenCalled()
  })

  it('blocks duplicate goals and reports the validation message', async () => {
    mockState.goals = [createGoal()]
    const user = userEvent.setup()
    renderWithProviders(<WeeklyGoalsPage />)

    await user.click(screen.getByRole('button', { name: 'Create goal' }))
    await user.type(screen.getByLabelText('Target hours'), '8')
    await user.click(screen.getByRole('button', { name: 'Save goal' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'A goal already exists for this type and scope in the selected week.',
    )
    expect(mockState.create).not.toHaveBeenCalled()
  })

  it('prevents a path completed-task goal when the path has no tasks', async () => {
    mockState.pathTaskCounts = { 7: 0 }
    const user = userEvent.setup()
    renderWithProviders(<WeeklyGoalsPage />)

    await user.click(screen.getByRole('button', { name: 'Create goal' }))
    await user.selectOptions(
      screen.getByLabelText('Goal type'),
      'completed_tasks',
    )
    await user.selectOptions(
      screen.getByLabelText('Goal scope'),
      'learning_path',
    )

    expect(
      screen.getByText(
        'Add at least one task to this path before setting a completed-task goal.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save goal' })).toBeDisabled()
    expect(mockState.create).not.toHaveBeenCalled()
  })

  it('confirms and deletes a current-week goal', async () => {
    mockState.goals = [createGoal()]
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = userEvent.setup()
    renderWithProviders(<WeeklyGoalsPage />)

    await user.click(
      screen.getByRole('button', {
        name: 'Delete Learning hours goal for Overall',
      }),
    )

    expect(confirm).toHaveBeenCalledWith('Delete this weekly goal?')
    expect(mockState.remove).toHaveBeenCalledWith(1)
  })

  it('shows capped, read-only progress when viewing a past week', async () => {
    mockState.goals = [createGoal({ progress: 9, progress_percentage: 180 })]
    const user = userEvent.setup()
    renderWithProviders(<WeeklyGoalsPage />)

    await user.click(screen.getByRole('button', { name: 'Previous week' }))

    expect(screen.getByText('Historical week · read-only')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '100',
    )
    expect(screen.getByText('100%')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Create goal' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Delete .* goal for/ }),
    ).not.toBeInTheDocument()
  })

  it('shows weekly and all-time learning-hour totals', () => {
    renderWithProviders(<WeeklyGoalsPage />)

    expect(screen.getByText('3.5 hrs')).toBeInTheDocument()
    expect(screen.getByText('52.25 hrs')).toBeInTheDocument()
    expect(
      screen.getByText('All-time learning', { exact: true }),
    ).toBeInTheDocument()
  })
})
