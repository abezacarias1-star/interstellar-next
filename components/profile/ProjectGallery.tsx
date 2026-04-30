"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

import type { Project } from "@/lib/profile";

interface ProjectGalleryProps {
  projects: Project[];
  isEditing: boolean;
  onProjectChange: (id: string, patch: Partial<Project>) => void;
  /** Returns the new project's id so we can open its modal immediately. */
  onAddProject: () => string;
  onDeleteProject: (id: string) => void;
  onCoverUpload: (id: string, file: File) => Promise<void>;
  onManageClick: () => void;
}

export default function ProjectGallery({
  projects,
  isEditing,
  onProjectChange,
  onAddProject,
  onDeleteProject,
  onCoverUpload,
  onManageClick,
}: ProjectGalleryProps) {
  // Which project's modal is open (if any). Replaces the previous inline-
  // expansion state. The modal is mounted in a Portal at document.body so
  // it escapes any stacking context the gallery sits inside.
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Leaving edit mode dismisses any open modal so view mode starts clean.
  useEffect(() => {
    if (!isEditing) {
      // Nothing to do — modal stays open in view mode if user wants to
      // browse the details. Closing it here would yank the modal away
      // when the user clicks the global "Save Changes" button.
    }
  }, [isEditing]);

  const openProject = (id: string) => setSelectedId(id);
  const closeModal = () => setSelectedId(null);

  // Re-derive on every render so the modal stays in sync with the parent
  // state (edits via onProjectChange flow back through `projects`).
  const selectedProject = projects.find((p) => p.id === selectedId) ?? null;

  // If a project gets deleted while its modal is open, close cleanly.
  useEffect(() => {
    if (selectedId && !projects.some((p) => p.id === selectedId)) {
      setSelectedId(null);
    }
  }, [projects, selectedId]);

  const handleAdd = () => {
    const newId = onAddProject();
    setSelectedId(newId);
  };

  const showEmptyState = projects.length === 0 && !isEditing;

  return (
    <>
      <div className="profile-section-header">
        <h2>
          <i className="fas fa-project-diagram" /> Featured Projects
        </h2>
        <button
          type="button"
          className={`btn-ghost btn-small${isEditing ? " managing" : ""}`}
          id="manageProjectsBtn"
          onClick={onManageClick}
        >
          <i className={`fas ${isEditing ? "fa-check" : "fa-sliders-h"}`} />{" "}
          {isEditing ? "Done" : "Manage Projects"}
        </button>
      </div>

      <div
        className={`profile-projects-grid${isEditing ? " manage-mode" : ""}`}
        id="profileProjectsGrid"
      >
        {projects.map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            isEditing={isEditing}
            onOpen={() => openProject(project.id)}
            onDelete={() => onDeleteProject(project.id)}
          />
        ))}

        {/* Add Project tile — visibility is gated by `.manage-mode .proj-add-card`
            in globals.css, so this is rendered always but only shown in edit. */}
        <div
          className="proj-add-card"
          id="projAddCard"
          tabIndex={0}
          role="button"
          aria-label="Add new project"
          onClick={handleAdd}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              handleAdd();
            }
          }}
        >
          <i className="fas fa-plus" aria-hidden="true" />
          <span>Add Project</span>
        </div>
      </div>

      {showEmptyState ? (
        <div className="proj-empty-state" role="status">
          <i className="fas fa-folder-open" aria-hidden="true" />
          <h3>No projects yet</h3>
          <p>
            Showcase your portfolio — click <strong>Manage Projects</strong> to
            add your first one.
          </p>
        </div>
      ) : null}

      {selectedProject ? (
        <ProjectDetailModal
          project={selectedProject}
          isEditing={isEditing}
          onClose={closeModal}
          onChange={(patch) => onProjectChange(selectedProject.id, patch)}
          onCoverUpload={(file) => onCoverUpload(selectedProject.id, file)}
          onDelete={() => {
            onDeleteProject(selectedProject.id);
            closeModal();
          }}
        />
      ) : null}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Project card — read-only summary tile. Click opens the modal.
// ─────────────────────────────────────────────────────────────────────────────

interface ProjectCardProps {
  project: Project;
  isEditing: boolean;
  onOpen: () => void;
  onDelete: () => void;
}

function ProjectCard({ project, isEditing, onOpen, onDelete }: ProjectCardProps) {
  const imgStyle: CSSProperties = project.imageSrc
    ? {
        backgroundImage: `url(${project.imageSrc})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }
    : {
        background: `linear-gradient(135deg, ${project.gradientFrom || "#0d2137"} 0%, ${project.gradientTo || "#01404d"} 100%)`,
      };

  const handleConfirmDelete = (event: MouseEvent) => {
    event.stopPropagation();
    if (
      window.confirm(
        `Delete "${project.title || "this project"}"? This can't be undone.`,
      )
    ) {
      onDelete();
    }
  };

  return (
    <div
      className={`project-card${isEditing ? " is-editing" : ""}`}
      data-proj-id={project.id}
      onClick={onOpen}
      onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={
        project.title
          ? `Open details for project ${project.title}`
          : "Open project details"
      }
    >
      <div className="project-card-img" style={imgStyle}>
        {project.imageSrc ? null : (
          <i
            className={project.iconClass || "fas fa-project-diagram"}
            aria-hidden="true"
          />
        )}
      </div>

      {/* Manage overlay — delete button visible only in edit mode (via
          `.profile-projects-grid.manage-mode .proj-manage-overlay`). */}
      <div className="proj-manage-overlay">
        <button
          type="button"
          className="proj-manage-btn delete"
          onClick={handleConfirmDelete}
          aria-label="Delete project"
          title="Delete project"
        >
          <i className="fas fa-trash" aria-hidden="true" />
        </button>
      </div>

      <div className="project-card-body">
        <div className="project-card-tags">
          {(project.tags ?? []).map((tag) => (
            <span key={tag} className="soft-tag">
              {tag}
            </span>
          ))}
        </div>
        <h3 className="project-card-title">
          {project.title || (isEditing ? "Untitled project" : "")}
        </h3>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Project detail modal — view + inline edit. Renders via createPortal at
// document.body so it can't be clipped by any ancestor's stacking context.
// ─────────────────────────────────────────────────────────────────────────────

interface ProjectDetailModalProps {
  project: Project;
  isEditing: boolean;
  onClose: () => void;
  onChange: (patch: Partial<Project>) => void;
  onCoverUpload: (file: File) => Promise<void>;
  onDelete: () => void;
}

function ProjectDetailModal({
  project,
  isEditing,
  onClose,
  onChange,
  onCoverUpload,
  onDelete,
}: ProjectDetailModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [mounted, setMounted] = useState(false);

  // SSR / portal guard — `document` doesn't exist during server render,
  // so we wait until after first client paint to mount the portal.
  useEffect(() => {
    setMounted(true);
  }, []);

  // Esc closes the modal regardless of focus.
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Body scroll lock while the modal is open so the page behind doesn't
  // scroll under the backdrop.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  if (!mounted) return null;

  const bannerStyle: CSSProperties = project.imageSrc
    ? {
        backgroundImage: `url(${project.imageSrc})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }
    : {
        background: `linear-gradient(135deg, ${project.gradientFrom || "#0d2137"} 0%, ${project.gradientTo || "#01404d"} 100%)`,
      };

  const stopBubble = (event: MouseEvent) => event.stopPropagation();

  const writeText =
    (key: keyof Project) => (event: FocusEvent<HTMLElement>) => {
      if (!isEditing) return;
      onChange({ [key]: event.currentTarget.textContent ?? "" } as Partial<Project>);
    };

  const handleCoverPick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setIsUploading(true);
    try {
      await onCoverUpload(file);
    } finally {
      setIsUploading(false);
    }
  };

  const handleConfirmDelete = () => {
    if (
      window.confirm(
        `Delete "${project.title || "this project"}"? This can't be undone.`,
      )
    ) {
      onDelete();
    }
  };

  const modalNode: ReactNode = (
    <div
      className="proj-detail-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="proj-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="projDetailTitle"
      >
        <button
          type="button"
          className="proj-detail-close"
          onClick={onClose}
          aria-label="Close project detail"
        >
          <i className="fas fa-times" aria-hidden="true" />
        </button>

        <div className="proj-detail-banner" style={bannerStyle}>
          {project.imageSrc ? null : (
            <i
              className={project.iconClass || "fas fa-project-diagram"}
              aria-hidden="true"
            />
          )}
          {isEditing ? (
            <>
              <button
                type="button"
                className="proj-cover-btn"
                onClick={(event) => {
                  event.stopPropagation();
                  fileInputRef.current?.click();
                }}
                disabled={isUploading}
                aria-label="Change cover image"
              >
                <i
                  className={`fas ${isUploading ? "fa-circle-notch fa-spin" : "fa-camera"}`}
                  aria-hidden="true"
                />
                <span>{isUploading ? "Uploading…" : "Change Cover"}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="sr-only"
                onChange={handleCoverPick}
                onClick={stopBubble}
              />
            </>
          ) : null}
        </div>

        <div className="proj-detail-body">
          {/* Tags: pills in view mode, comma-separated input in edit mode. */}
          {isEditing ? null : (
            <div className="proj-detail-tags">
              {(project.tags ?? []).map((tag) => (
                <span key={tag} className="soft-tag">
                  {tag}
                </span>
              ))}
            </div>
          )}

          <h2
            className="proj-detail-title"
            id="projDetailTitle"
            contentEditable={isEditing}
            spellCheck={false}
            suppressContentEditableWarning
            data-placeholder={isEditing ? "Project title…" : undefined}
            onBlur={writeText("title")}
          >
            {project.title}
          </h2>

          <div className="proj-detail-meta">
            <i className="fas fa-calendar-alt" aria-hidden="true" />
            <span
              contentEditable={isEditing}
              spellCheck={false}
              suppressContentEditableWarning
              data-placeholder={isEditing ? "When did you build this?" : undefined}
              onBlur={writeText("date")}
            >
              {project.date}
            </span>
          </div>

          <p
            className="proj-detail-desc"
            contentEditable={isEditing}
            spellCheck={isEditing}
            suppressContentEditableWarning
            data-placeholder={
              isEditing
                ? "What did you build, and what was the impact? You can write multiple paragraphs."
                : undefined
            }
            onBlur={writeText("description")}
          >
            {project.description}
          </p>

          {/* Edit-only inputs for the structured fields the user types
              into rather than rich-text edits. */}
          {isEditing ? (
            <>
              <input
                type="text"
                className="proj-edit-input"
                placeholder="Tags (comma-separated)"
                defaultValue={(project.tags ?? []).join(", ")}
                key={`tags-${(project.tags ?? []).join("|")}`}
                onBlur={(event) => {
                  const tags = event.currentTarget.value
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean);
                  onChange({ tags });
                }}
              />
              <input
                type="url"
                className="proj-edit-input"
                placeholder="Project URL (optional)"
                defaultValue={project.url}
                key={`url-${project.url}`}
                onBlur={(event) => onChange({ url: event.currentTarget.value })}
              />
            </>
          ) : null}

          <div className="proj-detail-actions">
            {!isEditing && project.url ? (
              <a
                className="btn-primary"
                href={project.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <i className="fas fa-external-link-alt" aria-hidden="true" />{" "}
                View Project
              </a>
            ) : null}
          </div>

          {isEditing ? (
            <div className="proj-detail-edit-actions">
              <button
                type="button"
                className="proj-detail-delete"
                onClick={handleConfirmDelete}
              >
                <i className="fas fa-trash" aria-hidden="true" /> Delete
                Project
              </button>
              <button type="button" className="btn-primary" onClick={onClose}>
                Done
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );

  return createPortal(modalNode, document.body);
}
