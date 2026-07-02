import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

type ProfileInput = {
  name: string
  industry: string
  website: string
  logoUrl: string
  description: string
}

const updateCompanyProfileAction = vi.fn<
  (
    input: ProfileInput,
  ) => Promise<{ ok: true } | { error: string; code: string; field?: string }>
>()

vi.mock('@/app/employer/actions', () => ({
  updateCompanyProfileAction: (input: ProfileInput) =>
    updateCompanyProfileAction(input),
}))

import CompanyProfileForm from '@/components/employer/CompanyProfileForm'
import type { CompanyProfile } from '@/lib/company'

const company: CompanyProfile = {
  id: 'co-1',
  name: 'Acme Aerospace',
  industry: 'Aerospace & Defense',
  website: 'https://acme.com/',
  logoUrl: 'https://acme.com/logo.png',
  description: 'We build rockets.',
}

function setup(overrides: Partial<CompanyProfile> = {}) {
  const utils = render(<CompanyProfileForm company={{ ...company, ...overrides }} />)
  return { ...utils, user: userEvent.setup() }
}

function getSubmit() {
  return screen.getByRole('button', { name: /save changes/i })
}

beforeEach(() => {
  updateCompanyProfileAction.mockReset()
  updateCompanyProfileAction.mockResolvedValue({ ok: true })
})

describe('CompanyProfileForm', () => {
  it('pre-fills every field from the fetched company', () => {
    setup()
    expect(screen.getByLabelText(/company name/i)).toHaveValue('Acme Aerospace')
    expect(screen.getByLabelText(/industry/i)).toHaveValue('Aerospace & Defense')
    expect(screen.getByLabelText(/website/i)).toHaveValue('https://acme.com/')
    expect(screen.getByLabelText(/logo url/i)).toHaveValue(
      'https://acme.com/logo.png',
    )
    expect(screen.getByLabelText(/about us/i)).toHaveValue('We build rockets.')
  })

  it('submits the edited values and shows a success message', async () => {
    const { user } = setup()

    const nameInput = screen.getByLabelText(/company name/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Acme Corp')
    await user.click(getSubmit())

    expect(updateCompanyProfileAction).toHaveBeenCalledWith({
      name: 'Acme Corp',
      industry: 'Aerospace & Defense',
      website: 'https://acme.com/',
      logoUrl: 'https://acme.com/logo.png',
      description: 'We build rockets.',
    })
    expect(await screen.findByText('Company profile saved.')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Company profile saved.')
  })

  it('blocks an empty company name client-side and flags the field', async () => {
    const { user } = setup()

    await user.clear(screen.getByLabelText(/company name/i))
    await user.click(getSubmit())

    expect(updateCompanyProfileAction).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Company name is required.',
    )
    const nameInput = screen.getByLabelText(/company name/i)
    expect(nameInput).toHaveAttribute('aria-invalid', 'true')
    expect(nameInput).toHaveAttribute(
      'aria-describedby',
      screen.getByRole('alert').id,
    )
  })

  it('flags the field reported by a server validation failure', async () => {
    updateCompanyProfileAction.mockResolvedValue({
      error: 'Enter a valid website like acme.com or https://acme.com.',
      code: 'validation',
      field: 'website',
    })
    const { user } = setup()

    const websiteInput = screen.getByLabelText(/website/i)
    await user.clear(websiteInput)
    await user.type(websiteInput, 'not a url')
    await user.click(getSubmit())

    await waitFor(() =>
      expect(screen.getByLabelText(/website/i)).toHaveAttribute(
        'aria-invalid',
        'true',
      ),
    )
    expect(screen.getByLabelText(/company name/i)).not.toHaveAttribute(
      'aria-invalid',
    )
  })

  it('shows a generic message when the action call itself rejects', async () => {
    updateCompanyProfileAction.mockRejectedValue(new Error('network down'))
    const { user } = setup()

    await user.click(getSubmit())

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(/something went wrong/i),
    )
  })

  it('clears a stale success banner once the employer edits again', async () => {
    const { user } = setup()

    await user.click(getSubmit())
    expect(await screen.findByText('Company profile saved.')).toBeInTheDocument()

    await user.type(screen.getByLabelText(/industry/i), '!')
    expect(screen.queryByText('Company profile saved.')).not.toBeInTheDocument()
  })

  it('locks inputs (readOnly, not disabled) while the save is pending', async () => {
    let resolveAction: (() => void) | undefined
    updateCompanyProfileAction.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveAction = () => resolve({ ok: true })
        }),
    )
    const { user } = setup()

    await user.click(getSubmit())

    expect(
      screen.getByRole('button', { name: /saving changes/i }),
    ).toBeDisabled()
    expect(screen.getByLabelText(/company name/i)).toHaveAttribute('readonly')

    resolveAction!()
    await waitFor(() => expect(getSubmit()).toBeEnabled())
  })
})
