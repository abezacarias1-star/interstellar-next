import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeClient, type FakeClient } from './_supabase-mock'

const getSupabaseServerClient = vi.fn<() => Promise<FakeClient>>()

vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServerClient: () => getSupabaseServerClient(),
}))

import { createCompany, hasCompanyMembership } from '@/lib/company.server'

beforeEach(() => {
  getSupabaseServerClient.mockReset()
})

describe('hasCompanyMembership', () => {
  it('is true when the session user has a membership row', async () => {
    const client = makeClient({
      company_members: { data: [{ company_id: 'co-1' }], error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(hasCompanyMembership()).resolves.toBe(true)
  })

  it('is false with no rows (RLS shows users only their own)', async () => {
    const client = makeClient({
      company_members: { data: [], error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(hasCompanyMembership()).resolves.toBe(false)
  })

  it('fails closed to false on query errors', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const client = makeClient({
      company_members: { data: null, error: { message: 'boom' } },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(hasCompanyMembership()).resolves.toBe(false)
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })
})

describe('createCompany', () => {
  const input = {
    name: 'Acme Aerospace',
    website: 'https://acme.com/',
    title: 'Director of Recruiting',
  }

  it('inserts the company and returns its id', async () => {
    const client = makeClient({
      companies: { data: { id: 'co-1' }, error: null },
      company_members: { data: null, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(createCompany('emp-1', input)).resolves.toBe('co-1')

    const calls = client.buildersByTable.companies![0]!.calls
    expect(calls).toContainEqual({
      method: 'insert',
      args: [{ name: 'Acme Aerospace', website: 'https://acme.com/' }],
    })
  })

  it('stamps the creator title onto their own membership row only', async () => {
    const client = makeClient({
      companies: { data: { id: 'co-1' }, error: null },
      company_members: { data: null, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await createCompany('emp-1', input)

    const calls = client.buildersByTable.company_members![0]!.calls
    expect(calls).toContainEqual({
      method: 'update',
      args: [{ title: 'Director of Recruiting' }],
    })
    expect(calls).toContainEqual({ method: 'eq', args: ['company_id', 'co-1'] })
    expect(calls).toContainEqual({ method: 'eq', args: ['employer_id', 'emp-1'] })
  })

  it('skips the title write when the title is empty', async () => {
    const client = makeClient({
      companies: { data: { id: 'co-1' }, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await createCompany('emp-1', { ...input, title: '' })

    expect(client.buildersByTable.company_members).toBeUndefined()
  })

  it('throws when the company insert is rejected (e.g. RLS)', async () => {
    const client = makeClient({
      companies: {
        data: null,
        error: { message: 'new row violates row-level security policy' },
      },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(createCompany('emp-1', input)).rejects.toThrow(
      /row-level security/,
    )
  })

  it('treats a failed title write as non-fatal', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const client = makeClient({
      companies: { data: { id: 'co-1' }, error: null },
      company_members: { data: null, error: { message: 'denied' } },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(createCompany('emp-1', input)).resolves.toBe('co-1')
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })
})
