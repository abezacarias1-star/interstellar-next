import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// The card calls the pipeline server action directly — stub it so the
// component tests stay free of the Supabase server client.
const { setCandidateSavedAction } = vi.hoisted(() => ({
  setCandidateSavedAction: vi.fn(),
}))
vi.mock('@/app/employer/actions', () => ({ setCandidateSavedAction }))

import TalentCard from '@/components/employer/TalentCard'
import { MOCK_TALENT } from '@/lib/talent'

// Baseline candidate (Jordan Reyes — CSU Pueblo, Construction Management).
const baseline = MOCK_TALENT[0]!

function setup(props: { initialSaved?: boolean } = {}) {
  const utils = render(<TalentCard talent={baseline} {...props} />)
  return { ...utils, user: userEvent.setup() }
}

beforeEach(() => {
  setCandidateSavedAction.mockReset()
  setCandidateSavedAction.mockResolvedValue({ ok: true })
})

describe('TalentCard', () => {
  it('renders the candidate summary', () => {
    setup()
    expect(screen.getByText('Jordan Reyes')).toBeInTheDocument()
    expect(
      screen.getByText('Colorado State University Pueblo'),
    ).toBeInTheDocument()
    expect(screen.getByText('Construction Management')).toBeInTheDocument()
    expect(screen.getByText('3.93')).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Key skills' })).toBeInTheDocument()
    expect(screen.getByText('Procore')).toBeInTheDocument()
  })

  it('opens the candidate deep-dive modal from the View Profile button', async () => {
    const { user } = setup()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: /View Profile — Jordan Reyes/ }),
    )

    const dialog = await screen.findByRole('dialog', {
      name: 'Jordan Reyes — candidate profile',
    })
    expect(dialog).toBeInTheDocument()
    // Detailed views render: Semester Breakdown table + Core Focus Areas pills.
    expect(screen.getByText('Semester Breakdown')).toBeInTheDocument()
    expect(screen.getByText('Fall 2024')).toBeInTheDocument()
    expect(screen.getByText('Core Focus Areas')).toBeInTheDocument()
    expect(screen.getByText('Estimating & Cost Control')).toBeInTheDocument()
    expect(screen.getByText('Career Pathways')).toBeInTheDocument()
  })

  it('also opens the modal from a card-level click', async () => {
    const { user } = setup()
    await user.click(screen.getByText('Jordan Reyes'))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('is strictly read-only — no uploader, edit affordances, or inputs', async () => {
    const { user } = setup()
    await user.click(
      screen.getByRole('button', { name: /View Profile — Jordan Reyes/ }),
    )
    await screen.findByRole('dialog')

    expect(screen.queryByText(/Update GPA from Transcript/i)).toBeNull()
    expect(screen.queryByText(/Upload Transcript/i)).toBeNull()
    expect(screen.queryByRole('button', { name: /edit/i })).toBeNull()
    // No form controls of any kind inside the dialog.
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(document.querySelector('.dd-overlay input')).toBeNull()
    expect(document.querySelector('.dd-gpa-editable')).toBeNull()
    expect(
      document.querySelector('.dd-overlay [contenteditable="true"]'),
    ).toBeNull()
  })

  it('closes via the corner X button', async () => {
    const { user } = setup()
    await user.click(
      screen.getByRole('button', { name: /View Profile — Jordan Reyes/ }),
    )
    await screen.findByRole('dialog')

    await user.click(
      screen.getByRole('button', { name: /close candidate profile/i }),
    )
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
  })

  it('closes via the Back to Radar button and returns focus to the trigger', async () => {
    const { user } = setup()
    const trigger = screen.getByRole('button', {
      name: /View Profile — Jordan Reyes/,
    })
    await user.click(trigger)
    await screen.findByRole('dialog')

    await user.click(screen.getByRole('button', { name: /Back to Radar/ }))
    // Close is animated (260ms) before unmount.
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    // Focus returns to the element that opened the dialog (WCAG 2.4.3).
    expect(trigger).toHaveFocus()
  })

  it('toggles the bookmark optimistically and calls the save action', async () => {
    const { user } = setup()
    const bookmark = screen.getByRole('button', {
      name: 'Save Jordan Reyes to pipeline',
    })
    expect(bookmark).toHaveAttribute('aria-pressed', 'false')

    await user.click(bookmark)

    // Optimistic flip + the mutation fired with (candidateId, true).
    expect(bookmark).toHaveAttribute('aria-pressed', 'true')
    expect(setCandidateSavedAction).toHaveBeenCalledWith(baseline.id, true)
    // Bookmarking must NOT open the deep-dive modal.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('starts saved when initialSaved and unsaves on click', async () => {
    const { user } = setup({ initialSaved: true })
    const bookmark = screen.getByRole('button', {
      name: 'Remove Jordan Reyes from pipeline',
    })
    expect(bookmark).toHaveAttribute('aria-pressed', 'true')

    await user.click(bookmark)
    expect(setCandidateSavedAction).toHaveBeenCalledWith(baseline.id, false)
    expect(bookmark).toHaveAttribute('aria-pressed', 'false')
  })

  it('reverts the optimistic state when the action fails', async () => {
    setCandidateSavedAction.mockResolvedValue({
      error: 'Couldn’t update your pipeline.',
      code: 'persist_failed',
    })
    const { user } = setup()
    const bookmark = screen.getByRole('button', {
      name: 'Save Jordan Reyes to pipeline',
    })

    await user.click(bookmark)
    await waitFor(() =>
      expect(bookmark).toHaveAttribute('aria-pressed', 'false'),
    )
  })

  it('ignores a second click while a save is in flight (no overlapping actions)', async () => {
    // Hold the action open so the optimistic transition stays pending across
    // both clicks — the button is disabled, so the second click is a no-op
    // and can't dispatch a second, out-of-order mutation.
    let resolveSave: (result: { ok: true }) => void = () => {}
    setCandidateSavedAction.mockReturnValue(
      new Promise<{ ok: true }>((resolve) => {
        resolveSave = resolve
      }),
    )
    const { user } = setup()
    const bookmark = screen.getByRole('button', {
      name: 'Save Jordan Reyes to pipeline',
    })

    await user.click(bookmark)
    expect(bookmark).toHaveAttribute('aria-pressed', 'true')
    expect(bookmark).toBeDisabled()

    await user.click(bookmark)
    expect(setCandidateSavedAction).toHaveBeenCalledTimes(1)

    // Settle the in-flight action; the button re-enables for the next toggle.
    resolveSave({ ok: true })
    await waitFor(() => expect(bookmark).toBeEnabled())
  })

  it('shares the save state with the modal bookmark', async () => {
    const { user } = setup()
    await user.click(
      screen.getByRole('button', { name: /View Profile — Jordan Reyes/ }),
    )
    const dialog = await screen.findByRole('dialog')

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Save Jordan Reyes to pipeline',
      }),
    )
    expect(setCandidateSavedAction).toHaveBeenCalledWith(baseline.id, true)
    // Card and modal bookmarks both reflect the saved state.
    await waitFor(() =>
      expect(
        within(dialog).getByRole('button', {
          name: 'Remove Jordan Reyes from pipeline',
        }),
      ).toHaveAttribute('aria-pressed', 'true'),
    )
  })

  it('closes on Escape and restores body scroll', async () => {
    const { user } = setup()
    await user.click(
      screen.getByRole('button', { name: /View Profile — Jordan Reyes/ }),
    )
    await screen.findByRole('dialog')
    expect(document.body.style.overflow).toBe('hidden')

    await user.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(document.body.style.overflow).toBe('')
  })
})
