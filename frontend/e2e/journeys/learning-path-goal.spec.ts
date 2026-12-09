import { expect, test, type Route } from '@playwright/test'

test('changes a task status and creates a weekly goal with mocked API data', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('e2e-signed-in', 'true')
  })

  const state = {
    pathId: 7,
    stageId: 3,
    taskId: 11,
    goals: [] as Array<Record<string, unknown>>,
  }

  /** Serves the focused learning journey from an in-memory API fixture. */
  async function mockApi(route: Route) {
    const url = new URL(route.request().url())
    const path = url.pathname.replace('/api/v1', '')
    const method = route.request().method()
    const body = route.request().postDataJSON() as
      | Record<string, unknown>
      | undefined

    if (path === '/learning-paths' && method === 'GET') {
      await route.fulfill({
        json: [{ id: state.pathId, title: 'Frontend Development', position: 0 }],
      })
      return
    }
    if (path === `/learning-paths/${state.pathId}` && method === 'GET') {
      await route.fulfill({
        json: {
          id: state.pathId,
          title: 'Frontend Development',
          position: 0,
          stages: [
            {
              id: state.stageId,
              learning_path_id: state.pathId,
              title: 'Core skills',
              position: 0,
            },
          ],
          completion_percentage: 0,
        },
      })
      return
    }
    if (path === `/learning-paths/${state.pathId}/links` && method === 'GET') {
      await route.fulfill({ json: [] })
      return
    }
    if (
      path ===
        `/learning-paths/${state.pathId}/stages/${state.stageId}/links` &&
      method === 'GET'
    ) {
      await route.fulfill({ json: [] })
      return
    }
    if (
      path ===
        `/learning-paths/${state.pathId}/stages/${state.stageId}/tasks` &&
      method === 'GET'
    ) {
      await route.fulfill({
        json: [
          {
            id: state.taskId,
            learning_path_id: state.pathId,
            stage_id: state.stageId,
            title: 'Build a component',
            position: 0,
            status: 'In Progress',
          },
        ],
      })
      return
    }
    if (
      path ===
        `/learning-paths/${state.pathId}/stages/${state.stageId}/tasks/${state.taskId}/links` &&
      method === 'GET'
    ) {
      await route.fulfill({ json: [] })
      return
    }
    if (
      path ===
        `/learning-paths/${state.pathId}/stages/${state.stageId}/tasks/${state.taskId}/status` &&
      method === 'PATCH'
    ) {
      await route.fulfill({
        json: {
          id: state.taskId,
          learning_path_id: state.pathId,
          stage_id: state.stageId,
          title: 'Build a component',
          position: 0,
          status: body?.status,
        },
      })
      return
    }
    if (path === '/users/me/timezone' && method === 'GET') {
      await route.fulfill({ json: { timezone: 'UTC' } })
      return
    }
    if (path.startsWith('/dashboard') && method === 'GET') {
      await route.fulfill({
        json: {
          week: {
            start: '2026-12-05',
            end: '2026-12-11',
            total_learning_hours: 0,
          },
          all_time_learning_hours: 0,
          goals: state.goals,
        },
      })
      return
    }
    if (path === '/weekly-goals' && method === 'POST') {
      const goal = {
        id: 20,
        learning_path_id: body?.learning_path_id ?? null,
        goal_type: body?.goal_type,
        scope: body?.scope,
        target: body?.target,
        progress: 0,
        progress_percentage: 0,
      }
      state.goals.push(goal)
      await route.fulfill({ json: goal })
      return
    }

    await route.fulfill({
      status: 404,
      json: { detail: `Unmocked route: ${method} ${path}` },
    })
  }

  await page.route('**/api/v1/**', mockApi)
  await page.goto('/learning-paths')

  await expect(
    page.getByRole('heading', { name: 'Learning paths' }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Frontend Development', exact: true }),
  ).toBeVisible()
  await expect(page.getByText('Build a component')).toBeVisible()

  await page
    .getByRole('combobox', { name: 'Status for Build a component' })
    .selectOption('Completed')

  await page.goto('/weekly-goals')
  await page.getByRole('button', { name: 'Create goal' }).click()
  await page.getByLabel('Target hours').fill('5')
  await page.getByRole('button', { name: 'Save goal' }).click()

  await expect(
    page.getByRole('heading', { name: 'Learning hours' }),
  ).toBeVisible()
  await expect(page.getByText('0 / 5 hours')).toBeVisible()
})
