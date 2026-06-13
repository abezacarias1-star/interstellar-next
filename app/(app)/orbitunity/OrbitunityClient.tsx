"use client";

import { useEffect, useRef, useState } from "react";

import type { Connection, NewConnectionInput } from "@/lib/connections";
import type { OrbitLayoutSnapshot } from "@/lib/orbit-layout";
import { initOrbitMap } from "@/lib/orbitunity";

import { addConnectionAction, saveOrbitLayoutAction } from "./actions";

interface OrbitunityClientProps {
  initialConnections: Connection[];
  initialLayout: OrbitLayoutSnapshot | null;
}

export default function OrbitunityClient({
  initialConnections,
  initialLayout,
}: OrbitunityClientProps) {
  const [launched, setLaunched] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  // Initialize the orbit map only after the launch transition reveals it.
  // The engine takes ownership of the canvas + form lifecycle; we feed it
  // the initial connection list and an `onAddConnection` callback that
  // round-trips through the server action.
  useEffect(() => {
    if (!launched) return;
    cleanupRef.current = initOrbitMap({
      initialConnections,
      initialLayout,
      onAddConnection: async (input: NewConnectionInput) => {
        const result = await addConnectionAction(input);
        if ("error" in result) {
          throw new Error(result.error);
        }
        return result.connection;
      },
      // Layout saves are best-effort presentation state — a failure must
      // never interrupt the map, so log and move on.
      onPersistLayout: async (snapshot: OrbitLayoutSnapshot) => {
        const result = await saveOrbitLayoutAction(snapshot);
        if ("error" in result) {
          console.warn("[orbitunity] layout save failed:", result.error);
        }
      },
    });
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, [launched, initialConnections, initialLayout]);

  const handleLaunch = () => {
    if (isLaunching) return;
    setIsLaunching(true);

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const delay = reduceMotion ? 0 : 950;

    const flash = document.createElement("div");
    flash.className = "orbit-launch-flash";
    document.body.appendChild(flash);
    flash.addEventListener(
      "animationend",
      () => flash.remove(),
      { once: true },
    );

    window.setTimeout(() => {
      setLaunched(true);
    }, delay);
  };

  return (
    <div className="orbitunity-page">
      <div className="page-shell">
        <main className="page-content orbit-page-content">
          {!launched ? (
            <section
              className={`orbit-landing-pad${isLaunching ? " is-launching" : ""}`}
              id="orbitLandingPad"
            >
              <div className="landing-content">
                <p className="landing-eyebrow">OrbitUnity</p>
                <h1>Welcome to Your Constellation</h1>
                <p className="landing-lead">
                  Each person you meet becomes a star. Watch your network
                  ignite, then pan, zoom, and chart a course through a galaxy
                  built for 500+ orbits.
                </p>

                <div className="landing-demo" aria-hidden="true">
                  <svg className="landing-constellation" viewBox="0 0 400 280">
                    <line className="demo-line" x1="200" y1="140" x2="90" y2="80" />
                    <line className="demo-line" x1="200" y1="140" x2="200" y2="50" />
                    <line className="demo-line" x1="200" y1="140" x2="310" y2="80" />
                    <line className="demo-line" x1="200" y1="140" x2="340" y2="180" />
                    <line className="demo-line" x1="200" y1="140" x2="60" y2="180" />
                    <line className="demo-line" x1="90" y1="80" x2="200" y2="50" />
                    <line className="demo-line" x1="340" y1="180" x2="260" y2="230" />
                    <line className="demo-line" x1="60" y1="180" x2="140" y2="230" />

                    <circle className="demo-star center" cx="200" cy="140" r="6" />
                    <circle className="demo-star" cx="90" cy="80" r="3.5" />
                    <circle className="demo-star" cx="200" cy="50" r="3.5" />
                    <circle className="demo-star" cx="310" cy="80" r="3.5" />
                    <circle className="demo-star" cx="340" cy="180" r="3.5" />
                    <circle className="demo-star" cx="260" cy="230" r="3" />
                    <circle className="demo-star" cx="140" cy="230" r="3" />
                    <circle className="demo-star" cx="60" cy="180" r="3.5" />
                  </svg>
                </div>

                <button
                  type="button"
                  id="enterOrbitBtn"
                  className="enter-orbit-btn"
                  onClick={handleLaunch}
                >
                  <span>Enter Orbit</span>
                  <i className="fas fa-rocket" />
                </button>
              </div>
            </section>
          ) : (
            <div
              className="orbit-map-shell is-revealed"
              id="orbitMapShell"
            >
              <header className="orbit-mission-header">
                <div className="orbit-mission-meta">
                  <p className="orbit-eyebrow">Live Mission</p>
                  <h1>OrbitUnity Command Map</h1>
                </div>
                <div className="orbit-mission-stats">
                  <span>
                    <strong id="missionTotalStars">0</strong> Total Stars
                  </span>
                  <span>
                    <strong id="missionActiveCampus">All Campuses</strong>
                  </span>
                  <span>
                    <strong id="missionFocusName">No focus</strong>
                  </span>
                </div>
              </header>

              <section className="orbit-command-grid">
                <aside className="orbit-rail orbit-rail-left">
                  <details className="rail-card" open>
                    <summary className="rail-toggle">
                      <i className="fas fa-plus" />
                      <span>Add Connection</span>
                      <i
                        className="fas fa-chevron-down rail-chevron"
                        aria-hidden="true"
                      />
                    </summary>
                    <div className="rail-panel">
                      <form id="addConnectionForm" className="orbit-form">
                        <input
                          type="text"
                          id="connectionName"
                          placeholder="Name"
                          required
                        />
                        <input
                          type="text"
                          id="connectionRole"
                          placeholder="Role / Title"
                          required
                        />
                        <select id="connectionField" defaultValue="construction">
                          <option value="construction">Construction</option>
                          <option value="software">Software / Tech</option>
                          <option value="engineering">Engineering</option>
                          <option value="science">Science</option>
                          <option value="design">Design</option>
                          <option value="business">Business</option>
                          <option value="finance">Finance</option>
                          <option value="marketing">Marketing</option>
                          <option value="other">Other</option>
                        </select>
                        <select
                          id="connectionSchool"
                          defaultValue="University of Colorado Boulder"
                        >
                          <option value="University of Colorado Boulder">
                            University of Colorado Boulder
                          </option>
                          <option value="Colorado State University">
                            Colorado State University
                          </option>
                          <option value="CSU Pueblo">CSU Pueblo</option>
                          <option value="Colorado School of Mines">
                            Colorado School of Mines
                          </option>
                          <option value="MSU Denver">MSU Denver</option>
                          <option value="University of Denver">
                            University of Denver
                          </option>
                          <option value="Community College">
                            Community College
                          </option>
                        </select>
                        <button type="submit">Connect to Orbit</button>
                        <p
                          className="orbit-form-error-msg"
                          aria-live="polite"
                        />
                      </form>
                    </div>
                  </details>

                  <details className="rail-card">
                    <summary className="rail-toggle">
                      <i className="fas fa-school" />
                      <span>Campus Filter</span>
                      <i
                        className="fas fa-chevron-down rail-chevron"
                        aria-hidden="true"
                      />
                    </summary>
                    <div className="rail-panel">
                      <select id="campusFilterSelect" defaultValue="all">
                        <option value="all">All Campuses</option>
                        <option value="University of Colorado Boulder">
                          CU Boulder
                        </option>
                        <option value="Colorado State University">
                          CSU Fort Collins
                        </option>
                        <option value="CSU Pueblo">CSU Pueblo</option>
                        <option value="Colorado School of Mines">
                          Colorado School of Mines
                        </option>
                        <option value="MSU Denver">MSU Denver</option>
                        <option value="University of Denver">
                          University of Denver
                        </option>
                        <option value="Community College">
                          Community College
                        </option>
                      </select>
                      <button
                        type="button"
                        id="focusCampusBtn"
                        className="rail-action"
                      >
                        Focus Same Campus
                      </button>
                    </div>
                  </details>

                  <details className="rail-card">
                    <summary className="rail-toggle">
                      <i className="fas fa-eye" />
                      <span>View Mode</span>
                      <i
                        className="fas fa-chevron-down rail-chevron"
                        aria-hidden="true"
                      />
                    </summary>
                    <div className="rail-panel rail-panel-modes">
                      <button
                        type="button"
                        className="view-mode-opt is-active"
                        data-mode="constellation"
                      >
                        <i className="fas fa-circle-nodes" /> Constellation
                      </button>
                      <button
                        type="button"
                        className="view-mode-opt"
                        data-mode="stars-only"
                      >
                        <i className="fas fa-star" /> Stars Only
                      </button>
                      <button
                        type="button"
                        className="view-mode-opt"
                        data-mode="dense"
                      >
                        <i className="fas fa-arrows-to-circle" /> Dense Cluster
                      </button>
                    </div>
                  </details>
                </aside>

                <div className="orbit-stage">
                  <div className="orbit-camera-bar">
                    <div
                      className="camera-arrows"
                      role="group"
                      aria-label="Pan camera"
                    >
                      <button
                        type="button"
                        id="panUp"
                        className="cam-btn cam-up"
                        aria-label="Pan up"
                      >
                        <i className="fas fa-chevron-up" />
                      </button>
                      <button
                        type="button"
                        id="panLeft"
                        className="cam-btn cam-left"
                        aria-label="Pan left"
                      >
                        <i className="fas fa-chevron-left" />
                      </button>
                      <button
                        type="button"
                        id="panRecenter"
                        className="cam-btn cam-center"
                        aria-label="Recenter"
                      >
                        <i className="fas fa-crosshairs" />
                      </button>
                      <button
                        type="button"
                        id="panRight"
                        className="cam-btn cam-right"
                        aria-label="Pan right"
                      >
                        <i className="fas fa-chevron-right" />
                      </button>
                      <button
                        type="button"
                        id="panDown"
                        className="cam-btn cam-down"
                        aria-label="Pan down"
                      >
                        <i className="fas fa-chevron-down" />
                      </button>
                    </div>

                    <div className="camera-zoom">
                      <button
                        type="button"
                        id="zoomOutBtn"
                        className="cam-btn"
                        aria-label="Zoom out"
                      >
                        −
                      </button>
                      <span id="zoomLevel" className="cam-zoom-label">
                        100%
                      </span>
                      <button
                        type="button"
                        id="zoomInBtn"
                        className="cam-btn"
                        aria-label="Zoom in"
                      >
                        +
                      </button>
                    </div>

                    <div className="camera-meta">
                      <i className="fas fa-satellite-dish" />
                      <span id="cameraMetaLabel">Orbit Camera</span>
                    </div>
                  </div>

                  <div className="orbit-viewport" id="orbitViewport">
                    <canvas
                      id="orbitStarfield"
                      className="orbit-starfield"
                      aria-hidden="true"
                    />
                    <canvas id="orbitCanvas" className="orbit-canvas" />
                    <div
                      className="orbit-tooltip"
                      id="orbitTooltip"
                      role="tooltip"
                      hidden
                    >
                      <strong />
                      <span />
                    </div>

                    {/*
                      Empty-state overlay. The engine toggles `hidden` based
                      on whether the user has any student-type nodes — visible
                      until the first connection is saved, then auto-dismissed.
                    */}
                    <div
                      id="orbitEmptyOverlay"
                      className="orbit-empty-overlay"
                      role="status"
                      hidden={initialConnections.length > 0}
                    >
                      <div className="orbit-empty-card">
                        <i className="fas fa-satellite-dish" />
                        <h3>Your constellation is empty</h3>
                        <p>
                          Add your first connection in the panel on the left to
                          begin charting your orbit.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="orbit-stage-footer">
                    <button
                      type="button"
                      id="resetViewBtn"
                      className="orbit-reset-btn"
                    >
                      <i className="fas fa-arrows-rotate" /> Recenter Orbit
                    </button>
                    <p className="orbit-tip">
                      Drag to pan. Scroll to zoom. Click a star for details.
                    </p>
                  </div>
                </div>

                <aside className="orbit-rail orbit-rail-right">
                  <section className="intel-card">
                    <header className="intel-head">
                      <i className="fas fa-signal" />
                      <h3>Campus Signal</h3>
                    </header>
                    <select
                      id="campusSignalSelect"
                      className="intel-select"
                      defaultValue="all"
                    >
                      <option value="all">All Campuses</option>
                      <option value="University of Colorado Boulder">
                        CU Boulder
                      </option>
                      <option value="Colorado State University">
                        CSU Fort Collins
                      </option>
                      <option value="CSU Pueblo">CSU Pueblo</option>
                      <option value="Colorado School of Mines">
                        Colorado School of Mines
                      </option>
                      <option value="MSU Denver">MSU Denver</option>
                      <option value="University of Denver">
                        University of Denver
                      </option>
                      <option value="Community College">
                        Community College
                      </option>
                    </select>
                    <p className="intel-meta" id="campusSignalSummary">
                      Browsing the full network.
                    </p>
                    <div id="campusMatchList" className="intel-list" />
                  </section>

                  <section className="intel-card">
                    <header className="intel-head">
                      <i className="fas fa-star" />
                      <h3>Constellation Legend</h3>
                    </header>
                    <div id="orbitLegend" className="legend-grid" />
                  </section>

                  <section className="intel-card intel-card-suggest">
                    <header className="intel-head">
                      <i className="fas fa-user-plus" />
                      <h3>Suggested Connections</h3>
                    </header>
                    <p className="intel-meta" id="suggestedSummary">
                      Click a star to surface related orbits.
                    </p>
                    <div id="suggestedConnections" className="intel-list">
                      <div className="intel-empty">No focus selected.</div>
                    </div>
                  </section>
                </aside>
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
