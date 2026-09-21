import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'

const saveResumeAction = vi.fn<(formData: FormData) => Promise<{ ok: true }>>()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))
vi.mock('@/app/(app)/resume/actions', () => ({
  saveResumeAction: (formData: FormData) => saveResumeAction(formData),
}))
vi.mock('@/app/(app)/resume/stella-actions', () => ({
  resetStellaConversationAction: vi.fn(async () => ({ ok: true })),
}))

import ResumeClient from '@/app/(app)/resume/ResumeClient'
import { emptyResumeData, type ResumeData } from '@/lib/resume'

// A saved draft as the server rendered it: enough content for the landing
// page's "Edit Draft" vault card to show.
const INITIAL: ResumeData = {
  ...emptyResumeData(),
  fullName: 'Jane Doe',
  email: 'jane@example.com',
  summary: 'Construction management student.',
  skills: ['Revit'],
  experience: [],
  projects: [],
}

function streamedReply(text: string): Response {
  const encoder = new TextEncoder()
  return new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(text))
        controller.close()
      },
    }),
    { status: 200 },
  )
}

async function chatWithStella(reply: string) {
  globalThis.fetch = vi.fn().mockResolvedValue(streamedReply(reply)) as unknown as typeof fetch
  fireEvent.click(screen.getByRole('button', { name: /start chat/i }))
  fireEvent.change(screen.getByPlaceholderText(/type your answer/i), {
    target: { value: 'hello' },
  })
  fireEvent.click(screen.getByRole('button', { name: /send message/i }))
  await waitFor(() =>
    expect(screen.getByRole('button', { name: /reset chat/i })).toBeEnabled(),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
}

function openFormAndSave() {
  fireEvent.click(screen.getByRole('button', { name: /edit draft/i }))
  fireEvent.click(screen.getByRole('button', { name: /save draft/i }))
}

function savedPayload(): ResumeData {
  const formData = saveResumeAction.mock.calls[0]![0]
  return JSON.parse(formData.get('data') as string) as ResumeData
}

let originalFetch: typeof globalThis.fetch

beforeEach(() => {
  originalFetch = globalThis.fetch
  saveResumeAction.mockReset().mockResolvedValue({ ok: true })
})

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe('ResumeClient — Stella chat merges reach the next save', () => {
  it('updates the chat live preview with what Stella collected', async () => {
    render(<ResumeClient initialData={INITIAL} initialStellaMessages={[]} />)

    globalThis.fetch = vi.fn().mockResolvedValue(
      streamedReply('Which school? <data>{"school":"CSU Pueblo","gradDate":"May 2027"}</data>'),
    ) as unknown as typeof fetch
    fireEvent.click(screen.getByRole('button', { name: /start chat/i }))
    fireEvent.change(screen.getByPlaceholderText(/type your answer/i), {
      target: { value: 'I go to CSU Pueblo' },
    })
    fireEvent.click(screen.getByRole('button', { name: /send message/i }))

    const preview = screen.getByRole('heading', { name: /live preview/i }).closest('.resume-preview')
    await waitFor(() =>
      expect(within(preview as HTMLElement).getByText('CSU Pueblo')).toBeInTheDocument(),
    )
  })

  it('saves the merged fields instead of the stale initial copy', async () => {
    render(<ResumeClient initialData={INITIAL} initialStellaMessages={[]} />)

    await chatWithStella(
      `Got it! <data>${JSON.stringify({
        school: 'CSU Pueblo',
        skills: ['revit', 'AutoCAD'],
        experience: [{ title: 'Project Intern', company: 'Acme Builders', bullets: ['Ran takeoffs'] }],
        projects: [{ name: 'Estimator', description: 'Bid estimating tool' }],
      })}</data>`,
    )
    openFormAndSave()

    await waitFor(() => expect(saveResumeAction).toHaveBeenCalledTimes(1))
    const saved = savedPayload()
    expect(saved).toMatchObject({
      fullName: 'Jane Doe',
      email: 'jane@example.com',
      school: 'CSU Pueblo',
      skills: ['Revit', 'AutoCAD'],
      experience: [
        {
          title: 'Project Intern',
          company: 'Acme Builders',
          location: '',
          dates: '',
          bullets: ['Ran takeoffs'],
        },
      ],
      projects: [{ name: 'Estimator', dates: '', description: 'Bid estimating tool' }],
    })
  })

  it('keeps unsaved form edits alongside what Stella collected', async () => {
    render(<ResumeClient initialData={INITIAL} initialStellaMessages={[]} />)

    // Edit the form without saving, then go chat.
    fireEvent.click(screen.getByRole('button', { name: /edit draft/i }))
    fireEvent.change(screen.getByLabelText('Full Name'), {
      target: { value: 'Jane Q. Doe' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))

    await chatWithStella('Where are you based? <data>{"location":"Pueblo, CO"}</data>')
    openFormAndSave()

    await waitFor(() => expect(saveResumeAction).toHaveBeenCalledTimes(1))
    expect(savedPayload()).toMatchObject({
      fullName: 'Jane Q. Doe',
      location: 'Pueblo, CO',
    })
  })
})
