import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeClient, type FakeClient } from './_supabase-mock'

const getSupabaseServerClient = vi.fn<() => Promise<FakeClient>>()

vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServerClient: () => getSupabaseServerClient(),
}))

import {
  getRoadmapState,
  setRoadmapState,
  getCurrentUserRoadmapState,
} from '@/lib/roadmap.server'

const USER_ID = 'user-rm'

beforeEach(() => {
  getSupabaseServerClient.mockReset()
})

describe('getRoadmapState', () => {
  it('queries roadmap_state filtered by user_id and returns the state object', async () => {
    const state = { 'path-a': ['m1', 'm2'], 'path-b': [] }
    const client = makeClient({
      roadmap_state: { data: { state }, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    const result = await getRoadmapState(USER_ID)

    expect(client.from).toHaveBeenCalledWith('roadmap_state')
    const builder = client.buildersByTable.roadmap_state![0]!
    expect(builder.calls.map((c) => c.method)).toEqual([
      'select',
      'eq',
      'maybeSingle',
    ])
    const eq = builder.calls.find((c) => c.method === 'eq')!
    expect(eq.args).toEqual(['user_id', USER_ID])
    expect(result).toEqual(state)
  })

  it('returns {} when no row exists', async () => {
    const client = makeClient({
      roadmap_state: { data: null, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    const result = await getRoadmapState(USER_ID)
    expect(result).toEqual({})
  })

  it('returns {} when stored state is malformed (not a Record<string,string[]>)', async () => {
    const cases: unknown[] = [
      'string-not-object',
      42,
      ['arrays', 'are', 'invalid'],
      { 'good-key': ['ok'], 'bad-key': 'oops' },
      { 'mixed-types': ['ok', 5] },
    ]

    for (const bad of cases) {
      const client = makeClient({
        roadmap_state: { data: { state: bad }, error: null },
      })
      getSupabaseServerClient.mockResolvedValue(client)

      const result = await getRoadmapState(USER_ID)
      expect(result).toEqual({})
    }
  })

  it('throws on supabase error', async () => {
    const client = makeClient({
      roadmap_state: { data: null, error: { message: 'rls' } },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(getRoadmapState(USER_ID)).rejects.toMatchObject({ message: 'rls' })
  })
})

describe('setRoadmapState', () => {
  it('upserts user_id + state with onConflict on user_id', async () => {
    const client = makeClient({
      roadmap_state: { data: null, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    const state = { 'p1': ['m1'] }
    await setRoadmapState(USER_ID, state)

    const builder = client.buildersByTable.roadmap_state![0]!
    const upsert = builder.calls.find((c) => c.method === 'upsert')!
    expect(upsert.args[0]).toEqual({ user_id: USER_ID, state })
    expect(upsert.args[1]).toEqual({ onConflict: 'user_id' })
  })

  it('throws when upsert errors (e.g. RLS rejection)', async () => {
    const client = makeClient({
      roadmap_state: { data: null, error: { message: 'denied' } },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(
      setRoadmapState(USER_ID, {}),
    ).rejects.toMatchObject({ message: 'denied' })
  })
})

describe('getCurrentUserRoadmapState', () => {
  it('returns {} when there is no auth user', async () => {
    const client = makeClient({}, null)
    getSupabaseServerClient.mockResolvedValue(client)

    const result = await getCurrentUserRoadmapState()
    expect(result).toEqual({})
    expect(client.from).not.toHaveBeenCalled()
  })

  it('looks up the roadmap for the authed user', async () => {
    const client = makeClient(
      { roadmap_state: { data: { state: { p: ['m'] } }, error: null } },
      { id: USER_ID },
    )
    getSupabaseServerClient.mockResolvedValue(client)

    const result = await getCurrentUserRoadmapState()
    expect(result).toEqual({ p: ['m'] })

    const eq = client.buildersByTable.roadmap_state![0]!.calls.find(
      (c) => c.method === 'eq',
    )!
    expect(eq.args).toEqual(['user_id', USER_ID])
  })
})
