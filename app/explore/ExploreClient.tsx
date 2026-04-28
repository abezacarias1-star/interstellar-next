"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import InternshipCard from "@/components/explore/InternshipCard";
import TopNav from "@/components/nav/TopNav";
import {
  formatPosted,
  locationIcon,
  type Internship,
} from "@/lib/internships";
import type { ProfileDb } from "@/lib/profile";
import { initStarfield } from "@/lib/starfield";

type SortKey = "match" | "exclusive" | "az" | "newest";

const CATEGORIES: Array<{
  key: string;
  label: string;
  icon?: string;
}> = [
  { key: "all", label: "All" },
  { key: "software", label: "Software", icon: "fa-code" },
  { key: "data", label: "Data", icon: "fa-chart-bar" },
  { key: "marketing", label: "Marketing", icon: "fa-bullhorn" },
  { key: "design", label: "Design", icon: "fa-pen-nib" },
  { key: "finance", label: "Finance", icon: "fa-landmark" },
  { key: "cybersecurity", label: "Cybersecurity", icon: "fa-shield-halved" },
  { key: "engineering", label: "Engineering", icon: "fa-drafting-compass" },
  { key: "construction", label: "Construction", icon: "fa-hard-hat" },
];

function computeMatch(
  internship: Internship,
  profile: ProfileDb | null,
  studentSkills: string[],
): number | null {
  if (!profile) return null;

  const required = internship.requiredSkills ?? [];
  const majorList = internship.majorMatch ?? [];
  const studentMajor = (profile.major ?? "").toLowerCase();

  let skillScore = 0;
  if (required.length > 0) {
    let matched = 0;
    required.forEach((req) => {
      const reqLc = req.toLowerCase();
      if (
        studentSkills.some(
          (s) => s === reqLc || s.includes(reqLc) || reqLc.includes(s),
        )
      ) {
        matched++;
      }
    });
    skillScore = (matched / required.length) * 60;
  } else {
    skillScore = 30;
  }

  let majorScore = 0;
  if (majorList.length > 0) {
    const anyMatch = majorList.some((m) => {
      const ml = m.toLowerCase();
      return ml === "any" || studentMajor.includes(ml) || ml.includes(studentMajor);
    });
    majorScore = anyMatch ? 30 : 5;
  } else {
    majorScore = 15;
  }

  return Math.min(99, Math.max(1, Math.round(skillScore + majorScore + 10)));
}

interface ExploreClientProps {
  internships: Internship[];
  profile: ProfileDb | null;
  studentSkills: string[];
}

export default function ExploreClient({
  internships,
  profile,
  studentSkills,
}: ExploreClientProps) {
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [activeSort, setActiveSort] = useState<SortKey>("match");
  const [searchInput, setSearchInput] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selected, setSelected] = useState<Internship | null>(null);

  const cleanupRef = useRef<(() => void) | null>(null);

  // Starfield
  useEffect(() => {
    cleanupRef.current = initStarfield();
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  // URL params on mount.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const catParam = params.get("category");
    const searchParam = params.get("search");
    if (catParam) setActiveCategory(catParam);
    if (searchParam) {
      setSearchInput(searchParam);
      setSearchTerm(searchParam);
    }
  }, []);

  // Modal close on Escape
  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selected]);

  const results = useMemo(() => {
    const termLc = searchTerm.toLowerCase();

    const filtered = internships.filter((item) => {
      if (activeCategory !== "all" && item.category !== activeCategory) return false;
      if (termLc) {
        const haystack = [
          item.companyName,
          item.roleTitle,
          item.location,
          item.category,
          item.description,
          (item.tags ?? []).join(" "),
          (item.requiredSkills ?? []).join(" "),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(termLc)) return false;
      }
      return true;
    });

    const withMatch = filtered.map((item) => ({
      item,
      pct: computeMatch(item, profile, studentSkills),
    }));

    if (activeSort === "match") {
      withMatch.sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0));
    } else if (activeSort === "exclusive") {
      withMatch.sort((a, b) => {
        if (a.item.isExclusive === b.item.isExclusive) return (b.pct ?? 0) - (a.pct ?? 0);
        return a.item.isExclusive ? -1 : 1;
      });
    } else if (activeSort === "az") {
      withMatch.sort((a, b) => a.item.companyName.localeCompare(b.item.companyName));
    } else if (activeSort === "newest") {
      withMatch.sort((a, b) => b.item.posted.localeCompare(a.item.posted));
    }

    return withMatch;
  }, [internships, activeCategory, searchTerm, activeSort, profile, studentSkills]);

  const runSearch = () => setSearchTerm(searchInput.trim());

  const hasProfile = profile !== null;
  const strongMatchCount = useMemo(() => {
    if (!hasProfile) return 0;
    return internships.filter((item) => {
      const pct = computeMatch(item, profile, studentSkills);
      return pct !== null && pct >= 55;
    }).length;
  }, [internships, hasProfile, profile, studentSkills]);

  const firstName = profile?.name ? profile.name.split(" ")[0] : null;

  return (
    <>
      <canvas id="starfield" />

      <div className="page-shell">
        <TopNav />

        <main className="page-content">
          <section className="page-hero">
            <h1>Explore Internships</h1>
            <p>
              Browse real opportunities, discover roles that match your skills,
              and take the next step in your career journey.
            </p>
          </section>

          <section className="content-panel">
            <div className="exp-match-banner" id="expMatchBanner">
              {hasProfile ? (
                <>
                  <span className="exp-banner-icon">🌟</span>
                  <span>
                    {firstName ? `Hi ${firstName}! ` : ""}You have{" "}
                    <strong>
                      {strongMatchCount} strong match
                      {strongMatchCount !== 1 ? "es" : ""}
                    </strong>{" "}
                    based on your profile. Skill chips highlighted in green are
                    ones you already have.
                  </span>
                </>
              ) : (
                <>
                  <span className="exp-banner-icon">🛰</span>
                  <span>
                    Set up your <a href="/profile">Profile</a> or{" "}
                    <a href="/resume">Resume</a> to see personalized match
                    percentages on each internship.
                  </span>
                </>
              )}
            </div>

            <div className="search-container" style={{ marginBottom: 20 }}>
              <input
                type="text"
                id="exploreSearchInput"
                placeholder="Search roles, companies, or skills…"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") runSearch();
                }}
              />
              <button
                type="button"
                id="exploreSearchBtn"
                onClick={runSearch}
              >
                Search
              </button>
            </div>

            <div className="exp-cat-bar" id="expCatBar">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  className={`exp-cat-btn${activeCategory === cat.key ? " active" : ""}`}
                  data-cat={cat.key}
                  onClick={() => setActiveCategory(cat.key)}
                >
                  {cat.icon ? (
                    <>
                      <i className={`fas ${cat.icon}`} /> {cat.label}
                    </>
                  ) : (
                    cat.label
                  )}
                </button>
              ))}
            </div>

            <div className="explore-toolbar">
              <span className="exp-result-count" id="expResultCount">
                {results.length} result{results.length !== 1 ? "s" : ""}
              </span>
              <select
                className="exp-sort-select"
                id="expSortSelect"
                aria-label="Sort internships"
                value={activeSort}
                onChange={(event) => setActiveSort(event.target.value as SortKey)}
              >
                <option value="match">Best Match</option>
                <option value="exclusive">Exclusive First</option>
                <option value="az">Company A–Z</option>
                <option value="newest">Newest</option>
              </select>
            </div>

            <div id="exploreResults" className="explore-grid">
              {results.length === 0 ? (
                <div className="explore-empty">
                  <div className="explore-empty-icon">
                    <i className="fas fa-satellite-dish" />
                  </div>
                  <h3>No internships found</h3>
                  <p>Try a different category or clear the search field.</p>
                </div>
              ) : (
                results.map((entry, index) => (
                  <InternshipCard
                    key={entry.item.id}
                    internship={entry.item}
                    matchPct={entry.pct}
                    studentSkills={studentSkills}
                    animationDelay={Math.min((index + 1) * 0.1, 0.6)}
                    onSelect={setSelected}
                  />
                ))
              )}
            </div>
          </section>
        </main>
      </div>

      {selected ? (
        <div
          id="expApplyModal"
          className="exp-modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <div className="exp-modal-dialog">
            <button
              type="button"
              className="exp-modal-close-btn"
              id="expApplyClose"
              aria-label="Close"
              onClick={() => setSelected(null)}
            >
              ✕
            </button>
            <p className="exp-modal-company">
              {selected.companyName}
              {selected.isExclusive ? (
                <>
                  {" "}
                  <span className="exc-badge">
                    <i className="fas fa-star" /> Exclusive
                  </span>
                </>
              ) : null}
            </p>
            <h2 className="exp-modal-role">{selected.roleTitle}</h2>
            <div className="exp-modal-location">
              <i className={`fas ${locationIcon(selected.location)}`} />{" "}
              {selected.location || ""}
            </div>
            <p className="exp-modal-desc">{selected.description || ""}</p>
            <p className="exp-modal-skills-label">Required Skills</p>
            <div className="exp-modal-skills">
              {(selected.requiredSkills ?? []).map((s) => (
                <span key={s} className="exp-skill-chip">
                  {s}
                </span>
              ))}
            </div>
            <p className="exp-modal-footer-note">
              InternStellar-listed opportunity. Applications are managed by the
              employer.
            </p>
            <p className="exp-modal-posted" hidden>
              {formatPosted(selected.posted)}
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}

export function ExploreLoadingFallback() {
  return (
    <>
      <canvas id="starfield" />
      <div className="page-shell">
        <TopNav />
        <main className="page-content">
          <div
            className="explore-loading-skeleton fade-in-up"
            aria-busy="true"
            aria-live="polite"
          >
            <i className="fas fa-circle-notch fa-spin" /> Loading internships…
          </div>
        </main>
      </div>
    </>
  );
}
