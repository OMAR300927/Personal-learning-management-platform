import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../hooks/useApiClient'
import type {
  LearningTimeDraft,
  LearningTimeEntry,
  LearningTimePath,
  UserTimezone,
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

/** Loads paths, the saved timezone, and time-entry actions for the selected path. */
export function useLearningTime(selectedPathId: number | null) {
  const api = useApiClient()
  const queryClient = useQueryClient()

  const pathsQuery = useQuery({
    queryKey: pathsKey,
    queryFn: () =>
      api.request('/learning-paths', (payload) =>
        decodeArray<LearningTimePath>(payload),
      ),
  })
  const activePathId =
    selectedPathId ?? pathsQuery.data?.[0]?.id ?? null

  const timezoneQuery = useQuery({
    queryKey: timezoneKey,
    queryFn: () =>
      api.request('/users/me/timezone', (payload) =>
        decodeObject<UserTimezone>(payload),
      ),
  })

  const entriesQuery = useQuery({
    queryKey: ['learning-time', 'entries', activePathId],
    enabled: activePathId !== null,
    queryFn: () => {
      if (activePathId === null) {
        throw new Error('A learning path must be selected.')
      }
      return api.request(
        `/learning-paths/${activePathId}/learning-time`,
        (payload) => decodeArray<LearningTimeEntry>(payload),
      )
    },
  })

  /** Refreshes the path-entry query after a successful change. */
  function invalidateEntries() {
    return queryClient.invalidateQueries({
      queryKey: ['learning-time', 'entries'],
    })
  }

  const createEntry = useMutation({
    mutationFn: ({
      pathId,
      entry,
    }: {
      pathId: number
      entry: LearningTimeDraft
    }) =>
      api.request(
        `/learning-paths/${pathId}/learning-time`,
        (payload) => decodeObject<LearningTimeEntry>(payload),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(entry),
        },
      ),
    onSuccess: invalidateEntries,
  })

  const updateEntry = useMutation({
    mutationFn: ({
      pathId,
      entryId,
      entry,
    }: {
      pathId: number
      entryId: number
      entry: LearningTimeDraft
    }) =>
      api.request(
        `/learning-paths/${pathId}/learning-time/${entryId}`,
        (payload) => decodeObject<LearningTimeEntry>(payload),
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(entry),
        },
      ),
    onSuccess: invalidateEntries,
  })

  const deleteEntry = useMutation({
    mutationFn: ({
      pathId,
      entryId,
    }: {
      pathId: number
      entryId: number
    }) =>
      api.request(
        `/learning-paths/${pathId}/learning-time/${entryId}`,
        () => undefined,
        { method: 'DELETE' },
      ),
    onSuccess: invalidateEntries,
  })

  return {
    pathsQuery,
    timezoneQuery,
    entriesQuery,
    createEntry,
    updateEntry,
    deleteEntry,
  }
}
