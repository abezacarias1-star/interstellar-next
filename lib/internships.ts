// Client-safe module: types, helpers, and the static seed array. The
// Supabase-backed `listInternships` query lives in `lib/internships.server.ts`
// so this file can be imported from "use client" components and the seed
// script without dragging in `next/headers`.

export type InternshipCategory =
  | "software"
  | "data"
  | "marketing"
  | "design"
  | "finance"
  | "cybersecurity"
  | "engineering"
  | "construction";

export interface Internship {
  id: string;
  companyName: string;
  roleTitle: string;
  location: string;
  category: InternshipCategory;
  requiredSkills: string[];
  majorMatch: string[];
  description: string;
  isExclusive: boolean;
  posted: string;
  tags: string[];
}

// Static seed used by B6's seed script. Also re-exported as `INTERNSHIPS`
// for legacy callers (Explore page) until they migrate to `listInternships`.
export const INTERNSHIP_SEED: Internship[] = [
  {
    id: "sw-001",
    companyName: "NovaSoft",
    roleTitle: "Software Engineering Intern",
    location: "Remote",
    category: "software",
    requiredSkills: ["Python", "JavaScript", "Git", "REST APIs"],
    majorMatch: ["Computer Science", "Software Engineering", "Information Technology", "Mathematics"],
    description:
      "Build features for our SaaS analytics platform. Work directly with senior engineers on production Python backends and React frontends. Expect code reviews, sprint planning, and real ship velocity.",
    isExclusive: true,
    posted: "2026-04-14",
    tags: ["software", "engineering", "developer", "python", "javascript", "react", "saas"],
  },
  {
    id: "sw-002",
    companyName: "Vertex Systems",
    roleTitle: "Full-Stack Developer Intern",
    location: "Hybrid – Austin, TX",
    category: "software",
    requiredSkills: ["React", "Node.js", "SQL", "Git"],
    majorMatch: ["Computer Science", "Software Engineering", "Web Development"],
    description:
      "Join a fast-growing B2B startup building enterprise logistics software. You'll own a feature end-to-end — from database schema to UI — and demo it to real customers.",
    isExclusive: false,
    posted: "2026-04-10",
    tags: ["software", "fullstack", "node", "react", "sql", "startup"],
  },
  {
    id: "sw-003",
    companyName: "Lunar Labs",
    roleTitle: "Mobile App Intern (iOS/Android)",
    location: "On-Site – San Francisco, CA",
    category: "software",
    requiredSkills: ["Swift", "Kotlin", "Xcode", "Git"],
    majorMatch: ["Computer Science", "Software Engineering"],
    description:
      "Our consumer app has 2M+ users. You'll work on the iOS and Android codebases, fix bugs, ship minor features, and participate in A/B experiments that affect real users.",
    isExclusive: true,
    posted: "2026-04-08",
    tags: ["software", "mobile", "ios", "android", "swift", "kotlin", "app"],
  },
  {
    id: "sw-004",
    companyName: "Cascade Cloud",
    roleTitle: "DevOps Intern",
    location: "Remote",
    category: "software",
    requiredSkills: ["Docker", "Linux", "AWS", "Python", "CI/CD"],
    majorMatch: ["Computer Science", "Information Technology", "Systems Engineering"],
    description:
      "Help maintain and scale our Kubernetes-based infrastructure serving 50k+ daily active users. You'll write Terraform, build monitoring dashboards, and reduce deployment friction.",
    isExclusive: false,
    posted: "2026-04-05",
    tags: ["software", "devops", "cloud", "docker", "aws", "kubernetes", "infrastructure"],
  },
  {
    id: "da-001",
    companyName: "PulseMetrics",
    roleTitle: "Data Analyst Intern",
    location: "Hybrid – Denver, CO",
    category: "data",
    requiredSkills: ["SQL", "Excel", "Python", "Tableau"],
    majorMatch: ["Data Science", "Statistics", "Business Analytics", "Mathematics", "Computer Science"],
    description:
      "Turn raw clickstream and revenue data into actionable insights for our growth team. You'll build dashboards in Tableau, write SQL queries, and present findings in weekly leadership reviews.",
    isExclusive: true,
    posted: "2026-04-13",
    tags: ["data", "analytics", "sql", "tableau", "python", "business intelligence", "dashboards"],
  },
  {
    id: "da-002",
    companyName: "Bright Harbor AI",
    roleTitle: "Machine Learning Intern",
    location: "Remote",
    category: "data",
    requiredSkills: ["Python", "PyTorch", "Scikit-Learn", "SQL", "Statistics"],
    majorMatch: ["Computer Science", "Data Science", "Mathematics", "Electrical Engineering"],
    description:
      "Train and evaluate NLP models for our document classification product. You'll run experiments, log results in MLflow, and collaborate with research engineers on improving F1 scores.",
    isExclusive: false,
    posted: "2026-04-07",
    tags: ["data", "machine learning", "ai", "nlp", "python", "pytorch", "scikit", "ml"],
  },
  {
    id: "da-003",
    companyName: "GridWave Energy",
    roleTitle: "Business Intelligence Intern",
    location: "Hybrid – Houston, TX",
    category: "data",
    requiredSkills: ["Power BI", "Excel", "SQL", "DAX"],
    majorMatch: ["Business Analytics", "Business Administration", "Data Science", "Finance"],
    description:
      "Support our BI team in building Power BI reports that track grid performance, maintenance costs, and regional energy demand. Strong Excel and SQL are essential.",
    isExclusive: false,
    posted: "2026-04-02",
    tags: ["data", "bi", "power bi", "sql", "excel", "energy", "reporting", "dax"],
  },
  {
    id: "mk-001",
    companyName: "Orbit Creative",
    roleTitle: "Digital Marketing Intern",
    location: "Remote",
    category: "marketing",
    requiredSkills: ["SEO", "Google Analytics", "Canva", "Social Media"],
    majorMatch: ["Marketing", "Communications", "Business Administration", "Journalism"],
    description:
      "Run organic social campaigns, write SEO blog posts, and analyze campaign performance. You'll own channels — we don't micromanage. Results matter.",
    isExclusive: true,
    posted: "2026-04-12",
    tags: ["marketing", "digital", "seo", "social media", "canva", "google analytics", "content"],
  },
  {
    id: "mk-002",
    companyName: "Solaris Brands",
    roleTitle: "Brand & Content Intern",
    location: "On-Site – Los Angeles, CA",
    category: "marketing",
    requiredSkills: ["Copywriting", "Adobe Creative Suite", "Social Media", "Brand Strategy"],
    majorMatch: ["Marketing", "Communications", "English", "Journalism", "Business"],
    description:
      "Write copy, produce short-form video content, and assist with product launches for a portfolio of lifestyle brands. You'll be in creative briefings and strategy sessions weekly.",
    isExclusive: false,
    posted: "2026-04-09",
    tags: ["marketing", "brand", "content", "copywriting", "adobe", "social media", "creative"],
  },
  {
    id: "mk-003",
    companyName: "Nexgen Recruiting",
    roleTitle: "Employer Marketing Intern",
    location: "Remote",
    category: "marketing",
    requiredSkills: ["Email Marketing", "HubSpot", "Copywriting", "A/B Testing"],
    majorMatch: ["Marketing", "Business Administration", "Communications", "Human Resources"],
    description:
      "Help us attract employer partners to InternStellar. You'll write email sequences, run A/B tests in HubSpot, and analyze what messaging converts best.",
    isExclusive: true,
    posted: "2026-04-16",
    tags: ["marketing", "email", "hubspot", "ab testing", "b2b", "recruiting", "employer"],
  },
  {
    id: "ds-001",
    companyName: "Stellarform",
    roleTitle: "UX/UI Design Intern",
    location: "Remote",
    category: "design",
    requiredSkills: ["Figma", "User Research", "Wireframing", "Prototyping"],
    majorMatch: ["UX Design", "Graphic Design", "Human-Computer Interaction", "Computer Science", "Psychology"],
    description:
      "Design user flows, run usability tests, and iterate on our core product interface in Figma. You'll present designs directly to the product team and ship revisions on a 2-week cycle.",
    isExclusive: true,
    posted: "2026-04-11",
    tags: ["design", "ux", "ui", "figma", "wireframing", "prototyping", "user research", "product"],
  },
  {
    id: "ds-002",
    companyName: "Aphelion Studio",
    roleTitle: "Visual Design Intern",
    location: "Hybrid – Seattle, WA",
    category: "design",
    requiredSkills: ["Adobe Illustrator", "Adobe Photoshop", "Figma", "Typography"],
    majorMatch: ["Graphic Design", "Visual Communication", "Fine Arts", "UX Design"],
    description:
      "Create marketing assets, brand guidelines, and visual systems for our growing tech client roster. Expect hands-on collaboration with creative directors from day one.",
    isExclusive: false,
    posted: "2026-04-04",
    tags: ["design", "graphic design", "illustrator", "photoshop", "figma", "typography", "visual", "branding"],
  },
  {
    id: "fi-001",
    companyName: "Meridian Capital",
    roleTitle: "Investment Banking Intern",
    location: "On-Site – New York, NY",
    category: "finance",
    requiredSkills: ["Excel", "Financial Modeling", "PowerPoint", "Valuation"],
    majorMatch: ["Finance", "Economics", "Business Administration", "Accounting", "Mathematics"],
    description:
      "Support M&A and capital markets deals through financial modeling, industry research, and pitch book preparation. Intense, fast-paced, and career-defining.",
    isExclusive: false,
    posted: "2026-04-03",
    tags: ["finance", "banking", "investment", "excel", "modeling", "valuation", "m&a", "nyc"],
  },
  {
    id: "fi-002",
    companyName: "Helix Financial",
    roleTitle: "Corporate Finance Intern",
    location: "Hybrid – Chicago, IL",
    category: "finance",
    requiredSkills: ["Excel", "Accounting", "Financial Reporting", "QuickBooks"],
    majorMatch: ["Finance", "Accounting", "Business Administration", "Economics"],
    description:
      "Assist with monthly close, budget variance analysis, and management reporting. You'll work alongside our FP&A team and gain exposure to executive-level financial reviews.",
    isExclusive: true,
    posted: "2026-04-15",
    tags: ["finance", "accounting", "corporate finance", "excel", "fpa", "reporting", "budget"],
  },
  {
    id: "fi-003",
    companyName: "Crescent Wealth",
    roleTitle: "Financial Planning Intern",
    location: "Remote",
    category: "finance",
    requiredSkills: ["Excel", "Client Communication", "Financial Planning", "Research"],
    majorMatch: ["Finance", "Economics", "Business Administration", "Psychology"],
    description:
      "Shadow financial advisors, prepare client portfolio reports, and research investment products. A great entry point into wealth management for detail-oriented students.",
    isExclusive: false,
    posted: "2026-03-28",
    tags: ["finance", "wealth", "planning", "advisor", "investments", "excel", "client services"],
  },
  {
    id: "cy-001",
    companyName: "ShieldNet",
    roleTitle: "Cybersecurity Analyst Intern",
    location: "Remote",
    category: "cybersecurity",
    requiredSkills: ["Network Security", "SIEM", "Python", "Risk Assessment"],
    majorMatch: ["Cybersecurity", "Information Technology", "Computer Science", "Information Systems"],
    description:
      "Monitor security alerts, investigate potential incidents, and assist with vulnerability scanning across our enterprise client environments. You'll use real SIEM tools on real threats.",
    isExclusive: true,
    posted: "2026-04-14",
    tags: ["cybersecurity", "security", "siem", "network", "risk", "python", "soc", "analyst"],
  },
  {
    id: "cy-002",
    companyName: "Ironclad Defense",
    roleTitle: "Penetration Testing Intern",
    location: "Hybrid – Washington, DC",
    category: "cybersecurity",
    requiredSkills: ["Kali Linux", "Metasploit", "OWASP", "Networking", "Python"],
    majorMatch: ["Cybersecurity", "Computer Science", "Information Technology"],
    description:
      "Perform authorized penetration tests on client web apps and networks. You'll document findings, assign CVSS scores, and present remediation guidance to stakeholder teams.",
    isExclusive: false,
    posted: "2026-04-06",
    tags: ["cybersecurity", "pentesting", "kali", "owasp", "metasploit", "security", "hacking", "ethical hacking"],
  },
  {
    id: "en-001",
    companyName: "Summit Build Group",
    roleTitle: "Construction Management Intern",
    location: "On-Site – Colorado Springs, CO",
    category: "construction",
    requiredSkills: ["Procore", "AutoCAD", "Microsoft Project", "OSHA", "Cost Estimation"],
    majorMatch: ["Construction Management", "Civil Engineering", "Architecture", "Mechanical Engineering"],
    description:
      "Work directly on active commercial construction sites. Responsibilities include daily site walks, RFI logging, subcontractor schedule coordination, and submittal tracking in Procore.",
    isExclusive: true,
    posted: "2026-04-16",
    tags: ["construction", "construction management", "procore", "autocad", "osha", "estimating", "scheduling", "site"],
  },
  {
    id: "en-002",
    companyName: "Arcline Engineering",
    roleTitle: "Structural Engineering Intern",
    location: "Hybrid – Denver, CO",
    category: "engineering",
    requiredSkills: ["AutoCAD", "Revit", "Structural Analysis", "BIM", "ASCE Standards"],
    majorMatch: ["Civil Engineering", "Structural Engineering", "Construction Management", "Architecture"],
    description:
      "Assist senior structural engineers in load calculations, Revit modeling, and coordination meetings for commercial and mixed-use projects. Real PE mentorship included.",
    isExclusive: false,
    posted: "2026-04-09",
    tags: ["engineering", "structural", "civil", "revit", "autocad", "bim", "construction", "design"],
  },
  {
    id: "en-003",
    companyName: "Pinnacle MEP",
    roleTitle: "Mechanical Engineering Intern",
    location: "Hybrid – Pueblo, CO",
    category: "engineering",
    requiredSkills: ["AutoCAD", "Revit MEP", "HVAC Design", "Microsoft Excel"],
    majorMatch: ["Mechanical Engineering", "Construction Management", "Civil Engineering"],
    description:
      "Support our HVAC and plumbing design engineers on commercial and institutional building projects. You'll produce design documents and coordinate with architects and structural engineers.",
    isExclusive: true,
    posted: "2026-04-15",
    tags: ["engineering", "mechanical", "hvac", "mep", "revit", "autocad", "construction", "design", "plumbing"],
  },
];

// Legacy alias — kept for any callers that still import `INTERNSHIPS`.
export const INTERNSHIPS: Internship[] = INTERNSHIP_SEED;

export function locationIcon(loc: string): string {
  if (!loc) return "fa-building";
  const l = loc.toLowerCase();
  if (l.startsWith("remote")) return "fa-wifi";
  if (l.startsWith("hybrid")) return "fa-code-branch";
  return "fa-building";
}

export function formatPosted(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}
