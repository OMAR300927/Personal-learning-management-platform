import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../../test/test-utils'
import {
  getPathSelectionAfterDeletion,
  LearningPathsPage,
} from './LearningPathsPage'

const hookState = vi.hoisted(() => ({
  createPathError: null as Error | null,
}))

/** Creates a no-op mutation shape for learning workspace component tests. */
function createMutation(error: Error | null = null) {
  return {
    error,
    isPending: false,
    mutate: vi.fn(),
  }
}

/** Returns a mocked learning workspace with one path and one stage. */
function createWorkspace() {
  return {
    pathsQuery: {
      data: [
        { id: 1, title: 'JavaScript Basics', position: 0 },
        { id: 2, title: 'Python Data', position: 1 },
      ],
      isLoading: false,
      isError: false,
    },
    workspaceQuery: {
      data: {
        id: 1,
        title: 'JavaScript Basics',
        position: 0,
        completion_percentage: 50,
        pathLinks: [],
        stages: [
          {
            id: 10,
            learning_path_id: 1,
            title: 'Foundations',
            position: 0,
            links: [],
            tasks: [
              {
                id: 100,
                learning_path_id: 1,
                stage_id: 10,
                title: 'Variables',
                position: 0,
                status: 'In Progress',
                links: [],
              },
            ],
          },
        ],
      },
      isLoading: false,
      isError: false,
    },
    pathTaskCounts: { 1: 1, 2: 0 },
    createPath: createMutation(hookState.createPathError),
    editPath: createMutation(),
    reorderPath: createMutation(),
    deletePath: createMutation(),
    createStage: createMutation(),
    editStage: createMutation(),
    reorderStage: createMutation(),
    deleteStage: createMutation(),
    createTask: createMutation(),
    editTask: createMutation(),
    changeTaskStatus: createMutation(),
    reorderTask: createMutation(),
    deleteTask: createMutation(),
    createLink: createMutation(),
    editLink: createMutation(),
    deleteLink: createMutation(),
  }
}

vi.mock('../hooks/useLearningPaths', () => ({
  useLearningPaths: () => createWorkspace(),
}))

describe('LearningPathsPage', () => {
  beforeEach(() => {
    hookState.createPathError = null
  })

  it('renders the path workspace and opens the create-path dialog', async () => {
    const user = userEvent.setup()
    renderWithProviders(<LearningPathsPage />)

    expect(
      screen.getByRole('heading', { name: 'Learning paths' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'JavaScript Basics' }),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Add learning path' }),
    )

    expect(
      screen.getByRole('dialog', { name: 'Add learning path' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Python Data' }))

    expect(
      screen.getByRole('button', { name: 'Move Python Data up' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Move JavaScript Basics up' }),
    ).not.toBeInTheDocument()
  })

  it('searches and filters paths by task availability', async () => {
    const user = userEvent.setup()
    renderWithProviders(<LearningPathsPage />)

    await user.type(
      screen.getByRole('searchbox', { name: 'Search learning paths' }),
      'Python',
    )
    expect(
      screen.getByRole('button', { name: 'Python Data' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'JavaScript Basics' }),
    ).not.toBeInTheDocument()

    await user.clear(
      screen.getByRole('searchbox', { name: 'Search learning paths' }),
    )
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Filter learning paths' }),
      'empty',
    )

    expect(
      screen.getByRole('button', { name: 'Python Data' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'JavaScript Basics' }),
    ).not.toBeInTheDocument()
  })

  it('shows API validation feedback in the create dialog', async () => {
    hookState.createPathError = new Error(
      'A learning path with this title already exists',
    )
    const user = userEvent.setup()
    renderWithProviders(<LearningPathsPage />)

    await user.click(
      screen.getByRole('button', { name: 'Add learning path' }),
    )
    await user.type(
      screen.getByRole('textbox', { name: 'Title' }),
      'JavaScript Basics',
    )

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent('A learning path with this title already exists')
  })

  it('selects the second path after deleting the first path', () => {
    expect(
      getPathSelectionAfterDeletion(
        [
          { id: 1, title: 'First', position: 0 },
          { id: 2, title: 'Second', position: 1 },
        ],
        1,
      ),
    ).toBe(2)
  })

  it('clears selection after deleting the only path', () => {
    expect(
      getPathSelectionAfterDeletion(
        [{ id: 1, title: 'Only', position: 0 }],
        1,
      ),
    ).toBeNull()
  })
})
