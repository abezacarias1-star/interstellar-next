"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";

import TranscriptUpload from "@/components/profile/TranscriptUpload";
import type { Profile } from "@/lib/profile";
import {
  DEEP_DIVE,
  type DDSection,
  type StatDeepDive,
  type StatKey,
} from "@/lib/profile-deepdive";
import { ArrowLeft, Award } from "lucide-react";
import Icon from "@/components/ui/Icon";
import { faIcon } from "@/components/ui/icon-map";

interface StatDetailModalProps {
  statKey: StatKey;
  profile: Profile;
  onClose: () => void;
  /** Apply a GPA extracted from a transcript uploaded inside the GPA modal. */
  onGpaFromTranscript: (gpa: string) => void;
}

/** Header value comes from live profile data where it exists, otherwise the
 *  deep-dive seed (e.g. the program "CSUP" badge has no profile equivalent). */
function headerValue(
  statKey: StatKey,
  profile: Profile,
  data: StatDeepDive,
): string {
  switch (statKey) {
    case "gpa":
      return profile.gpa.trim() || data.value;
    case "exp":
      return profile.yearsExp.trim() || data.value;
    case "osha":
      return profile.certs.trim() || data.value;
    case "major":
    default:
      return data.value;
  }
}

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

    case "cert-card":
      return (
        <div className="dd-cert-card">
          <div className="dd-cert-header">
            <Icon icon={Award} className="dd-cert-icon" />
            <div>
              <div className="dd-cert-name">{section.certName}</div>
              <div className="dd-cert-issuer">{section.issuedBy}</div>
            </div>
            <span
              className="dd-cert-status"
              style={{
                color: section.statusColor,
                borderColor: section.statusColor,
              }}
            >
              {section.status}
            </span>
          </div>
          <div className="dd-cert-details">
            <div className="dd-cert-row">
              <span>Issued</span>
              <strong>{section.issuedDate}</strong>
            </div>
            <div className="dd-cert-row">
              <span>Credential ID</span>
              <strong className="dd-cert-id">{section.cardNumber}</strong>
            </div>
          </div>
        </div>
      );

    default:
      return null;
  }
}

/**
 * Full-screen glass modal that restores the original stat-card "deep dive"
 * paradigm. Portals to <body> so the fixed inset-0 overlay escapes the
 * .page-content stacking context and paints above the fixed top-nav (the same
 * trap that broke the telemetry modal). Closes on the Back button, Escape, or
 * a backdrop click, with scroll lock + an animated open/close.
 */
export default function StatDetailModal({
  statKey,
  profile,
  onClose,
  onGpaFromTranscript,
}: StatDetailModalProps) {
  const data = DEEP_DIVE[statKey];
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
  // element that opened the dialog — the originating stat tile — per
  // WCAG 2.4.3 (same fix as the employer CandidateModal).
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

  const value = headerValue(statKey, profile, data);
  const panelStyle = { "--dd-accent": data.accent } as CSSProperties;

  const overlay = (
    <div
      className={`dd-overlay is-fullscreen${open ? " dd-open" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${data.title} details`}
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
          <Icon icon={ArrowLeft} /> Back to Profile
        </button>

        <div className="dd-content" style={{ opacity: open ? 1 : 0 }}>
          <header className="dd-header">
            <div className="dd-header-icon">
              <Icon icon={faIcon(data.icon)} />
            </div>
            <div className="dd-header-text">
              <h2 className="dd-title">{data.title}</h2>
              <p className="dd-subtitle">{data.subtitle}</p>
            </div>
            <div className="dd-header-value">{value}</div>
          </header>

          {data.sections.map((section) => (
            <section className="dd-section" key={section.heading}>
              {section.heading ? (
                <h3 className="dd-section-heading">{section.heading}</h3>
              ) : null}
              <SectionBody section={section} />
            </section>
          ))}

          {statKey === "gpa" ? (
            <section className="dd-section">
              <h3 className="dd-section-heading">Update GPA from Transcript</h3>
              <TranscriptUpload
                currentGpa={profile.gpa}
                onApply={(gpa) => {
                  onGpaFromTranscript(gpa);
                  requestClose();
                }}
              />
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );

  return createPortal(overlay, document.body);
}
