// Client-safe module: types + verb dictionary + category detection + UI
// hints. The route handler imports from here too — none of this needs
// `next/headers` or DB access. Power verbs and category mapping are ported
// verbatim from the legacy InternStellar/resume.js STAR_POWER_VERBS dict.

export type VerbCategory =
  | "construction"
  | "engineering"
  | "business"
  | "nursing"
  | "education"
  | "tech"
  | "creative"
  | "general";

export const STAR_VERB_CATEGORIES: Record<VerbCategory, string[]> = {
  construction: [
    "Executed", "Coordinated", "Supervised", "Managed", "Inspected",
    "Estimated", "Scheduled", "Procured", "Implemented", "Directed",
    "Oversaw", "Resolved", "Delivered", "Facilitated", "Reduced",
  ],
  engineering: [
    "Engineered", "Designed", "Optimized", "Developed", "Tested",
    "Integrated", "Analyzed", "Implemented", "Modeled", "Automated",
    "Calibrated", "Resolved", "Deployed", "Validated", "Streamlined",
  ],
  business: [
    "Coordinated", "Facilitated", "Negotiated", "Analyzed", "Presented",
    "Launched", "Spearheaded", "Generated", "Cultivated", "Streamlined",
    "Strategized", "Implemented", "Managed", "Increased", "Drove",
  ],
  nursing: [
    "Assessed", "Advocated", "Administered", "Educated", "Collaborated",
    "Monitored", "Documented", "Coordinated", "Implemented", "Supported",
    "Managed", "Triaged", "Evaluated", "Communicated", "Prioritized",
  ],
  education: [
    "Developed", "Facilitated", "Mentored", "Assessed", "Implemented",
    "Designed", "Guided", "Supported", "Created", "Collaborated",
    "Coached", "Evaluated", "Organized", "Delivered", "Engaged",
  ],
  tech: [
    "Developed", "Architected", "Deployed", "Automated", "Optimized",
    "Refactored", "Integrated", "Built", "Engineered", "Debugged",
    "Implemented", "Scaled", "Designed", "Migrated", "Launched",
  ],
  creative: [
    "Designed", "Produced", "Directed", "Created", "Crafted",
    "Illustrated", "Developed", "Launched", "Managed", "Collaborated",
    "Executed", "Conceptualized", "Delivered", "Built", "Led",
  ],
  general: [
    "Led", "Managed", "Delivered", "Improved", "Organized",
    "Supported", "Collaborated", "Achieved", "Increased", "Developed",
    "Resolved", "Launched", "Streamlined", "Facilitated", "Contributed",
  ],
};

/**
 * Map a free-text role hint (concatenation of title + company, or project
 * name) to one of the eight verb categories. The matching order matters:
 * more specific terms (construction, nursing) are checked before broader
 * ones (business). Mirrors the legacy detectVerbCategory.
 */
export function detectVerbCategory(roleHint: string): VerbCategory {
  const r = (roleHint || "").toLowerCase();
  if (/construction|civil|build|architect/.test(r)) return "construction";
  if (/nurs|medic|health|clinical|patient/.test(r)) return "nursing";
  if (/teach|education|instructor|tutor|professor/.test(r)) return "education";
  if (/software|developer|cyber|\bml\b|\bai\b|computer|data|frontend|backend/.test(r))
    return "tech";
  if (/engineer|robotics|mechanical|electrical|aerospace/.test(r))
    return "engineering";
  if (/design|creative|artist|writ|video|brand|illustrator/.test(r))
    return "creative";
  if (/business|finance|sales|market|operations|account|consult/.test(r))
    return "business";
  return "general";
}

// Per-category hint text shown in the StarBubble. Keeps the prompt
// targeted to what the user actually accomplished in their domain.
export const CATEGORY_QUANTIFY_HINT: Record<VerbCategory, string> = {
  construction:
    "What's a measurable result? (e.g. \"reduced rework by 18%\", \"managed $2M scope\", \"shaved 3 weeks off schedule\")",
  engineering:
    "What's a measurable outcome? (e.g. \"cut latency 40%\", \"reduced load by 12 tons\", \"shipped 3 features\")",
  business:
    "What's a measurable impact? (e.g. \"increased pipeline 30%\", \"closed 5 enterprise accounts\", \"saved $40k\")",
  nursing:
    "What's a measurable patient/process outcome? (e.g. \"served 25 patients per shift\", \"cut wait times 22%\")",
  education:
    "What's a measurable student/program result? (e.g. \"raised pass rate 15%\", \"mentored 12 students\")",
  tech:
    "What's a measurable engineering result? (e.g. \"reduced bug count 60%\", \"40% faster build time\")",
  creative:
    "What's a measurable reach or output? (e.g. \"grew followers 3x\", \"shipped 8 campaigns\", \"40k impressions\")",
  general:
    "What's a number, percentage, or measurable result you'd like to highlight?",
};

// Server-side budgets — kept here so the client can preflight long
// inputs and the server can re-validate as defense in depth.
export const STAR_REWRITE_BUDGET = {
  originalBulletMax: 800,
  quantifiedDetailMax: 200,
  outputTokens: 150,
} as const;
