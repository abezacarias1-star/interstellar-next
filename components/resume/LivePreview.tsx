import { Fragment, type ReactNode } from "react";
import { MessagesSquare, SquarePen } from "lucide-react";
import Icon from "@/components/ui/Icon";

import type {
  ResumeData,
  ResumeExperience,
  ResumeTemplate,
} from "@/lib/resume";

interface LivePreviewProps {
  data: ResumeData;
  emptyVariant?: "form" | "chat";
  /** Visual template variant. Defaults to "classic" so existing call sites
   *  (form scene, chat scene) keep their current look. The final scene
   *  passes the user's selected template. */
  template?: ResumeTemplate;
}

function formatExperienceTitle(exp: ResumeExperience): string {
  const parts: string[] = [];
  if (exp.title) parts.push(exp.title);
  if (exp.company) parts.push(exp.company);
  return parts.join(" — ");
}

export default function LivePreview({
  data,
  emptyVariant = "form",
  template = "classic",
}: LivePreviewProps) {
  if (!data.fullName.trim()) {
    return (
      <div className="preview-empty">
        <div className="pe-orbit">
          <Icon
            icon={emptyVariant === "chat" ? MessagesSquare : SquarePen}
            className="pe-icon"
          />
        </div>
        <div>
          <strong>
            {emptyVariant === "chat"
              ? "Your resume lives here"
              : "Nothing yet"}
          </strong>
          <p>
            {emptyVariant === "chat"
              ? "Answer Stella's questions and your live resume will build itself right here."
              : "Start filling in the form on the left and your resume will take shape instantly."}
          </p>
        </div>
      </div>
    );
  }

  const contact = [data.email, data.phone, data.location].filter(Boolean);
  if (data.linkedin) contact.push(data.linkedin);

  const validExperience = data.experience.filter(
    (e) => e.title.trim() || e.company.trim() || e.bullets.some((b) => b.trim()),
  );
  const validProjects = data.projects.filter(
    (p) => p.name.trim() || p.description.trim(),
  );

  // ── Sections built once, ordered per template below ──────────────────────
  const headerNode: ReactNode =
    template === "modern" ? (
      <div className="res-modern-header">
        <h1 className="res-name">{data.fullName}</h1>
        {contact.length ? (
          <p className="res-contact">{contact.join("  |  ")}</p>
        ) : null}
      </div>
    ) : (
      <div className="res-header">
        <h1 className="res-name">{data.fullName}</h1>
        {contact.length ? (
          <p className="res-contact">{contact.join("  |  ")}</p>
        ) : null}
      </div>
    );

  const summaryNode: ReactNode = data.summary ? (
    <p
      className={
        template === "modern" ? "res-summary res-summary--modern" : "res-summary"
      }
    >
      {data.summary}
    </p>
  ) : null;

  const educationNode: ReactNode = data.school ? (
    <div className="res-section" key="education">
      <h2>Education</h2>
      <hr />
      <div className="res-edu-entry">
        <div className="res-entry-header">
          <strong>{data.school}</strong>
          {data.gradDate ? <span>{data.gradDate}</span> : null}
        </div>
        {data.degree ? (
          <em>
            {data.degree}
            {data.gpa ? ` | GPA: ${data.gpa}` : ""}
          </em>
        ) : null}
        {data.coursework ? (
          <p className="res-detail">Relevant Coursework: {data.coursework}</p>
        ) : null}
        {data.highSchool ? (
          <div className="res-entry-header">
            <strong>{data.highSchool}</strong>
            {data.hsGradYear ? <span>{data.hsGradYear}</span> : null}
          </div>
        ) : null}
      </div>
    </div>
  ) : null;

  const certificationsNode: ReactNode = data.certifications ? (
    <div className="res-section" key="certifications">
      <h2>Certifications</h2>
      <hr />
      <p>{data.certifications}</p>
    </div>
  ) : null;

  const experienceNode: ReactNode = validExperience.length ? (
    <div className="res-section" key="experience">
      <h2>Experience</h2>
      <hr />
      {validExperience.map((exp, i) => (
        <div className="res-entry" key={i}>
          <div className="res-entry-header">
            <strong>{formatExperienceTitle(exp)}</strong>
            {exp.dates ? <span>{exp.dates}</span> : null}
          </div>
          {exp.bullets.some((b) => b.trim()) ? (
            <ul className="res-bullets">
              {exp.bullets
                .filter((b) => b.trim())
                .map((b, j) => (
                  <li key={j}>{b}</li>
                ))}
            </ul>
          ) : null}
        </div>
      ))}
    </div>
  ) : null;

  const skillsNode: ReactNode = data.skills.length ? (
    <div className="res-section" key="skills">
      <h2>Skills</h2>
      <hr />
      <p>{data.skills.join(", ")}</p>
    </div>
  ) : null;

  const projectsNode: ReactNode = validProjects.length ? (
    <div className="res-section" key="projects">
      <h2>Projects &amp; Activities</h2>
      <hr />
      {validProjects.map((p, i) => (
        <div className="res-entry" key={i}>
          <div className="res-entry-header">
            <strong>{p.name}</strong>
            {p.dates ? <span>{p.dates}</span> : null}
          </div>
          {p.description ? (
            <p className="res-detail">{p.description}</p>
          ) : null}
        </div>
      ))}
    </div>
  ) : null;

  // Project-Focused template elevates Projects above Experience and Skills
  // above Education to put portfolio work front-and-center. Classic & Modern
  // share the standard education-first ordering.
  const sectionOrder: ReactNode[] =
    template === "project"
      ? [projectsNode, skillsNode, educationNode, certificationsNode, experienceNode]
      : [educationNode, certificationsNode, experienceNode, skillsNode, projectsNode];

  return (
    <div className={`resume-doc resume-doc--${template}`} data-template={template}>
      {headerNode}
      {summaryNode}
      {sectionOrder.map((node, i) => (
        <Fragment key={i}>{node}</Fragment>
      ))}
    </div>
  );
}
