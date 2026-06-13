// Seeds the `public.internships` catalog from the static `INTERNSHIP_SEED`
// array in lib/internships.ts. Run with `npm run db:seed`.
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

import { INTERNSHIP_SEED } from "../../lib/internships";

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
      "SUPABASE_SERVICE_ROLE_KEY is required (set it in .env.local — never commit).",
    );
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false },
  });

  const rows = INTERNSHIP_SEED.map((i) => ({
    id: i.id,
    company_name: i.companyName,
    role_title: i.roleTitle,
    location: i.location,
    category: i.category,
    required_skills: i.requiredSkills,
    major_match: i.majorMatch,
    description: i.description,
    is_exclusive: i.isExclusive,
    posted: i.posted || null,
    tags: i.tags,
  }));

  const { error, count } = await supabase
    .from("internships")
    .upsert(rows, { onConflict: "id", count: "exact" });

  if (error) {
    console.error("Seed failed:", error.message);
    process.exit(1);
  }

  console.log(`Seeded ${count ?? rows.length} internship rows.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
