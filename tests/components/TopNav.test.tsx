import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import type { Session } from '@supabase/supabase-js'

const usePathname = vi.fn<() => string>()
const routerPush = vi.fn()
const routerRefresh = vi.fn()

vi.mock('next/navigation', () => ({
  usePathname: () => usePathname(),
  useRouter: () => ({ push: routerPush, refresh: routerRefresh }),
}))

// Fake browser Supabase client for AuthButton/useAuthSession. Each test picks
// the session via `currentSession` before rendering.
let currentSession: Partial<Session> | null = null
const signOut = vi.fn(async () => ({ error: null }))

vi.mock('@/lib/supabase/client', () => ({
  getSupabaseClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: currentSession } }),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: vi.fn() } },
      }),
      signOut,
    },
  }),
}))

import TopNav from '@/components/nav/TopNav'

beforeEach(() => {
  usePathname.mockReturnValue('/')
  currentSession = { user: { id: 'user-1' } } as Partial<Session>
  vi.clearAllMocks()
})

// Renders and waits for useAuthSession's initial getSession() to settle so
// state updates land inside act and the auth button reaches its real state.
async function renderNav() {
  render(<TopNav />)
  await screen.findByText(/log (in|out)/i)
}

function getNav() {
  return screen.getByRole('navigation')
}

function getToggle() {
  return screen.getByRole('button', { name: /toggle menu/i })
}

describe('TopNav mobile menu', () => {
  it('starts closed: no nav-active class, toggle collapsed, hamburger icon shown', async () => {
    await renderNav()

    expect(getNav()).not.toHaveClass('nav-active')
    expect(getToggle()).toHaveAttribute('aria-expanded', 'false')
    // Lucide icons render as decorated inline SVGs
    expect(getToggle().querySelector('svg')).not.toBeNull()
  })

  it('opens on toggle click: nav-active applied, aria-expanded true, close icon shown', async () => {
    const user = userEvent.setup()
    await renderNav()

    await user.click(getToggle())

    expect(getNav()).toHaveClass('nav-active')
    expect(getToggle()).toHaveAttribute('aria-expanded', 'true')
    expect(getToggle().querySelector('svg')).not.toBeNull()
  })

  it('closes again on a second toggle click', async () => {
    const user = userEvent.setup()
    await renderNav()

    await user.click(getToggle())
    await user.click(getToggle())

    expect(getNav()).not.toHaveClass('nav-active')
    expect(getToggle()).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes when a nav link is clicked', async () => {
    const user = userEvent.setup()
    await renderNav()

    await user.click(getToggle())
    expect(getNav()).toHaveClass('nav-active')

    await user.click(screen.getByRole('link', { name: 'Explore' }))
    expect(getNav()).not.toHaveClass('nav-active')
  })

  it('closes when the brand logo is clicked', async () => {
    const user = userEvent.setup()
    await renderNav()

    await user.click(getToggle())
    await user.click(screen.getByRole('link', { name: /internstellar/i }))

    expect(getNav()).not.toHaveClass('nav-active')
  })

  it('points the toggle at the links container via aria-controls', async () => {
    await renderNav()

    const controlsId = getToggle().getAttribute('aria-controls')
    expect(controlsId).toBeTruthy()
    expect(document.getElementById(controlsId!)).not.toBeNull()
  })

  it('marks the current route active (prefix match for nested paths)', async () => {
    usePathname.mockReturnValue('/resume/editor')
    await renderNav()

    expect(screen.getByRole('link', { name: 'Resume' })).toHaveClass('active')
    expect(screen.getByRole('link', { name: 'Home' })).not.toHaveClass('active')
  })
})

describe('TopNav auth button', () => {
  it('shows the red Log Out button when a session exists', async () => {
    await renderNav()

    const logout = screen.getByRole('button', { name: 'Log Out' })
    expect(logout).toHaveClass('logout-btn')
    expect(screen.queryByRole('link', { name: 'Log In' })).toBeNull()
  })

  it('shows the cyan Log In CTA linking to /signin when signed out', async () => {
    currentSession = null
    await renderNav()

    const login = screen.getByRole('link', { name: 'Log In' })
    expect(login).toHaveClass('login-btn')
    expect(login).toHaveAttribute('href', '/signin')
    expect(screen.queryByRole('button', { name: 'Log Out' })).toBeNull()
  })

  it('logging out signs out of Supabase and routes to /signin with a refresh', async () => {
    const user = userEvent.setup()
    await renderNav()

    await user.click(screen.getByRole('button', { name: 'Log Out' }))

    expect(signOut).toHaveBeenCalledTimes(1)
    expect(routerPush).toHaveBeenCalledWith('/signin')
    expect(routerRefresh).toHaveBeenCalled()
  })
})
