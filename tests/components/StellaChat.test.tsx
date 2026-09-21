import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('@/app/(app)/resume/stella-actions', () => ({
  resetStellaConversationAction: vi.fn(async () => ({ ok: true })),
}))

import StellaChat from '@/components/resume/StellaChat'
import { emptyResumeData, type ResumeData } from '@/lib/resume'

/**
 * A fetch Response whose body the test feeds chunk by chunk, so it can
 * observe StellaChat while the stream is still open.
 */
function controllableStream() {
  const encoder = new TextEncoder()
  let controller!: ReadableStreamDefaultController<Uint8Array>
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c
    },
  })
  return {
    response: new Response(body, { status: 200 }),
    push: (chunk: string) => controller.enqueue(encoder.encode(chunk)),
    close: () => controller.close(),
  }
}

function setup() {
  const onMerged = vi.fn<(partial: Partial<ResumeData>) => void>()
  const utils = render(
    <StellaChat
      data={emptyResumeData()}
      initialMessages={[]}
      onBack={() => {}}
      onMerged={onMerged}
    />,
  )
  return { ...utils, onMerged }
}

function send(text: string) {
  fireEvent.change(screen.getByPlaceholderText(/type your answer/i), {
    target: { value: text },
  })
  fireEvent.click(screen.getByRole('button', { name: /send message/i }))
}

let originalFetch: typeof globalThis.fetch

beforeEach(() => {
  originalFetch = globalThis.fetch
})

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe('StellaChat — handing merged <data> to the parent', () => {
  it('calls onMerged once with the parsed block, even when it arrives split across chunks', async () => {
    const stream = controllableStream()
    globalThis.fetch = vi.fn().mockResolvedValue(stream.response) as unknown as typeof fetch
    const { onMerged } = setup()

    send('I am Jane Doe from Denver')
    await act(async () => {
      stream.push('Nice to meet you, Jane! <data>{"fullName":"Jane ')
      stream.push('Doe","location":"Denver, CO","skills":["SQL"]}</da')
    })
    expect(onMerged).not.toHaveBeenCalled()

    await act(async () => {
      stream.push('ta>')
      stream.push('\n')
      stream.close()
    })

    await waitFor(() => expect(screen.getByText('Nice to meet you, Jane!')).toBeInTheDocument())
    expect(onMerged).toHaveBeenCalledTimes(1)
    expect(onMerged).toHaveBeenCalledWith({
      fullName: 'Jane Doe',
      location: 'Denver, CO',
      skills: ['SQL'],
    })
  })

  it('calls onMerged as soon as the block closes, before the stream ends', async () => {
    // The route's onFinish (DB writes) runs between the last token and the
    // end of the stream. Leaving the chat in that window unmounts
    // StellaChat and aborts the stream, so the merge must not wait for it.
    const stream = controllableStream()
    globalThis.fetch = vi.fn().mockResolvedValue(stream.response) as unknown as typeof fetch
    const { onMerged, unmount } = setup()

    send('My school is CSU Pueblo')
    await act(async () => {
      stream.push('Great! <data>{"school":"CSU Pueblo"}</data>')
    })

    await waitFor(() => expect(onMerged).toHaveBeenCalledWith({ school: 'CSU Pueblo' }))
    unmount()
    expect(onMerged).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['an empty block', 'What is your email? <data>{}</data>'],
    ['invalid JSON', 'Oops <data>{"fullName":}</data>'],
    ['no block', 'What is your email?'],
  ])('does not call onMerged for %s', async (_label, reply) => {
    const stream = controllableStream()
    globalThis.fetch = vi.fn().mockResolvedValue(stream.response) as unknown as typeof fetch
    const { onMerged } = setup()

    send('hello')
    await act(async () => {
      stream.push(reply)
      stream.close()
    })

    await waitFor(() =>
      expect(screen.getByRole('button', { name: /reset chat/i })).toBeEnabled(),
    )
    expect(onMerged).not.toHaveBeenCalled()
  })

  it('does not call onMerged when the route returns an error envelope', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      Response.json(
        { error: 'This Stella conversation has reached its turn limit.', code: 'rate_limited' },
        { status: 429 },
      ),
    ) as unknown as typeof fetch
    const { onMerged } = setup()

    send('hello')

    expect(await screen.findByRole('alert')).toHaveTextContent(/turn limit/i)
    expect(onMerged).not.toHaveBeenCalled()
  })
})
