import { describe, it, expect, vi } from 'vitest'
import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import ResumeForm from '@/components/resume/ResumeForm'
import { emptyResumeData, type ResumeData } from '@/lib/resume'

/**
 * ResumeForm is fully controlled — typing into a field calls onChange but
 * the field's `value` is driven by props, so a stateless host would only
 * ever record one keystroke. We wrap it in a tiny stateful host that
 * updates `data` on every onChange, then `onChangeSpy` records what the
 * caller would see.
 */
function setup(initial?: Partial<ResumeData>) {
  const seed: ResumeData = { ...emptyResumeData(), ...initial }
  const onChange = vi.fn<(d: ResumeData) => void>()

  function Host() {
    const [data, setData] = useState<ResumeData>(seed)
    return (
      <ResumeForm
        data={data}
        onChange={(next) => {
          onChange(next)
          setData(next)
        }}
      />
    )
  }

  const utils = render(<Host />)
  return { ...utils, data: seed, onChange }
}

describe('ResumeForm — basic field updates', () => {
  it('emits onChange when the full name field changes', () => {
    const { onChange } = setup()

    const name = screen.getByLabelText(/full name/i) as HTMLInputElement
    fireEvent.change(name, { target: { value: 'Jane Doe' } })

    expect(onChange).toHaveBeenCalled()
    const lastArg = onChange.mock.calls[onChange.mock.calls.length - 1]![0]
    expect(lastArg.fullName).toBe('Jane Doe')
  })

  it('emits onChange with normalized skills array when the skills field changes', () => {
    const { onChange } = setup()

    const skills = screen.getByLabelText(/list your skills/i) as HTMLInputElement
    fireEvent.change(skills, { target: { value: 'Revit, AutoCAD,  ,HVAC' } })

    const lastArg = onChange.mock.calls[onChange.mock.calls.length - 1]![0]
    expect(lastArg.skills).toEqual(['Revit', 'AutoCAD', 'HVAC'])
  })
})

describe('ResumeForm — experience entries', () => {
  it('adds a new experience entry when "Add Another Experience" is clicked', async () => {
    const user = userEvent.setup()
    const { onChange, data } = setup()

    expect(data.experience).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: /add another experience/i }))

    const lastArg = onChange.mock.calls[onChange.mock.calls.length - 1]![0]
    expect(lastArg.experience).toHaveLength(2)
    // newly added entry should be empty
    expect(lastArg.experience[1]).toEqual({
      title: '',
      company: '',
      location: '',
      dates: '',
      bullets: [],
    })
  })

  it('removes an experience entry when its remove button is clicked', async () => {
    const user = userEvent.setup()
    const { onChange } = setup({
      experience: [
        { title: 'A', company: 'X', location: '', dates: '', bullets: [] },
        { title: 'B', company: 'Y', location: '', dates: '', bullets: [] },
      ],
    })

    const removeButtons = screen.getAllByRole('button').filter(
      (b) => b.getAttribute('data-entry-remove') === 'experience',
    )
    expect(removeButtons).toHaveLength(2)

    await user.click(removeButtons[0]!)
    const lastArg = onChange.mock.calls[onChange.mock.calls.length - 1]![0]
    expect(lastArg.experience).toHaveLength(1)
    expect(lastArg.experience[0]!.title).toBe('B')
  })

  it('replaces with a single empty entry when the last experience is removed', async () => {
    const user = userEvent.setup()
    const { onChange } = setup({
      experience: [
        { title: 'Solo', company: '', location: '', dates: '', bullets: [] },
      ],
    })

    const removeButton = screen
      .getAllByRole('button')
      .find((b) => b.getAttribute('data-entry-remove') === 'experience')!
    await user.click(removeButton)

    const lastArg = onChange.mock.calls[onChange.mock.calls.length - 1]![0]
    expect(lastArg.experience).toHaveLength(1)
    expect(lastArg.experience[0]!.title).toBe('')
  })

  it('updates a bullets textarea by splitting on newlines', () => {
    const { onChange } = setup({
      experience: [
        { title: 't', company: '', location: '', dates: '', bullets: [] },
      ],
    })

    const desc = document.querySelector('.exp-desc') as HTMLTextAreaElement
    expect(desc).toBeTruthy()
    fireEvent.change(desc, { target: { value: 'first\nsecond' } })

    const lastArg = onChange.mock.calls[onChange.mock.calls.length - 1]![0]
    expect(lastArg.experience[0]!.bullets).toEqual(['first', 'second'])
  })
})

describe('ResumeForm — projects', () => {
  it('adds a new project entry on "Add Another Project"', async () => {
    const user = userEvent.setup()
    const { onChange, data } = setup()

    expect(data.projects).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: /add another project/i }))

    const lastArg = onChange.mock.calls[onChange.mock.calls.length - 1]![0]
    expect(lastArg.projects).toHaveLength(2)
    expect(lastArg.projects[1]).toEqual({ name: '', dates: '', description: '' })
  })

  it('removes a project entry but always preserves at least one empty entry', async () => {
    const user = userEvent.setup()
    const { onChange } = setup({
      projects: [{ name: 'X', dates: '', description: '' }],
    })

    const removeButton = screen
      .getAllByRole('button')
      .find((b) => b.getAttribute('data-entry-remove') === 'project')!
    await user.click(removeButton)

    const lastArg = onChange.mock.calls[onChange.mock.calls.length - 1]![0]
    expect(lastArg.projects).toHaveLength(1)
    expect(lastArg.projects[0]!.name).toBe('')
  })
})

describe('ResumeForm — submit', () => {
  it('does not navigate or reload on form submit (preventDefault is wired)', () => {
    const { container } = setup()
    const form = container.querySelector('#resumeForm') as HTMLFormElement
    expect(form).toBeTruthy()

    // Simulate the submit event; if preventDefault wasn't called, defaultPrevented stays false
    const event = new Event('submit', { bubbles: true, cancelable: true })
    form.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  })
})
