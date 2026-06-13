// Mock student roster for the Talent Radar (Level 5 — Seed Protocol).
// Shapes mirror public.profiles exactly:
//   * technical_skills MUST be [{ name, level }] objects — the radar's
//     parseSkills (lib/talent.server.ts) filters out bare strings, so a
//     string[] here would render cards with zero skill pills.
//   * gpa/grad_year/years_exp are text columns, pre-formatted.
//   * Two GPAs >= 3.8 exercise the card's highlight badge; the low-GPA and
//     sparse profiles (empty certs/bio) exercise graceful degradation in
//     CandidateModal (sections are omitted, not fabricated).
// Avatar initials are derived from `name` by TalentCard at render time.

export interface SeedStudent {
  /** Deterministic id (5eed… prefix) so re-runs and cleanup are easy. */
  id: string;
  email: string;
  name: string;
  university: string;
  major: string;
  gpa: string;
  gradYear: string;
  tagline: string;
  bio: string;
  certs: string;
  yearsExp: string;
  technicalSkills: Array<{ name: string; level: number }>;
}

export const SEED_STUDENTS: SeedStudent[] = [
  {
    id: "5eed0001-0000-4000-8000-000000000001",
    email: "jordan.reyes@seed.internstellar.dev",
    name: "Jordan Reyes",
    university: "Colorado State University Pueblo",
    major: "Construction Management",
    gpa: "3.93",
    gradYear: "2026",
    tagline: "Preconstruction-focused builder",
    bio: "Estimating-focused CM student with two field seasons and a 3.9+ GPA. Comfortable owning takeoffs in Procore and coordinating models in Revit — looking for a preconstruction or project engineering internship.",
    certs: "OSHA-30, Procore Certified",
    yearsExp: "2 yrs",
    technicalSkills: [
      { name: "Estimating", level: 5 },
      { name: "Procore", level: 5 },
      { name: "BIM/Revit", level: 4 },
      { name: "CPM Scheduling", level: 3 },
      { name: "Bluebeam", level: 3 },
    ],
  },
  {
    id: "5eed0002-0000-4000-8000-000000000002",
    email: "priya.sharma@seed.internstellar.dev",
    name: "Priya Sharma",
    university: "Georgia Institute of Technology",
    major: "Computer Science",
    gpa: "3.85",
    gradYear: "2027",
    tagline: "Full-stack product engineer in training",
    bio: "Full-stack developer shipping production features in a campus startup. Strong TypeScript/React fundamentals with real CI/CD ownership — targeting product engineering internships.",
    certs: "AWS Cloud Practitioner",
    yearsExp: "1.5 yrs",
    technicalSkills: [
      { name: "TypeScript", level: 5 },
      { name: "React / Next.js", level: 5 },
      { name: "Supabase / Postgres", level: 4 },
      { name: "CI/CD", level: 4 },
      { name: "Testing & Tooling", level: 3 },
    ],
  },
  {
    id: "5eed0003-0000-4000-8000-000000000003",
    email: "amara.okafor@seed.internstellar.dev",
    name: "Amara Okafor",
    university: "University of Michigan",
    major: "Graphic Design",
    gpa: "3.71",
    gradYear: "2028",
    tagline: "Research-first visual designer",
    bio: "Brand and product designer who prototypes fast and tests faster — ran moderated studies for two student-org product launches. Looking for design internships with real shipping cadence.",
    certs: "",
    yearsExp: "1 yr",
    technicalSkills: [
      { name: "Figma", level: 5 },
      { name: "Illustrator", level: 4 },
      { name: "Prototyping", level: 4 },
      { name: "Design Systems", level: 3 },
    ],
  },
  {
    id: "5eed0004-0000-4000-8000-000000000004",
    email: "sofia.hernandez@seed.internstellar.dev",
    name: "Sofia Hernandez",
    university: "University of Texas at Austin",
    major: "Business Administration",
    gpa: "3.58",
    gradYear: "2027",
    tagline: "Ops-minded analyst",
    bio: "Business admin student who turns messy operational data into decisions — built the demand forecast a campus dining group still runs on. Looking for strategy and operations internships.",
    certs: "Google Data Analytics Certificate",
    yearsExp: "1 yr",
    technicalSkills: [
      { name: "SQL", level: 4 },
      { name: "Tableau", level: 4 },
      { name: "Forecasting", level: 3 },
      { name: "A/B Testing", level: 3 },
    ],
  },
  {
    id: "5eed0005-0000-4000-8000-000000000005",
    email: "marcus.webb@seed.internstellar.dev",
    name: "Marcus Webb",
    university: "Purdue University",
    major: "Mechanical Engineering",
    gpa: "3.42",
    gradYear: "2026",
    tagline: "Design-for-manufacture ME",
    bio: "FSAE chassis experience with FEA validation loops in ANSYS, documented to GD&T. Aiming for mechanical design internships in automotive or aerospace.",
    certs: "SolidWorks CSWA",
    yearsExp: "2 yrs",
    technicalSkills: [
      { name: "SolidWorks", level: 5 },
      { name: "ANSYS FEA", level: 4 },
      { name: "GD&T", level: 4 },
      { name: "Rapid Prototyping", level: 3 },
    ],
  },
  {
    id: "5eed0006-0000-4000-8000-000000000006",
    email: "ethan.park@seed.internstellar.dev",
    name: "Ethan Park",
    university: "Cal Poly San Luis Obispo",
    major: "Civil Engineering",
    gpa: "3.19",
    gradYear: "2026",
    tagline: "Heavy-civil field season under the belt",
    bio: "Learn-by-doing civil student with strong plan markup discipline in Bluebeam and total-station survey experience — targeting site or transportation roles.",
    certs: "",
    yearsExp: "1 field season",
    technicalSkills: [
      { name: "AutoCAD Civil 3D", level: 4 },
      { name: "Bluebeam Revu", level: 4 },
      { name: "Site Surveying", level: 3 },
    ],
  },
  {
    id: "5eed0007-0000-4000-8000-000000000007",
    email: "naomi.fischer@seed.internstellar.dev",
    name: "Naomi Fischer",
    university: "University of Washington",
    major: "Computer Science",
    gpa: "2.97",
    gradYear: "2028",
    // Sparse on purpose: no bio (tagline becomes the modal's Mission
    // Profile), no certs, no experience — exercises section omission.
    tagline: "Systems-curious sophomore hunting a first internship",
    bio: "",
    certs: "",
    yearsExp: "",
    technicalSkills: [
      { name: "Python", level: 4 },
      { name: "C++", level: 3 },
      { name: "Linux", level: 3 },
    ],
  },
];
