"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import TopNav from "@/components/nav/TopNav";
import { initStarfield } from "@/lib/starfield";

export default function HomePage() {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState("");
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    cleanupRef.current = initStarfield();
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  const goToExploreSearch = () => {
    const term = searchTerm.trim();
    if (term) {
      router.push(`/explore?search=${encodeURIComponent(term)}`);
    } else {
      router.push("/explore");
    }
  };

  return (
    <>
      <canvas id="starfield" />

      <div className="page-shell">
        <TopNav />

        <main className="page-content">
          <section className="page-hero home-hero fade-in-up">
            <h1>Launch Your Journey Into Orbit</h1>
            <p>
              Discover internships, build your resume, and grow your constellation
              of connections with InternStellar.
            </p>
          </section>

          <section
            className="home-search-panel content-panel fade-in-up"
            style={{ animationDelay: "0.18s" }}
          >
            <div className="search-container">
              <input
                type="text"
                id="searchInput"
                placeholder="Search internships, tools, or resources..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") goToExploreSearch();
                }}
              />
              <button
                type="button"
                id="searchBtn"
                onClick={goToExploreSearch}
                aria-label="Search"
              >
                🔍
              </button>
            </div>

            <div id="category-buttons" className="home-action-grid">
              <Link href="/explore" className="category-btn">
                <i className="fas fa-compass" />
                <span>Explore Internships</span>
              </Link>

              <Link href="/resume" className="category-btn">
                <i className="fas fa-file-alt" />
                <span>Build Your Resume</span>
              </Link>

              <Link href="/orbitunity" className="category-btn">
                <i className="fas fa-globe" />
                <span>OrbitUnity</span>
              </Link>

              <Link href="/resources" className="category-btn">
                <i className="fas fa-book" />
                <span>Resources</span>
              </Link>
            </div>
          </section>

          <section
            className="home-preview-grid fade-in-up"
            style={{ animationDelay: "0.30s" }}
          >
            <div className="info-card internship-card">
              <h3>Explore Opportunities</h3>
              <p>
                Browse internship paths across technology, business, creative work,
                and more.
              </p>
            </div>

            <div className="info-card internship-card">
              <h3>Build Your Resume</h3>
              <p>
                Shape your experience into a polished format that is ready for
                applications.
              </p>
            </div>

            <div className="info-card internship-card">
              <h3>Grow Your Network</h3>
              <p>
                Use OrbitUnity to visualize the people you meet as a growing
                constellation around you.
              </p>
            </div>
          </section>
        </main>
      </div>
    </>
  );
}
