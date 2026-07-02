import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeClient, type FakeClient } from './_supabase-mock'

const getSupabaseServerClient = vi.fn<() => Promise<FakeClient>>()

vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServerClient: () => getSupabaseServerClient(),
}))

import {
  getProfile,
  updateProfile,
  getCurrentUserProfile,
} from '@/lib/profile.server'

const USER_ID = 'user-abc'

const FULL_ROW = {
  id: USER_ID,
  name: 'Alex',
  tagline: 'tag',
  university: 'CSU',
  status_text: 'status',
  gpa: '3.7',
  major: 'CM',
  years_exp: '2 yrs',
  certs: 'OSHA 10',
  bio: 'bio text',
  avatar_src: null,
  banner_src: null,
  technical_skills: [{ name: 'Revit', level: 5 }],
  soft_skills: [{ name: 'Leadership', level: 5 }],
}

beforeEach(() => {
  getSupabaseServerClient.mockReset()
})

describe('getProfile', () => {
  it('queries the `profiles` table filtered by `id`, returns mapped row', async () => {
    const client = makeClient({
      profiles: { data: FULL_ROW, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    const result = await getProfile(USER_ID)

    expect(client.from).toHaveBeenCalledWith('profiles')
    const builder = client.buildersByTable.profiles![0]!
    expect(builder.calls.map((c) => c.method)).toEqual([
      'select',
      'eq',
      'maybeSingle',
    ])
    const eqCall = builder.calls.find((c) => c.method === 'eq')!
    expect(eqCall.args).toEqual(['id', USER_ID])

    expect(result).toEqual({
      name: 'Alex',
      tagline: 'tag',
      university: 'CSU',
      statusText: 'status',
      gpa: '3.7',
      major: 'CM',
      yearsExp: '2 yrs',
      certs: 'OSHA 10',
      bio: 'bio text',
      avatarSrc: null,
      bannerSrc: null,
      technicalSkills: [{ name: 'Revit', level: 5 }],
      softSkills: [{ name: 'Leadership', level: 5 }],
      // Sprint 3.4.5: portfolio projects round-trip through profiles.projects.
      // The mock row has no `projects` key → coerceProjects returns [].
      projects: [],
    })
  })

  it('returns null when no row exists (maybeSingle resolves data: null)', async () => {
    const client = makeClient({
      profiles: { data: null, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    const result = await getProfile(USER_ID)
    expect(result).toBeNull()
  })

  it('throws the underlying error when the query fails', async () => {
    const client = makeClient({
      profiles: { data: null, error: { message: 'boom', code: '42P01' } },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(getProfile(USER_ID)).rejects.toMatchObject({ message: 'boom' })
  })

  it('coerces non-array technical_skills/soft_skills to []', async () => {
    const client = makeClient({
      profiles: {
        data: { ...FULL_ROW, technical_skills: null, soft_skills: 'oops' },
        error: null,
      },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    const result = await getProfile(USER_ID)
    expect(result?.technicalSkills).toEqual([])
    expect(result?.softSkills).toEqual([])
  })
})

describe('updateProfile', () => {
  it('maps camelCase partial to snake_case columns and filters by id', async () => {
    const client = makeClient({
      profiles: { data: FULL_ROW, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await updateProfile(USER_ID, {
      name: 'New',
      statusText: 'updated status',
      yearsExp: '3 yrs',
      avatarSrc: 'https://x/y.png',
      technicalSkills: [{ name: 'Revit', level: 4 }],
    })

    const builder = client.buildersByTable.profiles![0]!
    const update = builder.calls.find((c) => c.method === 'update')
    expect(update).toBeDefined()
    expect(update!.args[0]).toEqual({
      name: 'New',
      status_text: 'updated status',
      years_exp: '3 yrs',
      avatar_src: 'https://x/y.png',
      technical_skills: [{ name: 'Revit', level: 4 }],
    })

    const eq = builder.calls.find((c) => c.method === 'eq')!
    expect(eq.args).toEqual(['id', USER_ID])

    // chain ends in .single()
    expect(builder.calls[builder.calls.length - 1]!.method).toBe('single')
  })

  it('omits unchanged fields from the update payload', async () => {
    const client = makeClient({
      profiles: { data: FULL_ROW, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await updateProfile(USER_ID, { bio: 'new bio' })

    const update = client.buildersByTable.profiles![0]!.calls.find(
      (c) => c.method === 'update',
    )!
    expect(update.args[0]).toEqual({ bio: 'new bio' })
  })

  it('throws when supabase returns an error', async () => {
    const client = makeClient({
      profiles: { data: null, error: { message: 'rls denied' } },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(
      updateProfile(USER_ID, { bio: 'x' }),
    ).rejects.toMatchObject({ message: 'rls denied' })
  })
})

describe('getCurrentUserProfile', () => {
  it('returns null when no auth user is present', async () => {
    const client = makeClient({}, null)
    getSupabaseServerClient.mockResolvedValue(client)

    const result = await getCurrentUserProfile()
    expect(result).toBeNull()
    // we should NOT have hit the profiles table
    expect(client.from).not.toHaveBeenCalled()
  })

  it('looks up the profile for the authed user', async () => {
    const client = makeClient(
      { profiles: { data: FULL_ROW, error: null } },
      { id: USER_ID },
    )
    getSupabaseServerClient.mockResolvedValue(client)

    const result = await getCurrentUserProfile()
    expect(result?.name).toBe('Alex')

    const eq = client.buildersByTable.profiles![0]!.calls.find(
      (c) => c.method === 'eq',
    )!
    expect(eq.args).toEqual(['id', USER_ID])
  })
})
