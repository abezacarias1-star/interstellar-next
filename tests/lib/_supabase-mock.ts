import { vi } from 'vitest'

/**
 * Stub a Supabase query-builder chain. Each chain link returns the same
 * proxy-like object so calls like
 *   supabase.from('x').select('...').eq('id', y).maybeSingle()
 * resolve to the configured `result`.
 *
 * The terminal call is awaited — to support that, the builder is a thenable.
 * Calls like `.order('posted', { ascending: false })` also resolve when awaited.
 */
export type SupabaseResult = { data: unknown; error: unknown }

export interface QueryCall {
  method: string
  args: unknown[]
}

export interface BuilderHandle {
  /** Calls captured on this builder, in order. */
  calls: QueryCall[]
}

export function makeBuilder(result: SupabaseResult): BuilderHandle & PromiseLike<SupabaseResult> {
  const calls: QueryCall[] = []
  const builder: Record<string, unknown> = { calls }

  const handler: ProxyHandler<typeof builder> = {
    get(_target, prop) {
      if (prop === 'calls') return calls
      if (prop === 'then') {
        // Make builder awaitable — resolves to `result`.
        return (onFulfilled: (r: SupabaseResult) => unknown) =>
          Promise.resolve(result).then(onFulfilled)
      }
      // Any other property is treated as a chain method that returns the proxy.
      return (...args: unknown[]) => {
        calls.push({ method: String(prop), args })
        return proxy
      }
    },
  }

  const proxy = new Proxy(builder, handler) as unknown as BuilderHandle &
    PromiseLike<SupabaseResult>
  return proxy
}

/**
 * Build a fake Supabase client whose `.from(table)` returns a fresh builder.
 * Builders are configured per-table in `tableResults`. Repeated `from(table)`
 * calls return new builders each time so multi-builder flows
 * (e.g. resume_experience delete then resumes select then insert) work.
 *
 * `tableResults[table]` is a queue of results — each `from(table)` call pulls
 * the next one. If the queue is exhausted, the last result is reused.
 */
export interface FakeClient {
  from: ReturnType<typeof vi.fn>
  auth: {
    getUser: ReturnType<typeof vi.fn>
  }
  /** All builders ever returned, keyed by table. */
  buildersByTable: Record<string, BuilderHandle[]>
  /** Order in which `.from(table)` was called. */
  fromCallOrder: string[]
}

export function makeClient(
  tableResults: Record<string, SupabaseResult | SupabaseResult[]>,
  authUser: { id: string } | null = null,
): FakeClient {
  const buildersByTable: Record<string, BuilderHandle[]> = {}
  const fromCallOrder: string[] = []

  // Normalize each entry to a queue.
  const queues: Record<string, SupabaseResult[]> = {}
  for (const [table, val] of Object.entries(tableResults)) {
    queues[table] = Array.isArray(val) ? [...val] : [val]
  }

  const fallback: SupabaseResult = { data: null, error: null }
  const from = vi.fn((table: string) => {
    fromCallOrder.push(table)
    const queue = queues[table] ?? [fallback]
    const result =
      (queue.length > 1 ? queue.shift() : queue[0]) ?? fallback
    const builder = makeBuilder(result)
    buildersByTable[table] = buildersByTable[table] ?? []
    buildersByTable[table]!.push(builder)
    return builder
  })

  const getUser = vi.fn(async () => ({
    data: { user: authUser },
    error: null,
  }))

  return {
    from,
    auth: { getUser },
    buildersByTable,
    fromCallOrder,
  }
}
