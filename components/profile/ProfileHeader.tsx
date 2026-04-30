"use client";

import {
  useEffect,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import { evaluateStrength, type Profile } from "@/lib/profile";

type StatKey = "gpa" | "major" | "exp" | "osha";

interface ProfileHeaderProps {
  profile: Profile;
  isEditing: boolean;
  onEditToggle: () => void;
  onFieldChange: <K extends keyof Profile>(key: K, value: Profile[K]) => void;
  onAvatarSelect: (file: File) => void;
  onBannerSelect: (file: File) => void;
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
  onJumpToStep,
}: ProfileHeaderProps) {
  const { pct } = evaluateStrength(profile);
  const dashOffset = RING_CIRCUMFERENCE * (1 - pct / 100);

  // Track which top stat tile (if any) is expanded. Only one at a time —
  // re-clicking an already-expanded tile collapses it.
  const [expandedTile, setExpandedTile] = useState<StatKey | null>(null);
  const toggleTile = (key: StatKey) =>
    setExpandedTile((prev) => (prev === key ? null : key));

  // Entering edit mode collapses any open tile so the user can focus on the
  // editable values without an expanded detail panel competing for attention.
  useEffect(() => {
    if (isEditing) setExpandedTile(null);
  }, [isEditing]);

  // Per-stat expanded detail. Pulled from existing profile fields where it
  // adds context (GPA → university, Major → university), and otherwise a
  // short hint pointing the user back to the source of truth (Resume Builder).
  const universityLabel = profile.university.trim() || "your school";
  const tileDetails: Record<StatKey, ReactNode> = {
    gpa: (
      <>
        <p>Cumulative GPA recorded against {universityLabel}.</p>
        <p>Update through the Resume Builder to keep every surface in sync.</p>
      </>
    ),
    major: (
      <>
        <p>
          {profile.major.trim()
            ? `Pursuing ${profile.major.trim()} at ${universityLabel}.`
            : `Add your degree in the Resume Builder and it will sync here.`}
        </p>
      </>
    ),
    exp: (
      <>
        <p>Combined hands-on time across internships, projects, and roles.</p>
        <p>Edit specific entries on your resume to update this rollup.</p>
      </>
    ),
    osha: (
      <>
        <p>
          {profile.certs.trim()
            ? `Headline credential: ${profile.certs.trim()}.`
            : `No certifications yet — add one in the Resume Builder.`}
        </p>
      </>
    ),
  };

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
          isExpanded={expandedTile === "gpa"}
          onToggle={() => toggleTile("gpa")}
          expandedDetail={tileDetails.gpa}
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
          isExpanded={expandedTile === "major"}
          onToggle={() => toggleTile("major")}
          expandedDetail={tileDetails.major}
        />
        <StatCard
          id="statCardExp"
          stat="exp"
          icon="fa-briefcase"
          value={profile.yearsExp}
          label="Experience (incl. projects)"
          isEditing={isEditing}
          onChange={(value) => onFieldChange("yearsExp", value)}
          fieldId="statYearsExp"
          isExpanded={expandedTile === "exp"}
          onToggle={() => toggleTile("exp")}
          expandedDetail={tileDetails.exp}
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
          isExpanded={expandedTile === "osha"}
          onToggle={() => toggleTile("osha")}
          expandedDetail={tileDetails.osha}
        />
      </div>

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
  /** Whether this tile's detail panel is currently expanded. */
  isExpanded: boolean;
  /** Parent-owned toggle — closes any other open tile and opens this one. */
  onToggle: () => void;
  /** Markup rendered inside the expanded panel. */
  expandedDetail: ReactNode;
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
  isExpanded,
  onToggle,
  expandedDetail,
}: StatCardProps) {
  // Card-level click toggles expansion when not editing. In edit mode,
  // clicks belong to the contentEditable value div — toggling would steal
  // the cursor placement, so we no-op the parent click handler instead.
  const handleCardClick = () => {
    if (!isEditing) onToggle();
  };

  // Keyboard a11y: Enter / Space on the focused card toggles. We only opt
  // into role="button" + tabIndex when we're the click target (i.e. not in
  // edit mode) so the contentEditable child remains the natural focus.
  const handleCardKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (isEditing) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onToggle();
    }
  };

  const detailPanelId = `${id}-detail`;

  return (
    <div
      className="stat-card stat-card-clickable"
      id={id}
      data-stat={stat}
      data-expanded={isExpanded || undefined}
      title={
        isEditing
          ? undefined
          : `Click to ${isExpanded ? "collapse" : "explore"} ${label}`
      }
      onClick={handleCardClick}
      onKeyDown={handleCardKeyDown}
      role={isEditing ? undefined : "button"}
      tabIndex={isEditing ? undefined : 0}
      aria-expanded={isExpanded}
      aria-controls={detailPanelId}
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
          // otherwise placing the cursor would also toggle expansion.
          onClick={(event) => {
            if (isEditing) event.stopPropagation();
          }}
          onBlur={(event) => onChange(event.currentTarget.textContent ?? "")}
        >
          {value}
        </div>
        <div className="stat-label">{label}</div>

        {/* Expanded detail panel. max-height transition keeps the animation
            smooth without measuring intrinsic content height; 200px is well
            above any of the per-stat detail strings we render today. */}
        <div
          id={detailPanelId}
          className="stat-detail-wrap overflow-hidden transition-[max-height,opacity] duration-300 ease-out"
          style={{
            maxHeight: isExpanded ? "200px" : "0px",
            opacity: isExpanded ? 1 : 0,
          }}
          aria-hidden={!isExpanded}
        >
          <div className="stat-detail">{expandedDetail}</div>
        </div>
      </div>
      <div className="stat-dive-hint" aria-hidden="true">
        <i
          className={`fas ${isExpanded ? "fa-compress-alt" : "fa-expand-alt"}`}
        />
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
            className={`fas ${step.done ? "fa-check-circle" : "fa-circle"}`}
            aria-hidden="true"
          />
          <span>{step.label}</span>
        </button>
      ))}
    </div>
  );
}
