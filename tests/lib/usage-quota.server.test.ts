import { describe, it, expect, vi, beforeEach } from 'vitest'

// The shared _supabase-mock has no `rpc`, and the quota helper touches
// nothing else, so a one-method fake is enough here.
const rpc = vi.fn<(fn: string, args: unknown) => Promise<{ data: unknown; error: unknown }>>()

vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServerClient: async () => ({ rpc }),
}))

import { UPLOAD_DAILY_CAP, consumeDailyQuota } from '@/lib/usage-quota.server'

beforeEach(() => {
  rpc.mockReset()
})

describe('consumeDailyQuota', () => {
  it('calls consume_daily_quota with the bucket and cap, never a user id', async () => {
    rpc.mockResolvedValue({ data: true, error: null })
    await consumeDailyQuota('document_upload', UPLOAD_DAILY_CAP)
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith('consume_daily_quota', {
      p_bucket: 'document_upload',
      p_daily_cap: 5,
    })
  })

  it('resolves true when the unit is granted', async () => {
    rpc.mockResolvedValue({ data: true, error: null })
    await expect(consumeDailyQuota('document_upload', 5)).resolves.toBe(true)
  })

  it('resolves false when the cap is reached', async () => {
    rpc.mockResolvedValue({ data: false, error: null })
    await expect(consumeDailyQuota('document_upload', 5)).resolves.toBe(false)
  })

  it('treats a non-boolean payload as not granted', async () => {
    rpc.mockResolvedValue({ data: null, error: null })
    await expect(consumeDailyQuota('document_upload', 5)).resolves.toBe(false)
  })

  it('throws on a database error so the route can fail closed', async () => {
    const dbError = { message: 'function does not exist' }
    rpc.mockResolvedValue({ data: null, error: dbError })
    await expect(consumeDailyQuota('document_upload', 5)).rejects.toBe(dbError)
  })
})
