import { expect, test } from '@playwright/test'

test('protected route redirects to login and returns after mock sign-in', async ({
  page,
}) => {
  await page.goto('/learning-paths')

  await expect(page).toHaveURL(/\/login/)
  await expect(
    page.getByRole('heading', { name: 'Sign in to your account' }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Continue with mock sign-in' }).click()

  await expect(page).toHaveURL(/\/learning-paths/)
  await expect(
    page.getByRole('heading', { name: 'Learning paths' }),
  ).toBeVisible()
})
