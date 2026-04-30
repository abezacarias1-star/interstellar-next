// Client-safe module: types, defaults, and pure helpers. Supabase-backed
// reads/writes live in `lib/profile.server.ts` so this file can be imported
// from "use client" components without dragging in `next/headers`.

export interface Skill {
  name: string;
  level: number;
}

export interface Project {
  id: string;
  title: string;
  tags: string[];
  description: string;
  url: string;
  date: string;
  imageSrc: string | null;
  iconClass: string;
  gradientFrom: string;
  gradientTo: string;
}

export interface Profile {
  name: string;
  tagline: string;
  university: string;
  statusText: string;
  gpa: string;
  major: string;
  yearsExp: string;
  certs: string;
  bio: string;
  avatarSrc: string | null;
  bannerSrc: string | null;
  technicalSkills: Skill[];
  softSkills: Skill[];
  projects: Project[];
}

// DB-backed slice of Profile — every field is now persisted. Sprint 3.4.5
// added the `projects jsonb` column so portfolio projects round-trip through
// Supabase like skills do. The alias is kept for API clarity (callers that
// receive DB rows ask for `ProfileDb`, callers that want a runtime profile
// ask for `Profile`).
export type ProfileDb = Profile;

/** Build an empty portfolio Project with a fresh id. Used when the user
 *  clicks "Add Project" so the new entry is type-stable from creation. */
export function emptyPortfolioProject(): Project {
  return {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `proj_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    title: "",
    tags: [],
    description: "",
    url: "",
    date: "",
    imageSrc: null,
    iconClass: "fas fa-project-diagram",
    gradientFrom: "#0d2137",
    gradientTo: "#01404d",
  };
}

export const DEFAULT_PROJECTS: Project[] = [
  {
    id: "default_1",
    title: "Community Civic Center — Capstone Design",
    tags: ["Revit", "AutoCAD", "Capstone"],
    description:
      "Full structural and MEP design coordination for a 12,000 sq ft community center. Led weekly BIM clash-detection reviews and produced all construction document sets in Revit.",
    url: "",
    date: "Spring 2026",
    imageSrc: null,
    iconClass: "fas fa-building",
    gradientFrom: "#0d2137",
    gradientTo: "#01404d",
  },
  {
    id: "default_2",
    title: "Site Safety Inspection & Compliance Report",
    tags: ["Bluebeam", "Microsoft Project", "OSHA"],
    description:
      "Conducted a simulated OSHA compliance walkthrough of an active jobsite. Identified 14 hazard points, produced a full written report, and developed corrective action timelines.",
    url: "",
    date: "Fall 2025",
    imageSrc: null,
    iconClass: "fas fa-clipboard-list",
    gradientFrom: "#1a1a05",
    gradientTo: "#2a3a00",
  },
  {
    id: "default_3",
    title: "Residential Framing Cost Estimator",
    tags: ["Excel", "Estimation", "Cost Control"],
    description:
      "Built a detailed lumber and framing cost estimator for a 2,400 sq ft residential build. Compared three supplier bids and identified an 11% cost reduction through phased material ordering.",
    url: "",
    date: "Spring 2025",
    imageSrc: null,
    iconClass: "fas fa-calculator",
    gradientFrom: "#0a0020",
    gradientTo: "#150040",
  },
];

export const DEFAULT_PROFILE: Profile = {
  name: "Alex Reyes",
  tagline:
    "Construction Management Student · OSHA 10 Certified · Aspiring Project Manager",
  university:
    "Colorado State University Pueblo — B.S. Construction Management · Expected May 2027",
  statusText: "Interning at Bryan Construction — Summer 2026",
  gpa: "3.7",
  major: "Construction Mgmt",
  yearsExp: "2 yrs",
  certs: "OSHA 10",
  bio: "I'm a junior Construction Management student at CSU Pueblo with a passion for sustainable building practices and project coordination. I've worked on residential builds through summer internships and have led student-team design projects involving real structural drawings. I thrive in fast-paced environments and love turning complex blueprints into organized, on-schedule builds.",
  avatarSrc: null,
  bannerSrc: null,
  technicalSkills: [
    { name: "Revit", level: 5 },
    { name: "AutoCAD", level: 4 },
    { name: "Bluebeam", level: 4 },
    { name: "Procore", level: 3 },
    { name: "Microsoft Project", level: 3 },
    { name: "Primavera P6", level: 2 },
    { name: "Excel / Cost Models", level: 4 },
  ],
  softSkills: [
    { name: "Leadership", level: 5 },
    { name: "Communication", level: 5 },
    { name: "Problem Solving", level: 4 },
    { name: "Teamwork", level: 5 },
    { name: "Time Management", level: 4 },
    { name: "Critical Thinking", level: 3 },
  ],
  projects: DEFAULT_PROJECTS,
};

export interface StrengthStep {
  id: string;
  label: string;
  done: boolean;
}

export function evaluateStrength(profile: Profile): {
  steps: StrengthStep[];
  pct: number;
} {
  const steps: StrengthStep[] = [
    {
      id: "name",
      label: "Add your name",
      done:
        profile.name !== DEFAULT_PROFILE.name && profile.name.trim().length > 2,
    },
    {
      id: "bio",
      label: "Write your bio",
      done: profile.bio !== DEFAULT_PROFILE.bio && profile.bio.trim().length > 60,
    },
    {
      id: "status",
      label: "Set your status",
      done: profile.statusText !== DEFAULT_PROFILE.statusText,
    },
    {
      id: "skills",
      label: "Add 4+ technical skills",
      done: (profile.technicalSkills?.length ?? 0) >= 4,
    },
    {
      id: "certs",
      label: "List a certification",
      done:
        profile.certs !== DEFAULT_PROFILE.certs && profile.certs.trim().length > 2,
    },
    {
      id: "tagline",
      label: "Add a tagline",
      done:
        profile.tagline !== DEFAULT_PROFILE.tagline &&
        profile.tagline.trim().length > 10,
    },
  ];

  const completed = steps.filter((s) => s.done).length;
  const pct = Math.round((completed / steps.length) * 100);
  return { steps, pct };
}
