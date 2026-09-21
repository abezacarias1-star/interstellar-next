"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";

import type { DDSection } from "@/lib/profile-deepdive";
import type { TalentProfile } from "@/lib/talent";
import { ArrowLeft, Bookmark, X } from "lucide-react";
import Icon from "@/components/ui/Icon";
import { faIcon } from "@/components/ui/icon-map";

interface CandidateModalProps {
  talent: TalentProfile;
  /** Pipeline bookmark state, owned by the launching TalentCard. */
  saved?: boolean;
  /** Save/unsave in flight — disables the bookmark so it stays in lockstep
   *  with the card and can't dispatch overlapping toggles. */
  pending?: boolean;
  onToggleSave?: () => void;
  onClose: () => void;
}

/**
 * Read-only renderer for the shared dd-* section shapes. Mirrors the student
 * StatDetailModal's SectionBody — every branch here is strictly
 * presentational (no editable cells, no upload affordances): employers view
 * candidate data, they never mutate it.
 */
function SectionBody({ section }: { section: DDSection }) {
  switch (section.type) {
    case "text":
      return <p className="dd-text">{section.body}</p>;

    case "table":
    case "gpa-table":
      return (
        <div className="dd-table">
          {section.rows.map((row) => (
            <div className="dd-table-row" key={row.label}>
              <span className="dd-table-label">{row.label}</span>
              <span className="dd-table-value">{row.value}</span>
              {row.note ? (
                <span
                  className={`dd-table-note${
                    row.note === "In Progress" ? " is-progress" : ""
                  }`}
                >
                  {row.note}
                </span>
              ) : null}
            </div>
          ))}
        </div>
      );

    case "tags":
      return (
        <div className="dd-tags">
          {section.items.map((tag) => (
            <span className="dd-tag" key={tag}>
              {tag}
            </span>
          ))}
        </div>
      );

    case "icon-list":
      return (
        <ul className="dd-icon-list">
          {section.items.map((item) => (
            <li className="dd-icon-list-item" key={item.label}>
              <Icon icon={faIcon(item.icon)} />
              <span>{item.label}</span>
            </li>
          ))}
        </ul>
      );

    case "timeline":
      return (
        <div className="dd-timeline">
          {section.items.map((item, i) => (
            <div className="dd-timeline-item" key={`${item.role}-${item.date}`}>
              <div className="dd-timeline-line">
                <div
                  className="dd-timeline-dot"
                  style={{
                    background: item.color,
                    boxShadow: `0 0 8px ${item.color}`,
                  }}
                />
                {i < section.items.length - 1 ? (
                  <div className="dd-timeline-connector" />
                ) : null}
              </div>
              <div className="dd-timeline-body">
                <div className="dd-timeline-header">
                  <span className="dd-timeline-role">{item.role}</span>
                  <span className="dd-timeline-date">{item.date}</span>
                </div>
                <div className="dd-timeline-org">
                  <Icon icon={faIcon(item.icon)} style={{ color: item.color }} />{" "}
                  {item.org}
                </div>
                <p className="dd-timeline-desc">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      );

    default:
      return null;
  }
}

/**
 * Full-screen glass deep-dive for a candidate — the employer-side mirror of
 * the student StatDetailModal. Portals to <body> so the fixed inset-0
 * overlay escapes the .page-content stacking context and paints above the
 * fixed top-nav (the same trap that broke the telemetry modal). Closes on
 * the Back button, Escape, or a backdrop click, with scroll lock + an
 * animated open/close.
 *
 * READ-ONLY by design: unlike the student modal there is no transcript
 * uploader, no edit buttons, and no editable fields here.
 */
export default function CandidateModal({
  talent,
  saved = false,
  pending = false,
  onToggleSave,
  onClose,
}: CandidateModalProps) {
  const [open, setOpen] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const closingRef = useRef(false);

  // Animated close: fade/un-blur out, then unmount via onClose.
  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setOpen(false);
    window.setTimeout(onClose, 260);
  }, [onClose]);

  // Mount: lock body scroll, trigger the open transition on the next frame,
  // and move focus to the Back button. On unmount, focus returns to the
  // element that opened the dialog (WCAG 2.4.3 — a deliberate improvement
  // over the student StatDetailModal, which drops focus to <body>).
  useEffect(() => {
    const trigger =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const raf = requestAnimationFrame(() => setOpen(true));
    const focusT = window.setTimeout(() => closeBtnRef.current?.focus(), 60);
    return () => {
      document.body.style.overflow = prevOverflow;
      cancelAnimationFrame(raf);
      window.clearTimeout(focusT);
      trigger?.focus();
    };
  }, []);

  // Escape closes.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") requestClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [requestClose]);

  if (typeof document === "undefined") return null;

  const { deepDive } = talent;
  const panelStyle = { "--dd-accent": deepDive.accent } as CSSProperties;

  const overlay = (
    <div
      className={`dd-overlay is-fullscreen${open ? " dd-open" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${talent.name} — candidate profile`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div className="dd-panel" style={panelStyle}>
        <button
          type="button"
          className="dd-close-btn"
          ref={closeBtnRef}
          onClick={requestClose}
        >
          <Icon icon={ArrowLeft} /> Back to Radar
        </button>

        <button
          type="button"
          className="dd-x-btn"
          aria-label="Close candidate profile"
          title="Close"
          onClick={requestClose}
        >
          <Icon icon={X} />
        </button>

        {onToggleSave ? (
          <button
            type="button"
            className={`talent-save-btn talent-save-btn--modal${
              saved ? " is-saved" : ""
            }`}
            aria-pressed={saved}
            aria-busy={pending}
            disabled={pending}
            aria-label={
              saved
                ? `Remove ${talent.name} from pipeline`
                : `Save ${talent.name} to pipeline`
            }
            title={saved ? "Remove from pipeline" : "Save to pipeline"}
            onClick={onToggleSave}
          >
            <Icon
              icon={Bookmark}
              className={saved ? "icon-filled" : undefined}
              />
          </button>
        ) : null}

        <div className="dd-content" style={{ opacity: open ? 1 : 0 }}>
          <header className="dd-header">
            <div className="dd-header-icon">
              <Icon icon={faIcon(deepDive.icon)} />
            </div>
            <div className="dd-header-text">
              <h2 className="dd-title">{talent.name}</h2>
              <p className="dd-subtitle">{deepDive.subtitle}</p>
            </div>
            <div className="dd-header-value" title="Cumulative GPA">
              {talent.gpa}
            </div>
          </header>

          {deepDive.sections.map((section) => (
            <section className="dd-section" key={section.heading}>
              {section.heading ? (
                <h3 className="dd-section-heading">{section.heading}</h3>
              ) : null}
              <SectionBody section={section} />
            </section>
          ))}
        </div>
      </div>
    </div>
  );

  return createPortal(overlay, document.body);
}
