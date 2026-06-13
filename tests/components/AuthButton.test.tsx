import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import type { Session } from '@supabase/supabase-js'

const routerPush = vi.fn()
const routerRefresh = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: routerPush, refresh: routerRefresh }),
}))

// Controllable fake of the browser Supabase auth surface. `currentSession`
// drives getSession; `emitAuthChange` replays the captured onAuthStateChange
// listener the way supabase-js does after signOut/signIn.
let currentSession: Partial<Session> | null = null
let authListener: ((event: string, session: Session | null) => void) | null =
  null
const signOut = vi.fn(async () => {
  currentSession = null
  authListener?.('SIGNED_OUT', null)
  return { error: null }
})
const unsubscribe = vi.fn()

vi.mock('@/lib/supabase/client', () => ({
  getSupabaseClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: currentSession } }),
      onAuthStateChange: (
        cb: (event: string, session: Session | null) => void,
      ) => {
        authListener = cb
        return { data: { subscription: { unsubscribe } } }
      },
      signOut,
    },
  }),
}))

import AuthButton from '@/components/nav/AuthButton'

beforeEach(() => {
  currentSession = null
  authListener = null
  vi.clearAllMocks()
})

describe('AuthButton', () => {
  it('renders a hidden placeholder before the session resolves (hydration-safe)', () => {
    render(<AuthButton />)

    // Synchronous first paint — matches what the server renders.
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('resolves to the Log In CTA when there is no session', async () => {
    render(<AuthButton />)

    const login = await screen.findByRole('link', { name: 'Log In' })
    expect(login).toHaveClass('login-btn')
    expect(login).toHaveAttribute('href', '/signin')
  })

  it('resolves to the Log Out button when a session exists', async () => {
    currentSession = { user: { id: 'user-1' } } as Partial<Session>
    render(<AuthButton />)

    const logout = await screen.findByRole('button', { name: 'Log Out' })
    expect(logout).toHaveClass('logout-btn')
  })

  it('flips to Log In immediately after logout, without a remount', async () => {
    currentSession = { user: { id: 'user-1' } } as Partial<Session>
    const user = userEvent.setup()
    render(<AuthButton />)

    await user.click(await screen.findByRole('button', { name: 'Log Out' }))

    expect(signOut).toHaveBeenCalledTimes(1)
    expect(routerPush).toHaveBeenCalledWith('/signin')
    expect(routerRefresh).toHaveBeenCalled()
    // SIGNED_OUT propagated through useAuthSession — same mounted component
    // now shows the signed-out CTA.
    expect(await screen.findByRole('link', { name: 'Log In' })).toBeVisible()
  })

  it('reacts to external auth changes (e.g. sign-in from another tab)', async () => {
    render(<AuthButton />)
    await screen.findByRole('link', { name: 'Log In' })

    act(() => {
      authListener?.('SIGNED_IN', { user: { id: 'user-1' } } as Session)
    })

    expect(
      await screen.findByRole('button', { name: 'Log Out' }),
    ).toBeVisible()
  })

  it('calls onNavigate when the Log In link is clicked (mobile menu close)', async () => {
    const onNavigate = vi.fn()
    const user = userEvent.setup()
    render(<AuthButton onNavigate={onNavigate} />)

    await user.click(await screen.findByRole('link', { name: 'Log In' }))

    expect(onNavigate).toHaveBeenCalled()
  })
})
