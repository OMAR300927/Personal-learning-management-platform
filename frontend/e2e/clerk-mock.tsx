import type { PropsWithChildren } from 'react'

const signedInKey = 'e2e-signed-in'

/** Provides a signed-in state shared by the Playwright mock Clerk integration. */
export function ClerkProvider({ children }: PropsWithChildren) {
  return children
}

/** Exposes the mocked session state and API token to protected app components. */
export function useAuth() {
  const isSignedIn = window.localStorage.getItem(signedInKey) === 'true'
  return {
    isLoaded: true,
    isSignedIn,
    getToken: async () => (isSignedIn ? 'e2e-session-token' : null),
  }
}

/** Provides a minimal mocked user shape for registration completion flows. */
export function useUser() {
  return {
    isLoaded: true,
    user: {
      externalAccounts: [{ provider: 'google' }],
    },
  }
}

/** Provides the Clerk sign-in fields used by mock authentication journeys. */
export function useSignIn() {
  return {
    errors: {
      fields: { identifier: null, password: null, code: null },
      global: null,
      raw: null,
    },
  }
}

/** Returns mocked Clerk sign-out behavior for session recovery tests. */
export function useClerk() {
  return {
    signOut: async () => {
      window.localStorage.removeItem(signedInKey)
      window.location.assign('/login')
    },
  }
}

/** Renders a deterministic sign-in control for Playwright authentication tests. */
export function SignIn({
  forceRedirectUrl = '/',
}: {
  forceRedirectUrl?: string
}) {
  return (
    <button
      type="button"
      className="min-h-11 rounded-xl bg-lime-300 px-4 py-2 text-sm font-semibold text-[#151713]"
      onClick={() => {
        window.localStorage.setItem(signedInKey, 'true')
        window.location.assign(forceRedirectUrl)
      }}
    >
      Continue with mock sign-in
    </button>
  )
}

/** Renders a deterministic registration control for Playwright registration tests. */
export function SignUp({
  forceRedirectUrl = '/registration-complete',
}: {
  forceRedirectUrl?: string
}) {
  return (
    <button
      type="button"
      className="min-h-11 rounded-xl bg-lime-300 px-4 py-2 text-sm font-semibold text-[#151713]"
      onClick={() => {
        window.localStorage.removeItem(signedInKey)
        window.location.assign(forceRedirectUrl)
      }}
    >
      Complete mock registration
    </button>
  )
}
