"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import StatDetailModal from "@/components/profile/StatDetailModal";
import { evaluateStrength, type Profile } from "@/lib/profile";
import type { StatKey } from "@/lib/profile-deepdive";

interface ProfileHeaderProps {
  profile: Profile;
  isEditing: boolean;
  onEditToggle: () => void;
  onFieldChange: <K extends keyof Profile>(key: K, value: Profile[K]) => void;
  onAvatarSelect: (file: File) => void;
  onBannerSelect: (file: File) => void;
  /**
   * Apply a GPA extracted from an uploaded transcript. The owner updates
   * local profile state and persists it to Supabase.
   */
  onGpaFromTranscript: (gpa: string) => void;
  /**
   * Optional handler invoked when an incomplete strength-step pill is
   * clicked. Receives the step's `id` (matches `StrengthStep.id`). Owners
   * typically: enable edit mode + scroll/focus the relevant input.
   */
  onJumpToStep?: (stepId: string) => void;
}

const RING_CIRCUMFERENCE = 125.66;

export default function ProfileHeader({
  profile,
  isEditing,
  onEditToggle,
  onFieldChange,
  onAvatarSelect,
  onBannerSelect,
  onGpaFromTranscript,
  onJumpToStep,
}: ProfileHeaderProps) {
  const { pct } = evaluateStrength(profile);
  const dashOffset = RING_CIRCUMFERENCE * (1 - pct / 100);

  // Which stat card's full-screen deep-dive modal is open (null = none).
  // Clicking a card no longer expands the grid — it launches StatDetailModal.
  const [activeStat, setActiveStat] = useState<StatKey | null>(null);

  // Entering edit mode dismisses any open deep-dive so the user can focus on
  // the editable stat values.
  useEffect(() => {
    if (isEditing) setActiveStat(null);
  }, [isEditing]);

  const subtitle =
    pct >= 90
      ? "Profile launch-ready. Recruiters can lock onto your signal."
      : pct >= 60
        ? "Solid orbit — finish a few more steps to hit peak visibility."
        : pct >= 30
          ? "You're picking up speed. Keep filling out your profile."
          : "Complete your profile to get discovered.";

  const handleBanner = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onBannerSelect(file);
  };
  const handleAvatar = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onAvatarSelect(file);
  };

  return (
    <>
      <section className="profile-hero content-panel fade-in-up">
        <div
          className="profile-hero-banner"
          id="profileHeroBanner"
          style={
            profile.bannerSrc
              ? {
                  backgroundImage: `url(${profile.bannerSrc})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }
              : undefined
          }
        >
          <label className="banner-upload-overlay" htmlFor="bannerUpload">
            <i className="fas fa-camera" />
            <span>Update Cover</span>
          </label>
          <input
            type="file"
            id="bannerUpload"
            accept="image/*"
            style={{ display: "none" }}
            onChange={handleBanner}
          />
        </div>

        <div className="profile-hero-body">
          <div className="profile-avatar-wrap">
            <div
              className="profile-avatar"
              id="profileAvatar"
              style={
                profile.avatarSrc
                  ? {
                      backgroundImage: `url(${profile.avatarSrc})`,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    }
                  : undefined
              }
            >
              {profile.avatarSrc ? null : <i className="fas fa-hard-hat" />}
            </div>
            <label
              className="avatar-upload-label"
              htmlFor="avatarUpload"
              title="Change photo"
            >
              <i className="fas fa-camera" />
            </label>
            <input
              type="file"
              id="avatarUpload"
              accept="image/*"
              style={{ display: "none" }}
              onChange={handleAvatar}
            />
          </div>

          <div className="profile-hero-info">
            <div className="profile-name-row">
              <h1
                className="profile-name"
                id="profileName"
                contentEditable={isEditing}
                spellCheck={false}
                suppressContentEditableWarning
                onBlur={(event) =>
                  onFieldChange("name", event.currentTarget.textContent ?? "")
                }
              >
                {profile.name}
              </h1>
              <span className="profile-status-badge" id="profileStatusBadge">
                <span className="status-dot" />
                <span
                  id="profileStatusText"
                  contentEditable={isEditing}
                  spellCheck={false}
                  suppressContentEditableWarning
                  onBlur={(event) =>
                    onFieldChange(
                      "statusText",
                      event.currentTarget.textContent ?? "",
                    )
                  }
                >
                  {profile.statusText}
                </span>
              </span>
            </div>
            <p
              className="profile-tagline"
              id="profileTagline"
              contentEditable={isEditing}
              spellCheck={false}
              suppressContentEditableWarning
              onBlur={(event) =>
                onFieldChange("tagline", event.currentTarget.textContent ?? "")
              }
            >
              {profile.tagline}
            </p>
            <p
              className="profile-university"
              id="profileUniversity"
              contentEditable={isEditing}
              spellCheck={false}
              suppressContentEditableWarning
              onBlur={(event) =>
                onFieldChange(
                  "university",
                  event.currentTarget.textContent ?? "",
                )
              }
            >
              <i className="fas fa-university" /> {profile.university}
            </p>
          </div>

          <div className="profile-hero-actions">
            {/* `inline-flex items-center gap-2` gives the icon clean breathing
                room from the label so it matches the Resume Builder anchor's
                spacing (whose JSX whitespace produces the same effect). */}
            <button
              type="button"
              className="btn-primary inline-flex items-center gap-2"
              id="editToggleBtn"
              onClick={onEditToggle}
            >
              <i
                className={`fas ${isEditing ? "fa-check" : "fa-pen"}`}
                id="editToggleIcon"
              />
              <span id="editToggleLabel">
                {isEditing ? "Save Changes" : "Edit Profile"}
              </span>
            </button>
            <a href="/resume" className="btn-ghost profile-resume-btn">
              <i className="fas fa-file-alt" /> Resume Builder
            </a>
          </div>
        </div>
      </section>

      <div className="profile-quick-stats fade-in-up" id="profileQuickStats">
        <StatCard
          id="statCardGPA"
          stat="gpa"
          icon="fa-star"
          value={profile.gpa}
          label="GPA"
          isEditing={isEditing}
          onChange={(value) => onFieldChange("gpa", value)}
          fieldId="statGPA"
          onOpen={() => setActiveStat("gpa")}
        />
        <StatCard
          id="statCardMajor"
          stat="major"
          icon="fa-hard-hat"
          value={profile.major}
          label="Major"
          isEditing={isEditing}
          onChange={(value) => onFieldChange("major", value)}
          fieldId="statMajor"
          onOpen={() => setActiveStat("major")}
        />
        <StatCard
          id="statCardExp"
          stat="exp"
          icon="fa-briefcase"
          value={profile.yearsExp}
          label="Experience"
          isEditing={isEditing}
          onChange={(value) => onFieldChange("yearsExp", value)}
          fieldId="statYearsExp"
          onOpen={() => setActiveStat("exp")}
        />
        <StatCard
          id="statCardOsha"
          stat="osha"
          icon="fa-certificate"
          value={profile.certs}
          label="Top Certification"
          isEditing={isEditing}
          onChange={(value) => onFieldChange("certs", value)}
          fieldId="statCerts"
          onOpen={() => setActiveStat("osha")}
        />
      </div>

      {pct >= 100 ? (
        /* Every checklist step is done: collapse into a slim celebratory bar
           and surface next-level suggestions instead of the big meter. */
        <div
          className="profile-strength profile-strength-complete fade-in-up"
          id="profileStrength"
        >
          <div className="ps-complete-check" aria-hidden="true">
            <i className="fas fa-check" />
          </div>
          <div className="ps-complete-text">
            <span className="ps-complete-title">Profile complete</span>
            <span className="ps-complete-sub" id="psSubtitle">
              Launch-ready — recruiters can lock onto your signal.
            </span>
          </div>
          <div className="ps-steps ps-complete-next" id="psSteps">
            <span className="ps-next-label">Next up</span>
            <button
              type="button"
              className="ps-step"
              onClick={() => onJumpToStep?.("projects")}
            >
              <i className="fas fa-plus" aria-hidden="true" />
              <span>Add a featured project</span>
            </button>
            <button
              type="button"
              className="ps-step"
              onClick={() => onJumpToStep?.("status")}
            >
              <i className="fas fa-plus" aria-hidden="true" />
              <span>Refresh your status</span>
            </button>
            <a className="ps-step" href="/resume">
              <i className="fas fa-file-alt" aria-hidden="true" />
              <span>Polish your resume</span>
            </a>
          </div>
        </div>
      ) : (
        <div className="profile-strength fade-in-up" id="profileStrength">
          <div className="ps-ring-col">
            <div className="ps-ring-wrap">
              <svg
                className="ps-ring-svg"
                viewBox="0 0 52 52"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  className="ps-ring-track"
                  cx="26"
                  cy="26"
                  r="20"
                />
                <circle
                  className="ps-ring-fill"
                  id="psRingFill"
                  cx="26"
                  cy="26"
                  r="20"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <div className="ps-ring-center">
                <span className="ps-pct" id="psPct">
                  {pct}%
                </span>
                <span className="ps-ring-sub">strength</span>
              </div>
            </div>
            <div className="ps-text-col">
              <div className="ps-title">Profile Strength</div>
              <div className="ps-subtitle" id="psSubtitle">
                {subtitle}
              </div>
            </div>
          </div>
          <StrengthSteps profile={profile} onJumpToStep={onJumpToStep} />
        </div>
      )}

      {activeStat ? (
        <StatDetailModal
          statKey={activeStat}
          profile={profile}
          onClose={() => setActiveStat(null)}
          onGpaFromTranscript={onGpaFromTranscript}
        />
      ) : null}
    </>
  );
}

interface StatCardProps {
  id: string;
  stat: string;
  icon: string;
  value: string;
  label: string;
  isEditing: boolean;
  onChange: (value: string) => void;
  fieldId: string;
  /** Open this stat's full-screen deep-dive modal (view mode only). */
  onOpen: () => void;
}

function StatCard({
  id,
  stat,
  icon,
  value,
  label,
  isEditing,
  onChange,
  fieldId,
  onOpen,
}: StatCardProps) {
  // View mode: clicking the card opens its deep-dive modal. Edit mode: clicks
  // belong to the contentEditable value, so the card click is a no-op.
  const handleCardClick = () => {
    if (!isEditing) onOpen();
  };

  // Keyboard a11y: Enter / Space opens the modal when not editing. We only opt
  // into role="button" + tabIndex out of edit mode so the contentEditable
  // child stays the natural focus target while editing.
  const handleCardKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (isEditing) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen();
    }
  };

  return (
    <div
      className="stat-card stat-card-clickable"
      id={id}
      data-stat={stat}
      title={isEditing ? undefined : `Open ${label} details`}
      onClick={handleCardClick}
      onKeyDown={handleCardKeyDown}
      role={isEditing ? undefined : "button"}
      tabIndex={isEditing ? undefined : 0}
      aria-haspopup={isEditing ? undefined : "dialog"}
      aria-label={isEditing ? undefined : `Open ${label} details`}
    >
      <div className="stat-icon">
        <i className={`fas ${icon}`} />
      </div>
      <div className="stat-body">
        <div
          className="stat-value"
          id={fieldId}
          contentEditable={isEditing}
          spellCheck={false}
          suppressContentEditableWarning
          // Block clicks inside the editable value from bubbling to the card —
          // otherwise placing the cursor would also open the modal.
          onClick={(event) => {
            if (isEditing) event.stopPropagation();
          }}
          onBlur={(event) => onChange(event.currentTarget.textContent ?? "")}
        >
          {value}
        </div>
        <div className="stat-label">{label}</div>
      </div>
      <div className="stat-dive-hint" aria-hidden="true">
        <i className="fas fa-up-right-and-down-left-from-center" />
      </div>
    </div>
  );
}

function StrengthSteps({
  profile,
  onJumpToStep,
}: {
  profile: Profile;
  onJumpToStep?: (stepId: string) => void;
}) {
  const { steps } = evaluateStrength(profile);
  return (
    <div className="ps-steps" id="psSteps">
      {steps.map((step) => (
        <button
          key={step.id}
          type="button"
          className={`ps-step${step.done ? " is-done" : ""}`}
          disabled={step.done}
          aria-pressed={step.done}
          aria-label={
            step.done ? `${step.label} — completed` : `${step.label} — click to edit`
          }
          onClick={() => {
            if (!step.done) onJumpToStep?.(step.id);
          }}
        >
          <i
            className={`fas ${step.done ? "fa-check-circle" : "fa-plus"}`}
            aria-hidden="true"
          />
          <span>{step.label}</span>
        </button>
      ))}
    </div>
  );
}
