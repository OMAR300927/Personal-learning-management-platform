export interface DashboardPath {
  id: number
  title: string
  completion_percentage: number | null
}

export interface DashboardGoal {
  id: number
  learning_path_id: number | null
  goal_type: 'learning_hours' | 'completed_tasks'
  scope: 'overall' | 'learning_path'
  target: number
  progress: number
  progress_percentage: number
}

export interface DashboardData {
  week: {
    start: string
    end: string
    total_learning_hours: number
  }
  month: {
    start: string
    end: string
    total_learning_hours: number
  }
  all_time_learning_hours: number
  paths: DashboardPath[]
  completed_tasks: number
  incomplete_tasks: number
  goals: DashboardGoal[]
}

export interface DashboardTimezone {
  timezone: string
}
