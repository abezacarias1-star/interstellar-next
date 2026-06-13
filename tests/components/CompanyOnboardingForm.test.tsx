import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const createCompanyAction = vi.fn<
  (input: { name: string; website: string; title: string }) => Promise<
    { error: string; code: string; field?: string } | void
  >
>()

vi.mock('@/app/employer/actions', () => ({
  createCompanyAction: (input: { name: string; website: string; title: string }) =>
    createCompanyAction(input),
}))

import CompanyOnboardingForm from '@/components/employer/CompanyOnboardingForm'

beforeEach(() => {
  createCompanyAction.mockReset()
})

function getSubmit() {
  return screen.getByRole('button', { name: /create company/i })
}

describe('CompanyOnboardingForm', () => {
  it('renders the three wizard fields', () => {
    render(<CompanyOnboardingForm />)

    expect(screen.getByLabelText(/company name/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/website/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/your job title/i)).toBeInTheDocument()
  })

  it('submits the collected values to createCompanyAction', async () => {
    createCompanyAction.mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<CompanyOnboardingForm />)

    await user.type(screen.getByLabelText(/company name/i), 'Acme Aerospace')
    await user.type(screen.getByLabelText(/website/i), 'acme.com')
    await user.type(
      screen.getByLabelText(/your job title/i),
      'Director of Recruiting',
    )
    await user.click(getSubmit())

    expect(createCompanyAction).toHaveBeenCalledWith({
      name: 'Acme Aerospace',
      website: 'acme.com',
      title: 'Director of Recruiting',
    })
  })

  it('blocks an empty company name and flags the field for screen readers', async () => {
    const user = userEvent.setup()
    render(<CompanyOnboardingForm />)

    await user.click(getSubmit())

    expect(createCompanyAction).not.toHaveBeenCalled()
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
    createCompanyAction.mockResolvedValue({
      error: 'Enter a valid website like acme.com or https://acme.com.',
      code: 'validation',
      field: 'website',
    })
    const user = userEvent.setup()
    render(<CompanyOnboardingForm />)

    await user.type(screen.getByLabelText(/company name/i), 'Acme')
    await user.type(screen.getByLabelText(/website/i), 'not a url')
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
    createCompanyAction.mockRejectedValue(new Error('network down'))
    const user = userEvent.setup()
    render(<CompanyOnboardingForm />)

    await user.type(screen.getByLabelText(/company name/i), 'Acme')
    await user.click(getSubmit())

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        /something went wrong/i,
      ),
    )
  })

  it('shows the action error message on failure', async () => {
    createCompanyAction.mockResolvedValue({
      error: "Couldn't create your company. Please try again.",
      code: 'persist_failed',
    })
    const user = userEvent.setup()
    render(<CompanyOnboardingForm />)

    await user.type(screen.getByLabelText(/company name/i), 'Acme')
    await user.click(getSubmit())

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        /couldn't create your company/i,
      ),
    )
  })

  it('locks the form and shows the loading state while pending', async () => {
    let resolveAction: (() => void) | undefined
    createCompanyAction.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveAction = () => resolve(undefined)
        }),
    )
    const user = userEvent.setup()
    render(<CompanyOnboardingForm />)

    await user.type(screen.getByLabelText(/company name/i), 'Acme')
    await user.click(getSubmit())

    const pendingButton = screen.getByRole('button', {
      name: /creating your company/i,
    })
    expect(pendingButton).toBeDisabled()
    // readOnly, not disabled — keyboard focus must survive the submit.
    expect(screen.getByLabelText(/company name/i)).toHaveAttribute('readonly')

    resolveAction!()
    await waitFor(() => expect(getSubmit()).toBeEnabled())
  })
})
