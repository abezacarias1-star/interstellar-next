"use client";

import { useState } from "react";

import StarBubble from "@/components/resume/StarBubble";
import {
  emptyExperience,
  emptyProject,
  normalizeSkillsInput,
  type ResumeData,
} from "@/lib/resume";
import { BadgeCheck, Briefcase, GraduationCap, Network, PenTool, Plus, Star, User, Wand2, Wrench, X } from "lucide-react";
import Icon from "@/components/ui/Icon";

// Identifies which textarea's STAR bubble is currently open. Only one
// bubble can be active at a time; opening a new one closes the previous.
type StarKey =
  | { kind: "experience"; index: number }
  | { kind: "project"; index: number };

function sameStarKey(a: StarKey | null, b: StarKey): boolean {
  return a !== null && a.kind === b.kind && a.index === b.index;
}

interface ResumeFormProps {
  data: ResumeData;
  onChange: (data: ResumeData) => void;
}

const SECTION_PILLS = [
  { target: "fs-personal", label: "Personal" },
  { target: "fs-education", label: "Education" },
  { target: "fs-certs", label: "Certifications" },
  { target: "fs-experience", label: "Experience" },
  { target: "fs-skills", label: "Skills" },
  { target: "fs-projects", label: "Projects" },
];

export default function ResumeForm({ data, onChange }: ResumeFormProps) {
  const [activeStar, setActiveStar] = useState<StarKey | null>(null);

  const update = <K extends keyof ResumeData>(key: K, value: ResumeData[K]) =>
    onChange({ ...data, [key]: value });

  const updateExperience = (
    index: number,
    field: keyof ResumeData["experience"][number],
    value: string,
  ) => {
    const next = data.experience.map((entry, i) => {
      if (i !== index) return entry;
      if (field === "bullets") {
        return { ...entry, bullets: value.split("\n") };
      }
      return { ...entry, [field]: value };
    });
    onChange({ ...data, experience: next });
  };

  const updateProject = (
    index: number,
    field: keyof ResumeData["projects"][number],
    value: string,
  ) => {
    const next = data.projects.map((entry, i) =>
      i === index ? { ...entry, [field]: value } : entry,
    );
    onChange({ ...data, projects: next });
  };

  const addExperience = () =>
    onChange({ ...data, experience: [...data.experience, emptyExperience()] });

  const addProject = () =>
    onChange({ ...data, projects: [...data.projects, emptyProject()] });

  const removeExperience = (index: number) => {
    const next = data.experience.filter((_, i) => i !== index);
    onChange({
      ...data,
      experience: next.length === 0 ? [emptyExperience()] : next,
    });
  };

  const removeProject = (index: number) => {
    const next = data.projects.filter((_, i) => i !== index);
    onChange({
      ...data,
      projects: next.length === 0 ? [emptyProject()] : next,
    });
  };

  const scrollToSection = (id: string) => {
    if (typeof document === "undefined") return;
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const skillsValue = data.skills.join(", ");

  return (
    <div className="form-col">
      <nav
        className="form-section-nav"
        id="formSectionNav"
        aria-label="Jump to section"
      >
        {SECTION_PILLS.map((pill) => (
          <button
            key={pill.target}
            type="button"
            className="fsn-pill"
            data-target={pill.target}
            onClick={() => scrollToSection(pill.target)}
          >
            <span className="fsn-dot" />
            {pill.label}
          </button>
        ))}
      </nav>

      <div className="form-container">
        <form id="resumeForm" autoComplete="off" onSubmit={(e) => e.preventDefault()}>
          <fieldset className="form-section" id="fs-personal">
            <legend>
              <Icon icon={User} /> Personal Information
            </legend>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="stdFullName">Full Name</label>
                <input
                  type="text"
                  id="stdFullName"
                  placeholder="Jane Doe"
                  value={data.fullName}
                  onChange={(e) => update("fullName", e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="stdEmail">Email</label>
                <input
                  type="email"
                  id="stdEmail"
                  placeholder="jane@school.edu"
                  value={data.email}
                  onChange={(e) => update("email", e.target.value)}
                />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="stdPhone">Phone</label>
                <input
                  type="tel"
                  id="stdPhone"
                  placeholder="(555) 123-4567"
                  value={data.phone}
                  onChange={(e) => update("phone", e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="stdLocation">Location</label>
                <input
                  type="text"
                  id="stdLocation"
                  placeholder="City, State"
                  value={data.location}
                  onChange={(e) => update("location", e.target.value)}
                />
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="stdLinkedin">
                LinkedIn URL <span className="optional">(optional)</span>
              </label>
              <input
                type="url"
                id="stdLinkedin"
                placeholder="https://linkedin.com/in/janedoe"
                value={data.linkedin}
                onChange={(e) => update("linkedin", e.target.value)}
              />
            </div>
          </fieldset>

          <fieldset className="form-section">
            <legend>
              <Icon icon={PenTool} /> Summary
            </legend>
            <div className="form-group">
              <label htmlFor="stdSummary">
                A short paragraph about who you are and what you&rsquo;re looking
                for
              </label>
              <textarea
                id="stdSummary"
                rows={4}
                placeholder="Driven sophomore passionate about leadership, student success, and building strong connections…"
                value={data.summary}
                onChange={(e) => update("summary", e.target.value)}
              />
            </div>
          </fieldset>

          <fieldset className="form-section" id="fs-education">
            <legend>
              <Icon icon={GraduationCap} /> Education
            </legend>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="stdSchool">School</label>
                <input
                  type="text"
                  id="stdSchool"
                  placeholder="Colorado State University Pueblo"
                  value={data.school}
                  onChange={(e) => update("school", e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="stdDegree">Degree</label>
                <input
                  type="text"
                  id="stdDegree"
                  placeholder="Bachelor's in Construction Management"
                  value={data.degree}
                  onChange={(e) => update("degree", e.target.value)}
                />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="stdGradDate">Expected Graduation</label>
                <input
                  type="text"
                  id="stdGradDate"
                  placeholder="May 2028"
                  value={data.gradDate}
                  onChange={(e) => update("gradDate", e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="stdGPA">
                  GPA <span className="optional">(optional)</span>
                </label>
                <input
                  type="text"
                  id="stdGPA"
                  placeholder="3.5"
                  value={data.gpa}
                  onChange={(e) => update("gpa", e.target.value)}
                />
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="stdCoursework">
                Relevant Coursework{" "}
                <span className="optional">(optional)</span>
              </label>
              <input
                type="text"
                id="stdCoursework"
                placeholder="Data Structures, Algorithms, Web Dev…"
                value={data.coursework}
                onChange={(e) => update("coursework", e.target.value)}
              />
            </div>
            <div className="form-row" style={{ marginTop: 12 }}>
              <div className="form-group">
                <label htmlFor="stdHighSchool">
                  High School <span className="optional">(optional)</span>
                </label>
                <input
                  type="text"
                  id="stdHighSchool"
                  placeholder="Pueblo County High School - Pueblo, CO"
                  value={data.highSchool}
                  onChange={(e) => update("highSchool", e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="stdHsGradYear">HS Graduation Year</label>
                <input
                  type="text"
                  id="stdHsGradYear"
                  placeholder="2024"
                  value={data.hsGradYear}
                  onChange={(e) => update("hsGradYear", e.target.value)}
                />
              </div>
            </div>
          </fieldset>

          <fieldset className="form-section" id="fs-certs">
            <legend>
              <Icon icon={BadgeCheck} /> Certifications{" "}
              <span className="optional">(optional)</span>
            </legend>
            <div className="form-group">
              <label htmlFor="stdCertifications">
                List certifications separated by commas
              </label>
              <input
                type="text"
                id="stdCertifications"
                placeholder="OSHA 10, HBI Certificate, CPR…"
                value={data.certifications}
                onChange={(e) => update("certifications", e.target.value)}
              />
            </div>
          </fieldset>

          <fieldset className="form-section" id="fs-experience">
            <legend>
              <Icon icon={Briefcase} /> Experience
            </legend>
            <div id="experienceEntries">
              {data.experience.map((entry, index) => (
                <div className="experience-entry entry-card" key={index}>
                  <div className="entry-card-header">
                    <span className="entry-card-label">
                      <Icon icon={Briefcase} /> Experience {index + 1}
                    </span>
                    <button
                      type="button"
                      className="btn-remove-entry"
                      data-entry-remove="experience"
                      onClick={() => removeExperience(index)}
                    >
                      <Icon icon={X} />
                    </button>
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Title / Role</label>
                      <input
                        type="text"
                        className="exp-title"
                        placeholder="Events Manager"
                        value={entry.title}
                        onChange={(e) =>
                          updateExperience(index, "title", e.target.value)
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label>Company / Organization</label>
                      <input
                        type="text"
                        className="exp-company"
                        placeholder="Student Engagement, CSUP"
                        value={entry.company}
                        onChange={(e) =>
                          updateExperience(index, "company", e.target.value)
                        }
                      />
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Location</label>
                      <input
                        type="text"
                        className="exp-location"
                        placeholder="Pueblo, CO"
                        value={entry.location}
                        onChange={(e) =>
                          updateExperience(index, "location", e.target.value)
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label>Dates</label>
                      <input
                        type="text"
                        className="exp-dates"
                        placeholder="Aug 2024 - May 2025"
                        value={entry.dates}
                        onChange={(e) =>
                          updateExperience(index, "dates", e.target.value)
                        }
                      />
                    </div>
                  </div>
                  <div className="form-group star-desc-group">
                    <div className="star-label-row">
                      <label>
                        Description{" "}
                        <span className="optional">
                          (one bullet point per line)
                        </span>
                      </label>
                      <button
                        type="button"
                        className="star-btn"
                        title="Polish this bullet with Stella's STAR-method coach"
                        disabled={entry.bullets.join("").trim().length === 0}
                        onClick={() =>
                          setActiveStar({ kind: "experience", index })
                        }
                      >
                        <Icon icon={Wand2} /> Stella Rewrite
                      </button>
                    </div>
                    <textarea
                      className="exp-desc"
                      rows={3}
                      placeholder={
                        "Organized and executed marketing campaigns to promote student events.\nDesigned digital and print materials, enhancing engagement."
                      }
                      value={entry.bullets.join("\n")}
                      onChange={(e) =>
                        updateExperience(index, "bullets", e.target.value)
                      }
                    />
                    {sameStarKey(activeStar, {
                      kind: "experience",
                      index,
                    }) ? (
                      <StarBubble
                        originalBullet={entry.bullets.join("\n")}
                        roleHint={`${entry.title} ${entry.company}`}
                        onAccept={(rewritten) =>
                          updateExperience(index, "bullets", rewritten)
                        }
                        onClose={() => setActiveStar(null)}
                      />
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              id="addExperience"
              className="btn-ghost btn-add"
              onClick={addExperience}
            >
              <Icon icon={Plus} /> Add Another Experience
            </button>
          </fieldset>

          <fieldset className="form-section" id="fs-skills">
            <legend>
              <Icon icon={Wrench} /> Skills and Qualities
            </legend>
            <div className="form-group">
              <label htmlFor="stdSkills">
                List your skills{" "}
                <span className="optional">(comma-separated)</span>
              </label>
              <input
                type="text"
                id="stdSkills"
                placeholder="Proficient in Adobe Creative Suite and AutoCAD, Detail-oriented, Leadership…"
                value={skillsValue}
                onChange={(e) =>
                  update("skills", normalizeSkillsInput(e.target.value))
                }
              />
            </div>
          </fieldset>

          <fieldset className="form-section" id="fs-projects">
            <legend>
              <Icon icon={Network} /> Projects &amp; Activities{" "}
              <span className="optional">(optional)</span>
            </legend>
            <div id="projectEntries">
              {data.projects.map((entry, index) => (
                <div className="project-entry entry-card" key={index}>
                  <div className="entry-card-header">
                    <span className="entry-card-label">
                      <Icon icon={Star} /> Project / Activity{" "}
                      {index + 1}
                    </span>
                    <button
                      type="button"
                      className="btn-remove-entry"
                      data-entry-remove="project"
                      onClick={() => removeProject(index)}
                    >
                      <Icon icon={X} />
                    </button>
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Project / Activity Name</label>
                      <input
                        type="text"
                        className="proj-name"
                        placeholder="Business Leadership Program"
                        value={entry.name}
                        onChange={(e) =>
                          updateProject(index, "name", e.target.value)
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label>Dates</label>
                      <input
                        type="text"
                        className="proj-dates"
                        placeholder="June 2023"
                        value={entry.dates}
                        onChange={(e) =>
                          updateProject(index, "dates", e.target.value)
                        }
                      />
                    </div>
                  </div>
                  <div className="form-group star-desc-group">
                    <div className="star-label-row">
                      <label>Description</label>
                      <button
                        type="button"
                        className="star-btn"
                        title="Polish this description with Stella's STAR-method coach"
                        disabled={entry.description.trim().length === 0}
                        onClick={() =>
                          setActiveStar({ kind: "project", index })
                        }
                      >
                        <Icon icon={Wand2} /> Stella Rewrite
                      </button>
                    </div>
                    <textarea
                      className="proj-desc"
                      rows={2}
                      placeholder="Completed an intensive leadership program focusing on personal development."
                      value={entry.description}
                      onChange={(e) =>
                        updateProject(index, "description", e.target.value)
                      }
                    />
                    {sameStarKey(activeStar, { kind: "project", index }) ? (
                      <StarBubble
                        originalBullet={entry.description}
                        roleHint={entry.name}
                        onAccept={(rewritten) =>
                          updateProject(index, "description", rewritten)
                        }
                        onClose={() => setActiveStar(null)}
                      />
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              id="addProject"
              className="btn-ghost btn-add"
              onClick={addProject}
            >
              <Icon icon={Plus} /> Add Another Project
            </button>
          </fieldset>
        </form>
      </div>
    </div>
  );
}
