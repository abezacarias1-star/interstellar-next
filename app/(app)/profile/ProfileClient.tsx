"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";

import ProfileHeader from "@/components/profile/ProfileHeader";
import ProjectGallery from "@/components/profile/ProjectGallery";
import SkillGapPanel from "@/components/profile/SkillGapPanel";
import SkillsHeatmap from "@/components/profile/SkillsHeatmap";
import type { ErrorCode } from "@/lib/errors";
import {
  emptyPortfolioProject,
  type Profile,
  type ProfileDb,
  type Project,
} from "@/lib/profile";
import type { SavedSkillGapAnalysis } from "@/lib/skill-gap";
import { initStarfield } from "@/lib/starfield";
import { uploadProfileImage, uploadProjectCover } from "@/lib/storage";

import { updateProfileAction } from "./actions";

type Tab = "projects" | "about";

interface SaveError {
  message: string;
  code: ErrorCode;
}

export interface ResumeSync {
  name: string;
  role: string;
  school: string;
}

interface ProfileClientProps {
  initialProfile: ProfileDb;
  resumeSync: ResumeSync | null;
  initialSkillGap: SavedSkillGapAnalysis | null;
  skillGapStale: boolean;
}

/**
 * Smooth-scroll the page so the field with the given id is in the viewport
 * and (when it's a contentEditable text node) place the cursor inside it.
 * No-op if the element isn't in the DOM, so safe to call from useEffect
 * during transitional renders.
 */
function scrollAndFocusField(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  if (el instanceof HTMLElement && el.isContentEditable) {
    // `preventScroll` because we already scrolled — focus()'s default would
    // re-scroll with a different (jumpy) animation.
    el.focus({ preventScroll: true });
  }
}

export default function ProfileClient({
  initialProfile,
  resumeSync,
  initialSkillGap,
  skillGapStale,
}: ProfileClientProps) {
  // ProfileDb === Profile after Sprint 3.4.5 — no shape conversion needed.
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [isEditing, setIsEditing] = useState(false);
  const [tab, setTab] = useState<Tab>("projects");
  const [saveError, setSaveError] = useState<SaveError | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();
  const [isUploadingAvatar, startAvatarUpload] = useTransition();
  const [isUploadingBanner, startBannerUpload] = useTransition();

  const cleanupRef = useRef<(() => void) | null>(null);
  // When a strength-step is clicked we may need to switch into edit mode
  // first; React's commit phase happens before we can scroll/focus the
  // matching field, so we stash the target id here and let a useEffect
  // pick it up once `isEditing` flips to true.
  const pendingScrollIdRef = useRef<string | null>(null);

  useEffect(() => {
    cleanupRef.current = initStarfield();
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isEditing) return;
    const targetId = pendingScrollIdRef.current;
    if (!targetId) return;
    pendingScrollIdRef.current = null;
    // requestAnimationFrame: wait for the contentEditable attribute to
    // actually flip on the relevant DOM nodes before we focus them.
    requestAnimationFrame(() => scrollAndFocusField(targetId));
  }, [isEditing]);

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

  // Apply a GPA extracted from an uploaded transcript: reflect it instantly in
  // local state, then persist just that field. updateProfileAction does a
  // partial update, so a gpa-only FormData leaves every other column intact.
  const handleTranscriptGpa = (gpa: string) => {
    updateField("gpa", gpa);
    const formData = new FormData();
    formData.set("gpa", gpa);
    startSaving(async () => {
      const result = await updateProfileAction(formData);
      if ("error" in result) {
        setSaveError({ message: result.error, code: result.code });
      } else {
        setSaveError(null);
      }
    });
  };

  // Strength-step → editable DOM id. Each step pill in the strength meter
  // jumps the user to the field they need to fill in. Skills doesn't have
  // an inline-editable target — scrolling to the heatmap is enough so the
  // user knows where to go. The `projects` entry isn't a strength step;
  // it's used by the "Manage Projects" button to share the same enter-edit
  // -mode-and-scroll machinery.
  const STEP_TARGETS: Record<string, string> = {
    name: "profileName",
    bio: "profileBio",
    status: "profileStatusText",
    tagline: "profileTagline",
    certs: "statCerts",
    skills: "technicalSkills",
    projects: "profileProjectsGrid",
  };

  const handleJumpToStep = useCallback(
    (stepId: string) => {
      const targetId = STEP_TARGETS[stepId] ?? null;
      pendingScrollIdRef.current = targetId;
      if (isEditing) {
        // Already in edit mode — re-render isn't pending, scroll directly.
        if (targetId) {
          requestAnimationFrame(() => scrollAndFocusField(targetId));
        }
        pendingScrollIdRef.current = null;
        return;
      }
      setSaveError(null);
      setIsEditing(true);
      // useEffect on isEditing will pick up the pending target.
    },
    // STEP_TARGETS is a stable inline literal — eslint flags it but the
    // identity isn't observed beyond this render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isEditing],
  );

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
    formData.set("projects", JSON.stringify(profile.projects));

    startSaving(async () => {
      const result = await updateProfileAction(formData);
      if ("error" in result) {
        setSaveError({ message: result.error, code: result.code });
        return;
      }
      setSaveError(null);
      setIsEditing(false);
    });
  };

  // ── Featured Projects handlers (Sprint 3.4.5) ──────────────────────────
  // All four mutations operate on `profile.projects` and live here so the
  // single setProfile state stays the source of truth — ProjectGallery is
  // a controlled component that calls back into these.
  const handleProjectChange = useCallback(
    (id: string, patch: Partial<Project>) => {
      setProfile((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === id ? { ...p, ...patch } : p,
        ),
      }));
    },
    [],
  );

  const handleAddProject = useCallback(() => {
    const fresh = emptyPortfolioProject();
    setProfile((prev) => ({ ...prev, projects: [...prev.projects, fresh] }));
    return fresh.id;
  }, []);

  const handleDeleteProject = useCallback((id: string) => {
    setProfile((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== id),
    }));
  }, []);

  const handleProjectCoverUpload = useCallback(
    async (id: string, file: File) => {
      setUploadError(null);
      try {
        const url = await uploadProjectCover(file, id);
        handleProjectChange(id, { imageSrc: url });
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : "Upload failed.");
      }
    },
    [handleProjectChange],
  );

  // Toggle: in edit mode, the button reads "Done" and should commit + exit
  // (same flow as the header's "Save Changes" button). Out of edit mode, it
  // reads "Manage Projects" and enters edit mode + scrolls to the grid.
  // Routing both paths through a single state variable (`isEditing`)
  // prevents the manage-UI affordances from drifting out of sync with
  // whether contentEditable is actually live on the fields.
  const handleManageProjects = () => {
    if (isEditing) {
      handleEditToggle();
    } else {
      handleJumpToStep("projects");
    }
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
            onGpaFromTranscript={handleTranscriptGpa}
            onJumpToStep={handleJumpToStep}
          />

          {saveError ? (
            <div className="profile-save-error" role="alert">
              <i className="fas fa-exclamation-triangle" /> {saveError.message}
              {saveError.code === "unauthenticated" ? (
                <>
                  {" "}
                  <a href="/signin" className="profile-save-error__cta">
                    Sign in
                  </a>
                </>
              ) : null}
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
            <ProjectGallery
              projects={profile.projects}
              isEditing={isEditing}
              onProjectChange={handleProjectChange}
              onAddProject={handleAddProject}
              onDeleteProject={handleDeleteProject}
              onCoverUpload={handleProjectCoverUpload}
              onManageClick={handleManageProjects}
            />

            <SkillGapPanel
              initialAnalysis={initialSkillGap}
              isStale={skillGapStale}
            />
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
            <span className="sr-only">Loading your profile…</span>
            <div className="is-skeleton is-skeleton-block profile-loading-skeleton__banner" />
            <div className="profile-loading-skeleton__header">
              <div className="is-skeleton is-skeleton-circle profile-loading-skeleton__avatar" />
              <div className="profile-loading-skeleton__head-text">
                <div
                  className="is-skeleton is-skeleton-line is-skeleton-line--lg"
                  style={{ width: "60%" }}
                />
                <div
                  className="is-skeleton is-skeleton-line"
                  style={{ width: "40%" }}
                />
                <div
                  className="is-skeleton is-skeleton-line"
                  style={{ width: "30%" }}
                />
              </div>
            </div>
            <div className="profile-loading-skeleton__stats">
              <div className="is-skeleton is-skeleton-block profile-loading-skeleton__stat" />
              <div className="is-skeleton is-skeleton-block profile-loading-skeleton__stat" />
              <div className="is-skeleton is-skeleton-block profile-loading-skeleton__stat" />
              <div className="is-skeleton is-skeleton-block profile-loading-skeleton__stat" />
            </div>
            <div className="profile-loading-skeleton__tabs">
              <div className="is-skeleton is-skeleton-pill profile-loading-skeleton__tab" />
              <div className="is-skeleton is-skeleton-pill profile-loading-skeleton__tab" />
            </div>
            <div className="is-skeleton is-skeleton-block profile-loading-skeleton__panel" />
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

