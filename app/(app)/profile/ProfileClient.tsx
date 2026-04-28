"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import ProfileHeader from "@/components/profile/ProfileHeader";
import ProjectGallery from "@/components/profile/ProjectGallery";
import SkillsHeatmap from "@/components/profile/SkillsHeatmap";
import {
  DEFAULT_PROJECTS,
  type Profile,
  type ProfileDb,
} from "@/lib/profile";
import { initStarfield } from "@/lib/starfield";
import { uploadProfileImage } from "@/lib/storage";

import { updateProfileAction } from "./actions";

type Tab = "projects" | "about";

export interface ResumeSync {
  name: string;
  role: string;
  school: string;
}

interface ProfileClientProps {
  initialProfile: ProfileDb;
  resumeSync: ResumeSync | null;
}

function dbToProfile(db: ProfileDb): Profile {
  return {
    ...db,
    projects: DEFAULT_PROJECTS,
  };
}

export default function ProfileClient({
  initialProfile,
  resumeSync,
}: ProfileClientProps) {
  const [profile, setProfile] = useState<Profile>(() => dbToProfile(initialProfile));
  const [isEditing, setIsEditing] = useState(false);
  const [tab, setTab] = useState<Tab>("projects");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();
  const [isUploadingAvatar, startAvatarUpload] = useTransition();
  const [isUploadingBanner, startBannerUpload] = useTransition();

  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    cleanupRef.current = initStarfield();
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  const updateField = <K extends keyof Profile>(key: K, value: Profile[K]) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
  };

  const handleAvatarSelect = (file: File) => {
    setUploadError(null);
    startAvatarUpload(async () => {
      try {
        const url = await uploadProfileImage(file, "avatars");
        updateField("avatarSrc", url);
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : "Upload failed.");
      }
    });
  };

  const handleBannerSelect = (file: File) => {
    setUploadError(null);
    startBannerUpload(async () => {
      try {
        const url = await uploadProfileImage(file, "banners");
        updateField("bannerSrc", url);
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : "Upload failed.");
      }
    });
  };

  const handleEditToggle = () => {
    if (!isEditing) {
      setSaveError(null);
      setIsEditing(true);
      return;
    }
    // Transitioning from editing → view: persist to Supabase.
    const formData = new FormData();
    formData.set("name", profile.name);
    formData.set("tagline", profile.tagline);
    formData.set("university", profile.university);
    formData.set("statusText", profile.statusText);
    formData.set("gpa", profile.gpa);
    formData.set("major", profile.major);
    formData.set("yearsExp", profile.yearsExp);
    formData.set("certs", profile.certs);
    formData.set("bio", profile.bio);
    if (profile.avatarSrc !== null) formData.set("avatarSrc", profile.avatarSrc);
    if (profile.bannerSrc !== null) formData.set("bannerSrc", profile.bannerSrc);
    formData.set("technicalSkills", JSON.stringify(profile.technicalSkills));
    formData.set("softSkills", JSON.stringify(profile.softSkills));

    startSaving(async () => {
      const result = await updateProfileAction(formData);
      if ("error" in result) {
        setSaveError(result.error);
        return;
      }
      setSaveError(null);
      setIsEditing(false);
    });
  };

  return (
    <>
      <canvas id="starfield" />

      <div className="page-shell">
        <main className="page-content profile-page-content">
          <ProfileHeader
            profile={profile}
            isEditing={isEditing}
            onEditToggle={handleEditToggle}
            onFieldChange={updateField}
            onAvatarSelect={handleAvatarSelect}
            onBannerSelect={handleBannerSelect}
          />

          {saveError ? (
            <div className="profile-save-error" role="alert">
              <i className="fas fa-exclamation-triangle" /> {saveError}
            </div>
          ) : null}

          {uploadError ? (
            <div className="profile-save-error" role="alert">
              <i className="fas fa-exclamation-triangle" /> {uploadError}
            </div>
          ) : null}

          {isSaving ? (
            <div className="profile-save-status" aria-live="polite">
              <i className="fas fa-circle-notch fa-spin" /> Saving…
            </div>
          ) : null}

          {isUploadingAvatar || isUploadingBanner ? (
            <div className="profile-save-status" aria-live="polite">
              <i className="fas fa-circle-notch fa-spin" /> Uploading image…
            </div>
          ) : null}

          <div className="profile-tabs fade-in-up">
            <button
              type="button"
              className={`profile-tab${tab === "projects" ? " active" : ""}`}
              data-tab="projects"
              onClick={() => setTab("projects")}
            >
              <i className="fas fa-project-diagram" /> Projects
            </button>
            <button
              type="button"
              className={`profile-tab${tab === "about" ? " active" : ""}`}
              data-tab="about"
              onClick={() => setTab("about")}
            >
              <i className="fas fa-user" /> About Me
            </button>
          </div>

          <div
            className="profile-tab-panel"
            id="tabProjects"
            style={tab === "projects" ? undefined : { display: "none" }}
          >
            <ProjectGallery projects={profile.projects} />

            {/* Skill Gap Analysis: visual shell only — Stella AI deferred */}
            <div className="skill-gap-section content-panel" id="skillGapSection">
              <div className="sg-header">
                <div className="sg-header-icon">
                  <i className="fas fa-map-marked-alt" />
                </div>
                <div className="sg-header-text">
                  <h2>Summer 2026 Career Roadmap</h2>
                  <p>
                    Paste a job description and Stella maps your profile against
                    the role in seconds.
                  </p>
                </div>
                <div className="sg-header-actions">
                  <button
                    type="button"
                    className="btn-primary sg-trigger-btn"
                    id="sgTriggerBtn"
                    disabled
                  >
                    <i className="fas fa-search-plus" /> Analyze Internship
                  </button>
                  <div className="sg-api-warning" id="sgApiWarning">
                    <i className="fas fa-key" /> Add an API key in the{" "}
                    <a href="/resume">Resume Builder</a> first.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div
            className="profile-tab-panel"
            id="tabAbout"
            style={tab === "about" ? undefined : { display: "none" }}
          >
            <div className="profile-about-grid">
              <div className="content-panel profile-bio-card">
                <h3>
                  <i className="fas fa-user-astronaut" /> About Me
                </h3>
                <p
                  className="profile-bio-text"
                  id="profileBio"
                  contentEditable={isEditing}
                  spellCheck={false}
                  suppressContentEditableWarning
                  onBlur={(event) =>
                    updateField("bio", event.currentTarget.textContent ?? "")
                  }
                >
                  {profile.bio}
                </p>
              </div>

              <div
                className="content-panel profile-resume-sync-card"
                id="resumeSyncCard"
              >
                <div className="resume-sync-header">
                  <h3>
                    <i className="fas fa-file-alt" /> InternStellar Resume
                  </h3>
                  <span className="resume-sync-badge" id="resumeSyncBadge">
                    <i
                      className="fas fa-circle"
                      id="resumeSyncDot"
                      style={resumeSync ? { color: "#7fffb2" } : undefined}
                    />
                    <span id="resumeSyncStatus">
                      {resumeSync ? "Synced" : "Not synced"}
                    </span>
                  </span>
                </div>
                <div className="resume-sync-body" id="resumeSyncBody">
                  {resumeSync ? (
                    <div className="resume-sync-info">
                      {resumeSync.name ? (
                        <div className="resume-sync-row">
                          <i className="fas fa-user" />{" "}
                          <strong>{resumeSync.name}</strong>
                        </div>
                      ) : null}
                      {resumeSync.role ? (
                        <div className="resume-sync-row">
                          <i className="fas fa-briefcase" /> {resumeSync.role}
                        </div>
                      ) : null}
                      {resumeSync.school ? (
                        <div className="resume-sync-row">
                          <i className="fas fa-graduation-cap" />{" "}
                          {resumeSync.school}
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <p className="resume-sync-prompt">
                      Build or upload your resume in the{" "}
                      <a href="/resume">Resume Builder</a> and save it to your
                      profile. It will appear here instantly.
                    </p>
                  )}
                </div>
                <a
                  href="/resume"
                  className="btn-primary resume-sync-cta"
                  id="resumeSyncCta"
                >
                  <i className="fas fa-rocket" /> Open Resume Builder
                </a>
              </div>

              <SkillsHeatmap
                technical={profile.technicalSkills}
                soft={profile.softSkills}
              />
            </div>
          </div>

          {/* Interview Mirror: visual shell only — AI deferred */}
          <section
            className="interview-mirror content-panel fade-in-up"
            id="interviewMirror"
          >
            <div className="im-header">
              <div className="im-header-icon">
                <i className="fas fa-user-tie" />
              </div>
              <div className="im-header-text">
                <h2>Interview Mirror</h2>
                <p>
                  AI-powered mock interview tailored to your profile — practice
                  in a safe, high-stakes environment.
                </p>
              </div>
              <div className="im-header-controls">
                <label
                  className="im-feedback-label"
                  id="imFeedbackLabel"
                  title="After each answer, Stella gives you a pro-tip before the next question"
                >
                  <div className="im-feedback-toggle-wrap">
                    <input
                      type="checkbox"
                      id="imFeedbackToggle"
                      defaultChecked
                      disabled
                    />
                    <span className="im-toggle-track" />
                  </div>
                  <span>Live Feedback</span>
                </label>
              </div>
            </div>

            <div className="im-start" id="imStart">
              <div className="im-persona-card" id="imPersonaCard">
                <div className="im-persona-avatar" id="imPersonaAvatar">
                  <i className="fas fa-user-tie" />
                </div>
                <div className="im-persona-info">
                  <div className="im-persona-name" id="imPersonaName">
                    Detecting persona…
                  </div>
                  <div className="im-persona-title" id="imPersonaTitle" />
                  <div className="im-persona-firm" id="imPersonaFirm" />
                </div>
              </div>
              <p className="im-start-hint">
                Your AI interviewer is ready. They&rsquo;ve reviewed your profile
                and will ask questions based on your real experience and projects.
              </p>
              <button
                type="button"
                className="btn-primary im-start-btn"
                id="imStartBtn"
                disabled
              >
                <i className="fas fa-play" /> Start Mock Interview
              </button>
              <div className="im-api-warning" id="imApiWarning">
                <i className="fas fa-key" /> An OpenAI API key is required. Add
                one in the <a href="/resume">Resume Builder</a>.
              </div>
            </div>
          </section>
        </main>
      </div>
    </>
  );
}

export function ProfileLoadingFallback() {
  return (
    <>
      <canvas id="starfield" />
      <div className="page-shell">
        <main className="page-content profile-page-content">
          <div
            className="profile-loading-skeleton fade-in-up"
            aria-busy="true"
            aria-live="polite"
          >
            <i className="fas fa-circle-notch fa-spin" /> Loading your profile…
          </div>
        </main>
      </div>
    </>
  );
}

export function ProfileEmptyState() {
  return (
    <>
      <canvas id="starfield" />
      <div className="page-shell">
        <main className="page-content profile-page-content">
          <div className="profile-empty-state content-panel" role="alert">
            <h2>
              <i className="fas fa-triangle-exclamation" /> Profile not found
            </h2>
            <p>
              We couldn&rsquo;t find a profile for your account. Try signing out
              and back in to re-provision it.
            </p>
          </div>
        </main>
      </div>
    </>
  );
}

