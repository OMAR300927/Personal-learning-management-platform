import { useState, type FormEvent } from 'react'
import { ApiError } from '../../../api/errors'
import {
  addCalendarDays,
  formatSaturdayWeekLabel,
} from '../../../lib/date-week'
import { useWeeklyGoals } from '../hooks/useWeeklyGoals'
import type {
  GoalPath,
  WeeklyGoalDraft,
  WeeklyGoalProgress,
  WeeklyGoalScope,
  WeeklyGoalType,
} from '../types'

const MAX_WEEKLY_LEARNING_HOURS = 168
const EMPTY_PATHS: GoalPath[] = []

interface GoalEditorProps {
  paths: GoalPath[]
  pathTaskCounts: Record<number, number>
  pathTaskCountsLoading: boolean
  goal?: WeeklyGoalProgress
  existingGoals: WeeklyGoalProgress[]
  error: string | null
  isSaving: boolean
  onClose: () => void
  onSave: (draft: WeeklyGoalDraft, goalId?: number) => void
}

/** Provides validated controls for creating or updating a weekly goal. */
function GoalEditor({
  paths,
  pathTaskCounts,
  pathTaskCountsLoading,
  goal,
  existingGoals,
  error,
  isSaving,
  onClose,
  onSave,
}: GoalEditorProps) {
  const [goalType, setGoalType] = useState<WeeklyGoalType>(
    goal?.goal_type ?? 'learning_hours',
  )
  const [scope, setScope] = useState<WeeklyGoalScope>(
    goal?.scope ?? 'overall',
  )
  const [pathId, setPathId] = useState<number | ''>(
    goal?.learning_path_id ?? paths[0]?.id ?? '',
  )
  const [target, setTarget] = useState(goal ? String(goal.target) : '')
  const [validationError, setValidationError] = useState<string | null>(null)
  const selectedPathTaskCount =
    pathId === '' ? undefined : pathTaskCounts[pathId]
  const needsPathTasks =
    goalType === 'completed_tasks' && scope === 'learning_path'

  /** Validates the goal rules before invoking the create or update mutation. */
  function submit(event: FormEvent) {
    event.preventDefault()
    setValidationError(null)
    if (needsPathTasks && pathTaskCountsLoading) {
      setValidationError('Wait while this path’s tasks are checked.')
      return
    }

    if (needsPathTasks && selectedPathTaskCount === undefined) {
      setValidationError('The selected path’s tasks could not be verified.')
      return
    }

    if (needsPathTasks && selectedPathTaskCount === 0) {
      setValidationError(
        'Add at least one task to this path before setting a completed-task goal.',
      )
      return
    }

    if (scope === 'learning_path' && pathId === '') {
      setValidationError('Select a learning path for this goal.')
      return
    }

    const numericTarget = needsPathTasks
      ? selectedPathTaskCount
      : Number(target)
    if (
      typeof numericTarget !== 'number' ||
      !Number.isFinite(numericTarget) ||
      numericTarget <= 0
    ) {
      setValidationError('Enter a goal greater than zero.')
      return
    }

    if (
      goalType === 'learning_hours' &&
      numericTarget > MAX_WEEKLY_LEARNING_HOURS
    ) {
      setValidationError('Learning-hour goals cannot exceed 168 hours per week.')
      return
    }

    if (goalType === 'completed_tasks' && !Number.isInteger(numericTarget)) {
      setValidationError('Completed-task goals must use a whole number.')
      return
    }

    const learningPathId = scope === 'learning_path' ? Number(pathId) : null
    const isDuplicate = existingGoals.some(
      (existingGoal) =>
        existingGoal.id !== goal?.id &&
        existingGoal.goal_type === goalType &&
        existingGoal.scope === scope &&
        (scope === 'overall' ||
          existingGoal.learning_path_id === learningPathId),
    )

    if (isDuplicate) {
      setValidationError(
        'A goal already exists for this type and scope in the selected week.',
      )
      return
    }

    onSave(
      {
        goal_type: goalType,
        scope,
        learning_path_id: learningPathId,
        target: numericTarget,
      },
      goal?.id,
    )
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="weekly-goal-editor-title"
        className="w-full max-w-md rounded-3xl border border-white/10 bg-[#1a1d1b] p-6 shadow-2xl"
      >
        <h2
          id="weekly-goal-editor-title"
          className="text-xl font-semibold text-white"
        >
          {goal ? 'Edit weekly goal' : 'Create weekly goal'}
        </h2>
        <form noValidate onSubmit={submit} className="mt-5 space-y-4">
          {!goal && (
            <>
              <label className="block">
                <span className="text-sm font-medium text-slate-300">
                  Goal type
                </span>
                <select
                  value={goalType}
                  onChange={(event) =>
                    setGoalType(event.target.value as WeeklyGoalType)
                  }
                  className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#171a18] px-3 text-sm text-slate-100 outline-none focus:border-lime-300"
                >
                  <option value="learning_hours">Learning hours</option>
                  <option value="completed_tasks">Completed tasks</option>
                </select>
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-300">
                  Goal scope
                </span>
                <select
                  value={scope}
                  onChange={(event) =>
                    setScope(event.target.value as WeeklyGoalScope)
                  }
                  className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#171a18] px-3 text-sm text-slate-100 outline-none focus:border-lime-300"
                >
                  <option value="overall">Overall learning</option>
                  <option value="learning_path">One learning path</option>
                </select>
              </label>
              {scope === 'learning_path' && (
                <label className="block">
                  <span className="text-sm font-medium text-slate-300">
                    Learning path
                  </span>
                  <select
                    value={pathId}
                    onChange={(event) =>
                      setPathId(
                        event.target.value ? Number(event.target.value) : '',
                      )
                    }
                    className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#171a18] px-3 text-sm text-slate-100 outline-none focus:border-lime-300"
                  >
                    <option value="">Select a path</option>
                    {paths.map((path) => (
                      <option
                        key={path.id}
                        value={path.id}
                        disabled={
                          goalType === 'completed_tasks' &&
                          pathTaskCounts[path.id] === 0
                        }
                      >
                        {path.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {needsPathTasks && (
                <p
                  role={
                    pathTaskCountsLoading || selectedPathTaskCount === undefined
                      ? 'status'
                      : 'alert'
                  }
                  className={
                    selectedPathTaskCount === 0
                      ? 'text-sm text-amber-200'
                      : 'text-sm text-slate-400'
                  }
                >
                  {pathTaskCountsLoading
                    ? 'Checking tasks in this path...'
                    : selectedPathTaskCount === 0
                      ? 'Add at least one task to this path before setting a completed-task goal.'
                      : selectedPathTaskCount === undefined
                        ? 'The selected path’s tasks could not be verified.'
                          : `${selectedPathTaskCount} task${selectedPathTaskCount === 1 ? '' : 's'} in this path. This goal tracks the full task count automatically.`}
                </p>
              )}
            </>
          )}
          {goal && (
            <p className="text-sm text-slate-400">
              {goal.goal_type === 'learning_hours'
                ? 'Learning hours'
                : 'Completed tasks'}{' '}
              ·{' '}
              {goal.scope === 'overall'
                ? 'Overall learning'
                : paths.find((path) => path.id === goal.learning_path_id)
                    ?.title ?? 'Learning path'}
            </p>
          )}
          {!needsPathTasks && (
            <label className="block">
              <span className="text-sm font-medium text-slate-300">
                {goalType === 'learning_hours' ? 'Target hours' : 'Target tasks'}
              </span>
              <input
                autoFocus
                required
                type="number"
                min="0.01"
                max={
                  goalType === 'learning_hours'
                    ? MAX_WEEKLY_LEARNING_HOURS
                    : undefined
                }
                step={goalType === 'learning_hours' ? 'any' : '1'}
                value={target}
                onChange={(event) => setTarget(event.target.value)}
                className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-white outline-none focus:border-lime-300 focus:ring-2 focus:ring-lime-300/20"
              />
            </label>
          )}
          {(validationError || error) && (
            <p role="alert" className="text-sm text-red-300">
              {validationError ?? error}
            </p>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-xl border border-white/10 px-4 text-sm font-medium text-slate-300 hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                isSaving ||
                (needsPathTasks &&
                  (pathTaskCountsLoading ||
                    selectedPathTaskCount === undefined ||
                    selectedPathTaskCount === 0))
              }
              className="min-h-11 rounded-xl bg-lime-300 px-4 text-sm font-semibold text-[#151713] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? 'Saving...' : 'Save goal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/** Displays current-week progress or read-only snapshots for past weeks. */
export function WeeklyGoalsPage() {
  const [selectedWeekStart, setSelectedWeekStart] = useState<string | null>(null)
  const [editingGoal, setEditingGoal] = useState<WeeklyGoalProgress | null>(null)
  const [isAddingGoal, setIsAddingGoal] = useState(false)
  const goalsData = useWeeklyGoals(selectedWeekStart)
  const paths = goalsData.pathsQuery.data ?? EMPTY_PATHS
  const pathTaskCounts = goalsData.pathTaskCounts
  const timeZone = goalsData.timezoneQuery.data?.timezone
  const currentWeekStart = goalsData.currentWeekStart
  const displayedWeekStart = selectedWeekStart ?? currentWeekStart
  const dashboard = goalsData.dashboardQuery.data
  const goals = dashboard?.goals ?? []
  const isCurrentWeek =
    displayedWeekStart !== null &&
    currentWeekStart !== null &&
    displayedWeekStart === currentWeekStart
  const totalHoursThisWeek = dashboard?.week.total_learning_hours ?? 0
  const totalHoursAllTime = dashboard?.all_time_learning_hours ?? 0
  const mutationError =
    goalsData.createGoal.error ?? goalsData.updateGoal.error
  const displayedMutationError =
    mutationError instanceof ApiError && mutationError.status === 409
      ? 'A goal already exists for this type and scope in the selected week.'
      : mutationError instanceof Error
        ? mutationError.message
        : null

  /** Opens a fresh goal form after clearing previous mutation errors. */
  function openCreateGoal() {
    goalsData.createGoal.reset()
    goalsData.updateGoal.reset()
    setEditingGoal(null)
    setIsAddingGoal(true)
  }

  /** Opens the target editor for one current-week goal. */
  function openEditGoal(goal: WeeklyGoalProgress) {
    goalsData.updateGoal.reset()
    setIsAddingGoal(false)
    setEditingGoal(goal)
  }

  /** Closes the goal editor without changing saved data. */
  function closeGoalEditor() {
    setIsAddingGoal(false)
    setEditingGoal(null)
  }

  /** Saves a new goal or updates the target of an existing current-week goal. */
  function saveGoal(draft: WeeklyGoalDraft, goalId?: number) {
    if (goalId !== undefined) {
      goalsData.updateGoal.mutate(
        { id: goalId, target: draft.target },
        { onSuccess: closeGoalEditor },
      )
      return
    }

    goalsData.createGoal.mutate(draft, { onSuccess: closeGoalEditor })
  }

  /** Confirms and removes a goal from the active week. */
  function removeGoal(goal: WeeklyGoalProgress) {
    if (window.confirm('Delete this weekly goal?')) {
      goalsData.deleteGoal.reset()
      goalsData.deleteGoal.mutate(goal.id)
    }
  }

  const isLoading =
    goalsData.pathsQuery.isLoading ||
    goalsData.timezoneQuery.isLoading ||
    goalsData.dashboardQuery.isLoading
  const loadError =
    goalsData.pathsQuery.error ??
    goalsData.timezoneQuery.error ??
    goalsData.dashboardQuery.error ??
    goalsData.pathTaskCountsError

  return (
    <section aria-labelledby="weekly-goals-heading" className="space-y-6">
      <header className="page-fade-in flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-lime-300">
            Plan your progress
          </p>
          <h1
            id="weekly-goals-heading"
            className="mt-2 text-3xl font-semibold tracking-tight text-white"
          >
            Weekly goals
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Set a clear target and review how your learning adds up.
          </p>
        </div>
        {isCurrentWeek && (
          <button
            type="button"
            onClick={openCreateGoal}
            className="min-h-11 self-start rounded-xl bg-lime-300 px-4 py-2.5 text-sm font-semibold text-[#151713] hover:bg-lime-200"
          >
            Create goal
          </button>
        )}
      </header>

      {goalsData.pathsQuery.isError && (
        <p role="alert" className="rounded-xl border border-red-400/20 p-4 text-sm text-red-300">
          Learning paths could not be loaded.
        </p>
      )}
      {goalsData.timezoneQuery.isError && (
        <p role="alert" className="rounded-xl border border-red-400/20 p-4 text-sm text-red-300">
          Your timezone could not be loaded. Week boundaries are unavailable.
        </p>
      )}

      <section className="page-fade-in page-fade-in--second rounded-3xl border border-white/10 bg-white/[0.035] p-5 sm:p-6">
        <div className="grid gap-5 md:grid-cols-[minmax(0,1.2fr)_minmax(220px,0.8fr)] md:items-end">
          <div>
            <p className="text-sm font-medium text-slate-300">Selected week</p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={!displayedWeekStart}
                aria-label="Previous week"
                onClick={() =>
                  displayedWeekStart &&
                  setSelectedWeekStart(addCalendarDays(displayedWeekStart, -7))
                }
                className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/10 text-lg text-slate-200 hover:bg-white/6 disabled:opacity-40"
              >
                ←
              </button>
              <p className="text-center text-base font-semibold text-white">
                {displayedWeekStart && timeZone
                  ? formatSaturdayWeekLabel(displayedWeekStart, timeZone)
                  : 'Loading week...'}
              </p>
              <button
                type="button"
                disabled={isCurrentWeek || !displayedWeekStart}
                aria-label="Next week"
                onClick={() =>
                  displayedWeekStart &&
                  setSelectedWeekStart(addCalendarDays(displayedWeekStart, 7))
                }
                className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/10 text-lg text-slate-200 hover:bg-white/6 disabled:opacity-40"
              >
                →
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
              <p className="text-xs text-slate-400">Selected week</p>
              <p className="mt-1 text-xl font-semibold text-white">
                {totalHoursThisWeek.toLocaleString(undefined, {
                  maximumFractionDigits: 2,
                })}{' '}
                hrs
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
              <p className="text-xs text-slate-400">All-time learning</p>
              <p className="mt-1 text-xl font-semibold text-white">
                {totalHoursAllTime.toLocaleString(undefined, {
                  maximumFractionDigits: 2,
                })}{' '}
                hrs
              </p>
            </div>
          </div>
        </div>
        {timeZone && (
          <p className="mt-4 text-xs text-slate-500">
            Weeks run Saturday–Friday in {timeZone}.
          </p>
        )}
      </section>

      {loadError && (
        <p role="alert" className="rounded-xl border border-red-400/20 p-4 text-sm text-red-300">
          {loadError instanceof Error
            ? loadError.message
            : 'Weekly goals could not be loaded.'}
        </p>
      )}
      {goalsData.deleteGoal.error && (
        <p role="alert" className="rounded-xl border border-red-400/20 p-4 text-sm text-red-300">
          {goalsData.deleteGoal.error instanceof Error
            ? goalsData.deleteGoal.error.message
            : 'The weekly goal could not be deleted.'}
        </p>
      )}
      {isLoading && (
        <p role="status" className="text-sm text-slate-400">
          Loading weekly goals...
        </p>
      )}

      {!isLoading && !loadError && (
        <section
          aria-labelledby="goals-list-heading"
          className="page-fade-in page-fade-in--third rounded-3xl border border-white/10 bg-white/[0.035] p-5 sm:p-6"
        >
          <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2
                id="goals-list-heading"
                className="text-lg font-semibold text-white"
              >
                {isCurrentWeek ? 'Your goals' : 'Goal history'}
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                {isCurrentWeek
                  ? 'Progress updates as you learn and complete tasks.'
                  : 'Past-week progress is a frozen snapshot.'}
              </p>
            </div>
            {!isCurrentWeek && (
              <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-400">
                Historical week · read-only
              </span>
            )}
          </header>

          {goals.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-white/15 p-7 text-center">
              <p className="text-sm text-slate-300">
                {isCurrentWeek
                  ? 'No goals set for this week yet.'
                  : 'No goals were recorded for this week.'}
              </p>
              {isCurrentWeek && (
                <button
                  type="button"
                  onClick={openCreateGoal}
                  className="mt-4 text-sm font-medium text-lime-200 hover:text-lime-100"
                >
                  Set your first goal
                </button>
              )}
            </div>
          ) : (
            <ul className="mt-5 space-y-3">
              {goals.map((goal) => {
                const progressPercentage = Math.min(
                  Math.max(goal.progress_percentage, 0),
                  100,
                )
                const pathName = paths.find(
                  (path) => path.id === goal.learning_path_id,
                )?.title
                const goalName =
                  goal.goal_type === 'learning_hours'
                    ? 'Learning hours'
                    : 'Completed tasks'
                const scopeName =
                  goal.scope === 'overall'
                    ? 'Overall'
                    : pathName ?? 'Learning path'
                const unit =
                  goal.goal_type === 'learning_hours' ? 'hours' : 'tasks'

                return (
                  <li
                    key={goal.id}
                    className="rounded-2xl border border-white/10 bg-black/10 p-4 sm:p-5"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-medium text-white">{goalName}</h3>
                          <span className="rounded-full border border-white/10 px-2.5 py-0.5 text-xs text-slate-400">
                            {scopeName}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-slate-400">
                          {goal.progress.toLocaleString(undefined, {
                            maximumFractionDigits: 2,
                          })}{' '}
                          /{' '}
                          {goal.target.toLocaleString(undefined, {
                            maximumFractionDigits: 2,
                          })}{' '}
                          {unit}
                        </p>
                        <div
                          role="progressbar"
                          aria-label={`${goalName} progress`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={progressPercentage}
                          className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"
                        >
                          <div
                            className="h-full rounded-full bg-lime-300"
                            style={{ width: `${progressPercentage}%` }}
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-3 sm:justify-end">
                        <span className="text-lg font-semibold text-lime-200">
                          {progressPercentage}%
                        </span>
                        {isCurrentWeek && (
                          <>
                            {!(
                              goal.goal_type === 'completed_tasks' &&
                              goal.scope === 'learning_path'
                            ) && (
                              <button
                                type="button"
                                onClick={() => openEditGoal(goal)}
                                className="min-h-9 rounded-lg border border-white/10 px-3 text-sm text-slate-300 hover:bg-white/6"
                              >
                                Edit
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={goalsData.deleteGoal.isPending}
                              aria-label={`Delete ${goalName} goal for ${scopeName}`}
                              onClick={() => removeGoal(goal)}
                              className="min-h-9 rounded-lg border border-red-400/20 px-3 text-sm text-red-300 hover:bg-red-400/10 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {goalsData.deleteGoal.isPending
                                ? 'Deleting...'
                                : 'Delete'}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      {displayedWeekStart && timeZone && (isAddingGoal || editingGoal) && (
        <GoalEditor
          key={editingGoal?.id ?? 'new'}
          paths={paths}
          pathTaskCounts={pathTaskCounts}
          pathTaskCountsLoading={goalsData.pathTaskCountsLoading}
          goal={editingGoal ?? undefined}
          existingGoals={goals}
          error={displayedMutationError}
          isSaving={
            goalsData.createGoal.isPending || goalsData.updateGoal.isPending
          }
          onClose={closeGoalEditor}
          onSave={saveGoal}
        />
      )}
    </section>
  )
}
