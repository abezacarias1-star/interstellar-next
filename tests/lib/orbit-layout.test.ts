import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeClient, type FakeClient } from './_supabase-mock'

const getSupabaseServerClient = vi.fn<() => Promise<FakeClient>>()

vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServerClient: () => getSupabaseServerClient(),
}))

import {
  sanitizeOrbitLayoutSnapshot,
  type OrbitLayoutSnapshot,
} from '@/lib/orbit-layout'
import {
  getOrbitLayout,
  saveOrbitLayout,
  getCurrentUserOrbitLayout,
} from '@/lib/orbit-layout.server'

const USER_ID = 'user-orbit'

const VALID_SNAPSHOT: OrbitLayoutSnapshot = {
  version: 1,
  camera: { scale: 0.85, centerX: 120.5, centerY: -42 },
  viewMode: 'constellation',
  positions: {
    'aaaa-bbbb': { x: 312.4, y: -88.1 },
    c3: { x: -900, y: 410 },
  },
}

beforeEach(() => {
  getSupabaseServerClient.mockReset()
})

describe('sanitizeOrbitLayoutSnapshot', () => {
  it('passes a well-formed snapshot through intact', () => {
    expect(sanitizeOrbitLayoutSnapshot(VALID_SNAPSHOT)).toEqual(VALID_SNAPSHOT)
  })

  it('returns null for non-object values', () => {
    for (const bad of [null, undefined, 'str', 42, ['array']]) {
      expect(sanitizeOrbitLayoutSnapshot(bad)).toBeNull()
    }
  })

  it('defaults viewMode and camera when malformed, keeping good positions', () => {
    const result = sanitizeOrbitLayoutSnapshot({
      viewMode: 'warp-speed',
      camera: { scale: 'big', centerX: 0, centerY: 0 },
      positions: { ok: { x: 1, y: 2 } },
    })
    expect(result).toEqual({
      version: 1,
      camera: null,
      viewMode: 'constellation',
      positions: { ok: { x: 1, y: 2 } },
    })
  })

  it('clamps out-of-range camera scale and coordinates', () => {
    const result = sanitizeOrbitLayoutSnapshot({
      camera: { scale: 999, centerX: -9e9, centerY: 9e9 },
      positions: { far: { x: 9e9, y: -9e9 } },
    })
    expect(result?.camera).toEqual({
      scale: 10,
      centerX: -100_000,
      centerY: 100_000,
    })
    expect(result?.positions.far).toEqual({ x: 100_000, y: -100_000 })
  })

  it('drops junk position entries (bad keys, non-finite coords, wrong shapes)', () => {
    const result = sanitizeOrbitLayoutSnapshot({
      positions: {
        good: { x: 1, y: 2 },
        '': { x: 1, y: 2 },
        ['k'.repeat(81)]: { x: 1, y: 2 },
        nan: { x: NaN, y: 2 },
        inf: { x: 1, y: Infinity },
        stringy: { x: '1', y: 2 },
        missing: { x: 1 },
        arr: [1, 2],
        prim: 7,
      },
    })
    expect(result?.positions).toEqual({ good: { x: 1, y: 2 } })
  })

  it('never assigns through prototype-altering keys', () => {
    // JSON.parse creates real own properties — `__proto__:` in an object
    // literal would silently set the prototype instead.
    const result = sanitizeOrbitLayoutSnapshot(
      JSON.parse(
        '{"positions": {"__proto__": {"x": 1, "y": 2}, "constructor": {"x": 1, "y": 2}, "prototype": {"x": 1, "y": 2}, "safe": {"x": 3, "y": 4}}}',
      ),
    )
    expect(result?.positions).toEqual({ safe: { x: 3, y: 4 } })
    expect(Object.getPrototypeOf(result?.positions)).toBe(Object.prototype)
  })

  it('caps the number of stored positions at 2000', () => {
    const positions: Record<string, { x: number; y: number }> = {}
    for (let i = 0; i < 2105; i++) positions[`n${i}`] = { x: i, y: i }
    const result = sanitizeOrbitLayoutSnapshot({ positions })
    expect(Object.keys(result?.positions ?? {})).toHaveLength(2000)
  })
})

describe('getOrbitLayout', () => {
  it('queries orbit_layout by user_id and returns the sanitized snapshot', async () => {
    const client = makeClient({
      orbit_layout: { data: { snapshot: VALID_SNAPSHOT }, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    const result = await getOrbitLayout(USER_ID)

    expect(client.from).toHaveBeenCalledWith('orbit_layout')
    const builder = client.buildersByTable.orbit_layout![0]!
    expect(builder.calls.map((c) => c.method)).toEqual([
      'select',
      'eq',
      'maybeSingle',
    ])
    const eq = builder.calls.find((c) => c.method === 'eq')!
    expect(eq.args).toEqual(['user_id', USER_ID])
    expect(result).toEqual(VALID_SNAPSHOT)
  })

  it('returns null when no row exists', async () => {
    const client = makeClient({
      orbit_layout: { data: null, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    expect(await getOrbitLayout(USER_ID)).toBeNull()
  })

  it('returns null when the stored snapshot is not an object', async () => {
    const client = makeClient({
      orbit_layout: { data: { snapshot: 'corrupted' }, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    expect(await getOrbitLayout(USER_ID)).toBeNull()
  })

  it('throws on supabase error', async () => {
    const client = makeClient({
      orbit_layout: { data: null, error: { message: 'rls' } },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(getOrbitLayout(USER_ID)).rejects.toMatchObject({
      message: 'rls',
    })
  })
})

describe('saveOrbitLayout', () => {
  it('upserts user_id + snapshot with onConflict on user_id', async () => {
    const client = makeClient({
      orbit_layout: { data: null, error: null },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await saveOrbitLayout(USER_ID, VALID_SNAPSHOT)

    const builder = client.buildersByTable.orbit_layout![0]!
    const upsert = builder.calls.find((c) => c.method === 'upsert')!
    expect(upsert.args[0]).toEqual({
      user_id: USER_ID,
      snapshot: VALID_SNAPSHOT,
    })
    expect(upsert.args[1]).toEqual({ onConflict: 'user_id' })
  })

  it('throws when upsert errors (e.g. RLS rejection)', async () => {
    const client = makeClient({
      orbit_layout: { data: null, error: { message: 'denied' } },
    })
    getSupabaseServerClient.mockResolvedValue(client)

    await expect(
      saveOrbitLayout(USER_ID, VALID_SNAPSHOT),
    ).rejects.toMatchObject({ message: 'denied' })
  })
})

describe('getCurrentUserOrbitLayout', () => {
  it('returns null without querying when there is no auth user', async () => {
    const client = makeClient({}, null)
    getSupabaseServerClient.mockResolvedValue(client)

    expect(await getCurrentUserOrbitLayout()).toBeNull()
    expect(client.from).not.toHaveBeenCalled()
  })

  it('looks up the layout for the authed user', async () => {
    const client = makeClient(
      { orbit_layout: { data: { snapshot: VALID_SNAPSHOT }, error: null } },
      { id: USER_ID },
    )
    getSupabaseServerClient.mockResolvedValue(client)

    const result = await getCurrentUserOrbitLayout()
    expect(result).toEqual(VALID_SNAPSHOT)

    const eq = client.buildersByTable.orbit_layout![0]!.calls.find(
      (c) => c.method === 'eq',
    )!
    expect(eq.args).toEqual(['user_id', USER_ID])
  })
})
