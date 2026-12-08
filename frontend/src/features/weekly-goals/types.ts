import type { LearningPath } from '../learning-paths/types'

export type WeeklyGoalType = 'learning_hours' | 'completed_tasks'
export type WeeklyGoalScope = 'overall' | 'learning_path'

export interface WeeklyGoalProgress {
  id: number
  learning_path_id: number | null
  goal_type: WeeklyGoalType
  scope: WeeklyGoalScope
  target: number
  progress: number
  progress_percentage: number
}

export interface WeeklyGoalsDashboard {
  week: {
    start: string
    end: string
    total_learning_hours: number
  }
  all_time_learning_hours: number
  goals: WeeklyGoalProgress[]
}

export interface WeeklyGoalDraft {
  goal_type: WeeklyGoalType
  scope: WeeklyGoalScope
  learning_path_id: number | null
  target: number
}

export type GoalPath = Pick<LearningPath, 'id' | 'title' | 'position'>
