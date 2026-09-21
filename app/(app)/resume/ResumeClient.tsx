"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, useTransition } from "react";

import LivePreview from "@/components/resume/LivePreview";
import ResumeForm from "@/components/resume/ResumeForm";
import StellaChat from "@/components/resume/StellaChat";
import Button from "@/components/ui/Button";
import { useStreamingText } from "@/hooks/useStreamingText";
import type { ErrorCode } from "@/lib/errors";
import {
  emptyResumeData,
  hasMinimalContent,
  type ResumeData,
  type ResumeTemplate,
} from "@/lib/resume";
import { mergeStellaPartial, type StellaMessage } from "@/lib/stella";
import {
  parseUploadedResumeData,
  stripDataPreamble,
} from "@/lib/upload-resume";

import { saveResumeAction } from "./actions";
import { ArrowLeft, Briefcase, CircleCheck, Download, ExternalLink, FileText, FolderOpen, Link2, LoaderCircle, Pen, Rocket, RotateCw, Save, Search, Sparkles, SquarePen, Star, Trash2, TriangleAlert, UploadCloud, UserPlus } from "lucide-react";
import Icon from "@/components/ui/Icon";

interface SaveError {
  message: string;
  code: ErrorCode;
}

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
  const router = useRouter();
  const [scene, setScene] = useState<Scene>("landing");
  const [data, setData] = useState<ResumeData>(initialData);
  const [template, setTemplate] = useState<ResumeTemplate>("classic");
  const [saveError, setSaveError] = useState<SaveError | null>(null);
  const [isSaving, startSaving] = useTransition();
  // Separate transition for the final-scene "Save to My Profile" button so
  // it doesn't share its loading state with the form's "Save Draft" button.
  const [isProfileSyncing, startProfileSync] = useTransition();

  // ── Upload flow state (Sprint 3.4) ────────────────────────────────────
  // `uploadStatus` is the streaming preamble text shown in the uploading
  // scene (model dictates the wording, e.g. "Extracting your contact info,
  // education, experience, and skills…"). `lastUploadedFile` is kept so the
  // retry button can re-stream the same file without re-prompting.
  const [uploadStatus, setUploadStatus] = useState<string>("");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [lastUploadedFile, setLastUploadedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { start: startStream, abort: abortStream } = useStreamingText();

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
        setSaveError({ message: result.error, code: result.code });
        return;
      }
      onSuccess?.();
    });
  };

  // ── Upload orchestration ───────────────────────────────────────────────
  // Per Sprint 3.4 decision C: we land the user in the form scene with the
  // extracted fields prefilled and let them review + click Save. Nothing
  // is auto-persisted from the upload route.
  const handleUpload = useCallback(
    async (file: File) => {
      setUploadError(null);
      setUploadStatus("Reading your file…");
      setLastUploadedFile(file);
      setScene("uploading");

      const formData = new FormData();
      formData.set("file", file);

      await startStream({
        url: "/api/stella/upload-resume",
        body: formData,
        onToken: (acc) => {
          // Show the model's preamble line ("Extracting…") in the
          // uploading scene; hide the <data> JSON block from the user.
          const preamble = stripDataPreamble(acc);
          if (preamble) setUploadStatus(preamble);
        },
        onDone: (final) => {
          const parsed = parseUploadedResumeData(final);
          if (!parsed || Object.keys(parsed).length === 0) {
            setUploadError(
              "We couldn't extract structured information from this resume. Try a different file or use the chat option.",
            );
            return;
          }
          // Spread merge: extracted fields overwrite empty defaults; any
          // fields the model couldn't fill keep their existing values.
          setData((prev) => ({ ...prev, ...parsed }));
          setUploadStatus("");
          setUploadError(null);
          setScene("form");
        },
        onError: (msg) => {
          setUploadError(msg);
        },
      });
    },
    [startStream],
  );

  // ── Stella chat merge ──────────────────────────────────────────────────
  // The chat route merges each reply's <data> block into public.resumes on
  // the server, which never updates this component's state. Apply the same
  // block here with the same rules, so the preview updates live and the
  // next persist() includes it instead of overwriting it with stale data.
  const handleStellaMerged = useCallback(
    (partial: Partial<ResumeData>) => {
      setData((prev) => mergeStellaPartial(prev, partial));
    },
    [],
  );

  const handleCancelUpload = useCallback(() => {
    abortStream();
    setUploadStatus("");
    setUploadError(null);
    setLastUploadedFile(null);
    setScene("landing");
  }, [abortStream]);

  const handleRetryUpload = useCallback(async () => {
    if (!lastUploadedFile) return;
    await handleUpload(lastUploadedFile);
  }, [lastUploadedFile, handleUpload]);

  // ── Final-scene actions (Sprint 3.4.1) ─────────────────────────────────
  // Browser-native PDF export. The print stylesheet (globals.css @media
  // print) hides everything except the .resume-printable subtree, so the
  // user's "Save as PDF" target is just the resume itself — text-selectable
  // and ATS-friendly because we let the browser print the real DOM.
  const handleDownload = useCallback(() => {
    if (typeof window === "undefined") return;
    window.print();
  }, []);

  // Confirm-and-redirect path: persist any unsaved edits one more time, then
  // navigate to /profile. The resume is auto-saved to public.resumes during
  // the flow, but tapping this button is the user's explicit "I'm done"
  // gesture — we sync defensively so the profile page reflects current state.
  const handleProfileSync = useCallback(() => {
    setSaveError(null);
    const formData = new FormData();
    formData.set("data", JSON.stringify(data));
    startProfileSync(async () => {
      const result = await saveResumeAction(formData);
      if ("error" in result) {
        setSaveError({ message: result.error, code: result.code });
        return;
      }
      router.push("/profile");
    });
  }, [data, router]);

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
                  <Icon icon={UploadCloud} />
                </div>
                <h3>Upload Existing Resume</h3>
                <p>
                  Upload a PDF or text file and Stella will extract your content,
                  suggest improvements, and prepare it for download.
                </p>
                <Button
                  variant="primary"
                  size="md"
                  className="landing-card-btn"
                  leftIcon={<Icon icon={FolderOpen} />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Choose File
                </Button>
                <input
                  ref={fileInputRef}
                  id="uploadResumeFile"
                  type="file"
                  accept="application/pdf,text/plain"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void handleUpload(file);
                    // Reset so re-selecting the same file fires onChange again.
                    event.target.value = "";
                  }}
                />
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
                  <Icon icon={Rocket} /> Start Chat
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
                    <Icon icon={CircleCheck} /> Active Draft
                  </span>
                </div>
                <div className="vault-card">
                  <div className="vault-card-icon">
                    <Icon icon={FileText} />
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
                      <Icon icon={Pen} /> Edit Draft
                    </button>
                    <button
                      type="button"
                      className="btn-ghost vault-btn"
                      id="vaultDownloadBtn"
                      disabled
                      title="PDF export coming soon"
                    >
                      <Icon icon={Download} /> Quick Download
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
                      <Icon icon={Trash2} />
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          {/* Uploading scene (Sprint 3.4) — only mounted while a file is
              being parsed; falls back to landing on cancel/error. */}
          {scene === "uploading" ? (
            <section
              id="sceneUploading"
              className="scene fade-in-up"
              aria-busy="true"
              aria-live="polite"
            >
              <div className="uploading-inner">
                {uploadError ? (
                  <>
                    <div
                      className="upload-spinner"
                      aria-hidden="true"
                      style={{ color: "rgba(248, 113, 113, 0.85)" }}
                    >
                      <Icon icon={TriangleAlert} />
                    </div>
                    <h3>We hit a snag</h3>
                    <p
                      role="alert"
                      className="uploading-fade-text"
                      style={{ color: "#fecaca" }}
                    >
                      {uploadError}
                    </p>
                    <div
                      style={{
                        display: "flex",
                        gap: 12,
                        justifyContent: "center",
                        marginTop: 18,
                        flexWrap: "wrap",
                      }}
                    >
                      <Button
                        variant="primary"
                        size="md"
                        onClick={handleRetryUpload}
                        disabled={!lastUploadedFile}
                        leftIcon={<Icon icon={RotateCw} />}
                      >
                        Try Again
                      </Button>
                      <Button
                        variant="ghost"
                        size="md"
                        onClick={handleCancelUpload}
                      >
                        Back to Start
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="upload-spinner" aria-hidden="true">
                      <Icon icon={LoaderCircle} className="animate-spin" />
                    </div>
                    <h3>Stella is reading your resume</h3>
                    <p className="uploading-fade-text">
                      {uploadStatus || "Just a moment…"}
                    </p>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "center",
                        marginTop: 18,
                      }}
                    >
                      <Button
                        variant="ghost"
                        size="md"
                        onClick={handleCancelUpload}
                      >
                        Cancel
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </section>
          ) : null}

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
                <Icon icon={ArrowLeft} /> Back
              </button>
              <h2 className="scene-title">
                <Icon icon={SquarePen} /> Edit Your Resume
              </h2>
              <div className="scene-action-group">
                <button
                  type="button"
                  id="formSaveDraft"
                  className="btn-ghost scene-action-btn"
                  disabled={isSaving}
                  onClick={() => persist(data)}
                >
                  <Icon icon={Save} />{" "}
                  {isSaving ? "Saving…" : "Save Draft"}
                </button>
                <button
                  type="button"
                  id="formContinue"
                  className="btn-primary scene-action-btn"
                  disabled={!canDownload || isSaving}
                  onClick={() => persist(data, () => setScene("final"))}
                >
                  <Icon icon={Download} /> Continue to Download
                </button>
              </div>
            </div>

            {saveError ? (
              <div className="resume-save-error" role="alert">
                <Icon icon={TriangleAlert} /> {saveError.message}
                {saveError.code === "unauthenticated" ? (
                  <>
                    {" "}
                    <a href="/signin" className="resume-save-error__cta">
                      Sign in
                    </a>
                  </>
                ) : null}
              </div>
            ) : null}

            <ResumeForm data={data} onChange={setData} />

            <div className="resume-preview">
              <div className="preview-header">
                <h3>
                  <Icon icon={FileText} /> Live Preview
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
              onMerged={handleStellaMerged}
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
              <Icon icon={ArrowLeft} /> Back to Edit
            </button>
            <div className="final-inner">
              <div className="final-icon">
                <span className="galaxy-icon large"><Icon icon={Sparkles} /></span>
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
                              <span><Icon icon={Star} /></span> Projects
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

              {/* `resume-printable` is the print-stylesheet hook: when the
                  user hits Download PDF, only this subtree stays visible
                  in the print dialog (see globals.css @media print). */}
              <div
                className="preview-body final-preview-body resume-printable"
                id="finalPreviewBody"
              >
                <LivePreview
                  data={data}
                  template={template}
                  emptyVariant="form"
                />
              </div>

              {saveError ? (
                <div className="resume-save-error" role="alert">
                  <Icon icon={TriangleAlert} />{" "}
                  {saveError.message}
                  {saveError.code === "unauthenticated" ? (
                    <>
                      {" "}
                      <a href="/signin" className="resume-save-error__cta">
                        Sign in
                      </a>
                    </>
                  ) : null}
                </div>
              ) : null}

              <div className="final-actions">
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  onClick={handleDownload}
                  leftIcon={<Icon icon={Download} />}
                >
                  Download PDF
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  onClick={handleProfileSync}
                  isLoading={isProfileSyncing}
                  loadingText="Syncing…"
                  leftIcon={<Icon icon={UserPlus} />}
                >
                  Save to My Profile
                </Button>
              </div>
            </div>
          </section>

          <footer className="tips-footer fade-in-up">
            <div className="tips-footer-inner">
              <div className="tips-col">
                <h4>
                  <span className="galaxy-icon small"><Icon icon={Sparkles} /></span> Resume Tips
                </h4>
                <ul className="tips-list">
                  <li>
                    <Icon icon={CircleCheck} /> Keep your resume to{" "}
                    <strong>one page</strong> for early-career roles.
                  </li>
                  <li>
                    <Icon icon={CircleCheck} /> Start bullet points
                    with <strong>action verbs</strong> (Managed, Designed,
                    Led…)
                  </li>
                  <li>
                    <Icon icon={CircleCheck} /> Tailor keywords to
                    each job posting to pass <strong>ATS filters</strong>.
                  </li>
                  <li>
                    <Icon icon={CircleCheck} /> Quantify your impact
                    wherever possible (
                    <em>&ldquo;Increased engagement by 40%&rdquo;</em>).
                  </li>
                  <li>
                    <Icon icon={CircleCheck} /> Proofread twice.
                    Grammar errors are one of the quickest ways to lose trust.
                  </li>
                </ul>
              </div>
              <div className="tips-col tips-col-links">
                <h4>
                  <Icon icon={Link2} /> Helpful Resources
                </h4>
                <a href="/resources" className="tips-link">
                  <Icon icon={FileText} /> Resume Templates
                </a>
                <a href="/explore" className="tips-link">
                  <Icon icon={Search} /> Explore Internships
                </a>
                <a
                  href="https://www.linkedin.com/jobs/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tips-link"
                >
                  <Icon icon={ExternalLink} /> LinkedIn Jobs
                </a>
                <a
                  href="https://www.indeed.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tips-link"
                >
                  <Icon icon={Briefcase} /> Indeed
                </a>
              </div>
            </div>
            <p className="tips-footer-credit">
              <span className="galaxy-icon small"><Icon icon={Sparkles} /></span> InternStellar -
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
      <div className="page-shell">
        <main className="page-content">
          <div
            className="resume-loading-skeleton fade-in-up"
            aria-busy="true"
            aria-live="polite"
          >
            <span className="sr-only">Loading your resume…</span>
            <div className="is-skeleton is-skeleton-block resume-loading-skeleton__hero" />
            <div className="resume-loading-skeleton__cards">
              <div className="is-skeleton is-skeleton-block resume-loading-skeleton__card" />
              <div className="is-skeleton is-skeleton-block resume-loading-skeleton__card" />
            </div>
            <div className="is-skeleton is-skeleton-block resume-loading-skeleton__vault" />
          </div>
        </main>
      </div>
    </>
  );
}
