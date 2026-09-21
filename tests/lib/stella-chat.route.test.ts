import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { makeClient, type FakeClient } from './_supabase-mock'

// Captures the options the route passes to `streamText` so tests can drive
// `onFinish` directly. Nothing reaches OpenAI.
type StreamTextOptions = {
  abortSignal?: AbortSignal
  onFinish?: (event: { text: string }) => Promise<void>
}
const streamText = vi.fn<
  (opts: StreamTextOptions) => { toTextStreamResponse: () => Response }
>(() => ({
  toTextStreamResponse: () => new Response('streamed'),
}))

vi.mock('ai', () => ({
  streamText: (opts: StreamTextOptions) => streamText(opts),
}))
vi.mock('@ai-sdk/openai', () => ({ openai: () => 'model' }))

const revalidatePath = vi.fn()
vi.mock('next/cache', () => ({
  revalidatePath: (path: string) => revalidatePath(path),
}))

const getSupabaseServerClient = vi.fn<() => Promise<FakeClient>>()
vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServerClient: () => getSupabaseServerClient(),
}))

const appendMessage = vi.fn()
const mergeStellaResumeData = vi.fn()
vi.mock('@/lib/stella.server', () => ({
  appendMessage: (...args: unknown[]) => appendMessage(...args),
  countMessages: async () => 0,
  getMessages: async () => [],
  getOrCreateConversation: async () => ({ id: 'conv-1', user_id: USER_ID, title: '' }),
  mergeStellaResumeData: (...args: unknown[]) => mergeStellaResumeData(...args),
}))

import { POST } from '@/app/api/stella/chat/route'

const USER_ID = 'user-xyz'

function chatRequest(body: unknown = { text: 'My name is Jane Doe' }): Request {
  return new Request('http://localhost/api/stella/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/** POSTs a message and returns the `onFinish` the route registered. */
async function startTurn(request = chatRequest()) {
  const res = await POST(request)
  expect(res.ok).toBe(true)
  const opts = streamText.mock.calls[0]![0]
  return { request, opts, onFinish: opts.onFinish! }
}

let originalKey: string | undefined

beforeEach(() => {
  originalKey = process.env.OPENAI_API_KEY
  process.env.OPENAI_API_KEY = 'test-key'
  getSupabaseServerClient.mockResolvedValue(makeClient({}, { id: USER_ID }))
  streamText.mockClear()
  revalidatePath.mockReset()
  appendMessage.mockReset().mockResolvedValue(undefined)
  mergeStellaResumeData.mockReset().mockResolvedValue({ touched: true })
})

afterEach(() => {
  if (originalKey === undefined) delete process.env.OPENAI_API_KEY
  else process.env.OPENAI_API_KEY = originalKey
  vi.restoreAllMocks()
})

describe('POST /api/stella/chat — pre-stream error envelope', () => {
  it('returns 401 with the unauthenticated code when signed out', async () => {
    getSupabaseServerClient.mockResolvedValue(makeClient({}, null))

    const res = await POST(chatRequest())

    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({
      error: expect.any(String),
      code: 'unauthenticated',
    })
    expect(streamText).not.toHaveBeenCalled()
  })

  it('returns 400 with the validation code for an empty message', async () => {
    const res = await POST(chatRequest({ text: '   ' }))

    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Empty message.', code: 'validation' })
  })
})

describe('POST /api/stella/chat — onFinish merge', () => {
  it('aborts generation when the client disconnects', async () => {
    const { request, opts } = await startTurn()

    expect(opts.abortSignal).toBe(request.signal)
  })

  it('merges the parsed <data> block and revalidates /resume', async () => {
    const { onFinish } = await startTurn()

    await onFinish({ text: 'Nice to meet you, Jane! <data>{"fullName":"Jane Doe"}</data>' })

    expect(appendMessage).toHaveBeenCalledWith(
      'conv-1',
      USER_ID,
      'assistant',
      expect.stringContaining('<data>'),
    )
    expect(mergeStellaResumeData).toHaveBeenCalledWith(USER_ID, { fullName: 'Jane Doe' })
    expect(revalidatePath).toHaveBeenCalledWith('/resume')
  })

  it('still merges when saving the assistant message fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { onFinish } = await startTurn()
    // The user turn saved fine before streaming; only the assistant save fails.
    appendMessage.mockRejectedValueOnce(new Error('insert failed'))

    await onFinish({ text: 'Got it. <data>{"location":"Denver, CO"}</data>' })

    expect(mergeStellaResumeData).toHaveBeenCalledWith(USER_ID, { location: 'Denver, CO' })
    expect(consoleError).toHaveBeenCalled()
  })

  it('does not merge an empty <data>{}</data> block', async () => {
    const { onFinish } = await startTurn()

    await onFinish({ text: 'What is your email? <data>{}</data>' })

    expect(mergeStellaResumeData).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})
