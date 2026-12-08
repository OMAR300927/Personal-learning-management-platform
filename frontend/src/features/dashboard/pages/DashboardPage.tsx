import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  addCalendarDays,
  formatSaturdayWeekLabel,
} from '../../../lib/date-week'
import { useDashboard } from '../hooks/useDashboard'
import type { DashboardGoal, DashboardPath } from '../types'

/** Formats a calendar month key as a readable month and year. */
function formatMonthLabel(month: string): string {
  return new Intl.DateTimeFormat('en', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T12:00:00Z`))
}

/** Shifts a YYYY-MM month key without applying local timezone offsets. */
function shiftMonth(month: string, offset: number): string {
  const [year, monthNumber] = month.split('-').map(Number)
  const shifted = new Date(Date.UTC(year, monthNumber - 1 + offset, 1))
  return `${shifted.getUTCFullYear()}-${String(
    shifted.getUTCMonth() + 1,
  ).padStart(2, '0')}`
}

/** Returns a readable label and scope for a dashboard goal. */
function getGoalLabels(
  goal: DashboardGoal,
  paths: DashboardPath[],
): { title: string; scope: string; unit: string } {
  const pathName = paths.find((path) => path.id === goal.learning_path_id)?.title
  return {
    title:
      goal.goal_type === 'learning_hours' ? 'Learning hours' : 'Completed tasks',
    scope:
      goal.scope === 'overall' ? 'Overall' : pathName ?? 'Learning path',
    unit: goal.goal_type === 'learning_hours' ? 'hours' : 'tasks',
  }
}

/** Renders current learning metrics, goal progress, and period navigation. */
export function DashboardPage() {
  const [selectedWeekStart, setSelectedWeekStart] = useState<string | null>(null)
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null)
  const dashboard = useDashboard(selectedWeekStart, selectedMonth)
  const weekStart = selectedWeekStart ?? dashboard.currentWeekStart
  const month = selectedMonth ?? dashboard.currentMonth
  const data = dashboard.dashboardQuery.data
  const paths = data?.paths ?? []
  const goals = data?.goals ?? []
  const error = dashboard.timezoneQuery.error ?? dashboard.dashboardQuery.error

  if (dashboard.timezoneQuery.isLoading || dashboard.dashboardQuery.isLoading) {
    return (
      <section
        aria-labelledby="dashboard-heading"
        aria-busy="true"
        className="mx-auto max-w-360 space-y-6"
      >
        <h1 id="dashboard-heading" className="text-3xl font-semibold text-white">
          Dashboard
        </h1>
        <p role="status" className="rounded-3xl border border-white/10 p-6 text-slate-300">
          Loading your learning overview...
        </p>
      </section>
    )
  }

  if (error || !data || !weekStart || !month) {
    return (
      <section
        aria-labelledby="dashboard-heading"
        className="mx-auto max-w-360 space-y-6"
      >
        <h1 id="dashboard-heading" className="text-3xl font-semibold text-white">
          Dashboard
        </h1>
        <div
          role="alert"
          className="rounded-3xl border border-red-400/20 bg-red-400/[0.04] p-6 text-sm text-red-200"
        >
          Your dashboard could not be loaded. Please try again.
          <button
            type="button"
            onClick={() => {
              void dashboard.timezoneQuery.refetch()
              void dashboard.dashboardQuery.refetch()
            }}
            className="ml-3 font-semibold underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      </section>
    )
  }

  const isCurrentWeek = weekStart === dashboard.currentWeekStart
  const isCurrentMonth = month === dashboard.currentMonth

  return (
    <section
      aria-labelledby="dashboard-heading"
      className="mx-auto max-w-360 space-y-6"
    >
      <header className="page-fade-in flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-lime-300">
            Your learning space
          </p>
          <h1
            id="dashboard-heading"
            className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl"
          >
            Dashboard
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400 sm:text-base">
            See your learning time, task progress, and goals at a glance.
          </p>
        </div>
        <Link
          to="/learning-paths"
          className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl bg-lime-300 px-4 py-2.5 text-sm font-semibold text-[#151713] transition-colors hover:bg-lime-200 sm:self-auto"
        >
          Explore learning paths
          <span aria-hidden="true">→</span>
        </Link>
      </header>

      <section
        aria-label="Learning statistics"
        className="page-stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <article className="rounded-3xl border border-white/10 bg-white/[0.045] p-5">
          <p className="text-sm text-slate-400">Selected week</p>
          <p className="mt-3 text-3xl font-semibold text-white">
            {data.week.total_learning_hours.toLocaleString(undefined, {
              maximumFractionDigits: 2,
            })}
            <span className="ml-2 text-base font-medium text-slate-400">hrs</span>
          </p>
          <p className="mt-2 text-sm text-slate-500">
            {formatSaturdayWeekLabel(data.week.start, dashboard.timeZone)}
          </p>
        </article>
        <article className="rounded-3xl border border-white/10 bg-white/[0.045] p-5">
          <p className="text-sm text-slate-400">Selected month</p>
          <p className="mt-3 text-3xl font-semibold text-white">
            {data.month.total_learning_hours.toLocaleString(undefined, {
              maximumFractionDigits: 2,
            })}
            <span className="ml-2 text-base font-medium text-slate-400">hrs</span>
          </p>
          <p className="mt-2 text-sm text-slate-500">{formatMonthLabel(month)}</p>
        </article>
        <article className="rounded-3xl border border-white/10 bg-white/[0.045] p-5">
          <p className="text-sm text-slate-400">All-time learning</p>
          <p className="mt-3 text-3xl font-semibold text-white">
            {data.all_time_learning_hours.toLocaleString(undefined, {
              maximumFractionDigits: 2,
            })}
            <span className="ml-2 text-base font-medium text-slate-400">hrs</span>
          </p>
          <p className="mt-2 text-sm text-slate-500">Across all your sessions</p>
        </article>
        <article className="rounded-3xl border border-white/10 bg-white/4.5 p-5">
          <p className="text-sm text-slate-400">Tasks</p>
          <div className="mt-3 flex items-baseline gap-2">
            <p className="text-3xl font-semibold text-white">
              {data.completed_tasks}
            </p>
            <span className="text-sm text-slate-400">completed</span>
          </div>
          <p className="mt-2 text-sm text-slate-500">
            {data.incomplete_tasks} incomplete
          </p>
        </article>
      </section>

      <section className="page-stagger page-stagger--second grid gap-4 xl:grid-cols-2">
        <article className="rounded-3xl border border-white/10 bg-white/[0.035] p-5 sm:p-6">
          <header className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-300">Weekly statistics</p>
              <h2 className="mt-1 text-lg font-semibold text-white">
                {formatSaturdayWeekLabel(weekStart, dashboard.timeZone)}
              </h2>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Previous week"
                onClick={() => setSelectedWeekStart(addCalendarDays(weekStart, -7))}
                className="grid size-10 place-items-center rounded-xl border border-white/10 text-lg text-slate-200 hover:bg-white/6"
              >
                ←
              </button>
              <button
                type="button"
                aria-label="Next week"
                disabled={isCurrentWeek}
                onClick={() => setSelectedWeekStart(addCalendarDays(weekStart, 7))}
                className="grid size-10 place-items-center rounded-xl border border-white/10 text-lg text-slate-200 hover:bg-white/6 disabled:cursor-not-allowed disabled:opacity-40"
              >
                →
              </button>
            </div>
          </header>
          <div className="mt-6 flex items-end justify-between gap-4">
            <div>
              <p className="text-3xl font-semibold text-white">
                {data.week.total_learning_hours.toLocaleString(undefined, {
                  maximumFractionDigits: 2,
                })}{' '}
                <span className="text-base font-medium text-slate-400">hours learned</span>
              </p>
              <p className="mt-2 text-sm text-slate-400">
                Across all paths: {data.completed_tasks} completed ·{' '}
                {data.incomplete_tasks} incomplete tasks
              </p>
            </div>
            <Link
              to="/learning-time"
              className="shrink-0 text-sm font-medium text-lime-200 hover:text-lime-100"
            >
              View learning time →
            </Link>
          </div>
          <div
            aria-label="Weekly learning hours"
            role="img"
            className="mt-5 h-2 overflow-hidden rounded-full bg-white/10"
          >
            <div
              className="h-full rounded-full bg-linear-to-r from-emerald-300 to-lime-300"
              style={{
                width: `${Math.min(
                  (data.week.total_learning_hours / 168) * 100,
                  100,
                )}%`,
              }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500">of 168 hours in the week</p>
        </article>

        <article className="rounded-3xl border border-white/10 bg-white/[0.035] p-5 sm:p-6">
          <header className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-300">Monthly statistics</p>
              <h2 className="mt-1 text-lg font-semibold text-white">
                {formatMonthLabel(month)}
              </h2>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setSelectedMonth(shiftMonth(month, -1))}
                className="grid size-10 place-items-center rounded-xl border border-white/10 text-lg text-slate-200 hover:bg-white/[0.06]"
              >
                ←
              </button>
              <button
                type="button"
                aria-label="Next month"
                disabled={isCurrentMonth}
                onClick={() => setSelectedMonth(shiftMonth(month, 1))}
                className="grid size-10 place-items-center rounded-xl border border-white/10 text-lg text-slate-200 hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-40"
              >
                →
              </button>
            </div>
          </header>
          <div className="mt-6">
            <p className="text-3xl font-semibold text-white">
              {data.month.total_learning_hours.toLocaleString(undefined, {
                maximumFractionDigits: 2,
              })}{' '}
              <span className="text-base font-medium text-slate-400">hours learned</span>
            </p>
            <p className="mt-2 text-sm text-slate-400">
              Learning time recorded during this calendar month.
            </p>
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-white/[0.08] pt-4 text-sm">
            <span className="text-slate-400">All-time total</span>
            <span className="font-medium text-white">
              {data.all_time_learning_hours.toLocaleString(undefined, {
                maximumFractionDigits: 2,
              })}{' '}
              hrs
            </span>
          </div>
        </article>
      </section>

      <section className="page-stagger page-stagger--third grid gap-4 xl:grid-cols-2">
        <article className="rounded-3xl border border-white/10 bg-white/[0.035] p-5 sm:p-6">
          <header className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-300">Learning paths</p>
              <h2 className="mt-1 text-xl font-semibold text-white">
                Path completion
              </h2>
            </div>
            <Link
              to="/learning-paths"
              className="text-sm font-medium text-lime-200 hover:text-lime-100"
            >
              View paths →
            </Link>
          </header>
          {paths.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-white/15 p-6 text-center">
              <p className="text-sm text-slate-300">Create a learning path to track your completion.</p>
              <Link
                to="/learning-paths"
                className="mt-3 inline-block text-sm font-medium text-lime-200 hover:text-lime-100"
              >
                Create a path →
              </Link>
            </div>
          ) : (
            <ul className="mt-5 space-y-5">
              {paths.map((path) => {
                const completion = path.completion_percentage
                const width = Math.min(Math.max(completion ?? 0, 0), 100)
                return (
                  <li key={path.id}>
                    <div className="flex items-center justify-between gap-4">
                      <span className="truncate text-sm font-medium text-white">
                        {path.title}
                      </span>
                      <span className="shrink-0 text-sm text-slate-400">
                        {completion === null ? 'N/A' : `${completion}%`}
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`${path.title} completion`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={completion ?? 0}
                      className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"
                    >
                      <div
                        className="h-full rounded-full bg-lime-300"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </article>

        <article className="rounded-3xl border border-white/10 bg-white/[0.035] p-5 sm:p-6">
          <header className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-300">Selected week</p>
              <h2 className="mt-1 text-xl font-semibold text-white">
                Goal progress
              </h2>
            </div>
            <Link
              to="/weekly-goals"
              className="text-sm font-medium text-lime-200 hover:text-lime-100"
            >
              Manage goals →
            </Link>
          </header>
          {goals.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-white/15 p-6 text-center">
              <p className="text-sm text-slate-300">No goals set for this week yet.</p>
              <Link
                to="/weekly-goals"
                className="mt-3 inline-block text-sm font-medium text-lime-200 hover:text-lime-100"
              >
                Set a weekly goal →
              </Link>
            </div>
          ) : (
            <ul className="mt-5 space-y-5">
              {goals.map((goal) => {
                const labels = getGoalLabels(goal, paths)
                const percentage = Math.min(
                  Math.max(goal.progress_percentage, 0),
                  100,
                )
                return (
                  <li key={goal.id}>
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">
                          {labels.title}
                        </p>
                        <p className="mt-1 truncate text-xs text-slate-500">
                          {labels.scope}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-semibold text-lime-200">
                        {percentage}%
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`${labels.title} progress`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percentage}
                      className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"
                    >
                      <div
                        className="h-full rounded-full bg-lime-300"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {goal.progress.toLocaleString(undefined, {
                        maximumFractionDigits: 2,
                      })}{' '}
                      /{' '}
                      {goal.target.toLocaleString(undefined, {
                        maximumFractionDigits: 2,
                      })}{' '}
                      {labels.unit}
                    </p>
                  </li>
                )
              })}
            </ul>
          )}
        </article>
      </section>
    </section>
  )
}
