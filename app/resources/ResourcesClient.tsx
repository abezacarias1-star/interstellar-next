"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import TopNav from "@/components/nav/TopNav";
import CommArray from "@/components/pod/CommArray";
import MissionControl from "@/components/resources/MissionControl";
import ResourceCard from "@/components/resources/ResourceCard";
import { RESOURCES, type ResourceCategory } from "@/lib/resources";
import type { ResolvedRoadmap } from "@/lib/roadmap.definitions";
import { initStarfield } from "@/lib/starfield";

type CategoryFilter = "all" | ResourceCategory;

const CATEGORIES: Array<{ key: CategoryFilter; label: string; icon?: string }> = [
  { key: "all", label: "All" },
  { key: "software", label: "Software", icon: "fa-code" },
  { key: "construction", label: "Construction", icon: "fa-hard-hat" },
  { key: "business", label: "Business", icon: "fa-briefcase" },
  { key: "interviews", label: "Interviews", icon: "fa-microphone-lines" },
];

interface ResourcesClientProps {
  initialCategory: ResourceCategory | null;
  roadmap: ResolvedRoadmap | null;
}

export default function ResourcesClient({
  initialCategory,
  roadmap,
}: ResourcesClientProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CategoryFilter>(
    initialCategory ?? "all",
  );
  const [highlightCategory] = useState<ResourceCategory | null>(initialCategory);

  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    cleanupRef.current = initStarfield();
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return RESOURCES.filter((r) => {
      const inCat = category === "all" || r.category === category;
      if (!inCat) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });
  }, [search, category]);

  const countText = useMemo(() => {
    const n = matches.length;
    return `${n} resource${n === 1 ? "" : "s"}${
      category !== "all" ? ` in ${category}` : ""
    }`;
  }, [matches.length, category]);

  return (
    <>
      <canvas id="starfield" />

      <div className="page-shell">
        <TopNav />

        <main className="page-content">
          <section className="page-hero">
            <h1>Resource Nebula</h1>
            <p>
              Curated guides, tools, and mock drills — from resume keywords to
              Procore basics. Filter by field or search to lock in on what you
              need.
            </p>
          </section>

          <div className="command-deck">
            <MissionControl roadmap={roadmap} />
            <CommArray />
          </div>

          {/* Telemetry modal — rendered in initial hidden state for CSS parity */}
          <div
            className="telemetry-backdrop"
            id="telemetryBackdrop"
            hidden
          >
            <div
              className="telemetry-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="telemetryTitle"
            >
              <header className="telemetry-head">
                <p className="telemetry-eyebrow">
                  <i className="fas fa-satellite" /> Telemetry Report
                </p>
                <h3 id="telemetryTitle">Session Debrief</h3>
                <button
                  type="button"
                  className="telemetry-close"
                  id="telemetryClose"
                  aria-label="Close"
                >
                  <i className="fas fa-xmark" />
                </button>
              </header>
              <div className="telemetry-grid" id="telemetryGrid" />
              <div className="telemetry-tips" id="telemetryTips" />
              <div className="telemetry-actions">
                <button
                  type="button"
                  className="pod-btn pod-btn-ghost"
                  id="telemetryDismiss"
                >
                  Close Report
                </button>
                <button
                  type="button"
                  className="pod-btn pod-btn-primary"
                  id="telemetryRetry"
                >
                  <i className="fas fa-rotate" /> Run Another Drill
                </button>
              </div>
            </div>
          </div>

          <section className="content-panel">
            <div className="nebula-toolbar">
              <div className="search-container nebula-search">
                <input
                  type="text"
                  id="nebulaSearchInput"
                  placeholder="Search resources, tools, or skills…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
                <button
                  id="nebulaSearchBtn"
                  type="button"
                  aria-label="Search"
                >
                  <i className="fas fa-magnifying-glass" />
                </button>
              </div>

              <div
                className="nebula-cat-bar"
                id="nebulaCatBar"
                role="tablist"
                aria-label="Resource categories"
              >
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    className={`nebula-cat-btn${category === cat.key ? " active" : ""}`}
                    data-cat={cat.key}
                    onClick={() => setCategory(cat.key)}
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
            </div>

            <p className="nebula-result-count" id="nebulaResultCount">
              {countText}
            </p>

            <div id="nebula-grid" className="nebula-grid" aria-live="polite">
              {matches.length === 0 ? (
                <div className="nebula-empty">
                  <i className="fas fa-satellite" />
                  <h3>No resources in range</h3>
                  <p>Try a different category or clear the search field.</p>
                </div>
              ) : (
                matches.map((resource, index) => (
                  <ResourceCard
                    key={resource.title}
                    resource={resource}
                    pulse={
                      highlightCategory !== null &&
                      resource.category === highlightCategory
                    }
                    animationDelay={Math.min((index + 1) * 0.06, 0.48)}
                  />
                ))
              )}
            </div>
          </section>
        </main>
      </div>
    </>
  );
}
