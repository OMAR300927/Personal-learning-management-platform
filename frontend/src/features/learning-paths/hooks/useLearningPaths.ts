import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../hooks/useApiClient'
import { fetchPathTaskCount } from './pathTaskCount'
import type {
  LearningLink,
  LearningPath,
  LearningPathDetail,
  LearningPathWorkspace,
  LearningTask,
  Stage,
  StageWithTasks,
  TaskStatus,
  TaskWithLinks,
} from '../types'

const learningPathsKey = ['learning-paths'] as const

/** Converts an API list payload into a typed array and rejects unexpected shapes. */
function decodeArray<T>(payload: unknown): T[] {
  if (!Array.isArray(payload)) {
    throw new Error('The API returned an unexpected list response.')
  }
  return payload as T[]
}

/** Converts an API object payload into a typed value and rejects unexpected shapes. */
function decodeObject<T>(payload: unknown): T {
  if (typeof payload !== 'object' || payload === null) {
    throw new Error('The API returned an unexpected response.')
  }
  return payload as T
}

/** Loads the learning-path workspace and exposes mutations for all supported resources. */
export function useLearningPaths(selectedPathId: number | null) {
  const api = useApiClient()
  const queryClient = useQueryClient()

  const pathsQuery = useQuery({
    queryKey: learningPathsKey,
    queryFn: () =>
      api.request('/learning-paths', (payload) =>
        decodeArray<LearningPath>(payload),
      ),
  })

  const paths = pathsQuery.data ?? []
  const pathTaskCounts = useQueries({
    queries: paths.map((path) => ({
      queryKey: [...learningPathsKey, 'task-count', path.id],
      queryFn: () => fetchPathTaskCount(api, path.id),
    })),
  }).reduce<Record<number, number>>((counts, query, index) => {
    const path = paths[index]
    if (path && typeof query.data === 'number') {
      counts[path.id] = query.data
    }
    return counts
  }, {})

  const workspaceQuery = useQuery({
    queryKey: [...learningPathsKey, 'workspace', selectedPathId],
    enabled: selectedPathId !== null,
    queryFn: async () => {
      if (selectedPathId === null) {
        throw new Error('A learning path must be selected.')
      }

      const detail = await api.request(
        `/learning-paths/${selectedPathId}`,
        (payload) => decodeObject<LearningPathDetail>(payload),
      )
      const pathLinks = await api.request(
        `/learning-paths/${selectedPathId}/links`,
        (payload) => decodeArray<LearningLink>(payload),
      )

      const stages = await Promise.all(
        detail.stages.map(async (stage): Promise<StageWithTasks> => {
          const [tasks, links] = await Promise.all([
            api.request(
              `/learning-paths/${selectedPathId}/stages/${stage.id}/tasks`,
              (payload) => decodeArray<LearningTask>(payload),
            ),
            api.request(
              `/learning-paths/${selectedPathId}/stages/${stage.id}/links`,
              (payload) => decodeArray<LearningLink>(payload),
            ),
          ])
          const tasksWithLinks = await Promise.all(
            tasks.map(async (task): Promise<TaskWithLinks> => ({
              ...task,
              links: await api.request(
                `/learning-paths/${selectedPathId}/stages/${stage.id}/tasks/${task.id}/links`,
                (payload) => decodeArray<LearningLink>(payload),
              ),
            })),
          )
          return { ...stage, tasks: tasksWithLinks, links }
        }),
      )

      return {
        ...detail,
        stages,
        pathLinks,
      } satisfies LearningPathWorkspace
    },
  })

  /** Refreshes workspace and dashboard metrics after a successful mutation. */
  function invalidateWorkspace() {
    void queryClient.invalidateQueries({ queryKey: learningPathsKey })
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  /** Creates a TanStack mutation that refreshes the learning workspace on success. */
  function useMutationFor<TInput>(
    mutationFn: (input: TInput) => Promise<unknown>,
  ) {
    return useMutation({
      mutationFn,
      onSuccess: invalidateWorkspace,
    })
  }

  /** Creates a learning path from a submitted title. */
  const createPath = useMutationFor((title: string) =>
    api.request(
      '/learning-paths',
      (payload) => decodeObject<LearningPathDetail>(payload),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      },
    ),
  )

  /** Updates a learning path title. */
  const editPath = useMutationFor(({ id, title }: { id: number; title: string }) =>
    api.request(
      `/learning-paths/${id}`,
      (payload) => decodeObject<LearningPath>(payload),
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      },
    ),
  )

  /** Moves a learning path to a new manual position. */
  const reorderPath = useMutationFor(
    ({ id, position }: { id: number; position: number }) =>
      api.request(
        `/learning-paths/${id}/reorder`,
        (payload) => decodeObject<LearningPath>(payload),
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ position }),
        },
      ),
  )

  /** Deletes a learning path and its dependent resources. */
  const deletePath = useMutationFor((id: number) =>
    api.request(`/learning-paths/${id}`, () => undefined, {
      method: 'DELETE',
    }),
  )

  /** Creates a stage inside a learning path. */
  const createStage = useMutationFor(
    ({ pathId, title }: { pathId: number; title: string }) =>
      api.request(
        `/learning-paths/${pathId}/stages`,
        (payload) => decodeObject<Stage>(payload),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title }),
        },
      ),
  )

  /** Updates a stage title. */
  const editStage = useMutationFor(
    ({
      pathId,
      stageId,
      title,
    }: {
      pathId: number
      stageId: number
      title: string
    }) =>
      api.request(
        `/learning-paths/${pathId}/stages/${stageId}`,
        (payload) => decodeObject<Stage>(payload),
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title }),
        },
      ),
  )

  /** Moves a stage to a new position within its path. */
  const reorderStage = useMutationFor(
    ({
      pathId,
      stageId,
      position,
    }: {
      pathId: number
      stageId: number
      position: number
    }) =>
      api.request(
        `/learning-paths/${pathId}/stages/${stageId}/reorder`,
        (payload) => decodeObject<Stage>(payload),
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ position }),
        },
      ),
  )

  /** Deletes a stage and its tasks and links. */
  const deleteStage = useMutationFor(
    ({ pathId, stageId }: { pathId: number; stageId: number }) =>
      api.request(
        `/learning-paths/${pathId}/stages/${stageId}`,
        () => undefined,
        { method: 'DELETE' },
      ),
  )

  /** Creates a task inside a stage. */
  const createTask = useMutationFor(
    ({
      pathId,
      stageId,
      title,
    }: {
      pathId: number
      stageId: number
      title: string
    }) =>
      api.request(
        `/learning-paths/${pathId}/stages/${stageId}/tasks`,
        (payload) => decodeObject<LearningTask>(payload),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title }),
        },
      ),
  )

  /** Updates a task title without moving it. */
  const editTask = useMutationFor(
    ({
      pathId,
      stageId,
      taskId,
      title,
    }: {
      pathId: number
      stageId: number
      taskId: number
      title: string
    }) =>
      api.request(
        `/learning-paths/${pathId}/stages/${stageId}/tasks/${taskId}`,
        (payload) => decodeObject<LearningTask>(payload),
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title }),
        },
      ),
  )

  /** Changes a task between supported status values. */
  const changeTaskStatus = useMutationFor(
    ({
      pathId,
      stageId,
      taskId,
      status,
    }: {
      pathId: number
      stageId: number
      taskId: number
      status: TaskStatus
    }) =>
      api.request(
        `/learning-paths/${pathId}/stages/${stageId}/tasks/${taskId}/status`,
        (payload) => decodeObject<LearningTask>(payload),
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        },
      ),
  )

  /** Moves a task within its current stage. */
  const reorderTask = useMutationFor(
    ({
      pathId,
      stageId,
      taskId,
      position,
    }: {
      pathId: number
      stageId: number
      taskId: number
      position: number
    }) =>
      api.request(
        `/learning-paths/${pathId}/stages/${stageId}/tasks/${taskId}/reorder`,
        (payload) => decodeObject<LearningTask>(payload),
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ position }),
        },
      ),
  )

  /** Deletes a task and its attached links. */
  const deleteTask = useMutationFor(
    ({
      pathId,
      stageId,
      taskId,
    }: {
      pathId: number
      stageId: number
      taskId: number
    }) =>
      api.request(
        `/learning-paths/${pathId}/stages/${stageId}/tasks/${taskId}`,
        () => undefined,
        { method: 'DELETE' },
      ),
  )

  /** Builds the API path for links attached to a learning path. */
  function linkPath(
    pathId: number,
  ) {
    return `/learning-paths/${pathId}/links`
  }

  /** Builds the API path for links attached to a stage. */
  function linkPathForStage(
    pathId: number,
    targetId: number,
  ) {
    return `/learning-paths/${pathId}/stages/${targetId}/links`
  }

  /** Builds the API path for links attached to a task. */
  function linkPathForTask(
    pathId: number,
    targetId: number,
    stageId: number,
  ) {
    return `/learning-paths/${pathId}/stages/${stageId}/tasks/${targetId}/links`
  }

  /** Creates a link for a path, stage, or task. */
  const createLink = useMutationFor(
    ({
      pathId,
      targetType,
      targetId,
      stageId,
      title,
      url,
    }: {
      pathId: number
      targetType: 'path' | 'stage' | 'task'
      targetId: number
      stageId?: number
      title: string
      url: string
    }) => {
      const base =
        targetType === 'path'
          ? linkPath(pathId)
          : targetType === 'stage'
            ? linkPathForStage(pathId, targetId)
            : linkPathForTask(
                pathId,
                targetId,
                stageId ?? 0,
              )
      return api.request(
        base,
        (payload) => decodeObject<LearningLink>(payload),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, url }),
        },
      )
    },
  )

  /** Updates a link title or URL. */
  const editLink = useMutationFor(
    ({
      pathId,
      targetType,
      targetId,
      stageId,
      linkId,
      title,
      url,
    }: {
      pathId: number
      targetType: 'path' | 'stage' | 'task'
      targetId: number
      stageId?: number
      linkId: number
      title: string
      url: string
    }) => {
      const base =
        targetType === 'path'
          ? linkPath(pathId)
          : targetType === 'stage'
            ? linkPathForStage(pathId, targetId)
            : linkPathForTask(
                pathId,
                targetId,
                stageId ?? 0,
              )
      return api.request(
        `${base}/${linkId}`,
        (payload) => decodeObject<LearningLink>(payload),
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, url }),
        },
      )
    },
  )

  /** Deletes a link from its supported parent resource. */
  const deleteLink = useMutationFor(
    ({
      pathId,
      targetType,
      targetId,
      stageId,
      linkId,
    }: {
      pathId: number
      targetType: 'path' | 'stage' | 'task'
      targetId: number
      stageId?: number
      linkId: number
    }) => {
      const base =
        targetType === 'path'
          ? linkPath(pathId)
          : targetType === 'stage'
            ? linkPathForStage(pathId, targetId)
            : linkPathForTask(
                pathId,
                targetId,
                stageId ?? 0,
              )
      return api.request(`${base}/${linkId}`, () => undefined, {
        method: 'DELETE',
      })
    },
  )

  return {
    pathsQuery,
    workspaceQuery,
    pathTaskCounts,
    invalidateWorkspace,
    createPath,
    editPath,
    reorderPath,
    deletePath,
    createStage,
    editStage,
    reorderStage,
    deleteStage,
    createTask,
    editTask,
    changeTaskStatus,
    reorderTask,
    deleteTask,
    createLink,
    editLink,
    deleteLink,
  }
}
