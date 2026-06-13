import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import type { Session } from '@supabase/supabase-js'

const usePathname = vi.fn<() => string>()

vi.mock('next/navigation', () => ({
  usePathname: () => usePathname(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))

let currentSession: Partial<Session> | null = null

vi.mock('@/lib/supabase/client', () => ({
  getSupabaseClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: currentSession } }),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: vi.fn() } },
      }),
      signOut: vi.fn(async () => ({ error: null })),
    },
  }),
}))

import EmployerTopNav from '@/components/employer/EmployerTopNav'

beforeEach(() => {
  usePathname.mockReturnValue('/employer/dashboard')
  currentSession = {
    user: { id: 'employer-1', email: 'recruiter@acme.com' },
  } as Partial<Session>
})

function getAvatar() {
  return screen.getByRole('button', { name: /account menu/i })
}

describe('EmployerTopNav', () => {
  it('is a walled garden: never links back to the student site, even inside the profile menu', async () => {
    const user = userEvent.setup()
    render(<EmployerTopNav />)

    await user.click(getAvatar())
    await screen.findByRole('menu')

    expect(screen.queryByRole('link', { name: /student site/i })).toBeNull()
    const hrefs = screen
      .getAllByRole('link')
      .map((a) => a.getAttribute('href'))
    expect(hrefs.every((href) => href!.startsWith('/employer') || href === '/signin')).toBe(true)
    expect(hrefs).not.toContain('/')
  })

  it('renders employer destinations with the active pill on the current route', () => {
    render(<EmployerTopNav />)

    expect(
      screen.getByRole('link', { name: 'Talent Radar' }),
    ).toHaveClass('active')
    expect(screen.getByRole('link', { name: 'Pipeline' })).not.toHaveClass(
      'active',
    )
  })

  it('replaces the standalone auth pill with the profile avatar menu', () => {
    render(<EmployerTopNav />)

    expect(getAvatar()).toHaveClass('profile-avatar')
    // No bare auth button in the nav itself anymore.
    expect(screen.queryByRole('button', { name: 'Log Out' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Log In' })).toBeNull()
  })

  it('exposes the session-aware auth toggle inside the dropdown', async () => {
    const user = userEvent.setup()
    render(<EmployerTopNav />)

    await user.click(getAvatar())

    expect(
      await screen.findByRole('button', { name: 'Log Out' }),
    ).toHaveClass('logout-btn')
  })
})
