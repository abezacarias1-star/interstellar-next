import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeClient, type FakeClient } from './_supabase-mock'

const getSupabaseServerClient = vi.fn<() => Promise<FakeClient>>()

vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServerClient: () => getSupabaseServerClient(),
}))

import {
  fetchTalentProfiles,
  fetchTalentProfilesByIds,
  rowToTalentProfile,
} from '@/lib/talent.server'

const FULL_ROW = {
  id: 'stu-1',
  name: 'Jordan Reyes',
  university: 'Colorado State University Pueblo',
  major: 'Construction Management',
  gpa: '3.93',
  technical_skills: [
    { name: 'Estimating', level: 5 },
    { name: 'Procore', level: 5 },
    { name: 'BIM/Revit', level: 4 },
    { name: 'Bluebeam', level: 3 },
    { name: 'Scheduling', level: 2 },
  ],
  grad_year: '2026',
  bio: 'Estimating-focused CM student.',
  tagline: 'Future builder',
  certs: 'OSHA 30',
  years_exp: '2 yrs',
}

beforeEach(() => {
  getSupabaseServerClient.mockReset()
})

describe('rowToTalentProfile', () => {
  it('maps a full row into the TalentProfile the cards expect', () => {
    const talent = rowToTalentProfile(FULL_ROW)!
    expect(talent).not.toBeNull()
    expect(talent.name).toBe('Jordan Reyes')
    expect(talent.university).toBe('Colorado State University Pueblo')
    expect(talent.major).toBe('Construction Management')
    expect(talent.gpa).toBe('3.93')
    expect(talent.classYear).toBe('Class of 2026')
    // Card face caps at 4 pills, highest level first.
    expect(talent.skills).toEqual([
      'Estimating',
      'Procore',
      'BIM/Revit',
      'Bluebeam',
    ])
    // Deep dive: construction theming + data-driven sections.
    expect(talent.deepDive.accent).toBe('#ff8c42')
    expect(talent.deepDive.subtitle).toBe(
      'Construction Management — Colorado State University Pueblo',
    )
    const headings = talent.deepDive.sections.map((s) => s.heading)
    expect(headings).toEqual([
      'Mission Profile',
      'Core Focus Areas',
      'Credentials & Experience',
    ])
  })

  it('omits sections for data the student does not have', () => {
    const talent = rowToTalentProfile({
      ...FULL_ROW,
      bio: '',
      tagline: '',
      technical_skills: [],
      certs: '',
      years_exp: '',
    })!
    expect(talent.deepDive.sections).toEqual([])
    expect(talent.skills).toEqual([])
  })

  it('placeholders blank fields instead of rendering empty strings', () => {
    const talent = rowToTalentProfile({
      ...FULL_ROW,
      university: ' ',
      major: '',
      gpa: '',
      grad_year: '',
    })!
    expect(talent.university).toBe('University not listed')
    expect(talent.major).toBe('Undeclared')
    expect(talent.gpa).toBe('—')
    expect(talent.classYear).toBe('Class year TBD')
  })

  it('rejects rows with no usable name', () => {
    expect(rowToTalentProfile({ ...FULL_ROW, name: '   ' })).toBeNull()
  })

  it('survives malformed technical_skills jsonb', () => {
    const talent = rowToTalentProfile({
      ...FULL_ROW,
      technical_skills: [{ bogus: true }, 'junk', null, { name: 'Revit' }],
    })!
    expect(talent.skills).toEqual(['Revit'])
  })
})

describe('fetchTalentProfiles', () => {
  it('returns mapped candidates from the profiles table', async () => {
    const client = makeClient({
      profiles: { data: [FULL_ROW, { ...FULL_ROW, id: 'stu-2', name: '' }], error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    const talent = await fetchTalentProfiles()
    // Nameless second row is filtered out, not rendered as a broken card.
    expect(talent).toHaveLength(1)
    expect(talent[0]!.id).toBe('stu-1')

    // Candidates are students by definition (mirrors RLS, migration 0015) —
    // employer accounts must never surface in the radar.
    const calls = client.buildersByTable.profiles![0]!.calls
    expect(calls).toContainEqual({
      method: 'eq',
      args: ['account_type', 'student'],
    })
  })

  it('returns [] when the query errors (page shows the empty state)', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const client = makeClient({
      profiles: { data: null, error: { message: 'permission denied' } },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(fetchTalentProfiles()).resolves.toEqual([])
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })

  it('returns [] when RLS yields zero rows (anonymous visitor)', async () => {
    const client = makeClient({ profiles: { data: [], error: null } })
    getSupabaseServerClient.mockResolvedValue(client)
    await expect(fetchTalentProfiles()).resolves.toEqual([])
  })
})

describe('fetchTalentProfilesByIds', () => {
  it('queries profiles scoped to the given ids and maps them', async () => {
    const client = makeClient({
      profiles: { data: [FULL_ROW], error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    const talent = await fetchTalentProfilesByIds(['stu-1', 'stu-2'])
    expect(talent).toHaveLength(1)
    expect(talent[0]!.name).toBe('Jordan Reyes')

    const calls = client.buildersByTable.profiles![0]!.calls
    expect(calls).toContainEqual({
      method: 'in',
      args: ['id', ['stu-1', 'stu-2']],
    })
    expect(calls).toContainEqual({
      method: 'eq',
      args: ['account_type', 'student'],
    })
  })

  it('returns profiles in the caller-provided id order, not db order', async () => {
    // The DB returns rows in a different order than the saved (input) order;
    // the pipeline expects most-recently-saved (caller order) preserved.
    const ann = { ...FULL_ROW, id: 'stu-1', name: 'Ann' }
    const bob = { ...FULL_ROW, id: 'stu-2', name: 'Bob' }
    const client = makeClient({
      profiles: { data: [ann, bob], error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    const talent = await fetchTalentProfilesByIds(['stu-2', 'stu-1'])
    expect(talent.map((t) => t.id)).toEqual(['stu-2', 'stu-1'])
  })

  it('short-circuits to [] for an empty id list without touching the client', async () => {
    await expect(fetchTalentProfilesByIds([])).resolves.toEqual([])
    expect(getSupabaseServerClient).not.toHaveBeenCalled()
  })

  it('degrades to [] on query errors', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const client = makeClient({
      profiles: { data: null, error: { message: 'boom' } },
    })
    getSupabaseServerClient.mockResolvedValue(client)
    await expect(fetchTalentProfilesByIds(['stu-1'])).resolves.toEqual([])
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })
})
