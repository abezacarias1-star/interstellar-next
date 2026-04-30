import { STAR_VERB_CATEGORIES, type VerbCategory } from "@/lib/stella-star";

// Base system prompt — ported verbatim from legacy STAR_SYSTEM. The verb
// list gets appended per-call so we only inject the category that's
// relevant to the user's role.

const STAR_BASE = [
  "You are Stella, an AI resume coach specializing in the STAR method (Situation, Task, Action, Result).",
  "The user has given you a rough resume bullet point and answered a follow-up quantification question.",
  "Rewrite the bullet into ONE polished, high-impact resume sentence using the STAR method.",
  "Rules:",
  "- Start with a strong ACTION VERB from the provided power verbs list when relevant.",
  "- Weave Situation/Task context naturally — do not literally label 'S:', 'T:', 'A:', 'R:'.",
  "- Include the quantified metric from the user's answer.",
  "- Keep it to 1-2 sentences max, professional, past tense for past roles.",
  "- Do NOT add commentary, explanations, or options — return ONLY the rewritten bullet sentence.",
  "- Do NOT include bullet symbols (•, -, *) in your response.",
];

export function buildStarSystemPrompt(category: VerbCategory): string {
  const verbs = STAR_VERB_CATEGORIES[category].join(", ");
  return [
    ...STAR_BASE,
    "",
    `Power verbs (use these when natural): ${verbs}`,
  ].join("\n");
}
