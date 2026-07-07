import type { Metadata } from "next";
import Link from "next/link";

import TalentCard from "@/components/employer/TalentCard";
import { fetchSavedCandidateIds } from "@/lib/pipeline.server";
import { fetchTalentProfilesByIds } from "@/lib/talent.server";
import { Bookmark, SatelliteDish } from "lucide-react";
import Icon from "@/components/ui/Icon";

export const metadata: Metadata = {
  title: "Talent Pipeline — InternStellar Employers",
  description: "Your shortlisted InternStellar candidates.",
};

// The shortlist is per-employer (RLS-scoped to the session cookie), so this
// page must render fresh per request — never statically cached and shared
// across employers. Declared explicitly like every other authenticated page.
export const dynamic = "force-dynamic";

// Path B final step — the pipeline renders only the candidates this employer
// has bookmarked (employer_saved_candidates is RLS-scoped to auth.uid(), and
// the profile fetch is RLS-gated to discoverable rows).
//
// Unsave behavior: clicking the bookmark untoggles it in place via the
// card's optimistic state; the card stays visible until the next visit so a
// mis-click is instantly undoable by re-tapping. (TalentCard owns its save
// state — see its toggleSave.)
export default async function EmployerPipelinePage() {
  const savedIds = await fetchSavedCandidateIds();
  const candidates =
    savedIds.size > 0 ? await fetchTalentProfilesByIds([...savedIds]) : [];

  return (
    <main className="page-content">
      <section className="page-hero fade-in-up">
        <h1>Talent Pipeline</h1>
        <p>
          Your shortlist, in one place — every candidate you bookmark on the
          Talent Radar docks here.
        </p>
      </section>

      <section
        className="fade-in-up"
        style={{ animationDelay: "0.18s" }}
        aria-label="Saved candidates"
      >
        <div className="mb-4 flex items-baseline justify-between gap-3">
          {/* Weight/tracking come from the global h1–h6 rule (un-layered,
              beats utilities) — only the size utility has any effect. */}
          <h2 className="m-0 text-lg">
            <Icon icon={Bookmark} className="mr-2 text-[var(--color-accent)]" />
            Saved Candidates
            <span className="ml-2 text-sm font-normal opacity-50">
              {candidates.length} saved
            </span>
          </h2>
          {candidates.length > 0 ? (
            <span className="text-xs uppercase tracking-[2px] opacity-50">
              Unsaved cards clear on your next visit
            </span>
          ) : null}
        </div>

        {candidates.length === 0 ? (
          <div className="nebula-empty" role="status">
            <Icon icon={Bookmark} />
            <h3>Your pipeline is empty</h3>
            <p>
              Head to the Talent Radar to discover candidates and bookmark the
              ones worth a closer look.
            </p>
            <Link
              href="/employer/dashboard"
              className="btn-primary mt-2 inline-flex items-center gap-2"
            >
              <Icon icon={SatelliteDish} /> Scan
              the Talent Radar
            </Link>
          </div>
        ) : (
          <div className="talent-grid">
            {candidates.map((talent, index) => (
              <TalentCard
                key={talent.id}
                talent={talent}
                initialSaved
                enterDelay={Math.min(0.24 + index * 0.06, 0.66)}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
