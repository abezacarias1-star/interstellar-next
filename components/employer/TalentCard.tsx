"use client";

import { useState, useTransition, type CSSProperties } from "react";

import { setCandidateSavedAction } from "@/app/employer/actions";
import CandidateModal from "@/components/employer/CandidateModal";
import type { TalentProfile } from "@/lib/talent";
import { Bookmark, GraduationCap, Landmark, Star } from "lucide-react";
import Icon from "@/components/ui/Icon";

interface TalentCardProps {
  talent: TalentProfile;
  /** Whether this candidate is already in the employer's pipeline. */
  initialSaved?: boolean;
  /** Entrance stagger offset (seconds) within the grid cascade. */
  enterDelay?: number;
}

/** "Jordan Reyes" → "JR". Avatar placeholder until candidate photos exist. */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

export default function TalentCard({
  talent,
  initialSaved = false,
  enterDelay = 0,
}: TalentCardProps) {
  // Each card owns its deep-dive modal. The button is the keyboard-accessible
  // trigger; the card-level click is a redundant pointer affordance (clicks on
  // the button bubble here too — opening twice is an idempotent no-op).
  const [isModalOpen, setIsModalOpen] = useState(false);
  const openModal = () => setIsModalOpen(true);

  // Pipeline bookmark — optimistic: flip the visual state immediately, then
  // confirm against the server action and revert if it failed. State lives
  // here so the card and the modal's bookmark stay in lockstep.
  const [saved, setSaved] = useState(initialSaved);
  const [isSaving, startSaveTransition] = useTransition();

  // Re-entrancy guard: while a save/unsave is in flight, ignore further
  // clicks (the buttons are also disabled below). Without this, a rapid
  // save→unsave fires two server actions that can resolve out of order and
  // leave the optimistic state contradicting the database.
  const toggleSave = () => {
    if (isSaving) return;
    const next = !saved;
    setSaved(next);
    startSaveTransition(async () => {
      const result = await setCandidateSavedAction(talent.id, next);
      if ("error" in result) setSaved(!next);
    });
  };

  const gpaValue = Number.parseFloat(talent.gpa);
  const isHighGpa = Number.isFinite(gpaValue) && gpaValue >= 3.8;

  return (
    <>
      <article
        className="talent-card"
        style={{ "--enter-delay": `${enterDelay}s` } as CSSProperties}
        onClick={openModal}
      >
        <div className="talent-card-head">
          <div className="talent-avatar" aria-hidden="true">
            {initials(talent.name)}
          </div>
          <div className="talent-id">
            <h3 className="talent-name">{talent.name}</h3>
            <p className="talent-school">
              <Icon icon={Landmark} />{" "}
              {talent.university}
            </p>
          </div>
          <span
            className={`talent-gpa${isHighGpa ? " talent-gpa--high" : ""}`}
            title="Cumulative GPA"
          >
            <Icon icon={Star} /> {talent.gpa}
            <span className="sr-only">GPA</span>
          </span>
        </div>

        <p className="talent-major">
          <Icon icon={GraduationCap} />{" "}
          {talent.major}
        </p>

        <ul className="talent-skills" aria-label="Key skills">
          {talent.skills.map((skill) => (
            <li key={skill} className="talent-skill-pill">
              {skill}
            </li>
          ))}
        </ul>

        <div className="talent-card-footer">
          <span className="talent-year">{talent.classYear}</span>
          <div className="talent-card-actions">
            {/* stopPropagation: bookmarking must not open the modal. */}
            <button
              type="button"
              className={`talent-save-btn${saved ? " is-saved" : ""}`}
              aria-pressed={saved}
              aria-busy={isSaving}
              disabled={isSaving}
              aria-label={
                saved
                  ? `Remove ${talent.name} from pipeline`
                  : `Save ${talent.name} to pipeline`
              }
              title={saved ? "Remove from pipeline" : "Save to pipeline"}
              onClick={(event) => {
                event.stopPropagation();
                toggleSave();
              }}
            >
              <Icon
                icon={Bookmark}
                className={saved ? "icon-filled" : undefined}
                />
            </button>
            {/* Accessible name starts with the visible text (WCAG 2.5.3). */}
            <button
              type="button"
              className="talent-view-btn"
              aria-label={`View Profile — ${talent.name}`}
              aria-haspopup="dialog"
              onClick={openModal}
            >
              View Profile
            </button>
          </div>
        </div>
      </article>

      {isModalOpen ? (
        <CandidateModal
          talent={talent}
          saved={saved}
          pending={isSaving}
          onToggleSave={toggleSave}
          onClose={() => setIsModalOpen(false)}
        />
      ) : null}
    </>
  );
}
