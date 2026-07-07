import type { Metadata } from "next";

import TalentCard from "@/components/employer/TalentCard";
import { fetchSavedCandidateIds } from "@/lib/pipeline.server";
import { fetchTalentProfiles } from "@/lib/talent.server";
import { Filter, Satellite, SatelliteDish, Search } from "lucide-react";
import Icon from "@/components/ui/Icon";

export const metadata: Metadata = {
  title: "Talent Radar — InternStellar Employers",
  description: "Discover launch-ready candidates on InternStellar.",
};

// Per-employer data (RLS-scoped reads + saved-candidate state) is keyed off
// the session cookie, so this page must never be statically cached and served
// across employers. Next infers this from the cookie read, but we declare it
// explicitly like every other authenticated page in the app.
export const dynamic = "force-dynamic";

// Phase 4 — the grid renders live student profiles from Supabase, scoped by
// RLS (migration 0009: authenticated readers see discoverable profiles;
// anonymous visitors get the empty state). The search/filter bar stays a
// placeholder until discovery filters land.

const FILTER_PILLS = ["Skills", "Major", "School", "Experience", "Location"];

export default async function EmployerDashboardPage() {
  const [candidates, savedIds] = await Promise.all([
    fetchTalentProfiles(),
    fetchSavedCandidateIds(),
  ]);
  return (
    <main className="page-content">
      <section className="page-hero fade-in-up">
        <h1>Talent Radar</h1>
        <p>
          Scan the constellation of InternStellar candidates — filter by
          skills, school, and experience to lock onto the talent your team
          needs.
        </p>
      </section>

      {/* Search + filter bar (placeholder) */}
      <section
        className="content-panel fade-in-up mb-7"
        style={{ animationDelay: "0.18s" }}
        aria-label="Candidate search (coming soon)"
      >
        <div className="search-container">
          {/* Disabled-state cursor/hover handling lives in globals.css
              (`:disabled` rules) — Tailwind utilities can't override the
              un-layered globals here. The opacity utilities do apply. */}
          <input
            type="text"
            placeholder="Search candidates by skill, school, or major… (coming soon)"
            disabled
            aria-disabled="true"
            className="opacity-60"
          />
          <button
            type="button"
            disabled
            aria-label="Search"
            className="opacity-60"
          >
            <Icon icon={Search} />
          </button>
        </div>

        <div
          className="flex flex-wrap justify-center gap-2"
          aria-hidden="true"
        >
          {FILTER_PILLS.map((label) => (
            <button
              key={label}
              type="button"
              className="nebula-cat-btn opacity-50"
              disabled
            >
              <Icon icon={Filter} /> {label}
            </button>
          ))}
        </div>
      </section>

      {/* Candidate grid — live Supabase data, RLS-scoped (migration 0009) */}
      <section
        className="fade-in-up"
        style={{ animationDelay: "0.30s" }}
        aria-label="Candidate results"
      >
        <div className="mb-4 flex items-baseline justify-between gap-3">
          {/* Weight/tracking come from the global h1–h6 rule (un-layered,
              beats utilities) — only the size utility has any effect. */}
          <h2 className="m-0 text-lg">
            <Icon icon={SatelliteDish} className="mr-2 text-[var(--color-accent)]" />
            Candidates in Range
            <span className="ml-2 text-sm font-normal opacity-50">
              {candidates.length} found
            </span>
          </h2>
          <span className="text-xs uppercase tracking-[2px] opacity-50">
            Live data — search &amp; filters land in Phase 5
          </span>
        </div>

        {candidates.length === 0 ? (
          <div className="nebula-empty" role="status">
            <Icon icon={Satellite} />
            <h3>No talent currently in range</h3>
            <p>
              No candidates match this scan yet — student profiles appear here
              as they publish them. If you&rsquo;re not signed in, sign in to
              scan the directory.
            </p>
          </div>
        ) : (
          <div className="talent-grid">
            {candidates.map((talent, index) => (
              <TalentCard
                key={talent.id}
                talent={talent}
                initialSaved={savedIds.has(talent.id)}
                enterDelay={Math.min(0.36 + index * 0.06, 0.78)}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
