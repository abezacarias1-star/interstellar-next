// Pure logic for the Mission Control roadmap. Client-safe — imports only
// types and pure functions, no `next/headers` or DB clients. Server pages
// call `evaluateRoadmap` to resolve the user's milestones; the client
// component just renders the result.
//
// Mirrors the legacy `ROADMAPS` dict from the InternStellar prototype's
// resources.js, with `check` predicates re-typed against the current
// `ProfileDb` / `FullResume` shapes (camelCase, narrowed types).

import type { ProfileDb } from "./profile";
import type { FullResume } from "./resume";
import type { RoadmapState } from "./roadmap";

export type PathId = "construction" | "technology" | "general";

export interface MilestoneDefinition {
  id: string;
  title: string;
  icon: string;
  directive: string;
  check: (profile: ProfileDb | null, resume: FullResume | null) => boolean;
}

export interface RoadmapDefinition {
  label: string;
  milestones: MilestoneDefinition[];
}

export interface ResolvedMilestone {
  id: string;
  title: string;
  icon: string;
  directive: string;
  auto: boolean;
  manualDone: boolean;
  completed: boolean;
}

export interface ResolvedRoadmap {
  pathId: PathId;
  pathLabel: string;
  milestones: ResolvedMilestone[];
}

// ── Profile / resume scanning helpers ─────────────────────────────────────

function lc(value: string | null | undefined): string {
  return (value ?? "").toLowerCase();
}

export function hasSkill(
  profile: ProfileDb | null,
  resume: FullResume | null,
  needle: string,
): boolean {
  const n = needle.toLowerCase();
  const tech = (profile?.technicalSkills ?? []).some((s) =>
    lc(s?.name).includes(n),
  );
  const resumeSkills = (resume?.skills ?? []).some((s) => lc(s).includes(n));
  const bullets = (resume?.experience ?? []).some((exp) =>
    (exp?.bullets ?? []).some((b) => lc(b).includes(n)),
  );
  return tech || resumeSkills || bullets;
}

export function hasCert(
  profile: ProfileDb | null,
  resume: FullResume | null,
  needle: string,
): boolean {
  const n = needle.toLowerCase();
  return (
    lc(profile?.certs).includes(n) || lc(resume?.certifications).includes(n)
  );
}

// ── Path detection ────────────────────────────────────────────────────────

export function detectPath(major: string | null | undefined): PathId {
  const m = (major ?? "").toLowerCase();
  if (!m) return "general";
  if (/construct|civil|build|architecture/.test(m)) return "construction";
  if (/software|computer|cs\b|data|cyber|\bit\b|ml|ai\b/.test(m)) return "technology";
  return "general";
}

// ── Roadmap definitions ───────────────────────────────────────────────────

const PROFILE_SETUP: MilestoneDefinition = {
  id: "profileSetup",
  title: "Profile Setup",
  icon: "fa-id-card",
  directive:
    "Fill in your phone and bio on the Profile page to launch your mission.",
  check: (p, r) => Boolean((r?.phone ?? "").trim() && (p?.bio ?? "").trim()),
};

const FIRST_OFFER: MilestoneDefinition = {
  id: "firstOffer",
  title: "First Offer",
  icon: "fa-rocket",
  directive: "Mark this complete when you land your first signed offer letter.",
  check: () => false,
};

export const ROADMAPS: Record<PathId, RoadmapDefinition> = {
  construction: {
    label: "Construction Path",
    milestones: [
      PROFILE_SETUP,
      {
        id: "osha10",
        title: "OSHA 10 Cert",
        icon: "fa-helmet-safety",
        directive:
          "Earn OSHA 10 (free online) and add it to your Profile → Certifications.",
        check: (p, r) => hasCert(p, r, "osha"),
      },
      {
        id: "procoreSkill",
        title: "Procore Verified",
        icon: "fa-hard-hat",
        directive:
          "Complete Procore Certification and add it to your technical skills.",
        check: (p, r) => hasSkill(p, r, "procore"),
      },
      {
        id: "peInternship",
        title: "PE Internship",
        icon: "fa-drafting-compass",
        directive:
          "Apply to a Project Engineer internship via Explore or OrbitUnity.",
        check: () => false,
      },
      FIRST_OFFER,
    ],
  },

  technology: {
    label: "Technology Path",
    milestones: [
      PROFILE_SETUP,
      {
        id: "pythonSkill",
        title: "Python / JS",
        icon: "fa-code",
        directive:
          "Add Python or JavaScript to your technical skills in Profile.",
        check: (p, r) =>
          hasSkill(p, r, "python") || hasSkill(p, r, "javascript"),
      },
      {
        id: "githubProject",
        title: "GitHub Project",
        icon: "fa-code-branch",
        directive:
          "Ship a personal project to GitHub and link it from your Resume.",
        check: (p, r) =>
          hasSkill(p, r, "github") || hasSkill(p, r, "git"),
      },
      {
        id: "swInternship",
        title: "SWE Internship",
        icon: "fa-laptop-code",
        directive:
          "Apply to a Software Engineering internship via Explore or OrbitUnity.",
        check: () => false,
      },
      FIRST_OFFER,
    ],
  },

  general: {
    label: "General Path",
    milestones: [
      PROFILE_SETUP,
      {
        id: "resumeReady",
        title: "Resume Ready",
        icon: "fa-file-lines",
        directive:
          "Open Resume Builder and finish your summary plus one experience bullet.",
        check: (_p, r) =>
          Boolean(
            (r?.summary ?? "").trim() &&
              (r?.experience ?? []).some((e) => (e?.title ?? "").trim()),
          ),
      },
      {
        id: "skillVerified",
        title: "Skill Verified",
        icon: "fa-certificate",
        directive: "Add at least three technical skills to your Profile.",
        check: (p) => (p?.technicalSkills?.length ?? 0) >= 3,
      },
      {
        id: "firstApplication",
        title: "First Application",
        icon: "fa-paper-plane",
        directive: "Apply to your first internship from the Explore page.",
        check: () => false,
      },
      {
        id: "firstOfferGeneral",
        title: "First Offer",
        icon: "fa-rocket",
        directive: "Mark this complete when you accept your first offer.",
        check: () => false,
      },
    ],
  },
};

// ── Resolution ────────────────────────────────────────────────────────────

export function evaluateRoadmap(
  profile: ProfileDb | null,
  resume: FullResume | null,
  manualState: RoadmapState,
): ResolvedRoadmap {
  const pathId = detectPath(profile?.major ?? null);
  const def = ROADMAPS[pathId];
  const manual = new Set(manualState[pathId] ?? []);

  const milestones: ResolvedMilestone[] = def.milestones.map((m) => {
    const auto = Boolean(m.check(profile, resume));
    const manualDone = manual.has(m.id);
    return {
      id: m.id,
      title: m.title,
      icon: m.icon,
      directive: m.directive,
      auto,
      manualDone,
      completed: auto || manualDone,
    };
  });

  return { pathId, pathLabel: def.label, milestones };
}
