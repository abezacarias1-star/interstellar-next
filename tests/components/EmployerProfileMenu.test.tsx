import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import type { Session } from '@supabase/supabase-js'

const routerPush = vi.fn()
const routerRefresh = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: routerPush, refresh: routerRefresh }),
}))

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

import EmployerProfileMenu from '@/components/employer/EmployerProfileMenu'

beforeEach(() => {
  currentSession = {
    user: {
      id: 'employer-1',
      email: 'jane.doe@acme.com',
      user_metadata: { username: 'Acme Recruiting' },
    },
  } as unknown as Partial<Session>
  vi.clearAllMocks()
})

function getAvatar() {
  return screen.getByRole('button', { name: /account menu/i })
}

describe('EmployerProfileMenu avatar', () => {
  it('shows initials derived from the username metadata', async () => {
    render(<EmployerProfileMenu />)

    expect(await screen.findByText('AR')).toBeInTheDocument()
  })

  it('falls back to email-derived initials when no username is set', async () => {
    currentSession = {
      user: { id: 'employer-1', email: 'jane.doe@acme.com' },
    } as Partial<Session>
    render(<EmployerProfileMenu />)

    expect(await screen.findByText('JD')).toBeInTheDocument()
  })

  it('shows the placeholder icon when signed out', async () => {
    currentSession = null
    render(<EmployerProfileMenu />)

    // Settle the session fetch, then confirm no initials rendered — the
    // avatar shows the placeholder icon (lucide SVG inside an i.icon wrapper).
    await vi.waitFor(() =>
      expect(getAvatar().querySelector('i.icon svg')).not.toBeNull(),
    )
  })
})

describe('EmployerProfileMenu dropdown', () => {
  it('is closed by default and toggles open/closed from the avatar', async () => {
    const user = userEvent.setup()
    render(<EmployerProfileMenu />)

    expect(screen.queryByRole('menu')).toBeNull()
    expect(getAvatar()).toHaveAttribute('aria-expanded', 'false')

    await user.click(getAvatar())
    expect(screen.getByRole('menu')).toBeInTheDocument()
    expect(getAvatar()).toHaveAttribute('aria-expanded', 'true')

    await user.click(getAvatar())
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('lists Company Profile and Settings above the auth action', async () => {
    const user = userEvent.setup()
    render(<EmployerProfileMenu />)

    await user.click(getAvatar())

    const items = screen.getAllByRole('menuitem')
    expect(items.map((i) => i.textContent)).toEqual([
      'Company Profile',
      'Settings',
    ])
    expect(items[0]).toHaveAttribute('href', '/employer/company')
    expect(items[1]).toHaveAttribute('href', '/employer/settings')

    // AuthButton renders as the final row of the menu.
    const menu = screen.getByRole('menu')
    const logout = await screen.findByRole('button', { name: 'Log Out' })
    expect(menu.contains(logout)).toBe(true)
    expect(menu.lastElementChild!.contains(logout)).toBe(true)
  })

  it('shows the Log In CTA in the dropdown when signed out', async () => {
    currentSession = null
    const user = userEvent.setup()
    render(<EmployerProfileMenu />)

    await user.click(getAvatar())

    const login = await screen.findByRole('link', { name: 'Log In' })
    expect(login).toHaveAttribute('href', '/signin')
  })

  it('closes when clicking outside', async () => {
    const user = userEvent.setup()
    render(<EmployerProfileMenu />)

    await user.click(getAvatar())
    expect(screen.getByRole('menu')).toBeInTheDocument()

    fireEvent.mouseDown(document.body)
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('closes on Escape', async () => {
    const user = userEvent.setup()
    render(<EmployerProfileMenu />)

    await user.click(getAvatar())
    fireEvent.keyDown(document, { key: 'Escape' })

    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('closes after choosing a menu link', async () => {
    const user = userEvent.setup()
    render(<EmployerProfileMenu />)

    await user.click(getAvatar())
    await user.click(screen.getByRole('menuitem', { name: 'Settings' }))

    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('logging out from the menu signs out and routes to /signin', async () => {
    const user = userEvent.setup()
    render(<EmployerProfileMenu />)

    await user.click(getAvatar())
    await user.click(await screen.findByRole('button', { name: 'Log Out' }))

    expect(signOut).toHaveBeenCalledTimes(1)
    expect(routerPush).toHaveBeenCalledWith('/signin')
    expect(routerRefresh).toHaveBeenCalled()
  })
})
