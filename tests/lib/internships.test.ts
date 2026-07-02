import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeClient, type FakeClient } from './_supabase-mock'

const getSupabaseServerClient = vi.fn<() => Promise<FakeClient>>()

vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServerClient: () => getSupabaseServerClient(),
}))

import {
  INTERNSHIP_SEED,
  locationIcon,
  formatPosted,
  type Internship,
} from '@/lib/internships'
import { listInternships } from '@/lib/internships.server'

const ROW = {
  id: 'sw-001',
  company_name: 'NovaSoft',
  role_title: 'Software Engineering Intern',
  location: 'Remote',
  category: 'software',
  required_skills: ['Python', 'JS'],
  major_match: ['CS'],
  description: 'desc',
  is_exclusive: true,
  posted: '2026-04-14',
  tags: ['python'],
}

beforeEach(() => {
  getSupabaseServerClient.mockReset()
})

describe('listInternships', () => {
  it('queries the `internships` table ordered by `posted` desc', async () => {
    const client = makeClient({
      internships: { data: [ROW], error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    const result = await listInternships()

    expect(client.from).toHaveBeenCalledWith('internships')
    const builder = client.buildersByTable.internships![0]!
    const order = builder.calls.find((c) => c.method === 'order')!
    expect(order.args).toEqual(['posted', { ascending: false }])

    expect(result).toHaveLength(1)
    expect(result[0]).toEqual<Internship>({
      id: 'sw-001',
      companyName: 'NovaSoft',
      roleTitle: 'Software Engineering Intern',
      location: 'Remote',
      category: 'software',
      requiredSkills: ['Python', 'JS'],
      majorMatch: ['CS'],
      description: 'desc',
      isExclusive: true,
      posted: '2026-04-14',
      tags: ['python'],
    })
  })

  it('does not call eq when no category filter is provided', async () => {
    const client = makeClient({
      internships: { data: [], error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await listInternships()
    const builder = client.buildersByTable.internships![0]!
    expect(builder.calls.some((c) => c.method === 'eq')).toBe(false)
    expect(builder.calls.some((c) => c.method === 'or')).toBe(false)
  })

  it('applies a category filter via eq("category", value)', async () => {
    const client = makeClient({
      internships: { data: [], error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await listInternships({ category: 'software' })

    const builder = client.buildersByTable.internships![0]!
    const eq = builder.calls.find((c) => c.method === 'eq')!
    expect(eq.args).toEqual(['category', 'software'])
  })

  it('applies a search filter via or() across company_name/role_title/description', async () => {
    const client = makeClient({
      internships: { data: [], error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await listInternships({ search: 'react' })

    const builder = client.buildersByTable.internships![0]!
    const or = builder.calls.find((c) => c.method === 'or')!
    expect(or.args[0]).toBe(
      'company_name.ilike.%react%,role_title.ilike.%react%,description.ilike.%react%',
    )
  })

  it('strips PostgREST-special characters from the search term to avoid query injection', async () => {
    const client = makeClient({
      internships: { data: [], error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await listInternships({ search: 'a%b,c(d)e' })

    const builder = client.buildersByTable.internships![0]!
    const or = builder.calls.find((c) => c.method === 'or')!
    expect(or.args[0]).toBe(
      'company_name.ilike.%abcde%,role_title.ilike.%abcde%,description.ilike.%abcde%',
    )
  })

  it('skips the search filter when the term is whitespace-only', async () => {
    const client = makeClient({
      internships: { data: [], error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await listInternships({ search: '   ' })

    const builder = client.buildersByTable.internships![0]!
    expect(builder.calls.some((c) => c.method === 'or')).toBe(false)
  })

  it('throws on error', async () => {
    const client = makeClient({
      internships: { data: null, error: { message: 'down' } },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(listInternships()).rejects.toMatchObject({ message: 'down' })
  })

  it('coerces non-array tag/skill columns to []', async () => {
    const client = makeClient({
      internships: {
        data: [
          {
            ...ROW,
            required_skills: null,
            major_match: null,
            tags: undefined,
            posted: null,
          },
        ],
        error: null,
      },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    const [item] = await listInternships()
    expect(item!.requiredSkills).toEqual([])
    expect(item!.majorMatch).toEqual([])
    expect(item!.tags).toEqual([])
    expect(item!.posted).toBe('')
  })
})

describe('INTERNSHIP_SEED constant', () => {
  it('contains records covering all category values referenced by the catalog', () => {
    const categories = new Set(INTERNSHIP_SEED.map((i) => i.category))
    expect(categories.has('software')).toBe(true)
    expect(categories.has('data')).toBe(true)
    expect(categories.has('marketing')).toBe(true)
    expect(categories.has('design')).toBe(true)
    expect(categories.has('finance')).toBe(true)
    expect(categories.has('cybersecurity')).toBe(true)
    expect(categories.has('engineering')).toBe(true)
    expect(categories.has('construction')).toBe(true)
  })

  it('has unique ids', () => {
    const ids = INTERNSHIP_SEED.map((i) => i.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('has non-empty required fields on every entry', () => {
    INTERNSHIP_SEED.forEach((i) => {
      expect(i.id).toBeTruthy()
      expect(i.companyName).toBeTruthy()
      expect(i.roleTitle).toBeTruthy()
      expect(i.description).toBeTruthy()
      expect(i.posted).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    })
  })
})

describe('helpers', () => {
  it('locationIcon picks fa-wifi for remote, fa-code-branch for hybrid, default fa-building', () => {
    expect(locationIcon('Remote')).toBe('fa-wifi')
    expect(locationIcon('Hybrid – Austin, TX')).toBe('fa-code-branch')
    expect(locationIcon('On-Site – New York')).toBe('fa-building')
    expect(locationIcon('')).toBe('fa-building')
  })

  it('formatPosted produces a US-locale date and falls back gracefully', () => {
    expect(formatPosted('2026-04-14')).toMatch(/2026/)
    // total garbage falls through to formatted-as-Invalid-Date or the raw string
    const bad = formatPosted('not-a-date')
    expect(typeof bad).toBe('string')
  })
})
