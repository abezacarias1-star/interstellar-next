import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeClient, type FakeClient } from './_supabase-mock'

const getSupabaseServerClient = vi.fn<() => Promise<FakeClient>>()

vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServerClient: () => getSupabaseServerClient(),
}))

import { getSessionAccountType } from '@/lib/account.server'

const USER = { id: 'user-1' }

beforeEach(() => {
  getSupabaseServerClient.mockReset()
})

describe('getSessionAccountType', () => {
  it('returns null when signed out', async () => {
    const client = makeClient({}, null)
    getSupabaseServerClient.mockResolvedValue(client)
    await expect(getSessionAccountType()).resolves.toBeNull()
  })

  it('returns "employer" for employer accounts', async () => {
    const client = makeClient(
      { profiles: { data: { account_type: 'employer' }, error: null } },
      USER,
    )
    getSupabaseServerClient.mockResolvedValue(client)
    await expect(getSessionAccountType()).resolves.toBe('employer')
    // The lookup is scoped to the session user's own row.
    const calls = client.buildersByTable.profiles![0]!.calls
    expect(calls).toContainEqual({ method: 'eq', args: ['id', 'user-1'] })
  })

  it('returns "student" for student accounts', async () => {
    const client = makeClient(
      { profiles: { data: { account_type: 'student' }, error: null } },
      USER,
    )
    getSupabaseServerClient.mockResolvedValue(client)
    await expect(getSessionAccountType()).resolves.toBe('student')
  })

  it('fails closed to "student" when the profile row is missing', async () => {
    const client = makeClient(
      { profiles: { data: null, error: null } },
      USER,
    )
    getSupabaseServerClient.mockResolvedValue(client)
    await expect(getSessionAccountType()).resolves.toBe('student')
  })

  it('fails closed to "student" on query errors', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const client = makeClient(
      { profiles: { data: null, error: { message: 'boom' } } },
      USER,
    )
    getSupabaseServerClient.mockResolvedValue(client)
    await expect(getSessionAccountType()).resolves.toBe('student')
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })

  it('fails closed on unexpected account_type values', async () => {
    const client = makeClient(
      { profiles: { data: { account_type: 'superadmin' }, error: null } },
      USER,
    )
    getSupabaseServerClient.mockResolvedValue(client)
    await expect(getSessionAccountType()).resolves.toBe('student')
  })
})
