import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen, waitFor } from '@testing-library/react'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AppLayout } from './AppLayout'

const clerkMock = vi.hoisted(() => ({
  signOut: vi.fn(),
}))

vi.mock('@clerk/react', () => ({
  useClerk: () => clerkMock,
}))

/** Renders the app layout with a login destination for sign-out tests. */
function renderLayout() {
  const queryClient = new QueryClient()
  queryClient.setQueryData(['dashboard'], { private: 'user data' })

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<p>Dashboard content</p>} />
            <Route path="login" element={<p>Login page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )

  return queryClient
}

describe('AppLayout', () => {
  beforeEach(() => {
    clerkMock.signOut.mockReset()
    window.sessionStorage.setItem(
      'personal-learning:authenticated-session',
      'true',
    )
  })

  it('signs out and redirects to login', async () => {
    clerkMock.signOut.mockResolvedValue(undefined)
    const user = userEvent.setup()
    const queryClient = renderLayout()

    await user.click(screen.getByRole('button', { name: 'Sign out' }))

    await waitFor(() => {
      expect(clerkMock.signOut).toHaveBeenCalledOnce()
      expect(screen.getByText('Login page')).toBeInTheDocument()
    })
    expect(
      window.sessionStorage.getItem(
        'personal-learning:authenticated-session',
      ),
    ).toBeNull()
    expect(queryClient.getQueryData(['dashboard'])).toBeUndefined()
  })

  it('shows an error and keeps the app open when sign-out fails', async () => {
    clerkMock.signOut.mockRejectedValue(new Error('Sign-out service unavailable'))
    const user = userEvent.setup()
    const queryClient = renderLayout()

    await user.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent('Sign-out service unavailable')
    expect(screen.getByText('Dashboard content')).toBeInTheDocument()
    expect(queryClient.getQueryData(['dashboard'])).toEqual({
      private: 'user data',
    })
  })
})
