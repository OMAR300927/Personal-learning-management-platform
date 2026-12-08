import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useState } from 'react'
import { useApiClient } from '../../../hooks/useApiClient'
import { getSaturdayWeekStart } from '../../../lib/date-week'
import { fetchPathTaskCount } from '../../learning-paths/hooks/pathTaskCount'
import type { UserTimezone } from '../../learning-time/types'
import type {
  GoalPath,
  WeeklyGoalDraft,
  WeeklyGoalProgress,
  WeeklyGoalsDashboard,
} from '../types'

const pathsKey = ['learning-paths'] as const
const timezoneKey = ['learning-time', 'timezone'] as const

/** Decodes an API list response and surfaces malformed payloads. */
function decodeArray<T>(payload: unknown): T[] {
  if (!Array.isArray(payload)) {
    throw new Error('The API returned an unexpected list response.')
  }
  return payload as T[]
}

/** Decodes an API object response and surfaces malformed payloads. */
function decodeObject<T>(payload: unknown): T {
  if (typeof payload !== 'object' || payload === null) {
    throw new Error('The API returned an unexpected response.')
  }
  return payload as T
}

/** Loads selected-week progress and exposes current-week goal mutations. */
export function useWeeklyGoals(weekStart: string | null) {
  const [now] = useState(() => new Date())
  const api = useApiClient()
  const queryClient = useQueryClient()

  const pathsQuery = useQuery({
    queryKey: pathsKey,
    queryFn: () =>
      api.request('/learning-paths', (payload) =>
        decodeArray<GoalPath>(payload),
      ),
  })
  const pathTaskCountQueries = useQueries({
    queries: (pathsQuery.data ?? []).map((path) => ({
      queryKey: [...pathsKey, 'task-count', path.id],
      queryFn: () => fetchPathTaskCount(api, path.id),
    })),
  })
  const pathTaskCounts = (pathsQuery.data ?? []).reduce<Record<number, number>>(
    (counts, path, index) => {
      const taskCount = pathTaskCountQueries[index]?.data
      if (typeof taskCount === 'number') {
        counts[path.id] = taskCount
      }
      return counts
    },
    {},
  )

  const timezoneQuery = useQuery({
    queryKey: timezoneKey,
    queryFn: () =>
      api.request('/users/me/timezone', (payload) =>
        decodeObject<UserTimezone>(payload),
      ),
  })
  const currentWeekStart = timezoneQuery.data
    ? getSaturdayWeekStart(now, timezoneQuery.data.timezone)
    : null
  const selectedWeekStart = weekStart ?? currentWeekStart

  const dashboardQuery = useQuery({
    queryKey: ['dashboard', 'weekly-goals', selectedWeekStart],
    enabled: selectedWeekStart !== null,
    queryFn: () => {
      if (selectedWeekStart === null) {
        throw new Error('A week must be selected.')
      }
      return api.request(
        `/dashboard?week=${encodeURIComponent(selectedWeekStart)}`,
        (payload) => decodeObject<WeeklyGoalsDashboard>(payload),
      )
    },
  })

  /** Refreshes selected-week snapshots and active goal progress after changes. */
  function invalidateGoals() {
    return queryClient.invalidateQueries({
      queryKey: ['dashboard'],
    })
  }

  const createGoal = useMutation({
    mutationFn: (goal: WeeklyGoalDraft) =>
      api.request(
        '/weekly-goals',
        (payload) => decodeObject<WeeklyGoalProgress>(payload),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(goal),
        },
      ),
    onSuccess: invalidateGoals,
  })

  const updateGoal = useMutation({
    mutationFn: ({ id, target }: { id: number; target: number }) =>
      api.request(
        `/weekly-goals/${id}`,
        (payload) => decodeObject<WeeklyGoalProgress>(payload),
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ target }),
        },
      ),
    onSuccess: invalidateGoals,
  })

  const deleteGoal = useMutation({
    mutationFn: (goalId: number) =>
      api.request(`/weekly-goals/${goalId}`, () => undefined, {
        method: 'DELETE',
      }),
    onSuccess: invalidateGoals,
  })

  return {
    pathsQuery,
    timezoneQuery,
    dashboardQuery,
    currentWeekStart,
    pathTaskCounts,
    pathTaskCountsLoading: pathTaskCountQueries.some(
      (query) => query.isLoading,
    ),
    pathTaskCountsError:
      pathTaskCountQueries.find((query) => query.error)?.error ?? null,
    createGoal,
    updateGoal,
    deleteGoal,
  }
}
