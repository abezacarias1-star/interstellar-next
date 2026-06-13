// Seeds mock student profiles for the Talent Radar (Level 5 — Seed
// Protocol). Run with `npm run db:seed:students`.
//
// Why two steps per student: profiles.id is a FK to auth.users, and the
// handle_new_user trigger creates each profile row — so we create a real
// auth user through the GoTrue admin API (no password set, so the account
// can never be signed into), then fill the auto-created profile with the
// mock data. Idempotent: re-runs find the existing user by id/email and
// re-apply the profile fields.
//
// Uses the service role key, which bypasses RLS. NEVER commit it — this
// script reads it from the environment at runtime.
//
// `dotenv/config` only auto-loads `.env`; `.env.local` (where Next.js keeps
// secrets, and where this project's vars live) is a Next.js convention dotenv
// knows nothing about, so a standalone tsx script must load it explicitly.
// Load `.env` first if present, then let `.env.local` override — mirroring
// Next.js precedence. Paths resolve from the project root, the cwd for
// `npm run` scripts.

import { config } from "dotenv";

config();
config({ path: ".env.local", override: true });

import { createClient } from "@supabase/supabase-js";

import { SEED_STUDENTS } from "./students.data";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL is required (set it in .env.local).",
    );
  }
  if (!serviceKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is required (set it in .env.local — never commit). Find it under Project Settings → API keys.",
    );
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false },
  });

  let seeded = 0;

  for (const student of SEED_STUDENTS) {
    // 1) Ensure the auth user exists (deterministic id → idempotent).
    const { error: createError } = await supabase.auth.admin.createUser({
      id: student.id,
      email: student.email,
      email_confirm: true,
      user_metadata: { username: student.name },
    });

    // "already registered" / duplicate id is fine on re-runs; anything else
    // is a real failure.
    if (
      createError &&
      !/already|exists|duplicate/i.test(createError.message)
    ) {
      console.error(`✗ ${student.name}: auth user — ${createError.message}`);
      process.exitCode = 1;
      continue;
    }

    // 2) Fill the trigger-created profile with the mock data.
    const { error: profileError } = await supabase
      .from("profiles")
      .update({
        name: student.name,
        university: student.university,
        major: student.major,
        gpa: student.gpa,
        grad_year: student.gradYear,
        tagline: student.tagline,
        bio: student.bio,
        certs: student.certs,
        years_exp: student.yearsExp,
        technical_skills: student.technicalSkills,
        account_type: "student",
        discoverable: true,
      })
      .eq("id", student.id);

    if (profileError) {
      console.error(`✗ ${student.name}: profile — ${profileError.message}`);
      process.exitCode = 1;
      continue;
    }

    seeded += 1;
    console.log(`✓ ${student.name} (${student.major}, GPA ${student.gpa})`);
  }

  console.log(
    `Seeded ${seeded}/${SEED_STUDENTS.length} mock students. ` +
      "They appear in the Talent Radar for any onboarded employer account.",
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
