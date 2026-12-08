export type TaskStatus = 'Not Started' | 'In Progress' | 'Completed'

export interface LearningPath {
  id: number
  title: string
  position: number
}

export interface LearningPathDetail extends LearningPath {
  stages: Stage[]
  completion_percentage: number | null
}

export interface Stage {
  id: number
  learning_path_id: number
  title: string
  position: number
}

export interface LearningTask {
  id: number
  learning_path_id: number
  stage_id: number
  title: string
  position: number
  status: TaskStatus
}

export interface LearningLink {
  id: number
  target_type: 'path' | 'stage' | 'task'
  target_id: number
  title: string
  url: string
}

export interface TaskWithLinks extends LearningTask {
  links: LearningLink[]
}

export interface StageWithTasks extends Stage {
  tasks: TaskWithLinks[]
  links: LearningLink[]
}

export interface LearningPathWorkspace extends LearningPathDetail {
  pathLinks: LearningLink[]
  stages: StageWithTasks[]
}
