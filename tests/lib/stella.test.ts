import { describe, it, expect } from 'vitest'

import { emptyResumeData, type ResumeData } from '@/lib/resume'
import {
  hasDataBlock,
  mergeStellaPartial,
  parseDataBlock,
  pickStellaScalars,
} from '@/lib/stella'

function resume(overrides: Partial<ResumeData> = {}): ResumeData {
  return { ...emptyResumeData(), experience: [], projects: [], ...overrides }
}

describe('hasDataBlock', () => {
  it('is false until the block closes', () => {
    expect(hasDataBlock('Nice to meet you!')).toBe(false)
    expect(hasDataBlock('Nice to meet you! <data>{"fullName":"Ja')).toBe(false)
    expect(hasDataBlock('Nice to meet you! <data>{"fullName":"Jane"}</data>')).toBe(true)
  })

  it('ignores a stray closing tag with no opening tag before it', () => {
    expect(hasDataBlock('</data> hello')).toBe(false)
  })
})

describe('parseDataBlock', () => {
  it('returns null when there is no block or the JSON is invalid', () => {
    expect(parseDataBlock('no block here')).toBeNull()
    expect(parseDataBlock('<data>{"fullName":}</data>')).toBeNull()
    expect(parseDataBlock('<data>["a"]</data>')).toBeNull()
  })

  it('returns an empty partial for <data>{}</data>', () => {
    expect(parseDataBlock('What is your name? <data>{}</data>')).toEqual({})
  })

  it('keeps non-empty trimmed scalars and drops empty ones', () => {
    const out = parseDataBlock(
      'Great! <data>{"fullName":"  Jane Doe ","email":"","location":"Denver, CO","gpa":3.9}</data>',
    )
    expect(out).toEqual({ fullName: 'Jane Doe', location: 'Denver, CO' })
  })

  it('coerces skills, experience and projects, dropping unusable entries', () => {
    const out = parseDataBlock(
      `<data>${JSON.stringify({
        skills: ['React', ' ', 42, ' SQL '],
        experience: [
          { title: 'Intern', company: 'Acme', bullets: ['Built X', '', 7] },
          { title: '', company: '' },
          'nope',
        ],
        projects: [{ name: 'Site', description: 'Portfolio' }, { name: '' }],
      })}</data>`,
    )
    expect(out).toEqual({
      skills: ['React', 'SQL'],
      experience: [
        { title: 'Intern', company: 'Acme', location: '', dates: '', bullets: ['Built X'] },
      ],
      projects: [{ name: 'Site', dates: '', description: 'Portfolio' }],
    })
  })

  it('reads only the first block, like the route does', () => {
    const out = parseDataBlock(
      '<data>{"fullName":"First"}</data> and <data>{"fullName":"Second"}</data>',
    )
    expect(out).toEqual({ fullName: 'First' })
  })
})

describe('pickStellaScalars', () => {
  it('ignores arrays and blank strings', () => {
    expect(
      pickStellaScalars({ fullName: ' Jane ', phone: '  ', skills: ['React'] }),
    ).toEqual({ fullName: 'Jane' })
  })
})

describe('mergeStellaPartial', () => {
  it('returns the same object when the partial changes nothing', () => {
    const base = resume({ skills: ['React'] })
    expect(mergeStellaPartial(base, {})).toBe(base)
    expect(mergeStellaPartial(base, { skills: ['react'] })).toBe(base)
  })

  it('overwrites scalars with non-empty values and never blanks them', () => {
    const base = resume({ fullName: 'Old Name', email: 'jane@example.com' })
    const next = mergeStellaPartial(base, { fullName: 'Jane Doe', email: '' })
    expect(next.fullName).toBe('Jane Doe')
    expect(next.email).toBe('jane@example.com')
  })

  it('unions skills case-insensitively, keeping existing order first', () => {
    const next = mergeStellaPartial(resume({ skills: ['React', 'SQL'] }), {
      skills: ['sql', 'Python'],
    })
    expect(next.skills).toEqual(['React', 'SQL', 'Python'])
  })

  it('replaces experience with a matching title|company and appends the rest', () => {
    const base = resume({
      experience: [
        { title: 'Intern', company: 'Acme', location: '', dates: '', bullets: ['old'] },
        { title: 'Tutor', company: 'CSU', location: '', dates: '', bullets: [] },
      ],
    })
    const next = mergeStellaPartial(base, {
      experience: [
        { title: 'intern', company: 'ACME', location: 'Remote', dates: '2025', bullets: ['new'] },
        { title: 'Barista', company: 'Cafe', location: '', dates: '', bullets: [] },
      ],
    })
    expect(next.experience.map((e) => e.title)).toEqual(['intern', 'Tutor', 'Barista'])
    expect(next.experience[0]!.bullets).toEqual(['new'])
  })

  it('replaces projects by name and appends new ones', () => {
    const base = resume({
      projects: [{ name: 'Site', dates: '', description: 'old' }],
    })
    const next = mergeStellaPartial(base, {
      projects: [
        { name: 'site', dates: '2024', description: 'new' },
        { name: 'Bot', dates: '', description: 'A bot' },
      ],
    })
    expect(next.projects).toEqual([
      { name: 'site', dates: '2024', description: 'new' },
      { name: 'Bot', dates: '', description: 'A bot' },
    ])
  })

  it('does not mutate the base resume', () => {
    const base = resume({ skills: ['React'], experience: [] })
    const snapshot = structuredClone(base)
    mergeStellaPartial(base, {
      fullName: 'Jane',
      skills: ['SQL'],
      experience: [{ title: 'Intern', company: 'Acme', location: '', dates: '', bullets: [] }],
    })
    expect(base).toEqual(snapshot)
  })
})
