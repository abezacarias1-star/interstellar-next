"use server";

import { revalidatePath } from "next/cache";

import { errorResult, type ErrorCode } from "@/lib/errors";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Project, ProfileDb, Skill } from "@/lib/profile";
import { updateProfile } from "@/lib/profile.server";

function parseSkills(raw: FormDataEntryValue | null): Skill[] | undefined {
  if (typeof raw !== "string" || !raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return undefined;
    return parsed
      .filter(
        (item): item is Skill =>
          item != null &&
          typeof item === "object" &&
          typeof (item as Skill).name === "string" &&
          typeof (item as Skill).level === "number",
      )
      .map((item) => ({ name: item.name, level: item.level }));
  } catch {
    return undefined;
  }
}

/**
 * Parse + validate the JSON payload for portfolio projects. Mirrors the
 * coerceProjects helper on the read path — same defensive shape so a
 * client serializing a half-formed Project (missing tags array, null
 * gradient) doesn't write garbage to the jsonb column.
 *
 * Returns `undefined` when the field wasn't sent (so we leave the column
 * alone) and `[]` when the client sent valid-but-empty (clears the column).
 */
function parseProjects(
  raw: FormDataEntryValue | null,
): Project[] | undefined {
  if (typeof raw !== "string" || !raw) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (!Array.isArray(parsed)) return undefined;

  return parsed.flatMap((entry): Project[] => {
    if (!entry || typeof entry !== "object") return [];
    const v = entry as Record<string, unknown>;
    const id = typeof v.id === "string" && v.id.trim() ? v.id : null;
    if (!id) return [];
    return [
      {
        id,
        title: typeof v.title === "string" ? v.title : "",
        description: typeof v.description === "string" ? v.description : "",
        url: typeof v.url === "string" ? v.url : "",
        date: typeof v.date === "string" ? v.date : "",
        imageSrc:
          typeof v.imageSrc === "string"
            ? v.imageSrc
            : v.imageSrc === null
              ? null
              : null,
        iconClass:
          typeof v.iconClass === "string" && v.iconClass
            ? v.iconClass
            : "fas fa-project-diagram",
        gradientFrom:
          typeof v.gradientFrom === "string" && v.gradientFrom
            ? v.gradientFrom
            : "#0d2137",
        gradientTo:
          typeof v.gradientTo === "string" && v.gradientTo
            ? v.gradientTo
            : "#01404d",
        tags: Array.isArray(v.tags)
          ? v.tags.filter((t): t is string => typeof t === "string")
          : [],
      },
    ];
  });
}

function readString(form: FormData, key: string): string | undefined {
  const value = form.get(key);
  return typeof value === "string" ? value : undefined;
}

export async function updateProfileAction(
  formData: FormData,
): Promise<{ error: string; code: ErrorCode } | { ok: true }> {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return errorResult(null, "unauthenticated");

  const partial: Partial<ProfileDb> = {};
  const stringFields: Array<keyof ProfileDb> = [
    "name",
    "tagline",
    "university",
    "statusText",
    "gpa",
    "major",
    "yearsExp",
    "certs",
    "bio",
    "avatarSrc",
    "bannerSrc",
  ];
  for (const field of stringFields) {
    const value = readString(formData, field);
    if (value !== undefined) {
      (partial as Record<string, unknown>)[field] = value;
    }
  }

  const technical = parseSkills(formData.get("technicalSkills"));
  if (technical) partial.technicalSkills = technical;

  const soft = parseSkills(formData.get("softSkills"));
  if (soft) partial.softSkills = soft;

  const projects = parseProjects(formData.get("projects"));
  if (projects !== undefined) partial.projects = projects;

  try {
    await updateProfile(user.id, partial);
  } catch (err) {
    return errorResult(err, "persist_failed");
  }

  revalidatePath("/profile");
  // Mission Control auto-syncs against profile fields (certs, skills, bio).
  // Revalidate /resources so milestones reflect the new profile immediately.
  revalidatePath("/resources");
  return { ok: true };
}
