import { expect, test } from '@playwright/test'

test('core routes remain usable at mobile and desktop sizes', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('e2e-signed-in', 'true')
  })

  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname.replace('/api/v1', '')
    const method = route.request().method()

    if (path === '/learning-paths' && method === 'GET') {
      await route.fulfill({ json: [] })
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
          month: {
            start: '2026-12-01',
            end: '2026-12-31',
            total_learning_hours: 0,
          },
          all_time_learning_hours: 0,
          paths: [],
          completed_tasks: 0,
          incomplete_tasks: 0,
          goals: [],
        },
      })
      return
    }

    await route.fulfill({
      status: 404,
      json: { detail: `Unmocked route: ${method} ${path}` },
    })
  })

  for (const viewport of [
    { width: 375, height: 812 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport)
    await page.goto('/')

    await expect(
      page.getByRole('heading', { name: 'Dashboard' }),
    ).toBeVisible()

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    )
    expect(hasHorizontalOverflow).toBe(false)
  }
})

test('provides a visible keyboard skip link and landmarks', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('e2e-signed-in', 'true')
  })

  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/v1', '')
    if (path === '/users/me/timezone') {
      await route.fulfill({ json: { timezone: 'UTC' } })
      return
    }
    if (path.startsWith('/dashboard')) {
      await route.fulfill({
        json: {
          week: {
            start: '2026-12-05',
            end: '2026-12-11',
            total_learning_hours: 0,
          },
          month: {
            start: '2026-12-01',
            end: '2026-12-31',
            total_learning_hours: 0,
          },
          all_time_learning_hours: 0,
          paths: [],
          completed_tasks: 0,
          incomplete_tasks: 0,
          goals: [],
        },
      })
      return
    }
    await route.fulfill({ json: [] })
  })

  await page.goto('/')
  await page.keyboard.press('Tab')

  const skipLink = page.getByRole('link', { name: 'Skip to main content' })
  await expect(skipLink).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main-content')).toBeFocused()
  await expect(page.getByRole('navigation', { name: 'Primary navigation' }))
    .toBeVisible()
})
