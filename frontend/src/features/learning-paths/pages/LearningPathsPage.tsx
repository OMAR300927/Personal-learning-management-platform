import { useEffect, useState, type FormEvent } from 'react'
import { useLearningPaths } from '../hooks/useLearningPaths'
import type {
  LearningLink,
  LearningPath,
  LearningTask,
  Stage,
  TaskStatus,
} from '../types'

type Editor =
  | {
      kind: 'path'
      mode: 'create' | 'edit'
      path?: LearningPath
    }
  | {
      kind: 'stage'
      mode: 'create' | 'edit'
      stage?: Stage
      pathId: number
    }
  | {
      kind: 'task'
      mode: 'create' | 'edit'
      task?: LearningTask
      pathId: number
      stageId: number
    }
  | {
      kind: 'link'
      mode: 'create' | 'edit'
      link?: LearningLink
      pathId: number
      targetType: 'path' | 'stage' | 'task'
      targetId: number
      stageId?: number
    }
  | null

type ActiveEditor = Exclude<Editor, null>

interface FormDialogProps {
  editor: ActiveEditor
  onClose: () => void
  onSubmit: (values: { title: string; url?: string }) => void
  isSubmitting: boolean
  error: string | null
}

/** Chooses the next valid path after deletion, preferring the path at the deleted position. */
export function getPathSelectionAfterDeletion(
  paths: LearningPath[],
  deletedPathId: number,
): number | null {
  const orderedPaths = [...paths].sort(
    (left, right) => left.position - right.position,
  )
  const deletedIndex = orderedPaths.findIndex(
    (path) => path.id === deletedPathId,
  )
  const remainingPaths = orderedPaths.filter(
    (path) => path.id !== deletedPathId,
  )

  if (remainingPaths.length === 0) return null
  if (deletedIndex < 0) return remainingPaths[0].id
  return (
    remainingPaths[Math.min(deletedIndex, remainingPaths.length - 1)]?.id ??
    null
  )
}

/** Presents title and optional URL fields for learning workspace items. */
function FormDialog({
  editor,
  onClose,
  onSubmit,
  isSubmitting,
  error,
}: FormDialogProps) {
  const initialTitle =
    editor.mode === 'edit'
      ? editor.kind === 'link'
        ? (editor.link?.title ?? '')
        : editor.kind === 'path'
          ? (editor.path?.title ?? '')
          : editor.kind === 'stage'
            ? (editor.stage?.title ?? '')
            : (editor.task?.title ?? '')
      : ''
  const initialUrl =
    editor.kind === 'link' && editor.mode === 'edit'
      ? (editor.link?.url ?? '')
      : ''
  const [title, setTitle] = useState(initialTitle)
  const [url, setUrl] = useState(initialUrl)

  const label =
    editor.kind === 'path'
      ? 'learning path'
      : editor.kind === 'stage'
        ? 'stage'
        : editor.kind === 'task'
          ? 'task'
          : 'link'

  /** Submits the dialog fields after trimming user-entered text. */
  function submit(event: FormEvent) {
    event.preventDefault()
    onSubmit({ title: title.trim(), url: url.trim() || undefined })
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="item-editor-title"
        className="w-full max-w-md rounded-3xl border border-white/10 bg-[#1a1d1b] p-6 shadow-2xl"
      >
        <h2
          id="item-editor-title"
          className="text-xl font-semibold text-white"
        >
          {editor.mode === 'create' ? 'Add' : 'Edit'} {label}
        </h2>
        <form onSubmit={submit} className="mt-5 space-y-4">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Title</span>
            <input
              autoFocus
              required
              maxLength={100}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-white outline-none focus:border-lime-300 focus:ring-2 focus:ring-lime-300/20"
            />
          </label>
          {editor.kind === 'link' && (
            <label className="block">
              <span className="text-sm font-medium text-slate-300">URL</span>
              <input
                required
                type="url"
                maxLength={2048}
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://example.com"
                className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-white outline-none focus:border-lime-300 focus:ring-2 focus:ring-lime-300/20"
              />
            </label>
          )}
          {error && (
            <p role="alert" className="text-sm text-red-300">
              {error}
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
              disabled={isSubmitting || !title.trim()}
              className="min-h-11 rounded-xl bg-lime-300 px-4 text-sm font-semibold text-[#151713] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/** Renders learning paths and their stages, tasks, and links. */
export function LearningPathsPage() {
  const [selectedPathId, setSelectedPathId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'with-tasks' | 'empty'>('all')
  const [sort, setSort] = useState<'position' | 'title'>('position')
  const [editor, setEditor] = useState<Editor>(null)

  const workspace = useLearningPaths(selectedPathId)
  const paths = workspace.pathsQuery.data ?? []

  useEffect(() => {
    if (paths.length === 0) {
      if (selectedPathId !== null) setSelectedPathId(null)
    } else if (
      selectedPathId === null ||
      !paths.some((path) => path.id === selectedPathId)
    ) {
      setSelectedPathId(paths[0].id)
    }
  }, [paths, selectedPathId])

  const filteredPaths = paths
    .filter((path) =>
      path.title.toLowerCase().includes(search.trim().toLowerCase()),
    )
    .filter((path) => {
      if (filter === 'all') return true
      const taskCount = workspace.pathTaskCounts[path.id] ?? 0
      return filter === 'with-tasks' ? taskCount > 0 : taskCount === 0
    })
    .sort((left, right) =>
      sort === 'title'
        ? left.title.localeCompare(right.title)
        : left.position - right.position,
    )

  const detail = workspace.workspaceQuery.data
  const mutationError =
    workspace.createPath.error ??
    workspace.editPath.error ??
    workspace.createStage.error ??
    workspace.editStage.error ??
    workspace.createTask.error ??
    workspace.editTask.error ??
    workspace.createLink.error ??
    workspace.editLink.error
  const formError =
    mutationError instanceof Error ? mutationError.message : null

  /** Clears the open editor and any validation feedback. */
  function closeEditor() {
    setEditor(null)
  }

  /** Requests browser confirmation before running a destructive action. */
  function confirmDelete(message: string, action: () => void) {
    if (window.confirm(message)) action()
  }

  /** Sends the open editor values to the matching create or edit mutation. */
  function submitEditor(values: { title: string; url?: string }) {
    if (!editor) return

    if (editor.kind === 'path') {
      if (editor.mode === 'create') {
        workspace.createPath.mutate(values.title, {
          onSuccess: (created) => {
            const createdPath = created as { id: number }
            setSelectedPathId(createdPath.id)
            closeEditor()
          },
        })
      } else if (editor.path) {
        workspace.editPath.mutate(
          { id: editor.path.id, title: values.title },
          { onSuccess: closeEditor },
        )
      }
    }

    if (editor.kind === 'stage') {
      if (editor.mode === 'create') {
        workspace.createStage.mutate(
          { pathId: editor.pathId, title: values.title },
          { onSuccess: closeEditor },
        )
      } else if (editor.stage) {
        workspace.editStage.mutate(
          {
            pathId: editor.pathId,
            stageId: editor.stage.id,
            title: values.title,
          },
          { onSuccess: closeEditor },
        )
      }
    }

    if (editor.kind === 'task') {
      if (editor.mode === 'create') {
        workspace.createTask.mutate(
          {
            pathId: editor.pathId,
            stageId: editor.stageId,
            title: values.title,
          },
          { onSuccess: closeEditor },
        )
      } else if (editor.task) {
        workspace.editTask.mutate(
          {
            pathId: editor.pathId,
            stageId: editor.stageId,
            taskId: editor.task.id,
            title: values.title,
          },
          { onSuccess: closeEditor },
        )
      }
    }

    if (editor.kind === 'link') {
      if (!values.url) return
      if (editor.mode === 'create') {
        workspace.createLink.mutate(
          {
            pathId: editor.pathId,
            targetType: editor.targetType,
            targetId: editor.targetId,
            stageId: editor.stageId,
            title: values.title,
            url: values.url,
          },
          { onSuccess: closeEditor },
        )
      } else if (editor.link) {
        workspace.editLink.mutate(
          {
            pathId: editor.pathId,
            targetType: editor.targetType,
            targetId: editor.targetId,
            stageId: editor.stageId,
            linkId: editor.link.id,
            title: values.title,
            url: values.url,
          },
          { onSuccess: closeEditor },
        )
      }
    }
  }

  /** Renders an attached link with edit and delete controls. */
  function renderLink(
    link: LearningLink,
    pathId: number,
    targetType: 'path' | 'stage' | 'task',
    targetId: number,
    stageId?: number,
  ) {
    return (
      <li
        key={link.id}
        className="flex items-center justify-between gap-3 rounded-lg border border-white/10 px-3 py-2"
      >
        <a
          href={link.url}
          target="_blank"
          rel="noreferrer"
          className="min-w-0 flex-1 truncate text-sm text-lime-200 hover:text-lime-100"
        >
          {link.title}
        </a>
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            onClick={() =>
              setEditor({
                kind: 'link',
                mode: 'edit',
                link,
                pathId,
                targetType,
                targetId,
                stageId,
              })
            }
            className="rounded-md px-2 py-1 text-xs text-slate-300 hover:bg-white/[0.08]"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() =>
              confirmDelete(`Delete the link "${link.title}"?`, () =>
                workspace.deleteLink.mutate({
                  pathId,
                  targetType,
                  targetId,
                  stageId,
                  linkId: link.id,
                }),
              )
            }
            className="rounded-md px-2 py-1 text-xs text-red-300 hover:bg-red-400/10"
          >
            Delete
          </button>
        </div>
      </li>
    )
  }

  const isSubmitting =
    workspace.createPath.isPending ||
    workspace.editPath.isPending ||
    workspace.createStage.isPending ||
    workspace.editStage.isPending ||
    workspace.createTask.isPending ||
    workspace.editTask.isPending ||
    workspace.createLink.isPending ||
    workspace.editLink.isPending

  return (
    <section aria-labelledby="learning-paths-heading" className="space-y-6">
      <header className="page-fade-in flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-lime-300">
            Learning workspace
          </p>
          <h1
            id="learning-paths-heading"
            className="mt-2 text-3xl font-semibold tracking-tight text-white"
          >
            Learning paths
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setEditor({ kind: 'path', mode: 'create' })}
          className="min-h-11 self-start rounded-xl bg-lime-300 px-4 py-2.5 text-sm font-semibold text-[#151713] hover:bg-lime-200"
        >
          Add learning path
        </button>
      </header>

      <div className="page-stagger page-stagger--second grid gap-5 xl:grid-cols-[minmax(280px,0.75fr)_minmax(0,1.7fr)]">
        <aside
          aria-label="Learning path list"
          className="rounded-[24px] border border-white/10 bg-white/[0.035] p-4"
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
            <label>
              <span className="sr-only">Search learning paths</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search paths..."
                className="min-h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-sm text-white outline-none focus:border-lime-300"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label>
                <span className="sr-only">Filter learning paths</span>
                <select
                  value={filter}
                  onChange={(event) =>
                    setFilter(
                      event.target.value as 'all' | 'with-tasks' | 'empty',
                    )
                  }
                  className="min-h-11 w-full rounded-xl border border-white/10 bg-[#171a18] px-3 text-sm text-slate-200"
                >
                  <option value="all">All paths</option>
                  <option value="with-tasks">With tasks</option>
                  <option value="empty">No tasks</option>
                </select>
              </label>
              <label>
                <span className="sr-only">Sort learning paths</span>
                <select
                  value={sort}
                  onChange={(event) =>
                    setSort(event.target.value as 'position' | 'title')
                  }
                  className="min-h-11 w-full rounded-xl border border-white/10 bg-[#171a18] px-3 text-sm text-slate-200"
                >
                  <option value="position">Manual order</option>
                  <option value="title">Title</option>
                </select>
              </label>
            </div>
          </div>

          {workspace.pathsQuery.isLoading && (
            <p role="status" className="mt-5 text-sm text-slate-400">
              Loading learning paths...
            </p>
          )}
          {workspace.pathsQuery.isError && (
            <p role="alert" className="mt-5 text-sm text-red-300">
              Learning paths could not be loaded.
            </p>
          )}
          {!workspace.pathsQuery.isLoading &&
            filteredPaths.length === 0 && (
              <div className="mt-5 rounded-2xl border border-dashed border-white/15 p-5 text-center">
                <p className="text-sm text-slate-300">
                  {paths.length === 0
                    ? 'Create your first learning path.'
                    : 'No paths match this view.'}
                </p>
              </div>
            )}

          <ul className="mt-4 space-y-2">
            {filteredPaths.map((path) => (
              <li key={path.id}>
                <button
                  type="button"
                  aria-label={path.title}
                  onClick={() => setSelectedPathId(path.id)}
                  aria-current={selectedPathId === path.id ? 'page' : undefined}
                  className={`w-full rounded-2xl border px-4 py-3 text-left transition-colors ${
                    selectedPathId === path.id
                      ? 'border-lime-300/40 bg-lime-300/8'
                      : 'border-white/10 bg-black/10 hover:border-white/20'
                  }`}
                >
                  <span className="block text-sm font-semibold text-white">
                    {path.title}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    Position {path.position + 1}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {sort === 'position' &&
            (() => {
              const selectedPath = filteredPaths.find(
                (path) => path.id === selectedPathId,
              ) ?? filteredPaths[0]

              if (!selectedPath) return null

              return (
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    aria-label={`Move ${selectedPath.title} up`}
                    disabled={selectedPath.position === 0}
                    onClick={() =>
                      workspace.reorderPath.mutate({
                        id: selectedPath.id,
                        position: selectedPath.position - 1,
                      })
                    }
                    className="rounded-lg border border-white/10 px-2 py-1 text-xs text-slate-300 disabled:opacity-30"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${selectedPath.title} down`}
                    disabled={
                      selectedPath.position >= paths.length - 1
                    }
                    onClick={() =>
                      workspace.reorderPath.mutate({
                        id: selectedPath.id,
                        position: selectedPath.position + 1,
                      })
                    }
                    className="rounded-lg border border-white/10 px-2 py-1 text-xs text-slate-300 disabled:opacity-30"
                  >
                    ↓
                  </button>
                </div>
              )
            })()}
        </aside>

        <article className="min-w-0 rounded-[24px] border border-white/10 bg-white/[0.035] p-5 sm:p-6">
          {selectedPathId === null && (
            <p className="text-sm text-slate-400">
              Select or create a learning path to begin.
            </p>
          )}
          {workspace.workspaceQuery.isLoading && (
            <p role="status" className="text-sm text-slate-400">
              Loading path details...
            </p>
          )}
          {workspace.workspaceQuery.isError && (
            <p role="alert" className="text-sm text-red-300">
              The selected learning path could not be loaded.
            </p>
          )}
          {detail && (
            <>
              <div className="flex flex-col gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                    Learning path
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold text-white">
                    {detail.title}
                  </h2>
                  <p className="mt-2 text-sm text-slate-400">
                    Completion:{' '}
                    {detail.completion_percentage === null
                      ? 'N/A'
                      : `${detail.completion_percentage}%`}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setEditor({
                        kind: 'path',
                        mode: 'edit',
                        path: detail,
                      })
                    }
                    className="min-h-10 rounded-xl border border-white/10 px-3 text-sm text-slate-300 hover:bg-white/[0.05]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      confirmDelete(
                        `Delete "${detail.title}" and all of its stages, tasks, links, time entries, and goals?`,
                        () =>
                          workspace.deletePath.mutate(detail.id, {
                            onSuccess: () =>
                              setSelectedPathId(
                                getPathSelectionAfterDeletion(
                                  paths,
                                  detail.id,
                                ),
                              ),
                          }),
                      )
                    }
                    className="min-h-10 rounded-xl border border-red-400/20 px-3 text-sm text-red-300 hover:bg-red-400/10"
                  >
                    Delete
                  </button>
                </div>
              </div>

              <section className="mt-5" aria-labelledby="path-links-heading">
                <div className="flex items-center justify-between">
                  <h3
                    id="path-links-heading"
                    className="text-sm font-semibold text-slate-200"
                  >
                    Path links
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setEditor({
                        kind: 'link',
                        mode: 'create',
                        pathId: detail.id,
                        targetType: 'path',
                        targetId: detail.id,
                      })
                    }
                    className="text-sm font-medium text-lime-200"
                  >
                    Add link
                  </button>
                </div>
                {detail.pathLinks.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {detail.pathLinks.map((link) =>
                      renderLink(
                        link,
                        detail.id,
                        'path',
                        detail.id,
                      ),
                    )}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">
                    No links attached to this path.
                  </p>
                )}
              </section>

              <div className="mt-6 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-white">Stages</h3>
                <button
                  type="button"
                  onClick={() =>
                    setEditor({
                      kind: 'stage',
                      mode: 'create',
                      pathId: detail.id,
                    })
                  }
                  className="min-h-10 rounded-xl border border-lime-300/20 px-3 text-sm font-medium text-lime-200 hover:bg-lime-300/[0.08]"
                >
                  Add stage
                </button>
              </div>

              {detail.stages.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-white/15 p-6 text-center">
                  <p className="text-sm text-slate-300">
                    Add the first stage to organize this path.
                  </p>
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  {detail.stages.map((stage) => (
                    <section
                      key={stage.id}
                      className="rounded-2xl border border-white/10 bg-black/10 p-4"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <h4 className="font-semibold text-white">
                            {stage.title}
                          </h4>
                          <p className="mt-1 text-xs text-slate-500">
                            {stage.tasks.length}{' '}
                            {stage.tasks.length === 1 ? 'task' : 'tasks'}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <button
                            type="button"
                            aria-label={`Move ${stage.title} up`}
                            disabled={stage.position === 0}
                            onClick={() =>
                              workspace.reorderStage.mutate({
                                pathId: detail.id,
                                stageId: stage.id,
                                position: stage.position - 1,
                              })
                            }
                            className="rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-white/[0.08] disabled:opacity-30"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            aria-label={`Move ${stage.title} down`}
                            onClick={() =>
                              workspace.reorderStage.mutate({
                                pathId: detail.id,
                                stageId: stage.id,
                                position: stage.position + 1,
                              })
                            }
                            className="rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-white/[0.08]"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setEditor({
                                kind: 'stage',
                                mode: 'edit',
                                stage,
                                pathId: detail.id,
                              })
                            }
                            className="rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-white/[0.08]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              confirmDelete(
                                `Delete "${stage.title}" and all of its tasks and links?`,
                                () =>
                                  workspace.deleteStage.mutate({
                                    pathId: detail.id,
                                    stageId: stage.id,
                                  }),
                              )
                            }
                            className="rounded-lg px-2 py-1 text-xs text-red-300 hover:bg-red-400/10"
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                            Stage links
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              setEditor({
                                kind: 'link',
                                mode: 'create',
                                pathId: detail.id,
                                targetType: 'stage',
                                targetId: stage.id,
                              })
                            }
                            className="text-xs font-medium text-lime-200"
                          >
                            Add link
                          </button>
                        </div>
                        {stage.links.length > 0 ? (
                          <ul className="mt-2 space-y-2">
                            {stage.links.map((link) =>
                              renderLink(
                                link,
                                detail.id,
                                'stage',
                                stage.id,
                              ),
                            )}
                          </ul>
                        ) : (
                          <p className="mt-2 text-xs text-slate-500">
                            No stage links.
                          </p>
                        )}
                      </div>

                      <div className="mt-4">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                            Tasks
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              setEditor({
                                kind: 'task',
                                mode: 'create',
                                pathId: detail.id,
                                stageId: stage.id,
                              })
                            }
                            className="text-xs font-medium text-lime-200"
                          >
                            Add task
                          </button>
                        </div>

                        {stage.tasks.length === 0 ? (
                          <p className="mt-3 rounded-xl border border-dashed border-white/10 p-3 text-sm text-slate-500">
                            Add the first task for this stage.
                          </p>
                        ) : (
                          <ul className="mt-3 space-y-3">
                            {stage.tasks.map((task) => (
                              <li
                                key={task.id}
                                className="rounded-xl border border-white/10 bg-white/[0.025] p-3"
                              >
                                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                                  <div className="min-w-0">
                                    <p className="font-medium text-slate-100">
                                      {task.title}
                                    </p>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1">
                                    <button
                                      type="button"
                                      aria-label={`Move ${task.title} up`}
                                      disabled={task.position === 0}
                                      onClick={() =>
                                        workspace.reorderTask.mutate({
                                          pathId: detail.id,
                                          stageId: stage.id,
                                          taskId: task.id,
                                          position: task.position - 1,
                                        })
                                      }
                                      className="rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-white/[0.08] disabled:opacity-30"
                                    >
                                      ↑
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Move ${task.title} down`}
                                      onClick={() =>
                                        workspace.reorderTask.mutate({
                                          pathId: detail.id,
                                          stageId: stage.id,
                                          taskId: task.id,
                                          position: task.position + 1,
                                        })
                                      }
                                      className="rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-white/[0.08]"
                                    >
                                      ↓
                                    </button>
                                    <select
                                      aria-label={`Status for ${task.title}`}
                                      value={task.status}
                                      onChange={(event) =>
                                        workspace.changeTaskStatus.mutate({
                                          pathId: detail.id,
                                          stageId: stage.id,
                                          taskId: task.id,
                                          status: event.target.value as TaskStatus,
                                        })
                                      }
                                      className="min-h-9 rounded-lg border border-white/10 bg-[#171a18] px-2 text-xs text-slate-200"
                                    >
                                      <option value="Not Started">
                                        Not Started
                                      </option>
                                      <option value="In Progress">
                                        In Progress
                                      </option>
                                      <option value="Completed">
                                        Completed
                                      </option>
                                    </select>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditor({
                                          kind: 'task',
                                          mode: 'edit',
                                          task,
                                          pathId: detail.id,
                                          stageId: stage.id,
                                        })
                                      }
                                      className="rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-white/[0.08]"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        confirmDelete(
                                          `Delete the task "${task.title}"?`,
                                          () =>
                                            workspace.deleteTask.mutate({
                                              pathId: detail.id,
                                              stageId: stage.id,
                                              taskId: task.id,
                                            }),
                                        )
                                      }
                                      className="rounded-lg px-2 py-1 text-xs text-red-300 hover:bg-red-400/10"
                                    >
                                    Delete
                                    </button>
                                  </div>
                                </div>

                                <div className="mt-3">
                                  <div className="flex items-center justify-between">
                                    <p className="text-xs text-slate-500">
                                      Task links
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditor({
                                          kind: 'link',
                                          mode: 'create',
                                          pathId: detail.id,
                                          targetType: 'task',
                                          targetId: task.id,
                                          stageId: stage.id,
                                        })
                                      }
                                      className="text-xs font-medium text-lime-200"
                                    >
                                      Add link
                                    </button>
                                  </div>
                                  {task.links.length > 0 ? (
                                    <ul className="mt-2 space-y-2">
                                      {task.links.map((link) =>
                                        renderLink(
                                          link,
                                          detail.id,
                                          'task',
                                          task.id,
                                          stage.id,
                                        ),
                                      )}
                                    </ul>
                                  ) : (
                                    <p className="mt-2 text-xs text-slate-500">
                                      No task links.
                                    </p>
                                  )}
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </>
          )}
        </article>
      </div>

      {editor && (
        <FormDialog
          editor={editor}
          onClose={closeEditor}
          onSubmit={submitEditor}
          isSubmitting={isSubmitting}
          error={formError}
        />
      )}
    </section>
  )
}
