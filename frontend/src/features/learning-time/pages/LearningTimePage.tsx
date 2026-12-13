import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  addCalendarDays,
  formatDateTimeInput,
  formatSaturdayWeekLabel,
  getSaturdayWeekBounds,
  getSaturdayWeekStart,
  parseApiDate,
  zonedDateTimeToDate,
} from '../../../lib/date-week'
import { useLearningTime } from '../hooks/useLearningTime'
import type {
  LearningTimeDraft,
  LearningTimeEntry,
  LearningTimePath,
} from '../types'

const EMPTY_PATHS: LearningTimePath[] = []

interface EntryEditorProps {
  weekStart: string
  timeZone: string
  entry?: LearningTimeEntry
  error: string | null
  isSaving: boolean
  onClose: () => void
  onSave: (draft: LearningTimeDraft) => void
}

/** Splits a decimal-hour value into whole hours and minutes for editing. */
function splitHoursAndMinutes(hours: number): { hours: number; minutes: number } {
  const totalMinutes = Math.round(hours * 60)
  return {
    hours: Math.floor(totalMinutes / 60),
    minutes: totalMinutes % 60,
  }
}

/** Formats decimal hours as concise hour-and-minute text. */
function formatDuration(hours: number): string {
  const totalMinutes = Math.round(hours * 60)
  const wholeHours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60

  if (wholeHours === 0) {
    return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
  }

  if (minutes === 0) {
    return `${wholeHours} ${wholeHours === 1 ? 'hour' : 'hours'}`
  }

  return `${wholeHours} ${wholeHours === 1 ? 'hour' : 'hours'} ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
}

/** Provides validated hour, minute, and local date-time fields for a time entry. */
function EntryEditor({
  weekStart,
  timeZone,
  entry,
  error,
  isSaving,
  onClose,
  onSave,
}: EntryEditorProps) {
  const initialDuration = entry ? splitHoursAndMinutes(entry.hours) : null
  const [hours, setHours] = useState(() =>
    initialDuration ? String(initialDuration.hours) : '',
  )
  const [minutes, setMinutes] = useState(() =>
    initialDuration ? String(initialDuration.minutes) : '',
  )
  const [occurredAt, setOccurredAt] = useState(() =>
    entry
      ? formatDateTimeInput(parseApiDate(entry.occurred_at), timeZone)
      : formatDateTimeInput(new Date(), timeZone),
  )
  const [validationError, setValidationError] = useState<string | null>(null)
  const friday = addCalendarDays(weekStart, 6)

  /** Validates and converts the editor values before sending them to the API. */
  function submit(event: FormEvent) {
    event.preventDefault()
    setValidationError(null)
    const numericHours = Number(hours)
    const numericMinutes = Number(minutes)

    if (
      !Number.isInteger(numericHours) ||
      numericHours < 0 ||
      numericHours > 24
    ) {
      setValidationError('Enter whole hours from 0 to 24.')
      return
    }
    if (
      !Number.isInteger(numericMinutes) ||
      numericMinutes < 0 ||
      numericMinutes > 59
    ) {
      setValidationError('Enter minutes from 0 to 59.')
      return
    }

    if (numericHours === 24 && numericMinutes > 0) {
      setValidationError('A time entry cannot exceed 24 hours.')
      return
    }

    const decimalHours = numericHours + numericMinutes / 60
    if (decimalHours <= 0) {
      setValidationError('Enter at least 1 minute of learning time.')
      return
    }
    
    if (decimalHours > 24) {
      setValidationError('Enter an amount no more than 24 hours.')
      return
    }

    try {
      const occurredAtDate = zonedDateTimeToDate(occurredAt, timeZone)
      const bounds = getSaturdayWeekBounds(weekStart, timeZone)
      if (
        occurredAtDate < bounds.start ||
        occurredAtDate >= bounds.end
      ) {
        setValidationError('Choose a date within the selected Saturday–Friday week.')
        return
      }

      onSave({
        hours: decimalHours,
        occurred_at: occurredAtDate.toISOString(),
      })
    } catch (caught) {
      setValidationError(
        caught instanceof Error ? caught.message : 'Enter a valid date and time.',
      )
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="learning-time-editor-title"
        className="w-full max-w-md rounded-3xl border border-white/10 bg-[#1a1d1b] p-6 shadow-2xl"
      >
        <h2
          id="learning-time-editor-title"
          className="text-xl font-semibold text-white"
        >
          {entry ? 'Edit learning time' : 'Add learning time'}
        </h2>
        <form noValidate onSubmit={submit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-sm font-medium text-slate-300">
                Hours learned
              </span>
              <input
                autoFocus
                required
                type="number"
                inputMode="numeric"
                min="0"
                max="24"
                step="1"
                value={hours}
                onChange={(event) => setHours(event.target.value)}
                className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-white outline-none focus:border-lime-300 focus:ring-2 focus:ring-lime-300/20"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-300">
                Minutes learned
              </span>
              <input
                required
                type="number"
                inputMode="numeric"
                min="0"
                max="59"
                step="1"
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
                className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-white outline-none focus:border-lime-300 focus:ring-2 focus:ring-lime-300/20"
              />
            </label>
          </div>
          <p className="text-xs text-slate-500">
            Enter 0–24 hours and 0–59 minutes. A total of at least 1 minute is required.
          </p>
          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Date and time ({timeZone})
            </span>
            <input
              required
              type="datetime-local"
              min={`${weekStart}T00:00`}
              max={`${friday}T23:59`}
              value={occurredAt}
              onChange={(event) => setOccurredAt(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-white outline-none focus:border-lime-300 focus:ring-2 focus:ring-lime-300/20"
            />
          </label>
          {(validationError || error) && (
            <p role="alert" className="text-sm text-red-300">
              {validationError ?? error}
            </p>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-xl border border-white/10 px-4 text-sm font-medium text-slate-300 hover:bg-white/[0.05]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-11 rounded-xl bg-lime-300 px-4 text-sm font-semibold text-[#151713] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? 'Saving...' : 'Save entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/** Manages path-level time entries and Saturday-Friday history navigation. */
export function LearningTimePage() {
  const [selectedPathId, setSelectedPathId] = useState<number | null>(null)
  const [selectedWeekStart, setSelectedWeekStart] = useState<string | null>(null)
  const [editingEntry, setEditingEntry] = useState<LearningTimeEntry | null>(null)
  const [isAddingEntry, setIsAddingEntry] = useState(false)

  const [now] = useState(() => new Date())
  const learningTime = useLearningTime(selectedPathId)
  const paths = learningTime.pathsQuery.data
  const pathList = paths ?? EMPTY_PATHS
  const activePathId =
    selectedPathId !== null &&
    pathList.some((path) => path.id === selectedPathId)
      ? selectedPathId
      : (pathList[0]?.id ?? null)
  const timeZone = learningTime.timezoneQuery.data?.timezone
  const currentWeekStart = timeZone
    ? getSaturdayWeekStart(now, timeZone)
    : null
  const displayedWeekStart = selectedWeekStart ?? currentWeekStart

  const weekBounds =
    displayedWeekStart && timeZone
      ? getSaturdayWeekBounds(displayedWeekStart, timeZone)
      : null
  const entries = (learningTime.entriesQuery.data ?? []).filter((entry) => {
    if (!weekBounds) return false
    const occurredAt = parseApiDate(entry.occurred_at)
    return occurredAt >= weekBounds.start && occurredAt < weekBounds.end
  })
  const isCurrentWeek =
    displayedWeekStart !== null &&
    currentWeekStart !== null &&
    displayedWeekStart === currentWeekStart
  const totalHours = entries.reduce((total, entry) => total + entry.hours, 0)
  const formError =
    learningTime.createEntry.error ??
    learningTime.updateEntry.error
  const canEditEntry = isCurrentWeek

  /** Opens a fresh entry form after clearing previous mutation errors. */
  function openAddEntry() {
    learningTime.createEntry.reset()
    learningTime.updateEntry.reset()
    setEditingEntry(null)
    setIsAddingEntry(true)
  }

  /** Opens the form with an existing entry's values. */
  function openEditEntry(entry: LearningTimeEntry) {
    learningTime.updateEntry.reset()
    setIsAddingEntry(false)
    setEditingEntry(entry)
  }

  /** Closes the entry form without changing saved data. */
  function closeEntryForm() {
    setIsAddingEntry(false)
    setEditingEntry(null)
  }

  /** Saves a new or edited entry for the currently selected path. */
  function saveEntry(draft: LearningTimeDraft) {
    if (activePathId === null) return

    if (editingEntry) {
      learningTime.updateEntry.mutate(
        {
          pathId: activePathId,
          entryId: editingEntry.id,
          entry: draft,
        },
        { onSuccess: closeEntryForm },
      )
      return
    }

    learningTime.createEntry.mutate(
      { pathId: activePathId, entry: draft },
      { onSuccess: closeEntryForm },
    )
  }

  /** Confirms and deletes an active-week entry. */
  function removeEntry(entry: LearningTimeEntry) {
    if (
      activePathId !== null &&
      window.confirm('Delete this learning-time entry?')
    ) {
      learningTime.deleteEntry.mutate({
        pathId: activePathId,
        entryId: entry.id,
      })
    }
  }

  /** Formats a stored timestamp in the user's configured timezone. */
  function formatEntryDate(value: string) {
    if (!timeZone) return value
    return new Intl.DateTimeFormat('en', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone,
    }).format(parseApiDate(value))
  }

  const selectedPath = pathList.find((path) => path.id === activePathId)
  const isLoading =
    learningTime.pathsQuery.isLoading ||
    learningTime.timezoneQuery.isLoading ||
    learningTime.entriesQuery.isLoading
  const loadError =
    learningTime.pathsQuery.error ??
    learningTime.timezoneQuery.error ??
    learningTime.entriesQuery.error

  return (
    <section aria-labelledby="learning-time-heading" className="space-y-6">
      <header className="page-fade-in flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-lime-300">
            Focused sessions
          </p>
          <h1
            id="learning-time-heading"
            className="mt-2 text-3xl font-semibold tracking-tight text-white"
          >
            Learning time
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Keep a record of the time you invest in each path.
          </p>
        </div>
        <button
          type="button"
          disabled={!activePathId || !isCurrentWeek}
          onClick={openAddEntry}
          className="min-h-11 self-start rounded-xl bg-lime-300 px-4 py-2.5 text-sm font-semibold text-[#151713] hover:bg-lime-200 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Add time entry
        </button>
      </header>

      {learningTime.pathsQuery.isError && (
        <p role="alert" className="rounded-xl border border-red-400/20 p-4 text-sm text-red-300">
          Learning paths could not be loaded.
        </p>
      )}
      {learningTime.timezoneQuery.isError && (
        <p role="alert" className="rounded-xl border border-red-400/20 p-4 text-sm text-red-300">
          Your timezone could not be loaded. Week boundaries are unavailable.
        </p>
      )}

      {learningTime.pathsQuery.data && pathList.length === 0 && (
        <div className="page-fade-in page-fade-in--second rounded-3xl border border-dashed border-white/15 bg-white/[0.025] p-8 text-center">
          <h2 className="text-lg font-semibold text-white">
            Start with a learning path
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Create a path before logging learning time.
          </p>
          <Link
            to="/learning-paths"
            className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-lime-300 px-4 text-sm font-semibold text-[#151713]"
          >
            Create a learning path
          </Link>
        </div>
      )}

      {pathList.length > 0 && (
        <>
          <section className="page-fade-in page-fade-in--second rounded-3xl border border-white/10 bg-white/[0.035] p-5 sm:p-6">
            <div className="grid gap-5 md:grid-cols-[minmax(220px,0.8fr)_minmax(0,1.2fr)] md:items-end">
              <label>
                <span className="text-sm font-medium text-slate-300">
                  Learning path
                </span>
                <select
                  value={activePathId ?? ''}
                  onChange={(event) =>
                    setSelectedPathId(
                      event.target.value ? Number(event.target.value) : null,
                    )
                  }
                  className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#171a18] px-3 text-sm text-slate-100 outline-none focus:border-lime-300"
                >
                  {pathList.map((path) => (
                    <option key={path.id} value={path.id}>
                      {path.title}
                    </option>
                  ))}
                </select>
              </label>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-medium text-slate-300">
                    Selected week
                  </p>
                  <button
                    type="button"
                    disabled={isCurrentWeek}
                    onClick={() => setSelectedWeekStart(currentWeekStart)}
                    className="text-sm font-medium text-lime-200 disabled:text-slate-600"
                  >
                    This week
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={!displayedWeekStart}
                    aria-label="Previous week"
                    onClick={() =>
                      displayedWeekStart &&
                      setSelectedWeekStart(
                        addCalendarDays(displayedWeekStart, -7),
                      )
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
                      setSelectedWeekStart(
                        addCalendarDays(displayedWeekStart, 7),
                      )
                    }
                    className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/10 text-lg text-slate-200 hover:bg-white/6 disabled:opacity-40"
                  >
                    →
                  </button>
                </div>
              </div>
            </div>
            {timeZone && (
              <p className="mt-4 text-xs text-slate-500">
                Weeks run Saturday–Friday in {timeZone}.
              </p>
            )}
          </section>

          <section
            aria-labelledby="entries-heading"
            className="page-fade-in page-fade-in--third rounded-3xl border border-white/10 bg-white/[0.035] p-5 sm:p-6"
          >
            <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2
                  id="entries-heading"
                  className="text-lg font-semibold text-white"
                >
                  {selectedPath?.title ?? 'Learning path'} entries
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  {formatDuration(totalHours)} this week
                </p>
              </div>
              {!isCurrentWeek && (
                <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-400">
                  Historical week · read-only
                </span>
              )}
            </header>

            {isLoading && (
              <p role="status" className="mt-5 text-sm text-slate-400">
                Loading learning-time entries...
              </p>
            )}
            {loadError && (
              <p role="alert" className="mt-5 text-sm text-red-300">
                {loadError instanceof Error
                  ? loadError.message
                  : 'Learning-time entries could not be loaded.'}
              </p>
            )}
            {learningTime.deleteEntry.error && (
              <p role="alert" className="mt-5 text-sm text-red-300">
                {learningTime.deleteEntry.error.message}
              </p>
            )}
            {!isLoading && !loadError && entries.length === 0 && (
              <div className="mt-5 rounded-2xl border border-dashed border-white/15 p-7 text-center">
                <p className="text-sm text-slate-300">
                  {isCurrentWeek
                    ? 'No learning time recorded for this week yet.'
                    : 'No entries were recorded for this week.'}
                </p>
                {isCurrentWeek && (
                  <button
                    type="button"
                    onClick={openAddEntry}
                    className="mt-4 text-sm font-medium text-lime-200 hover:text-lime-100"
                  >
                    Record your first session
                  </button>
                )}
              </div>
            )}
            {entries.length > 0 && (
              <ul className="mt-5 space-y-3">
                {entries.map((entry) => {
                  const editable = canEditEntry && !entry.finalized
                  return (
                    <li
                      key={entry.id}
                      className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-black/10 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="font-medium text-white">
                          {formatDuration(entry.hours)}
                        </p>
                        <p className="mt-1 text-sm text-slate-400">
                          {formatEntryDate(entry.occurred_at)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {!editable && (
                          <span className="text-xs text-slate-500">
                            Read-only
                          </span>
                        )}
                        {editable && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditEntry(entry)}
                              className="min-h-9 rounded-lg border border-white/10 px-3 text-sm text-slate-300 hover:bg-white/6"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => removeEntry(entry)}
                              className="min-h-9 rounded-lg border border-red-400/20 px-3 text-sm text-red-300 hover:bg-red-400/10"
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </>
      )}

      {displayedWeekStart && timeZone && (isAddingEntry || editingEntry) && (
        <EntryEditor
          key={editingEntry?.id ?? 'new'}
          weekStart={displayedWeekStart}
          timeZone={timeZone}
          entry={editingEntry ?? undefined}
          error={formError instanceof Error ? formError.message : null}
          isSaving={
            learningTime.createEntry.isPending ||
            learningTime.updateEntry.isPending
          }
          onClose={closeEntryForm}
          onSave={saveEntry}
        />
      )}
    </section>
  )
}
