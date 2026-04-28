import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import InternshipCard, {
  matchBadgeClass,
  matchBadgeLabel,
} from '@/components/explore/InternshipCard'
import type { Internship } from '@/lib/internships'

function makeInternship(overrides: Partial<Internship> = {}): Internship {
  return {
    id: 'sw-001',
    companyName: 'NovaSoft',
    roleTitle: 'Software Engineering Intern',
    location: 'Remote',
    category: 'software',
    requiredSkills: ['Python', 'JavaScript'],
    majorMatch: ['Computer Science'],
    description: 'Build features for our SaaS analytics platform.',
    isExclusive: false,
    posted: '2026-04-14',
    tags: ['python'],
    ...overrides,
  }
}

describe('InternshipCard', () => {
  it('renders company name, role title, location, description, and required skills', () => {
    const internship = makeInternship()
    render(
      <InternshipCard
        internship={internship}
        matchPct={null}
        studentSkills={[]}
        animationDelay={0}
        onSelect={() => {}}
      />,
    )

    expect(screen.getByText('NovaSoft')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /software engineering intern/i })).toBeInTheDocument()
    expect(screen.getByText('Remote')).toBeInTheDocument()
    expect(screen.getByText(/build features for our saas/i)).toBeInTheDocument()
    expect(screen.getByText('Python')).toBeInTheDocument()
    expect(screen.getByText('JavaScript')).toBeInTheDocument()
  })

  it('shows the Exclusive badge only when isExclusive is true', () => {
    const { rerender } = render(
      <InternshipCard
        internship={makeInternship({ isExclusive: false })}
        matchPct={null}
        studentSkills={[]}
        animationDelay={0}
        onSelect={() => {}}
      />,
    )
    expect(screen.queryByText(/exclusive/i)).not.toBeInTheDocument()

    rerender(
      <InternshipCard
        internship={makeInternship({ isExclusive: true })}
        matchPct={null}
        studentSkills={[]}
        animationDelay={0}
        onSelect={() => {}}
      />,
    )
    expect(screen.getByText(/exclusive/i)).toBeInTheDocument()
  })

  it('renders the match badge label and class based on matchPct', () => {
    render(
      <InternshipCard
        internship={makeInternship()}
        matchPct={82}
        studentSkills={[]}
        animationDelay={0}
        onSelect={() => {}}
      />,
    )
    const badge = screen.getByText('82% Match')
    expect(badge).toBeInTheDocument()
    expect(badge.className).toContain('match-high')
  })

  it('shows "No Profile" label when matchPct is null', () => {
    render(
      <InternshipCard
        internship={makeInternship()}
        matchPct={null}
        studentSkills={[]}
        animationDelay={0}
        onSelect={() => {}}
      />,
    )
    expect(screen.getByText('No Profile')).toBeInTheDocument()
  })

  it('marks skill chips with `matched` when the student has them', () => {
    render(
      <InternshipCard
        internship={makeInternship({ requiredSkills: ['Python', 'Rust'] })}
        matchPct={null}
        studentSkills={['python']}
        animationDelay={0}
        onSelect={() => {}}
      />,
    )
    const python = screen.getByText('Python')
    const rust = screen.getByText('Rust')
    expect(python.className).toContain('matched')
    expect(rust.className).not.toContain('matched')
  })

  it('calls onSelect when the card or the View Details button is clicked', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const internship = makeInternship()

    render(
      <InternshipCard
        internship={internship}
        matchPct={null}
        studentSkills={[]}
        animationDelay={0}
        onSelect={onSelect}
      />,
    )

    await user.click(screen.getByRole('button', { name: /view details/i }))
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith(internship)

    // Card click also fires onSelect (event.stopPropagation on the button means
    // the button click only fires once, but the bare card click should fire too).
    await user.click(screen.getByText('NovaSoft'))
    expect(onSelect).toHaveBeenCalledTimes(2)
  })
})

describe('matchBadge helpers', () => {
  it('matchBadgeClass picks tier by threshold', () => {
    expect(matchBadgeClass(null)).toBe('match-none')
    expect(matchBadgeClass(90)).toBe('match-high')
    expect(matchBadgeClass(75)).toBe('match-high')
    expect(matchBadgeClass(60)).toBe('match-mid')
    expect(matchBadgeClass(40)).toBe('match-low-mid')
    expect(matchBadgeClass(10)).toBe('match-low')
  })

  it('matchBadgeLabel formats with percent or "No Profile"', () => {
    expect(matchBadgeLabel(null)).toBe('No Profile')
    expect(matchBadgeLabel(72)).toBe('72% Match')
  })
})
