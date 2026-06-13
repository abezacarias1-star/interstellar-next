import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeClient, type FakeClient } from './_supabase-mock'

const getSupabaseServerClient = vi.fn<() => Promise<FakeClient>>()

vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServerClient: () => getSupabaseServerClient(),
}))

import {
  fetchSavedCandidateIds,
  saveCandidate,
  unsaveCandidate,
} from '@/lib/pipeline.server'

beforeEach(() => {
  getSupabaseServerClient.mockReset()
})

describe('fetchSavedCandidateIds', () => {
  it('returns the saved candidate ids as a set', async () => {
    const client = makeClient({
      employer_saved_candidates: {
        data: [{ candidate_id: 'a' }, { candidate_id: 'b' }],
        error: null,
      },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(fetchSavedCandidateIds()).resolves.toEqual(
      new Set(['a', 'b']),
    )
  })

  it('requests saved ids most-recently-saved first', async () => {
    const client = makeClient({
      employer_saved_candidates: {
        data: [{ candidate_id: 'a' }, { candidate_id: 'b' }],
        error: null,
      },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await fetchSavedCandidateIds()

    const calls = client.buildersByTable.employer_saved_candidates![0]!.calls
    expect(calls).toContainEqual({
      method: 'order',
      args: ['created_at', { ascending: false }],
    })
  })

  it('degrades to an empty set on query errors', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const client = makeClient({
      employer_saved_candidates: { data: null, error: { message: 'boom' } },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(fetchSavedCandidateIds()).resolves.toEqual(new Set())
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })
})

describe('saveCandidate', () => {
  it('upserts the (employer, candidate) pair idempotently', async () => {
    const client = makeClient({
      employer_saved_candidates: { data: null, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await saveCandidate('emp-1', 'cand-1')

    const calls = client.buildersByTable.employer_saved_candidates![0]!.calls
    expect(calls).toContainEqual({
      method: 'upsert',
      args: [
        { employer_id: 'emp-1', candidate_id: 'cand-1' },
        { onConflict: 'employer_id,candidate_id', ignoreDuplicates: true },
      ],
    })
  })

  it('throws on database errors', async () => {
    const client = makeClient({
      employer_saved_candidates: { data: null, error: { message: 'denied' } },
    })
    getSupabaseServerClient.mockResolvedValue(client)
    await expect(saveCandidate('emp-1', 'cand-1')).rejects.toThrow('denied')
  })
})

describe('unsaveCandidate', () => {
  it('deletes the pair scoped to both ids', async () => {
    const client = makeClient({
      employer_saved_candidates: { data: null, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await unsaveCandidate('emp-1', 'cand-1')

    const calls = client.buildersByTable.employer_saved_candidates![0]!.calls
    expect(calls).toContainEqual({ method: 'delete', args: [] })
    expect(calls).toContainEqual({ method: 'eq', args: ['employer_id', 'emp-1'] })
    expect(calls).toContainEqual({ method: 'eq', args: ['candidate_id', 'cand-1'] })
  })
})
