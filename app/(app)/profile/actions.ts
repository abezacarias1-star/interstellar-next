"use server";

import { revalidatePath } from "next/cache";

import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { ProfileDb, Skill } from "@/lib/profile";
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

function readString(form: FormData, key: string): string | undefined {
  const value = form.get(key);
  return typeof value === "string" ? value : undefined;
}

export async function updateProfileAction(
  formData: FormData,
): Promise<{ error: string } | { ok: true }> {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in." };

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

  try {
    await updateProfile(user.id, partial);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save.";
    return { error: message };
  }

  revalidatePath("/profile");
  // Mission Control auto-syncs against profile fields (certs, skills, bio).
  // Revalidate /resources so milestones reflect the new profile immediately.
  revalidatePath("/resources");
  return { ok: true };
}
