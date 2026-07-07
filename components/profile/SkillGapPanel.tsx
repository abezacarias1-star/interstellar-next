"use client";

import { useCallback, useEffect, useState } from "react";

import { useStreamingText } from "@/hooks/useStreamingText";
import {
  parseSkillGapJson,
  SKILL_GAP_BUDGET,
  type GapPriority,
  type GrowthStep,
  type SavedSkillGapAnalysis,
  type SkillGapAnalysis,
  type SkillGapItem,
  type SkillGapMatch,
} from "@/lib/skill-gap";
import { Clock, Lightbulb, Link2, Map, Pen, RefreshCw, TrendingUp, TriangleAlert, Zap, ZoomIn } from "lucide-react";
import Icon from "@/components/ui/Icon";
import { faIcon } from "@/components/ui/icon-map";

interface SkillGapPanelProps {
  initialAnalysis: SavedSkillGapAnalysis | null;
  isStale: boolean;
}

type View =
  | { kind: "empty" }
  | { kind: "input"; prefilled: boolean }
  | { kind: "analyzing" }
  | {
      kind: "result";
      analysis: SkillGapAnalysis;
      jobTitle: string;
      company: string;
      jdText: string;
      stale: boolean;
    }
  | { kind: "error"; message: string };

function initialView(
  initialAnalysis: SavedSkillGapAnalysis | null,
  isStale: boolean,
): View {
  if (!initialAnalysis) return { kind: "empty" };
  return {
    kind: "result",
    analysis: initialAnalysis.result,
    jobTitle: initialAnalysis.jobTitle,
    company: initialAnalysis.company,
    jdText: initialAnalysis.jdText,
    stale: isStale,
  };
}

export default function SkillGapPanel({
  initialAnalysis,
  isStale,
}: SkillGapPanelProps) {
  const [view, setView] = useState<View>(() =>
    initialView(initialAnalysis, isStale),
  );
  const [jdText, setJdText] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const { start } = useStreamingText();

  // Open input panel — `prefill` carries forward last-run values when the
  // user clicks Re-analyze / Change Job Description; cleared otherwise.
  const openInput = useCallback(
    (prefill: boolean) => {
      if (prefill && view.kind === "result") {
        setJdText(view.jdText);
        setJobTitle(view.jobTitle);
        setCompany(view.company);
      } else {
        setJdText("");
        setJobTitle("");
        setCompany("");
      }
      setView({ kind: "input", prefilled: prefill });
    },
    [view],
  );

  const cancelInput = useCallback(() => {
    if (initialAnalysis) {
      setView({
        kind: "result",
        analysis: initialAnalysis.result,
        jobTitle: initialAnalysis.jobTitle,
        company: initialAnalysis.company,
        jdText: initialAnalysis.jdText,
        stale: isStale,
      });
    } else {
      setView({ kind: "empty" });
    }
  }, [initialAnalysis, isStale]);

  const runAnalysis = useCallback(async () => {
    if (jdText.trim().length < SKILL_GAP_BUDGET.jdMinChars) return;

    setView({ kind: "analyzing" });
    let acc = "";
    let succeeded = false;

    await start({
      url: "/api/stella/skill-gap",
      body: {
        jdText: jdText.trim(),
        jobTitle: jobTitle.trim(),
        company: company.trim(),
      },
      onToken: (cumulative) => {
        acc = cumulative;
      },
      onDone: (finalText) => {
        const parsed = parseSkillGapJson(finalText);
        if (!parsed) {
          setView({
            kind: "error",
            message:
              "Stella couldn't parse the role. Try again — sometimes a re-run produces cleaner output.",
          });
          return;
        }
        succeeded = true;
        setView({
          kind: "result",
          analysis: parsed,
          jobTitle: jobTitle.trim(),
          company: company.trim(),
          jdText: jdText.trim(),
          stale: false,
        });
      },
      onError: (msg) => {
        setView({ kind: "error", message: msg });
      },
    });

    // Defensive — onDone should always fire for a 2xx response. If the
    // stream completed without onDone being called (shouldn't happen),
    // try one last parse from the accumulator.
    if (!succeeded && view.kind === "analyzing" && acc) {
      const parsed = parseSkillGapJson(acc);
      if (parsed) {
        setView({
          kind: "result",
          analysis: parsed,
          jobTitle: jobTitle.trim(),
          company: company.trim(),
          jdText: jdText.trim(),
          stale: false,
        });
      }
    }
  }, [jdText, jobTitle, company, start, view.kind]);

  return (
    <div className="skill-gap-section content-panel" id="skillGapSection">
      <div className="sg-header">
        <div className="sg-header-icon">
          <Icon icon={Map} />
        </div>
        <div className="sg-header-text">
          <h2>Career Roadmap</h2>
          <p>
            Paste a job description and Stella maps your profile against the
            role in seconds.
          </p>
        </div>
        <div className="sg-header-actions">
          {view.kind === "empty" ? (
            <button
              type="button"
              className="btn-primary sg-trigger-btn"
              onClick={() => openInput(false)}
            >
              <Icon icon={ZoomIn} /> Analyze Internship
            </button>
          ) : view.kind === "result" ? (
            <button
              type="button"
              className="btn-primary sg-trigger-btn"
              onClick={() => openInput(true)}
            >
              <Icon icon={RefreshCw} /> Re-analyze
            </button>
          ) : null}
        </div>
      </div>

      {view.kind === "input" ? (
        <InputPanel
          jdText={jdText}
          jobTitle={jobTitle}
          company={company}
          onJdTextChange={setJdText}
          onJobTitleChange={setJobTitle}
          onCompanyChange={setCompany}
          onCancel={cancelInput}
          onRun={runAnalysis}
        />
      ) : null}

      {view.kind === "analyzing" ? <AnalyzingState /> : null}

      {view.kind === "error" ? (
        <ErrorState
          message={view.message}
          onRetry={() => openInput(true)}
          onCancel={cancelInput}
        />
      ) : null}

      {view.kind === "result" ? (
        <ResultView
          view={view}
          onChangeJd={() => openInput(true)}
        />
      ) : null}
    </div>
  );
}

// ── Input panel ────────────────────────────────────────────────────────────

interface InputPanelProps {
  jdText: string;
  jobTitle: string;
  company: string;
  onJdTextChange: (value: string) => void;
  onJobTitleChange: (value: string) => void;
  onCompanyChange: (value: string) => void;
  onCancel: () => void;
  onRun: () => void;
}

function InputPanel({
  jdText,
  jobTitle,
  company,
  onJdTextChange,
  onJobTitleChange,
  onCompanyChange,
  onCancel,
  onRun,
}: InputPanelProps) {
  const charCount = jdText.length;
  const tooShort = charCount < SKILL_GAP_BUDGET.jdMinChars;
  const overLimit = charCount > SKILL_GAP_BUDGET.jdMaxChars;

  return (
    <div className="mt-4 rounded-xl border border-white/10 bg-brand-navy-deep/95 p-4 ring-1 ring-white/[0.06]">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input
          type="text"
          value={jobTitle}
          onChange={(e) => onJobTitleChange(e.target.value)}
          placeholder="Job Title (e.g. Construction Intern)"
          maxLength={SKILL_GAP_BUDGET.jobTitleMaxChars}
          className="
            rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2
            text-sm text-white placeholder:text-white/40
            focus:border-brand-sapphire focus:outline-none
            focus:ring-2 focus:ring-brand-sapphire/40 transition
          "
        />
        <input
          type="text"
          value={company}
          onChange={(e) => onCompanyChange(e.target.value)}
          placeholder="Company (optional)"
          maxLength={SKILL_GAP_BUDGET.companyMaxChars}
          className="
            rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2
            text-sm text-white placeholder:text-white/40
            focus:border-brand-sapphire focus:outline-none
            focus:ring-2 focus:ring-brand-sapphire/40 transition
          "
        />
      </div>
      <textarea
        value={jdText}
        onChange={(e) => onJdTextChange(e.target.value)}
        placeholder="Paste the full job description here — Stella will scan it for required skills, tools, and qualifications…"
        rows={8}
        className="
          mt-2 w-full rounded-lg border border-white/10 bg-white/[0.04]
          px-3 py-2 text-sm text-white placeholder:text-white/40 leading-relaxed
          focus:border-brand-sapphire focus:outline-none
          focus:ring-2 focus:ring-brand-sapphire/40 transition
        "
      />
      <div className="mt-2 flex items-center justify-between text-xs text-white/60">
        <span>
          <span className={overLimit ? "text-red-300" : ""}>{charCount}</span> /{" "}
          {SKILL_GAP_BUDGET.jdMaxChars} characters
        </span>
        {tooShort ? (
          <span className="text-amber-300">
            Paste at least {SKILL_GAP_BUDGET.jdMinChars} characters
          </span>
        ) : null}
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-3 py-1.5 text-xs font-medium text-white/70 hover:text-white transition"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onRun}
          disabled={tooShort || overLimit}
          className="
            flex items-center gap-1.5 rounded-lg bg-brand-sapphire
            px-3 py-1.5 text-xs font-medium text-white
            shadow-[0_2px_8px_rgba(30,109,255,0.3)]
            hover:bg-brand-sapphire-soft
            disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none
            transition
          "
        >
          <Icon icon={Zap} /> Run Skill Gap Analysis
        </button>
      </div>
    </div>
  );
}

// ── Analyzing state ────────────────────────────────────────────────────────

function AnalyzingState() {
  return (
    <div
      className="sg-analyzing-skeleton"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">
        Stella is reviewing this role against your profile…
      </span>
      <div className="sg-analyzing-skeleton__head">
        <div className="is-skeleton is-skeleton-circle sg-analyzing-skeleton__ring" />
        <div className="sg-analyzing-skeleton__title">
          <div
            className="is-skeleton is-skeleton-line is-skeleton-line--lg"
            style={{ width: "55%" }}
          />
          <div
            className="is-skeleton is-skeleton-line"
            style={{ width: "85%" }}
          />
          <div
            className="is-skeleton is-skeleton-line"
            style={{ width: "70%" }}
          />
        </div>
      </div>
      <div className="sg-analyzing-skeleton__grid">
        <div className="is-skeleton is-skeleton-block sg-analyzing-skeleton__col" />
        <div className="is-skeleton is-skeleton-block sg-analyzing-skeleton__col" />
        <div className="is-skeleton is-skeleton-block sg-analyzing-skeleton__col" />
      </div>
    </div>
  );
}

function ErrorState({
  message,
  onRetry,
  onCancel,
}: {
  message: string;
  onRetry: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      className="
        mt-4 rounded-xl border border-red-400/30 bg-red-500/10
        p-4 text-sm text-red-100
      "
      role="alert"
    >
      <div className="flex items-start gap-2">
        <Icon icon={TriangleAlert} className="mt-0.5" />
        <div className="flex-1">
          <p>{message}</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-white/70 hover:text-white transition"
            >
              Dismiss
            </button>
            <button
              type="button"
              onClick={onRetry}
              className="
                flex items-center gap-1.5 rounded-lg bg-brand-sapphire
                px-3 py-1.5 text-xs font-medium text-white
                hover:bg-brand-sapphire-soft transition
              "
            >
              <Icon icon={RefreshCw} /> Try again
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Result view ────────────────────────────────────────────────────────────

interface ResultViewProps {
  view: Extract<View, { kind: "result" }>;
  onChangeJd: () => void;
}

function ResultView({ view, onChangeJd }: ResultViewProps) {
  const { analysis, jobTitle, company, stale } = view;
  const score = analysis.matchScore;
  const ringHex =
    score >= 75 ? "#4ade80" : score >= 50 ? "#fbbf24" : "#f87171";
  const titleLine =
    (analysis.jobTitle || jobTitle || "This Role") +
    (company ? ` — ${company}` : "");

  return (
    <div className="mt-4 flex flex-col gap-4">
      {stale ? (
        <div
          className="
            flex items-center justify-between gap-3 rounded-lg
            border border-amber-400/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-100
          "
        >
          <span>
            <Icon icon={RefreshCw} className="mr-2" />
            Your profile was updated since this analysis.
          </span>
          <button
            type="button"
            onClick={onChangeJd}
            className="text-amber-100 underline hover:text-white transition"
          >
            Re-analyze now
          </button>
        </div>
      ) : null}

      <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
        <RadialScore score={score} hex={ringHex} />
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-white">{titleLine}</h3>
          {analysis.roleContext ? (
            <p className="mt-1 text-sm leading-relaxed text-white/75">
              {analysis.roleContext}
            </p>
          ) : null}
          <button
            type="button"
            onClick={onChangeJd}
            className="
              mt-3 inline-flex items-center gap-1.5 rounded-lg
              border border-white/10 bg-white/[0.04] px-3 py-1.5
              text-xs font-medium text-white/85
              hover:bg-white/[0.08] transition
            "
          >
            <Icon icon={Pen} /> Change Job Description
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChecklistColumn
          accent="green"
          icon="fa-check-circle"
          title="You Already Have"
          count={analysis.matches.length}
          empty="No direct matches detected."
        >
          {analysis.matches.map((m, i) => (
            <MatchItem key={i} item={m} />
          ))}
        </ChecklistColumn>

        <ChecklistColumn
          accent="amber"
          icon="fa-exclamation-triangle"
          title="Skill Gaps"
          count={analysis.gaps.length}
          empty="No critical gaps found."
        >
          {analysis.gaps.map((g, i) => (
            <GapItem key={i} item={g} />
          ))}
        </ChecklistColumn>

        <ChecklistColumn
          accent="blue"
          icon="fa-route"
          title="Growth Path"
          count={analysis.growthPath.length}
          empty="No suggestions available."
        >
          {analysis.growthPath.map((s, i) => (
            <GrowthItem key={i} item={s} />
          ))}
        </ChecklistColumn>
      </div>
    </div>
  );
}

// ── Radial score ring ─────────────────────────────────────────────────────
//
// SVG: 100x100 viewBox, circle r=44 centered at (50,50). Circumference is
// 2πr ≈ 276.46. Animated via stroke-dashoffset starting at full
// circumference (empty ring) and easing to the target offset on mount.

function RadialScore({ score, hex }: { score: number; hex: string }) {
  const r = 44;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - score / 100);
  const [animatedOffset, setAnimatedOffset] = useState(circumference);

  useEffect(() => {
    // Wait one frame so the transition runs from full → target.
    const id = requestAnimationFrame(() => setAnimatedOffset(offset));
    return () => cancelAnimationFrame(id);
  }, [offset]);

  return (
    <div className="relative h-32 w-32 shrink-0">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="6"
        />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={hex}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference.toFixed(2)}
          strokeDashoffset={animatedOffset.toFixed(2)}
          style={{
            transition:
              "stroke-dashoffset 1.1s cubic-bezier(0.25, 1, 0.5, 1)",
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="text-3xl font-bold"
          style={{ color: hex }}
        >
          {score}%
        </span>
        <span className="text-[10px] uppercase tracking-wider text-white/60">
          match
        </span>
      </div>
    </div>
  );
}

// ── Checklist columns ──────────────────────────────────────────────────────

interface ChecklistColumnProps {
  accent: "green" | "amber" | "blue";
  icon: string;
  title: string;
  count: number;
  empty: string;
  children: React.ReactNode;
}

const ACCENT_CLASSES: Record<ChecklistColumnProps["accent"], string> = {
  green: "border-emerald-400/30 text-emerald-300",
  amber: "border-amber-400/30 text-amber-300",
  blue: "border-sky-400/30 text-sky-300",
};

function ChecklistColumn({
  accent,
  icon,
  title,
  count,
  empty,
  children,
}: ChecklistColumnProps) {
  const hasItems = count > 0;
  return (
    <div
      className={`
        flex flex-col rounded-xl border bg-brand-navy-deep/60
        p-4 ring-1 ring-white/[0.04] ${ACCENT_CLASSES[accent]}
      `}
    >
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <Icon icon={faIcon(icon)} />
        <span>{title}</span>
        <span className="ml-auto rounded-full bg-white/10 px-2 py-0.5 text-xs text-white/80">
          {count}
        </span>
      </div>
      <div className="flex flex-col gap-3 text-sm text-white/85">
        {hasItems ? children : <p className="text-white/50">{empty}</p>}
      </div>
    </div>
  );
}

function MatchItem({ item }: { item: SkillGapMatch }) {
  return (
    <div>
      <p className="font-medium text-white">{item.skill}</p>
      {item.note ? (
        <p className="mt-0.5 text-xs leading-relaxed text-white/65">
          {item.note}
        </p>
      ) : null}
    </div>
  );
}

const PRIORITY_BADGE: Record<GapPriority, { label: string; className: string }> = {
  high: {
    label: "HIGH",
    className: "bg-red-500/20 text-red-200 ring-1 ring-red-400/30",
  },
  medium: {
    label: "MED",
    className: "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/30",
  },
  low: {
    label: "LOW",
    className: "bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/30",
  },
};

function GapItem({ item }: { item: SkillGapItem }) {
  const badge = PRIORITY_BADGE[item.priority];
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-white">{item.skill}</span>
        <span
          className={`rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${badge.className}`}
        >
          {badge.label}
        </span>
        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-200 ring-1 ring-emerald-400/30">
          <Icon icon={TrendingUp} className="mr-1" />
          +{item.boostPct}% match
        </span>
      </div>
      {item.note ? (
        <p className="mt-0.5 text-xs leading-relaxed text-white/65">
          {item.note}
        </p>
      ) : null}
    </div>
  );
}

function GrowthItem({ item }: { item: GrowthStep }) {
  return (
    <div>
      <p className="font-medium text-white">
        <Icon icon={Lightbulb} className="mr-1.5 text-amber-300" />
        {item.action}
      </p>
      {item.resource || item.timeframe ? (
        <p className="mt-1 flex flex-wrap gap-3 text-[11px] text-white/55">
          {item.resource ? (
            <span>
              <Icon icon={Link2} className="mr-1" />
              {item.resource}
            </span>
          ) : null}
          {item.timeframe ? (
            <span>
              <Icon icon={Clock} className="mr-1" />
              {item.timeframe}
            </span>
          ) : null}
        </p>
      ) : null}
      {item.impact ? (
        <p className="mt-0.5 text-xs leading-relaxed text-white/65">
          {item.impact}
        </p>
      ) : null}
    </div>
  );
}
