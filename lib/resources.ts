export type ResourceCategory =
  | "general"
  | "software"
  | "construction"
  | "business"
  | "interviews";

export interface Resource {
  title: string;
  category: ResourceCategory;
  description: string;
  link: string;
  icon: string;
}

export const RESOURCES: Resource[] = [
  {
    title: "Resume Keywords That Beat the ATS",
    category: "general",
    description:
      "Decode Applicant Tracking Systems and seed your resume with the right verbs, skills, and metrics.",
    link: "https://www.themuse.com/advice/how-to-read-job-descriptions",
    icon: "fa-file-lines",
  },
  {
    title: "LinkedIn Networking Playbook",
    category: "general",
    description:
      "Warm-intro scripts, headline formulas, and a 10-minute-a-day rhythm to grow your orbit.",
    link: "https://www.linkedin.com/pulse/ultimate-guide-networking-linkedin-students",
    icon: "fa-people-arrows",
  },
  {
    title: "Cold Email Templates That Get Replies",
    category: "general",
    description:
      "Six reusable outreach templates for recruiters, alumni, and hiring managers.",
    link: "https://www.hubspot.com/sales/cold-email-templates",
    icon: "fa-envelope-open-text",
  },
  {
    title: "Salary Negotiation for New Grads",
    category: "general",
    description:
      "Anchors, counter-offers, and when to walk — without burning the bridge.",
    link: "https://www.levels.fyi/blog/how-to-negotiate-salary.html",
    icon: "fa-handshake",
  },
  {
    title: "Algorithm Mastery — LeetCode Patterns",
    category: "software",
    description:
      "The 15 patterns (sliding window, two pointers, BFS…) that cover 90% of interview questions.",
    link: "https://leetcode.com/explore/",
    icon: "fa-code",
  },
  {
    title: "Git & GitHub for Real Projects",
    category: "software",
    description:
      "Branching strategy, PR etiquette, and how to recover from a bad rebase.",
    link: "https://learngitbranching.js.org/",
    icon: "fa-code-branch",
  },
  {
    title: "System Design 101",
    category: "software",
    description:
      "Load balancers, caching, sharding — enough to pass an entry-level design round.",
    link: "https://github.com/donnemartin/system-design-primer",
    icon: "fa-diagram-project",
  },
  {
    title: "Frontend Portfolio in a Weekend",
    category: "software",
    description:
      "Ship a one-page portfolio with HTML, CSS, and a sprinkle of JS — deploy free on GitHub Pages.",
    link: "https://pages.github.com/",
    icon: "fa-laptop-code",
  },
  {
    title: "Procore Basics (Free Certification)",
    category: "construction",
    description:
      "Procore's free online cert — learn the PM platform crews actually use on site.",
    link: "https://learn.procore.com/",
    icon: "fa-hard-hat",
  },
  {
    title: "Blueprint Reading Fundamentals",
    category: "construction",
    description:
      "Views, scales, symbols, and callouts — the language of every construction doc.",
    link: "https://www.constructconnect.com/blog/blueprint-reading-101",
    icon: "fa-drafting-compass",
  },
  {
    title: "OSHA 10 Certification",
    category: "construction",
    description:
      "A must-have safety cert for job sites. 10 hours, earned fully online.",
    link: "https://www.osha.com/courses/10-hour-construction.html",
    icon: "fa-helmet-safety",
  },
  {
    title: "Estimating & Takeoffs for Interns",
    category: "construction",
    description:
      "Read a set of plans and build a quantity takeoff your PM will actually trust.",
    link: "https://www.constructconnect.com/blog/construction-takeoff",
    icon: "fa-ruler-combined",
  },
  {
    title: "Business Case Frameworks (MECE, 4Ps, SWOT)",
    category: "business",
    description:
      "The classic consulting frameworks explained with mini-examples you can quote in a case.",
    link: "https://www.mbacrystalball.com/blog/strategy/mece-principle/",
    icon: "fa-chart-pie",
  },
  {
    title: "Excel for Financial Analysts",
    category: "business",
    description:
      "VLOOKUP → XLOOKUP, pivot tables, and the 12 shortcuts that make you 3× faster.",
    link: "https://corporatefinanceinstitute.com/resources/excel/",
    icon: "fa-table-cells",
  },
  {
    title: "Reading a 10-K Like an Analyst",
    category: "business",
    description:
      "Which sections matter, which are boilerplate — and how to spot a red flag in 20 minutes.",
    link: "https://www.investopedia.com/articles/basics/10/how-to-read-10-k.asp",
    icon: "fa-file-invoice-dollar",
  },
  {
    title: "Behavioral Interview Bank (STAR)",
    category: "interviews",
    description:
      "40 story prompts mapped to STAR — build your answer bank before you get asked.",
    link: "https://www.themuse.com/advice/star-interview-method",
    icon: "fa-comments",
  },
  {
    title: "Mock Interview Platforms",
    category: "interviews",
    description:
      "Pramp, Interviewing.io, and Big Interview — free reps with real feedback.",
    link: "https://www.pramp.com/",
    icon: "fa-video",
  },
  {
    title: "The 30-Second Elevator Pitch",
    category: "interviews",
    description:
      "A fill-in-the-blank formula for career fairs, coffee chats, and surprise recruiter calls.",
    link: "https://www.indeed.com/career-advice/interviewing/how-to-give-an-elevator-pitch",
    icon: "fa-bullhorn",
  },
];

interface MajorRule {
  match: RegExp;
  cat: ResourceCategory;
}

const MAJOR_TO_CAT: MajorRule[] = [
  { match: /construct|civil|building|architecture/i, cat: "construction" },
  { match: /software|computer|cs\b|data|cyber|information tech|\bit\b|ml|ai\b/i, cat: "software" },
  { match: /business|finance|account|market|econ|management|mba/i, cat: "business" },
  { match: /interview/i, cat: "interviews" },
];

export function detectUserCategory(
  major: string | null | undefined,
): ResourceCategory | null {
  if (!major) return null;
  const hit = MAJOR_TO_CAT.find((m) => m.match.test(major));
  return hit ? hit.cat : null;
}
