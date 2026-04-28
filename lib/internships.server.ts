import { getSupabaseServerClient } from "@/lib/supabase/server";

import type { Internship, InternshipCategory } from "@/lib/internships";

// ────────────────────────────────────────────────────────────────────────────
// Supabase data layer for the internships catalog.
//
// Lives in its own `*.server.ts` module so the client-safe parts of
// `lib/internships.ts` (types, helpers, seed) can be imported from
// "use client" components without dragging in `next/headers`.
//
// `internships` is a public catalog; the RLS `internships_select_public`
// policy lets both anon and authenticated users read it. Filtering happens
// server-side so the client never has to fetch the whole table to filter.
// ────────────────────────────────────────────────────────────────────────────

type InternshipRow = {
  id: string;
  company_name: string;
  role_title: string;
  location: string;
  category: InternshipCategory;
  required_skills: string[];
  major_match: string[];
  description: string;
  is_exclusive: boolean;
  posted: string | null;
  tags: string[];
};

function rowToInternship(row: InternshipRow): Internship {
  return {
    id: row.id,
    companyName: row.company_name,
    roleTitle: row.role_title,
    location: row.location,
    category: row.category,
    requiredSkills: Array.isArray(row.required_skills) ? row.required_skills : [],
    majorMatch: Array.isArray(row.major_match) ? row.major_match : [],
    description: row.description,
    isExclusive: row.is_exclusive,
    posted: row.posted ?? "",
    tags: Array.isArray(row.tags) ? row.tags : [],
  };
}

export interface ListInternshipsFilters {
  category?: InternshipCategory;
  search?: string;
}

export async function listInternships(
  filters: ListInternshipsFilters = {},
): Promise<Internship[]> {
  const supabase = await getSupabaseServerClient();

  let query = supabase
    .from("internships")
    .select(
      "id, company_name, role_title, location, category, required_skills, major_match, description, is_exclusive, posted, tags",
    )
    .order("posted", { ascending: false });

  if (filters.category) {
    query = query.eq("category", filters.category);
  }

  if (filters.search && filters.search.trim()) {
    // Search across company, role, and description. ILIKE handles
    // case-insensitive partial matches; PostgREST's `or` filter joins them.
    const term = filters.search.trim().replace(/[%,()]/g, "");
    const pattern = `%${term}%`;
    query = query.or(
      `company_name.ilike.${pattern},role_title.ilike.${pattern},description.ilike.${pattern}`,
    );
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data as InternshipRow[]).map(rowToInternship);
}
