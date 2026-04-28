"use client";

import type { ChangeEvent } from "react";
import { evaluateStrength, type Profile } from "@/lib/profile";

interface ProfileHeaderProps {
  profile: Profile;
  isEditing: boolean;
  onEditToggle: () => void;
  onFieldChange: <K extends keyof Profile>(key: K, value: Profile[K]) => void;
  onAvatarSelect: (file: File) => void;
  onBannerSelect: (file: File) => void;
}

const RING_CIRCUMFERENCE = 125.66;

export default function ProfileHeader({
  profile,
  isEditing,
  onEditToggle,
  onFieldChange,
  onAvatarSelect,
  onBannerSelect,
}: ProfileHeaderProps) {
  const { pct } = evaluateStrength(profile);
  const dashOffset = RING_CIRCUMFERENCE * (1 - pct / 100);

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
            <button
              type="button"
              className="btn-primary"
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
        <StrengthSteps profile={profile} />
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
}: StatCardProps) {
  return (
    <div
      className="stat-card stat-card-clickable"
      id={id}
      data-stat={stat}
      title={`Click to explore ${label}`}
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
          onBlur={(event) => onChange(event.currentTarget.textContent ?? "")}
        >
          {value}
        </div>
        <div className="stat-label">{label}</div>
      </div>
      <div className="stat-dive-hint">
        <i className="fas fa-expand-alt" />
      </div>
    </div>
  );
}

function StrengthSteps({ profile }: { profile: Profile }) {
  const { steps } = evaluateStrength(profile);
  return (
    <div className="ps-steps" id="psSteps">
      {steps.map((step) => (
        <div
          key={step.id}
          className={`ps-step${step.done ? " is-done" : ""}`}
        >
          <i
            className={`fas ${step.done ? "fa-check-circle" : "fa-circle"}`}
          />
          <span>{step.label}</span>
        </div>
      ))}
    </div>
  );
}
