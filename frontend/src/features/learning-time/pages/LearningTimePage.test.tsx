import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addCalendarDays,
  getSaturdayWeekStart,
  zonedDateTimeToDate,
} from '../../../lib/date-week'
import { renderWithProviders } from '../../../test/test-utils'
import { LearningTimePage } from './LearningTimePage'

const mockState = vi.hoisted(() => ({
  entries: [] as Array<{
    id: number
    learning_path_id: number
    hours: number
    occurred_at: string
    finalized: boolean
  }>,
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
}))

vi.mock('../hooks/useLearningTime', () => ({
  useLearningTime: () => ({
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
    entriesQuery: {
      data: mockState.entries,
      isLoading: false,
      error: null,
    },
    createEntry: {
      error: null,
      isPending: false,
      mutate: mockState.create,
      reset: vi.fn(),
    },
    updateEntry: {
      error: null,
      isPending: false,
      mutate: mockState.update,
      reset: vi.fn(),
    },
    deleteEntry: {
      error: null,
      isPending: false,
      mutate: mockState.remove,
    },
  }),
}))

describe('LearningTimePage', () => {
  beforeEach(() => {
    mockState.create.mockReset()
    mockState.update.mockReset()
    mockState.remove.mockReset()
    const currentWeek = getSaturdayWeekStart(new Date(), 'UTC')
    mockState.entries = [
      {
        id: 11,
        learning_path_id: 7,
        hours: 1.5,
        occurred_at: zonedDateTimeToDate(
          `${currentWeek}T10:00`,
          'UTC',
        ).toISOString(),
        finalized: false,
      },
      {
        id: 10,
        learning_path_id: 7,
        hours: 2,
        occurred_at: zonedDateTimeToDate(
          `${addCalendarDays(currentWeek, -7)}T10:00`,
          'UTC',
        ).toISOString(),
        finalized: true,
      },
    ]
  })

  it('shows the selected path, current-week total, and entries', () => {
    renderWithProviders(<LearningTimePage />)

    expect(
      screen.getByRole('heading', { name: 'Learning time' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('combobox', { name: 'Learning path' }),
    ).toHaveValue('7')
    expect(screen.getByText('1 hour 30 minutes this week')).toBeInTheDocument()
    expect(screen.getByText('1 hour 30 minutes')).toBeInTheDocument()
  })

  it('submits a new entry using hours and minutes', async () => {
    const user = userEvent.setup()
    renderWithProviders(<LearningTimePage />)

    await user.click(screen.getByRole('button', { name: 'Add time entry' }))
    await user.type(screen.getByLabelText(/^Hours learned/), '2')
    await user.type(screen.getByLabelText(/^Minutes learned/), '15')
    await user.click(screen.getByRole('button', { name: 'Save entry' }))

    expect(mockState.create).toHaveBeenCalledWith(
      expect.objectContaining({
        pathId: 7,
        entry: expect.objectContaining({ hours: 2.25 }),
      }),
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    )
  })

  it('shows clear feedback when the hours are outside the allowed range', async () => {
    const user = userEvent.setup()
    renderWithProviders(<LearningTimePage />)

    await user.click(screen.getByRole('button', { name: 'Add time entry' }))
    await user.type(screen.getByLabelText(/^Hours learned/), '25')
    await user.click(screen.getByRole('button', { name: 'Save entry' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Enter whole hours from 0 to 24.',
    )
    expect(mockState.create).not.toHaveBeenCalled()
  })

  it('edits and deletes an active-week entry', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('confirm', vi.fn(() => true))
    renderWithProviders(<LearningTimePage />)

    await user.click(screen.getByRole('button', { name: 'Edit' }))
    const hoursInput = screen.getByLabelText(/^Hours learned/)
    const minutesInput = screen.getByLabelText(/^Minutes learned/)
    await user.clear(hoursInput)
    await user.type(hoursInput, '3')
    await user.clear(minutesInput)
    await user.click(screen.getByRole('button', { name: 'Save entry' }))
    expect(mockState.update).toHaveBeenCalledWith(
      expect.objectContaining({
        pathId: 7,
        entryId: 11,
        entry: expect.objectContaining({ hours: 3 }),
      }),
      expect.any(Object),
    )

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(mockState.remove).toHaveBeenCalledWith({
      pathId: 7,
      entryId: 11,
    })
  })

  it('shows historical entries as read-only', async () => {
    const user = userEvent.setup()
    renderWithProviders(<LearningTimePage />)

    await user.click(screen.getByRole('button', { name: 'Previous week' }))

    expect(screen.getByText('Historical week · read-only')).toBeInTheDocument()
    expect(screen.getByText('2 hours')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Edit' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Add time entry' }),
    ).toBeDisabled()
  })
})
