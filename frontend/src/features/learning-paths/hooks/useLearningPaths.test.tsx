import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useLearningPaths } from './useLearningPaths'

const mockState = vi.hoisted(() => ({
  request: vi.fn(),
}))

vi.mock('../../../hooks/useApiClient', () => ({
  useApiClient: () => ({ request: mockState.request }),
}))

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
})
const dashboardKey = ['dashboard', 'weekly-goals', '2026-11-28'] as const

/** Provides one shared query cache for the task-status invalidation test. */
function QueryProvider({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  )
}

describe('useLearningPaths dashboard invalidation', () => {
  beforeEach(() => {
    queryClient.clear()
    mockState.request.mockReset()
    mockState.request.mockImplementation(
      async (path: string, decode: (payload: unknown) => unknown) =>
        decode(path === '/learning-paths' ? [] : { id: 1, status: 'Completed' }),
    )
  })

  it('invalidates dashboard progress after a task status change', async () => {
    queryClient.setQueryData(dashboardKey, { goals: [] })
    const { result } = renderHook(() => useLearningPaths(null), {
      wrapper: QueryProvider,
    })

    await waitFor(() => {
      expect(result.current.pathsQuery.data).toEqual([])
    })
    await act(async () => {
      await result.current.changeTaskStatus.mutateAsync({
        pathId: 7,
        stageId: 3,
        taskId: 11,
        status: 'Completed',
      })
    })

    expect(queryClient.getQueryState(dashboardKey)?.isInvalidated).toBe(true)
  })
})
