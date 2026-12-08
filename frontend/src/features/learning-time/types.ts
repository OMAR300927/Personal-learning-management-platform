export interface LearningTimePath {
  id: number
  title: string
  position: number
}

export interface LearningTimeEntry {
  id: number
  learning_path_id: number
  hours: number
  occurred_at: string
  finalized: boolean
}

export interface LearningTimeDraft {
  hours: number
  occurred_at: string
}

export interface UserTimezone {
  timezone: string
}
