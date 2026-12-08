import type { LearningPathDetail, LearningTask } from '../types'

interface PathCountApi {
  request<T>(
    path: string,
    decode: (payload: unknown) => T,
  ): Promise<T>
}

/** Decodes an API object response and surfaces malformed payloads. */
function decodeObject<T>(payload: unknown): T {
  if (typeof payload !== 'object' || payload === null) {
    throw new Error('The API returned an unexpected response.')
  }
  return payload as T
}

/** Decodes an API list response and surfaces malformed payloads. */
function decodeArray<T>(payload: unknown): T[] {
  if (!Array.isArray(payload)) {
    throw new Error('The API returned an unexpected list response.')
  }
  return payload as T[]
}

/** Counts all tasks in a path by loading its stages and their task lists. */
export async function fetchPathTaskCount(
  api: PathCountApi,
  pathId: number,
): Promise<number> {
  const detail = await api.request(
    `/learning-paths/${pathId}`,
    (payload) => decodeObject<LearningPathDetail>(payload),
  )
  const stageTasks = await Promise.all(
    detail.stages.map((stage) =>
      api.request(
        `/learning-paths/${pathId}/stages/${stage.id}/tasks`,
        (payload) => decodeArray<LearningTask>(payload),
      ),
    ),
  )

  return stageTasks.reduce((total, tasks) => total + tasks.length, 0)
}
