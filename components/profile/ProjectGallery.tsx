"use client";

import { useEffect, useState } from "react";
import type { Project } from "@/lib/profile";

interface ProjectGalleryProps {
  projects: Project[];
}

export default function ProjectGallery({ projects }: ProjectGalleryProps) {
  const [selected, setSelected] = useState<Project | null>(null);

  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selected]);

  return (
    <>
      <div className="profile-section-header">
        <h2>
          <i className="fas fa-project-diagram" /> Featured Projects
        </h2>
        <button type="button" className="btn-ghost btn-small" id="manageProjectsBtn">
          <i className="fas fa-sliders-h" /> Manage Projects
        </button>
      </div>

      <div className="profile-projects-grid" id="profileProjectsGrid">
        {projects.map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            onOpen={() => setSelected(project)}
          />
        ))}
        <div
          className="proj-add-card"
          id="projAddCard"
          tabIndex={0}
          role="button"
          aria-label="Add new project"
        >
          <i className="fas fa-plus" />
          <span>Add Project</span>
        </div>
      </div>

      {selected ? (
        <ProjectDetailModal
          project={selected}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </>
  );
}

function ProjectCard({
  project,
  onOpen,
}: {
  project: Project;
  onOpen: () => void;
}) {
  const imgStyle = project.imageSrc
    ? {
        backgroundImage: `url(${project.imageSrc})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }
    : {
        background: `linear-gradient(135deg, ${project.gradientFrom || "#0d2137"} 0%, ${project.gradientTo || "#01404d"} 100%)`,
      };

  return (
    <div
      className="project-card"
      data-proj-id={project.id}
      tabIndex={0}
      role="button"
      aria-label={`View details for ${project.title || "project"}`}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
    >
      <div className="project-card-img" style={imgStyle}>
        {project.imageSrc ? null : (
          <i className={project.iconClass || "fas fa-project-diagram"} />
        )}
      </div>
      <div className="proj-manage-overlay">
        <button
          type="button"
          className="proj-manage-btn"
          data-action="edit"
          data-id={project.id}
          title="Edit project"
        >
          <i className="fas fa-pen" />
        </button>
        <button
          type="button"
          className="proj-manage-btn delete"
          data-action="delete"
          data-id={project.id}
          title="Delete project"
        >
          <i className="fas fa-trash" />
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
        <h3 className="project-card-title">{project.title}</h3>
      </div>
    </div>
  );
}

function ProjectDetailModal({
  project,
  onClose,
}: {
  project: Project;
  onClose: () => void;
}) {
  const bannerStyle = project.imageSrc
    ? {
        backgroundImage: `url(${project.imageSrc})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }
    : {
        background: `linear-gradient(135deg, ${project.gradientFrom || "#0d2137"} 0%, ${project.gradientTo || "#01404d"} 100%)`,
      };

  return (
    <div
      className="proj-detail-backdrop"
      id="projDetailBackdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="proj-detail-modal"
        id="projDetailModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="projDetailTitle"
      >
        <button
          type="button"
          className="proj-detail-close"
          id="projDetailClose"
          aria-label="Close project detail"
          onClick={onClose}
        >
          <i className="fas fa-times" />
        </button>
        <div
          className="proj-detail-banner"
          id="projDetailBanner"
          style={bannerStyle}
        >
          {project.imageSrc ? null : (
            <i className={project.iconClass || "fas fa-project-diagram"} />
          )}
        </div>
        <div className="proj-detail-body">
          <div className="proj-detail-tags" id="projDetailTags">
            {(project.tags ?? []).map((tag) => (
              <span key={tag} className="soft-tag">
                {tag}
              </span>
            ))}
          </div>
          <h2 className="proj-detail-title" id="projDetailTitle">
            {project.title}
          </h2>
          <div className="proj-detail-meta" id="projDetailMeta">
            {project.date}
          </div>
          <p className="proj-detail-desc" id="projDetailDesc">
            {project.description}
          </p>
          <div className="proj-detail-actions" id="projDetailActions">
            {project.url ? (
              <a
                className="btn-primary"
                href={project.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <i className="fas fa-external-link-alt" /> View Project
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
