import { describe, it, expect } from 'vitest'

import { rowToTalentProfile } from '@/lib/talent.server'
import { SEED_STUDENTS } from '@/supabase/seed/students.data'

// Drift guard: the seed exists to exercise TalentCard/CandidateModal, so
// every seeded row must survive the radar's real mapping pipeline. If
// rowToTalentProfile's expectations change (e.g. the technical_skills
// shape), this fails before anyone wonders why the radar looks empty.

function toRow(s: (typeof SEED_STUDENTS)[number]) {
  return {
    id: s.id,
    name: s.name,
    university: s.university,
    major: s.major,
    gpa: s.gpa,
    technical_skills: s.technicalSkills,
    grad_year: s.gradYear,
    bio: s.bio,
    tagline: s.tagline,
    certs: s.certs,
    years_exp: s.yearsExp,
  }
}

describe('SEED_STUDENTS', () => {
  it('provides 6-8 students with unique ids and seed-scoped emails', () => {
    expect(SEED_STUDENTS.length).toBeGreaterThanOrEqual(6)
    expect(SEED_STUDENTS.length).toBeLessThanOrEqual(8)
    expect(new Set(SEED_STUDENTS.map((s) => s.id)).size).toBe(
      SEED_STUDENTS.length,
    )
    for (const s of SEED_STUDENTS) {
      expect(s.email).toMatch(/@seed\.internstellar\.dev$/)
    }
  })

  it('every row maps cleanly through the radar pipeline (cards render)', () => {
    for (const s of SEED_STUDENTS) {
      const talent = rowToTalentProfile(toRow(s))
      expect(talent, s.name).not.toBeNull()
      // Skills shaped as {name, level} survive parseSkills into card pills.
      expect(talent!.skills.length, s.name).toBeGreaterThan(0)
      // Mission Profile renders from bio, falling back to tagline.
      expect(
        talent!.deepDive.sections.some((x) => x.heading === 'Mission Profile'),
        s.name,
      ).toBe(true)
    }
  })

  it('exercises the GPA highlight badge in both directions', () => {
    const gpas = SEED_STUDENTS.map((s) => Number.parseFloat(s.gpa))
    expect(gpas.filter((g) => g >= 3.8).length).toBeGreaterThanOrEqual(2)
    expect(gpas.filter((g) => g < 3.8).length).toBeGreaterThanOrEqual(2)
  })

  it('mixes majors across at least four fields', () => {
    expect(new Set(SEED_STUDENTS.map((s) => s.major)).size).toBeGreaterThanOrEqual(4)
  })
})
