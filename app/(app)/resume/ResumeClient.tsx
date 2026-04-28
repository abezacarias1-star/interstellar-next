"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import LivePreview from "@/components/resume/LivePreview";
import ResumeForm from "@/components/resume/ResumeForm";
import StellaChat from "@/components/resume/StellaChat";
import {
  emptyResumeData,
  hasMinimalContent,
  type ResumeData,
  type ResumeTemplate,
} from "@/lib/resume";
import { initStarfield } from "@/lib/starfield";
import type { StellaMessage } from "@/lib/stella";

import { saveResumeAction } from "./actions";

// "apiKey" scene removed in Sprint 3.1: under platform-managed OpenAI keys
// (Phase 3 Option B), the user never sees a key dialog.
type Scene = "landing" | "uploading" | "form" | "chat" | "final";

const TEMPLATES: Array<{
  key: ResumeTemplate;
  name: string;
  desc: string;
}> = [
  {
    key: "classic",
    name: "Classic ATS",
    desc: "Clean single-column layout optimized to pass applicant tracking systems.",
  },
  {
    key: "modern",
    name: "Modern Professional",
    desc: "Bold colored header bar with accent-colored section titles.",
  },
  {
    key: "project",
    name: "Project Focused",
    desc: "Projects elevated to the top — ideal for portfolio-heavy applicants.",
  },
];

interface ResumeClientProps {
  initialData: ResumeData;
  initialStellaMessages: StellaMessage[];
}

export default function ResumeClient({
  initialData,
  initialStellaMessages,
}: ResumeClientProps) {
  const [scene, setScene] = useState<Scene>("landing");
  const [data, setData] = useState<ResumeData>(initialData);
  const [template, setTemplate] = useState<ResumeTemplate>("classic");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();

  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    cleanupRef.current = initStarfield();
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  const canDownload = hasMinimalContent(data);

  const persist = (
    payload: ResumeData,
    onSuccess?: () => void,
  ) => {
    setSaveError(null);
    const formData = new FormData();
    formData.set("data", JSON.stringify(payload));
    startSaving(async () => {
      const result = await saveResumeAction(formData);
      if ("error" in result) {
        setSaveError(result.error);
        return;
      }
      onSuccess?.();
    });
  };

  const hasSavedDraft = hasMinimalContent(data);
  const draftRoleLabel = (() => {
    const exp = data.experience[0];
    if (!exp) return "";
    const parts: string[] = [];
    if (exp.title) parts.push(exp.title);
    if (exp.company) parts.push(exp.company);
    return parts.join(" · ");
  })();

  return (
    <>
      <canvas id="starfield" />

      <div className="page-shell">
        <main className="page-content">
          <section className="page-hero fade-in-up">
            <h1>Build Your Resume</h1>
            <p>
              Organize your experience, highlight your strengths, and create a
              resume ready for internship applications.
            </p>
          </section>

          {/* Landing scene */}
          <section
            id="sceneLanding"
            className="scene fade-in-up"
            style={scene === "landing" ? undefined : { display: "none" }}
          >
            <div className="landing-cards">
              <div className="landing-card">
                <div className="landing-card-icon">
                  <i className="fas fa-cloud-upload-alt" />
                </div>
                <h3>Upload Existing Resume</h3>
                <p>
                  Upload a PDF or text file and Stella will extract your content,
                  suggest improvements, and prepare it for download.
                </p>
                <button
                  type="button"
                  className="btn-primary landing-card-btn"
                  id="uploadResumeTrigger"
                  disabled
                  title="Resume upload AI is coming soon"
                >
                  <i className="fas fa-folder-open" /> Choose File
                </button>
                <p className="landing-card-note">
                  Accepts .txt and text-based .pdf files
                </p>
              </div>

              <div className="landing-card">
                <div className="landing-card-icon">
                  <svg
                    className="stella-rocket-icon"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 2C9.2 5.8 8.5 9.8 8.5 13.5h7C15.5 9.8 14.8 5.8 12 2z" />
                    <path d="M8.5 13.5L5.5 16v3.5l3-2.2" />
                    <path d="M15.5 13.5L18.5 16v3.5l-3-2.2" />
                    <path d="M9.5 17h5v1.5a2.5 2.5 0 0 1-5 0V17z" />
                    <circle cx="12" cy="9.5" r="1.6" />
                  </svg>
                </div>
                <h3>Build with Stella</h3>
                <p>
                  Talk through your experience and let Stella build a polished
                  resume draft while the live preview updates in real time.
                </p>
                <button
                  type="button"
                  className="btn-primary landing-card-btn"
                  id="startStellaChat"
                  onClick={() => setScene("chat")}
                >
                  <i className="fas fa-rocket" /> Start Chat
                </button>
                <p className="landing-card-note">
                  Voice-enabled · AI-guided · Live preview
                </p>
              </div>
            </div>

            {hasSavedDraft ? (
              <div
                id="resumeVault"
                className="resume-vault"
                aria-live="polite"
              >
                <div className="vault-divider">
                  <span>
                    <i className="fas fa-circle-check" /> Active Draft
                  </span>
                </div>
                <div className="vault-card">
                  <div className="vault-card-icon">
                    <i className="fas fa-file-alt" />
                  </div>
                  <div className="vault-card-info">
                    <div className="vault-name" id="vaultName">
                      {data.fullName || "Untitled Resume"}
                    </div>
                    <div className="vault-meta" id="vaultMeta">
                      {draftRoleLabel || data.school || "Draft saved to your account"}
                    </div>
                  </div>
                  <div className="vault-card-actions">
                    <button
                      type="button"
                      className="btn-primary vault-btn"
                      id="vaultEditBtn"
                      onClick={() => setScene("form")}
                    >
                      <i className="fas fa-pen" /> Edit Draft
                    </button>
                    <button
                      type="button"
                      className="btn-ghost vault-btn"
                      id="vaultDownloadBtn"
                      disabled
                      title="PDF export coming soon"
                    >
                      <i className="fas fa-download" /> Quick Download
                    </button>
                    <button
                      type="button"
                      className="vault-delete-btn"
                      id="vaultDeleteBtn"
                      title="Delete saved draft"
                      disabled={isSaving}
                      onClick={() => {
                        const cleared = emptyResumeData();
                        setData(cleared);
                        persist(cleared);
                      }}
                    >
                      <i className="fas fa-trash-alt" />
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          {/* Form scene */}
          <section
            id="sceneForm"
            className="scene content-panel resume-panel"
            style={scene === "form" ? undefined : { display: "none" }}
          >
            <div className="scene-header">
              <button
                type="button"
                className="back-btn scene-back"
                id="formBack"
                onClick={() => setScene("landing")}
              >
                <i className="fas fa-arrow-left" /> Back
              </button>
              <h2 className="scene-title">
                <i className="fas fa-edit" /> Edit Your Resume
              </h2>
              <div className="scene-action-group">
                <button
                  type="button"
                  id="formSaveDraft"
                  className="btn-ghost scene-action-btn"
                  disabled={isSaving}
                  onClick={() => persist(data)}
                >
                  <i className="fas fa-save" />{" "}
                  {isSaving ? "Saving…" : "Save Draft"}
                </button>
                <button
                  type="button"
                  id="formContinue"
                  className="btn-primary scene-action-btn"
                  disabled={!canDownload || isSaving}
                  onClick={() => persist(data, () => setScene("final"))}
                >
                  <i className="fas fa-download" /> Continue to Download
                </button>
              </div>
            </div>

            {saveError ? (
              <div className="resume-save-error" role="alert">
                <i className="fas fa-exclamation-triangle" /> {saveError}
              </div>
            ) : null}

            <ResumeForm data={data} onChange={setData} />

            <div className="resume-preview">
              <div className="preview-header">
                <h3>
                  <i className="fas fa-file-alt" /> Live Preview
                </h3>
              </div>
              <div className="preview-body" id="formPreviewBody">
                <LivePreview data={data} emptyVariant="form" />
              </div>
            </div>
          </section>

          {/* Chat scene (AI shell only) */}
          {scene === "chat" ? (
            <StellaChat
              data={data}
              initialMessages={initialStellaMessages}
              onBack={() => setScene("landing")}
            />
          ) : null}

          {/* Final scene */}
          <section
            id="sceneFinal"
            className="scene content-panel final-panel"
            style={scene === "final" ? undefined : { display: "none" }}
          >
            <button
              type="button"
              className="back-btn"
              id="finalBack"
              onClick={() => setScene("form")}
            >
              <i className="fas fa-arrow-left" /> Back to Edit
            </button>
            <div className="final-inner">
              <div className="final-icon">
                <span className="galaxy-icon large">✦</span>
              </div>
              <h2>Your Resume is Ready</h2>
              <p className="final-subtitle">
                Choose a template, then download your PDF or save it to your
                profile.
              </p>

              <div className="template-selector">
                <p className="template-selector-label">Choose a template</p>
                <div className="template-cards" id="templateCards">
                  {TEMPLATES.map((tpl) => (
                    <button
                      type="button"
                      key={tpl.key}
                      className={`template-card${template === tpl.key ? " active" : ""}`}
                      data-template={tpl.key}
                      onClick={() => setTemplate(tpl.key)}
                    >
                      <div className={`template-card-preview tpv-${tpl.key}`}>
                        {tpl.key === "modern" ? (
                          <>
                            <div className="tpv-modern-header">
                              <div className="tpv-name-bar tpv-name-bar--white" />
                              <div className="tpv-contact-bar" />
                            </div>
                            <div className="tpv-rule tpv-rule--accent" />
                            <div className="tpv-section-head tpv-section-head--accent" />
                            <div className="tpv-line tpv-line--wide" />
                            <div className="tpv-line tpv-line--med" />
                            <div className="tpv-rule tpv-rule--accent" />
                            <div className="tpv-section-head tpv-section-head--accent" />
                            <div className="tpv-line tpv-line--wide" />
                          </>
                        ) : tpl.key === "project" ? (
                          <>
                            <div className="tpv-name-bar" />
                            <div className="tpv-rule" />
                            <div className="tpv-section-head tpv-section-head--star">
                              <span>★</span> Projects
                            </div>
                            <div className="tpv-line tpv-line--wide" />
                            <div className="tpv-tools-line" />
                            <div className="tpv-line tpv-line--wide" />
                            <div className="tpv-tools-line" />
                            <div className="tpv-rule" />
                            <div className="tpv-section-head" />
                          </>
                        ) : (
                          <>
                            <div className="tpv-name-bar" />
                            <div className="tpv-rule" />
                            <div className="tpv-section-head" />
                            <div className="tpv-line tpv-line--wide" />
                            <div className="tpv-line tpv-line--med" />
                            <div className="tpv-rule" />
                            <div className="tpv-section-head" />
                            <div className="tpv-line tpv-line--wide" />
                            <div className="tpv-line tpv-line--short" />
                          </>
                        )}
                      </div>
                      <div className="template-card-name">{tpl.name}</div>
                      <div className="template-card-desc">{tpl.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="preview-body final-preview-body"
                id="finalPreviewBody"
              >
                <LivePreview data={data} emptyVariant="form" />
              </div>
              <div className="final-actions">
                <button
                  type="button"
                  id="finalDownload"
                  className="btn-primary final-btn"
                  disabled
                  title="PDF export coming soon"
                >
                  <i className="fas fa-download" /> Download PDF
                </button>
                <button
                  type="button"
                  id="finalSaveProfile"
                  className="btn-primary final-btn"
                  disabled
                  title="Profile sync coming soon"
                >
                  <i className="fas fa-user-plus" /> Upload to Student Profile
                </button>
              </div>
            </div>
          </section>

          <footer className="tips-footer fade-in-up">
            <div className="tips-footer-inner">
              <div className="tips-col">
                <h4>
                  <span className="galaxy-icon small">✦</span> Resume Tips
                </h4>
                <ul className="tips-list">
                  <li>
                    <i className="fas fa-check-circle" /> Keep your resume to{" "}
                    <strong>one page</strong> for early-career roles.
                  </li>
                  <li>
                    <i className="fas fa-check-circle" /> Start bullet points
                    with <strong>action verbs</strong> (Managed, Designed,
                    Led…)
                  </li>
                  <li>
                    <i className="fas fa-check-circle" /> Tailor keywords to
                    each job posting to pass <strong>ATS filters</strong>.
                  </li>
                  <li>
                    <i className="fas fa-check-circle" /> Quantify your impact
                    wherever possible (
                    <em>&ldquo;Increased engagement by 40%&rdquo;</em>).
                  </li>
                  <li>
                    <i className="fas fa-check-circle" /> Proofread twice.
                    Grammar errors are one of the quickest ways to lose trust.
                  </li>
                </ul>
              </div>
              <div className="tips-col tips-col-links">
                <h4>
                  <i className="fas fa-link" /> Helpful Resources
                </h4>
                <a href="/resources" className="tips-link">
                  <i className="fas fa-file-alt" /> Resume Templates
                </a>
                <a href="/explore" className="tips-link">
                  <i className="fas fa-search" /> Explore Internships
                </a>
                <a
                  href="https://www.linkedin.com/jobs/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tips-link"
                >
                  <i className="fab fa-linkedin" /> LinkedIn Jobs
                </a>
                <a
                  href="https://www.indeed.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tips-link"
                >
                  <i className="fas fa-briefcase" /> Indeed
                </a>
              </div>
            </div>
            <p className="tips-footer-credit">
              <span className="galaxy-icon small">✦</span> InternStellar -
              Helping students launch their careers.
            </p>
          </footer>
        </main>
      </div>
    </>
  );
}

export function ResumeLoadingFallback() {
  return (
    <>
      <canvas id="starfield" />
      <div className="page-shell">
        <main className="page-content">
          <div
            className="resume-loading-skeleton fade-in-up"
            aria-busy="true"
            aria-live="polite"
          >
            <i className="fas fa-circle-notch fa-spin" /> Loading your resume…
          </div>
        </main>
      </div>
    </>
  );
}
