"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";

import { toggleMilestoneAction } from "@/app/resources/actions";
import type {
  ResolvedMilestone,
  ResolvedRoadmap,
} from "@/lib/roadmap.definitions";
import { Check, Rocket, SatelliteDish } from "lucide-react";
import Icon from "@/components/ui/Icon";
import { faIcon } from "@/components/ui/icon-map";

interface MissionControlProps {
  // null when no active session — render the "sign in" fallback.
  roadmap: ResolvedRoadmap | null;
}

interface SegmentLayout {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  length: number;
  complete: boolean;
}

export default function MissionControl({ roadmap }: MissionControlProps) {
  if (!roadmap) {
    return <UnauthenticatedMissionControl />;
  }
  return <AuthenticatedMissionControl roadmap={roadmap} />;
}

function UnauthenticatedMissionControl() {
  return (
    <section
      className="content-panel mission-control"
      id="missionControl"
      aria-label="Mission Roadmap"
    >
      <header className="mission-head">
        <div className="mission-head-meta">
          <p className="mission-eyebrow">
            <Icon icon={SatelliteDish} /> Mission Control
          </p>
          <h2 className="mission-title">Your Career Roadmap</h2>
          <p className="mission-subtitle">
            Sign in to track your path and unlock auto-synced milestones.
          </p>
        </div>
        <div className="mission-progress">
          <span className="mission-progress-num">— / —</span>
          <span className="mission-progress-label">Milestones Cleared</span>
        </div>
      </header>

      <div className="mission-signin-cta">
        <a href="/signin" className="btn-primary">
          <Icon icon={Rocket} /> Sign In to Launch
        </a>
      </div>
    </section>
  );
}

function AuthenticatedMissionControl({ roadmap }: { roadmap: ResolvedRoadmap }) {
  const nodesWrapRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const [segments, setSegments] = useState<SegmentLayout[]>([]);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const { pathId, pathLabel, milestones } = roadmap;
  const completed = milestones.filter((m) => m.completed).length;

  // Re-measure node positions whenever the roadmap changes or the window
  // resizes. useLayoutEffect avoids a flash of unconnected nodes.
  const measure = useCallback(() => {
    const wrap = nodesWrapRef.current;
    if (!wrap) return;
    const nodeEls = Array.from(
      wrap.querySelectorAll<HTMLButtonElement>(".roadmap-node"),
    );
    if (nodeEls.length < 2) {
      setSegments([]);
      return;
    }

    const points = nodeEls.map((el) => {
      const dot = el.querySelector<HTMLElement>(".node-dot");
      if (!dot) return { x: 0, y: 0 };
      return {
        x: dot.offsetLeft + dot.offsetWidth / 2,
        y: dot.offsetTop + dot.offsetHeight / 2,
      };
    });

    const next: SegmentLayout[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      if (!a || !b) continue;
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      next.push({
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        length,
        complete: Boolean(milestones[i]?.completed),
      });
    }
    setSegments(next);
  }, [milestones]);

  useLayoutEffect(() => {
    measure();
  }, [measure]);

  useEffect(() => {
    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [measure]);

  // SVG viewport size is whatever the wrap currently is. We keep it in
  // state so the SVG re-renders alongside the segments.
  const [viewport, setViewport] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const wrap = nodesWrapRef.current;
    if (!wrap) return;
    setViewport({ w: wrap.offsetWidth, h: wrap.offsetHeight });
  }, [milestones]);

  const handleNodeClick = (m: ResolvedMilestone) => {
    if (m.auto) {
      // Auto-synced milestones are read-only — flash the node and lock.
      flashNode(m.id, "auto");
      return;
    }
    if (pendingId) return;
    const nowDone = !m.manualDone;
    setPendingId(m.id);
    startTransition(async () => {
      const result = await toggleMilestoneAction(pathId, m.id, nowDone);
      setPendingId(null);
      if ("error" in result) {
        // Surface error inline; revalidatePath in the action will refresh
        // the milestones to their last-known-good state.
        console.error("Failed to toggle milestone:", result.error);
      } else if (nowDone) {
        flashNode(m.id, "synced");
      }
    });
  };

  const flashNode = (milestoneId: string, kind: "synced" | "auto") => {
    const wrap = nodesWrapRef.current;
    if (!wrap) return;
    const node = wrap.querySelector<HTMLElement>(
      `[data-id="${CSS.escape(milestoneId)}"]`,
    );
    if (!node) return;
    const cls = kind === "synced" ? "just-synced" : "just-auto";
    node.classList.add(cls);
    window.setTimeout(() => node.classList.remove(cls), 1100);
  };

  // ── Tooltip handlers ───────────────────────────────────────────────────
  const showTooltipFor = (m: ResolvedMilestone, anchor: HTMLElement) => {
    const tooltip = tooltipRef.current;
    const wrap = nodesWrapRef.current?.parentElement; // .roadmap-rail
    if (!tooltip || !wrap) return;

    const titleEl = tooltip.querySelector<HTMLElement>(".tip-title");
    const directiveEl = tooltip.querySelector<HTMLElement>(".tip-directive");
    const statusEl = tooltip.querySelector<HTMLElement>(".tip-status");
    if (titleEl) titleEl.textContent = m.title;
    if (directiveEl) directiveEl.textContent = m.directive;
    if (statusEl) {
      statusEl.textContent = m.auto
        ? "Auto-synced from your profile"
        : m.manualDone
          ? "Manually checked — click to undo"
          : "Click to mark complete";
    }

    tooltip.hidden = false;
    const wrapRect = wrap.getBoundingClientRect();
    const anchorRect = anchor.getBoundingClientRect();
    const tipRect = tooltip.getBoundingClientRect();

    let left =
      anchorRect.left - wrapRect.left + anchorRect.width / 2 - tipRect.width / 2;
    left = Math.max(8, Math.min(left, wrapRect.width - tipRect.width - 8));
    const top = anchorRect.bottom - wrapRect.top + 10;

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  };

  const hideTooltip = () => {
    const tooltip = tooltipRef.current;
    if (tooltip) tooltip.hidden = true;
  };

  return (
    <section
      className="content-panel mission-control"
      id="missionControl"
      aria-label="Mission Roadmap"
    >
      <header className="mission-head">
        <div className="mission-head-meta">
          <p className="mission-eyebrow">
            <Icon icon={SatelliteDish} /> Mission Control
          </p>
          <h2 className="mission-title">Your Career Roadmap</h2>
          <p className="mission-subtitle">
            {pathLabel} · auto-tuned to your profile
          </p>
        </div>
        <div className="mission-progress">
          <span className="mission-progress-num">
            {completed} / {milestones.length}
          </span>
          <span className="mission-progress-label">Milestones Cleared</span>
        </div>
      </header>

      <div className="roadmap-rail" role="list">
        <svg
          className="roadmap-lines"
          aria-hidden="true"
          viewBox={`0 0 ${viewport.w} ${viewport.h}`}
          width={viewport.w}
          height={viewport.h}
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: viewport.w,
            height: viewport.h,
          }}
        >
          {segments.map((s, i) => (
            <g key={i}>
              <line
                x1={s.x1}
                y1={s.y1}
                x2={s.x2}
                y2={s.y2}
                className="roadmap-line-base"
              />
              <line
                x1={s.x1}
                y1={s.y1}
                x2={s.x2}
                y2={s.y2}
                className={`roadmap-line-glow${s.complete ? " is-complete" : ""}`}
                strokeDasharray={s.length}
                strokeDashoffset={s.complete ? 0 : s.length}
              />
            </g>
          ))}
        </svg>

        <div className="roadmap-nodes" ref={nodesWrapRef}>
          {milestones.map((m, i) => {
            const stateCls = m.completed ? "is-complete" : "is-pending";
            const autoCls = m.auto ? "is-auto" : "";
            const stepNum = i + 1;
            const tag = m.auto
              ? "Auto-synced"
              : m.manualDone
                ? "Checked"
                : "Pending";
            const isPending = pendingId === m.id;
            return (
              <button
                key={m.id}
                type="button"
                className={`roadmap-node ${stateCls} ${autoCls}`.trim()}
                data-id={m.id}
                data-index={i}
                aria-pressed={m.completed}
                aria-label={`Milestone ${stepNum}: ${m.title}`}
                disabled={isPending}
                onClick={() => handleNodeClick(m)}
                onMouseEnter={(event) => showTooltipFor(m, event.currentTarget)}
                onFocus={(event) => showTooltipFor(m, event.currentTarget)}
                onMouseLeave={hideTooltip}
                onBlur={hideTooltip}
              >
                <span className="node-step">{stepNum}</span>
                <span className="node-dot">
                  <Icon icon={faIcon(m.icon)} />
                  <span className="node-check" aria-hidden="true">
                    <Icon icon={Check} />
                  </span>
                </span>
                <span className="node-label">{m.title}</span>
                <span className="node-tag">{tag}</span>
              </button>
            );
          })}
        </div>

        <div
          className="roadmap-tooltip"
          ref={tooltipRef}
          hidden
          role="tooltip"
        >
          <strong className="tip-title" />
          <span className="tip-directive" />
          <span className="tip-status" />
        </div>
      </div>
    </section>
  );
}
