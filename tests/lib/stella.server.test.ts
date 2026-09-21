import { describe, it, expect, vi, beforeEach } from 'vitest'

import type {
  FullResume,
  ResumeData,
  ResumeDb,
  ResumeExperience,
  ResumeProject,
} from '@/lib/resume'

const getResume = vi.fn<(userId: string) => Promise<FullResume | null>>()
const updateResume = vi.fn<(userId: string, partial: Partial<ResumeDb>) => Promise<void>>()
const upsertExperience = vi.fn<(userId: string, items: ResumeExperience[]) => Promise<void>>()
const upsertProjects = vi.fn<(userId: string, items: ResumeProject[]) => Promise<void>>()

vi.mock('@/lib/resume.server', () => ({
  getResume: (userId: string) => getResume(userId),
  updateResume: (userId: string, partial: Partial<ResumeDb>) => updateResume(userId, partial),
  upsertExperience: (userId: string, items: ResumeExperience[]) =>
    upsertExperience(userId, items),
  upsertProjects: (userId: string, items: ResumeProject[]) => upsertProjects(userId, items),
}))

vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServerClient: vi.fn(),
}))

import { mergeStellaPartial } from '@/lib/stella'
import { mergeStellaResumeData } from '@/lib/stella.server'

const USER_ID = 'user-xyz'

const EXISTING: FullResume = {
  fullName: 'Jane Doe',
  email: 'jane@example.com',
  phone: '',
  location: '',
  linkedin: '',
  summary: '',
  school: 'CSU',
  degree: '',
  gradDate: '',
  gpa: '',
  coursework: '',
  highSchool: '',
  hsGradYear: '',
  certifications: '',
  skills: ['React'],
  experience: [
    { title: 'Intern', company: 'Acme', location: '', dates: '', bullets: ['old'] },
  ],
  projects: [{ name: 'Site', dates: '', description: 'old' }],
}

beforeEach(() => {
  getResume.mockReset().mockResolvedValue(structuredClone(EXISTING))
  updateResume.mockReset().mockResolvedValue()
  upsertExperience.mockReset().mockResolvedValue()
  upsertProjects.mockReset().mockResolvedValue()
})

/** Replays the writes mergeStellaResumeData issued onto `base`. */
function applyWrites(base: FullResume): ResumeData {
  let out: ResumeData = structuredClone(base)
  for (const [, partial] of updateResume.mock.calls) out = { ...out, ...partial }
  for (const [, items] of upsertExperience.mock.calls) out = { ...out, experience: items }
  for (const [, items] of upsertProjects.mock.calls) out = { ...out, projects: items }
  return out
}

describe('mergeStellaResumeData', () => {
  it('writes scalars without reading the existing resume', async () => {
    const result = await mergeStellaResumeData(USER_ID, { location: 'Denver, CO' })

    expect(result).toEqual({ touched: true })
    expect(updateResume).toHaveBeenCalledWith(USER_ID, { location: 'Denver, CO' })
    expect(getResume).not.toHaveBeenCalled()
    expect(upsertExperience).not.toHaveBeenCalled()
    expect(upsertProjects).not.toHaveBeenCalled()
  })

  it('skips writes when skills are already present', async () => {
    const result = await mergeStellaResumeData(USER_ID, { skills: ['react'] })

    expect(result).toEqual({ touched: false })
    expect(updateResume).not.toHaveBeenCalled()
  })

  it('leaves experience and projects alone when the partial has none', async () => {
    await mergeStellaResumeData(USER_ID, { skills: ['SQL'] })

    expect(updateResume).toHaveBeenCalledWith(USER_ID, { skills: ['React', 'SQL'] })
    expect(upsertExperience).not.toHaveBeenCalled()
    expect(upsertProjects).not.toHaveBeenCalled()
  })

  it('produces the same resume the client computes with mergeStellaPartial', async () => {
    const partial: Partial<ResumeData> = {
      fullName: 'Jane Q. Doe',
      phone: '555-0100',
      skills: ['react', 'SQL'],
      experience: [
        { title: 'intern', company: 'ACME', location: 'Remote', dates: '2025', bullets: ['new'] },
        { title: 'Tutor', company: 'CSU', location: '', dates: '', bullets: [] },
      ],
      projects: [{ name: 'Bot', dates: '', description: 'A bot' }],
    }

    await mergeStellaResumeData(USER_ID, partial)

    expect(applyWrites(EXISTING)).toEqual(
      mergeStellaPartial(structuredClone(EXISTING), partial),
    )
  })
})
