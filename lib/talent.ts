// Employer Talent Radar — candidate model + Phase 2/3 mock data.
// Deep-dive sections reuse the student profile's DDSection shape so the
// employer CandidateModal renders with the same dd-* glass components as the
// student StatDetailModal. Real candidate data replaces MOCK_TALENT when the
// discovery API lands.

import type { DDSection } from "@/lib/profile-deepdive";

export interface TalentDeepDive {
  /** Modal header icon, e.g. "fas fa-hard-hat". */
  icon: string;
  /** Line under the candidate's name, e.g. "Major — University". */
  subtitle: string;
  /** Accent driving the modal's --dd-accent (title/icon/glow color). */
  accent: string;
  sections: DDSection[];
}

export interface TalentProfile {
  id: string;
  name: string;
  university: string;
  major: string;
  /** 4.0-scale cumulative GPA, pre-formatted (e.g. "3.93"). */
  gpa: string;
  /** 3–4 headline skills shown as pills on the card. */
  skills: string[];
  /** e.g. "Class of 2026" */
  classYear: string;
  deepDive: TalentDeepDive;
}

// Baseline card first (per design spec), then varied realistic profiles —
// mixed fields, GPA tiers, and 3-vs-4-skill clusters to exercise the layout.
// Accent colors follow the resource-nebula category palette.
export const MOCK_TALENT: TalentProfile[] = [
  {
    id: "t-001",
    name: "Jordan Reyes",
    university: "Colorado State University Pueblo",
    major: "Construction Management",
    gpa: "3.93",
    skills: ["Estimating", "Procore", "BIM/Revit"],
    classYear: "Class of 2026",
    deepDive: {
      icon: "fas fa-hard-hat",
      subtitle: "Construction Management — Colorado State University Pueblo",
      accent: "#ff8c42",
      sections: [
        {
          heading: "Mission Profile",
          type: "text",
          body: "Estimating-focused CM student with two field seasons and a 3.9+ GPA. Comfortable owning takeoffs in Procore and coordinating models in Revit — looking for a preconstruction or project engineering internship.",
        },
        {
          heading: "Semester Breakdown",
          type: "gpa-table",
          rows: [
            { label: "Fall 2023", value: "3.82", note: "Dean’s List" },
            { label: "Spring 2024", value: "3.90", note: "Dean’s List" },
            { label: "Fall 2024", value: "3.95", note: "Dean’s List" },
            { label: "Spring 2025", value: "3.97", note: "Dean’s List" },
            { label: "Fall 2025", value: "3.94", note: "Dean’s List" },
            { label: "Spring 2026", value: "3.93", note: "In Progress" },
          ],
        },
        {
          heading: "Core Focus Areas",
          type: "tags",
          items: [
            "Estimating & Cost Control",
            "Procore",
            "BIM / Revit",
            "Blueprint Reading",
            "CPM Scheduling",
            "OSHA-30",
            "Construction Materials & Methods",
          ],
        },
        {
          heading: "Experience",
          type: "timeline",
          items: [
            {
              date: "Summer 2025",
              role: "Preconstruction Intern",
              org: "Summit Ridge Builders",
              icon: "fas fa-helmet-safety",
              color: "#ff8c42",
              desc: "Built quantity takeoffs for two commercial bids and maintained the sub-quote log in Procore; both bids shortlisted.",
            },
            {
              date: "2024 – Present",
              role: "Student Lead, Design-Build Club",
              org: "CSU Pueblo",
              icon: "fas fa-compass-drafting",
              color: "#8ae9ff",
              desc: "Coordinates the Revit model and cost plan for the club's annual ASC competition entry.",
            },
          ],
        },
        {
          heading: "Career Pathways",
          type: "icon-list",
          items: [
            { icon: "fas fa-calculator", label: "Estimator / Preconstruction" },
            { icon: "fas fa-clipboard-check", label: "Project Engineer" },
            { icon: "fas fa-helmet-safety", label: "Field Engineer" },
          ],
        },
      ],
    },
  },
  {
    id: "t-002",
    name: "Priya Sharma",
    university: "Georgia Institute of Technology",
    major: "Computer Science",
    gpa: "3.71",
    skills: ["TypeScript", "React", "Supabase", "CI/CD"],
    classYear: "Class of 2027",
    deepDive: {
      icon: "fas fa-code",
      subtitle: "Computer Science — Georgia Institute of Technology",
      accent: "#00cfff",
      sections: [
        {
          heading: "Mission Profile",
          type: "text",
          body: "Full-stack developer shipping production features in a campus startup. Strong TypeScript/React fundamentals with real CI/CD ownership — targeting product engineering internships.",
        },
        {
          heading: "Semester Breakdown",
          type: "gpa-table",
          rows: [
            { label: "Fall 2024", value: "3.55", note: "" },
            { label: "Spring 2025", value: "3.74", note: "Dean’s List" },
            { label: "Fall 2025", value: "3.82", note: "Dean’s List" },
            { label: "Spring 2026", value: "3.71", note: "In Progress" },
          ],
        },
        {
          heading: "Core Focus Areas",
          type: "tags",
          items: [
            "TypeScript",
            "React / Next.js",
            "Supabase / Postgres",
            "CI/CD Pipelines",
            "Testing & Tooling",
          ],
        },
        {
          heading: "Career Pathways",
          type: "icon-list",
          items: [
            { icon: "fas fa-laptop-code", label: "Product Engineer" },
            { icon: "fas fa-database", label: "Backend / Platform" },
            { icon: "fas fa-rocket", label: "Startup Generalist" },
          ],
        },
      ],
    },
  },
  {
    id: "t-003",
    name: "Marcus Webb",
    university: "Purdue University",
    major: "Mechanical Engineering",
    gpa: "3.58",
    skills: ["SolidWorks", "FEA", "GD&T"],
    classYear: "Class of 2026",
    deepDive: {
      icon: "fas fa-gears",
      subtitle: "Mechanical Engineering — Purdue University",
      accent: "#8ae9ff",
      sections: [
        {
          heading: "Mission Profile",
          type: "text",
          body: "Design-for-manufacture focused ME with FSAE chassis experience. Runs FEA validation loops in ANSYS and documents to GD&T — aiming for mechanical design internships.",
        },
        {
          heading: "Semester Breakdown",
          type: "gpa-table",
          rows: [
            { label: "Fall 2023", value: "3.31", note: "" },
            { label: "Spring 2024", value: "3.48", note: "" },
            { label: "Fall 2024", value: "3.66", note: "Dean’s List" },
            { label: "Spring 2025", value: "3.72", note: "Dean’s List" },
            { label: "Fall 2025", value: "3.58", note: "In Progress" },
          ],
        },
        {
          heading: "Core Focus Areas",
          type: "tags",
          items: ["SolidWorks", "ANSYS FEA", "GD&T", "DFM", "Rapid Prototyping"],
        },
        {
          heading: "Career Pathways",
          type: "icon-list",
          items: [
            { icon: "fas fa-drafting-compass", label: "Mechanical Design" },
            { icon: "fas fa-industry", label: "Manufacturing Engineering" },
            { icon: "fas fa-car", label: "Automotive / Motorsport" },
          ],
        },
      ],
    },
  },
  {
    id: "t-004",
    name: "Sofia Hernandez",
    university: "University of Texas at Austin",
    major: "Business Analytics",
    gpa: "3.85",
    skills: ["SQL", "Tableau", "Forecasting", "A/B Testing"],
    classYear: "Class of 2027",
    deepDive: {
      icon: "fas fa-chart-line",
      subtitle: "Business Analytics — University of Texas at Austin",
      accent: "#c890ff",
      sections: [
        {
          heading: "Mission Profile",
          type: "text",
          body: "Analytics student who turns messy operational data into decisions — built the demand forecast a campus dining group still runs on. Looking for data or strategy internships.",
        },
        {
          heading: "Semester Breakdown",
          type: "gpa-table",
          rows: [
            { label: "Fall 2024", value: "3.78", note: "Dean’s List" },
            { label: "Spring 2025", value: "3.91", note: "Dean’s List" },
            { label: "Fall 2025", value: "3.88", note: "Dean’s List" },
            { label: "Spring 2026", value: "3.85", note: "In Progress" },
          ],
        },
        {
          heading: "Core Focus Areas",
          type: "tags",
          items: ["SQL", "Tableau", "Demand Forecasting", "A/B Testing", "Python (pandas)"],
        },
        {
          heading: "Career Pathways",
          type: "icon-list",
          items: [
            { icon: "fas fa-chart-pie", label: "Data Analyst" },
            { icon: "fas fa-bullseye", label: "Product / Growth Analytics" },
            { icon: "fas fa-briefcase", label: "Strategy & Ops" },
          ],
        },
      ],
    },
  },
  {
    id: "t-005",
    name: "Ethan Park",
    university: "Cal Poly San Luis Obispo",
    major: "Civil Engineering",
    gpa: "3.42",
    skills: ["AutoCAD", "Bluebeam", "Site Surveying"],
    classYear: "Class of 2026",
    deepDive: {
      icon: "fas fa-road",
      subtitle: "Civil Engineering — Cal Poly San Luis Obispo",
      accent: "#ffd966",
      sections: [
        {
          heading: "Mission Profile",
          type: "text",
          body: "Learn-by-doing civil student with a heavy-civil field season. Strong plan markup discipline in Bluebeam and total-station survey experience — targeting site or transportation roles.",
        },
        {
          heading: "Semester Breakdown",
          type: "gpa-table",
          rows: [
            { label: "Fall 2023", value: "3.18", note: "" },
            { label: "Spring 2024", value: "3.35", note: "" },
            { label: "Fall 2024", value: "3.51", note: "" },
            { label: "Spring 2025", value: "3.60", note: "Dean’s List" },
            { label: "Fall 2025", value: "3.42", note: "In Progress" },
          ],
        },
        {
          heading: "Core Focus Areas",
          type: "tags",
          items: ["AutoCAD Civil 3D", "Bluebeam Revu", "Site Surveying", "Soils & Materials"],
        },
        {
          heading: "Career Pathways",
          type: "icon-list",
          items: [
            { icon: "fas fa-road", label: "Transportation / Heavy Civil" },
            { icon: "fas fa-water", label: "Water Resources" },
            { icon: "fas fa-helmet-safety", label: "Field Engineer" },
          ],
        },
      ],
    },
  },
  {
    id: "t-006",
    name: "Amara Okafor",
    university: "University of Michigan",
    major: "UX Design",
    gpa: "3.79",
    skills: ["Figma", "User Research", "Prototyping"],
    classYear: "Class of 2028",
    deepDive: {
      icon: "fas fa-pen-ruler",
      subtitle: "UX Design — University of Michigan",
      accent: "#a78bfa",
      sections: [
        {
          heading: "Mission Profile",
          type: "text",
          body: "Research-first designer who prototypes fast and tests faster — ran moderated studies for two student-org product launches. Looking for product design internships.",
        },
        {
          heading: "Semester Breakdown",
          type: "gpa-table",
          rows: [
            { label: "Fall 2025", value: "3.83", note: "Dean’s List" },
            { label: "Spring 2026", value: "3.79", note: "In Progress" },
          ],
        },
        {
          heading: "Core Focus Areas",
          type: "tags",
          items: ["Figma", "User Research", "Prototyping", "Design Systems", "Accessibility"],
        },
        {
          heading: "Career Pathways",
          type: "icon-list",
          items: [
            { icon: "fas fa-object-group", label: "Product Design" },
            { icon: "fas fa-magnifying-glass-chart", label: "UX Research" },
            { icon: "fas fa-universal-access", label: "Accessibility Design" },
          ],
        },
      ],
    },
  },
];
