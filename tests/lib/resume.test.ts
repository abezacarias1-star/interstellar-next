import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeClient, type FakeClient } from './_supabase-mock'

const getSupabaseServerClient = vi.fn<() => Promise<FakeClient>>()

vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServerClient: () => getSupabaseServerClient(),
}))

import {
  getResume,
  updateResume,
  upsertExperience,
  upsertProjects,
  getCurrentUserResume,
} from '@/lib/resume.server'

const USER_ID = 'user-xyz'
const RESUME_ID = 'resume-id-1'

const RESUME_ROW = {
  user_id: USER_ID,
  full_name: 'Sam Doe',
  email: 'sam@example.com',
  phone: '555-1212',
  location: 'Pueblo, CO',
  linkedin: 'sam',
  summary: 'a summary',
  school: 'CSUP',
  degree: 'BS CM',
  grad_date: '2027-05',
  gpa: '3.7',
  coursework: 'cm 101',
  high_school: 'PHS',
  hs_grad_year: '2023',
  certifications: 'OSHA 10',
  skills: ['Revit', 'AutoCAD'],
}

beforeEach(() => {
  getSupabaseServerClient.mockReset()
})

describe('getResume', () => {
  it('queries resumes/resume_experience/resume_projects all by user_id', async () => {
    const client = makeClient({
      resumes: { data: RESUME_ROW, error: null },
      resume_experience: {
        data: [
          {
            title: 'Intern',
            company: 'Acme',
            location: 'Remote',
            dates: '2025',
            bullets: ['did stuff'],
            order_index: 0,
          },
        ],
        error: null,
      },
      resume_projects: {
        data: [
          {
            name: 'Estimator',
            dates: 'Spring 2025',
            description: 'desc',
            order_index: 0,
          },
        ],
        error: null,
      },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    const result = await getResume(USER_ID)

    expect(client.from).toHaveBeenCalledWith('resumes')
    expect(client.from).toHaveBeenCalledWith('resume_experience')
    expect(client.from).toHaveBeenCalledWith('resume_projects')

    const expEq = client.buildersByTable.resume_experience![0]!.calls.find(
      (c) => c.method === 'eq',
    )!
    expect(expEq.args).toEqual(['user_id', USER_ID])

    const expOrder = client.buildersByTable.resume_experience![0]!.calls.find(
      (c) => c.method === 'order',
    )!
    expect(expOrder.args).toEqual(['order_index', { ascending: true }])

    const projEq = client.buildersByTable.resume_projects![0]!.calls.find(
      (c) => c.method === 'eq',
    )!
    expect(projEq.args).toEqual(['user_id', USER_ID])

    expect(result?.fullName).toBe('Sam Doe')
    expect(result?.experience).toHaveLength(1)
    expect(result?.experience[0]).toEqual({
      title: 'Intern',
      company: 'Acme',
      location: 'Remote',
      dates: '2025',
      bullets: ['did stuff'],
    })
    expect(result?.projects[0]).toEqual({
      name: 'Estimator',
      dates: 'Spring 2025',
      description: 'desc',
    })
  })

  it('returns null when the resume row is missing', async () => {
    const client = makeClient({
      resumes: { data: null, error: null },
      resume_experience: { data: [], error: null },
      resume_projects: { data: [], error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    const result = await getResume(USER_ID)
    expect(result).toBeNull()
  })

  it('throws when the resume query errors', async () => {
    const client = makeClient({
      resumes: { data: null, error: { message: 'boom' } },
      resume_experience: { data: [], error: null },
      resume_projects: { data: [], error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(getResume(USER_ID)).rejects.toMatchObject({ message: 'boom' })
  })

  it('coerces non-array bullets to []', async () => {
    const client = makeClient({
      resumes: { data: RESUME_ROW, error: null },
      resume_experience: {
        data: [
          {
            title: 'Intern',
            company: 'Acme',
            location: '',
            dates: '',
            bullets: null,
            order_index: 0,
          },
        ],
        error: null,
      },
      resume_projects: { data: [], error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    const result = await getResume(USER_ID)
    expect(result?.experience[0]?.bullets).toEqual([])
  })
})

describe('updateResume', () => {
  it('maps camelCase partial to snake_case columns and filters by user_id', async () => {
    const client = makeClient({
      resumes: { data: RESUME_ROW, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await updateResume(USER_ID, {
      fullName: 'New Name',
      gradDate: '2028-05',
      hsGradYear: '2024',
      skills: ['Revit'],
    })

    const builder = client.buildersByTable.resumes![0]!
    const update = builder.calls.find((c) => c.method === 'update')!
    expect(update.args[0]).toEqual({
      full_name: 'New Name',
      grad_date: '2028-05',
      hs_grad_year: '2024',
      skills: ['Revit'],
    })
    const eq = builder.calls.find((c) => c.method === 'eq')!
    expect(eq.args).toEqual(['user_id', USER_ID])
  })

  it('throws when update errors', async () => {
    const client = makeClient({
      resumes: { data: null, error: { message: 'denied' } },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(
      updateResume(USER_ID, { fullName: 'x' }),
    ).rejects.toMatchObject({ message: 'denied' })
  })
})

describe('upsertExperience', () => {
  it('deletes existing rows then inserts new rows with user_id, resume_id, and order_index', async () => {
    const client = makeClient({
      resume_experience: [
        { data: null, error: null }, // delete
        { data: null, error: null }, // insert
      ],
      resumes: { data: { id: RESUME_ID }, error: null }, // resume id lookup
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await upsertExperience(USER_ID, [
      {
        title: 'A',
        company: 'CoA',
        location: 'L',
        dates: 'D',
        bullets: ['x'],
      },
      {
        title: 'B',
        company: 'CoB',
        location: '',
        dates: '',
        bullets: [],
      },
    ])

    // expect from calls in order: resume_experience (delete), resumes (id), resume_experience (insert)
    expect(client.fromCallOrder).toEqual([
      'resume_experience',
      'resumes',
      'resume_experience',
    ])

    const deleteBuilder = client.buildersByTable.resume_experience![0]!
    expect(deleteBuilder.calls.map((c) => c.method)).toContain('delete')
    const delEq = deleteBuilder.calls.find((c) => c.method === 'eq')!
    expect(delEq.args).toEqual(['user_id', USER_ID])

    const insertBuilder = client.buildersByTable.resume_experience![1]!
    const insert = insertBuilder.calls.find((c) => c.method === 'insert')!
    const rows = insert.args[0] as Array<Record<string, unknown>>
    expect(rows).toHaveLength(2)
    // every inserted row sets user_id (RLS) and resume_id (FK) and order_index
    rows.forEach((r, idx) => {
      expect(r.user_id).toBe(USER_ID)
      expect(r.resume_id).toBe(RESUME_ID)
      expect(r.order_index).toBe(idx)
    })
    expect(rows[0]!.title).toBe('A')
    expect(rows[1]!.title).toBe('B')
  })

  it('skips the resume id lookup and insert when items array is empty', async () => {
    const client = makeClient({
      resume_experience: { data: null, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await upsertExperience(USER_ID, [])

    expect(client.fromCallOrder).toEqual(['resume_experience'])
    // the only operation should be the delete
    const builder = client.buildersByTable.resume_experience![0]!
    expect(builder.calls.map((c) => c.method)).toEqual(['delete', 'eq'])
  })

  it('throws if delete fails (does not proceed to insert)', async () => {
    const client = makeClient({
      resume_experience: { data: null, error: { message: 'rls' } },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(
      upsertExperience(USER_ID, [
        { title: 'A', company: '', location: '', dates: '', bullets: [] },
      ]),
    ).rejects.toMatchObject({ message: 'rls' })
    expect(client.fromCallOrder).toEqual(['resume_experience'])
  })

  it('throws if the resumes id lookup fails', async () => {
    const client = makeClient({
      resume_experience: { data: null, error: null },
      resumes: { data: null, error: { message: 'no resume' } },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(
      upsertExperience(USER_ID, [
        { title: 'A', company: '', location: '', dates: '', bullets: [] },
      ]),
    ).rejects.toMatchObject({ message: 'no resume' })
  })

  it('throws if the insert fails', async () => {
    const client = makeClient({
      resume_experience: [
        { data: null, error: null }, // delete ok
        { data: null, error: { message: 'insert failed' } },
      ],
      resumes: { data: { id: RESUME_ID }, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(
      upsertExperience(USER_ID, [
        { title: 'A', company: '', location: '', dates: '', bullets: [] },
      ]),
    ).rejects.toMatchObject({ message: 'insert failed' })
  })
})

describe('upsertProjects', () => {
  it('inserts rows with user_id and resume_id and order_index', async () => {
    const client = makeClient({
      resume_projects: [
        { data: null, error: null },
        { data: null, error: null },
      ],
      resumes: { data: { id: RESUME_ID }, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await upsertProjects(USER_ID, [
      { name: 'P1', dates: '2025', description: 'd1' },
      { name: 'P2', dates: '2024', description: 'd2' },
    ])

    expect(client.fromCallOrder).toEqual([
      'resume_projects',
      'resumes',
      'resume_projects',
    ])

    const insertBuilder = client.buildersByTable.resume_projects![1]!
    const insert = insertBuilder.calls.find((c) => c.method === 'insert')!
    const rows = insert.args[0] as Array<Record<string, unknown>>
    expect(rows).toHaveLength(2)
    rows.forEach((r, idx) => {
      expect(r.user_id).toBe(USER_ID)
      expect(r.resume_id).toBe(RESUME_ID)
      expect(r.order_index).toBe(idx)
    })
    expect(rows[0]).toMatchObject({ name: 'P1', dates: '2025', description: 'd1' })
  })

  it('returns early on empty array (delete only)', async () => {
    const client = makeClient({
      resume_projects: { data: null, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await upsertProjects(USER_ID, [])

    expect(client.fromCallOrder).toEqual(['resume_projects'])
  })
})

describe('getCurrentUserResume', () => {
  it('returns null when no auth user is present', async () => {
    const client = makeClient({}, null)
    getSupabaseServerClient.mockResolvedValue(client)

    const result = await getCurrentUserResume()
    expect(result).toBeNull()
    expect(client.from).not.toHaveBeenCalled()
  })

  it('delegates to getResume with the authed user id', async () => {
    const client = makeClient(
      {
        resumes: { data: RESUME_ROW, error: null },
        resume_experience: { data: [], error: null },
        resume_projects: { data: [], error: null },
      },
      { id: USER_ID },
    )
    getSupabaseServerClient.mockResolvedValue(client)

    const result = await getCurrentUserResume()
    expect(result?.fullName).toBe('Sam Doe')

    const eq = client.buildersByTable.resumes![0]!.calls.find(
      (c) => c.method === 'eq',
    )!
    expect(eq.args).toEqual(['user_id', USER_ID])
  })
})
