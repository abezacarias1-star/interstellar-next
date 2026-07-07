"use client";

import {
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";

import { uploadTranscriptForGpa } from "@/lib/upload-transcript";
import { Check, FileUp, LoaderCircle, TriangleAlert } from "lucide-react";
import Icon from "@/components/ui/Icon";

interface TranscriptUploadProps {
  /** Current GPA shown on the card — used for the "(was X)" preview. */
  currentGpa: string;
  /** Apply the extracted GPA. Parent updates local state + persists to Supabase. */
  onApply: (gpa: string) => void;
}

type Status =
  | { kind: "idle" }
  | { kind: "uploading" }
  | { kind: "review"; gpa: string }
  | { kind: "error"; message: string };

/**
 * Transcript-upload control rendered inside the GPA stat-card's expand panel.
 * Flow: pick file → POST to /api/stella/upload-transcript → review the
 * extracted GPA → Update (persist) or Discard. The file is parsed and
 * discarded server-side; we never store it.
 */
export default function TranscriptUpload({
  currentGpa,
  onApply,
}: TranscriptUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  // This control lives inside the stat-card, whose root toggles collapse on
  // click / Enter / Space. Stop those events here so interacting with the
  // uploader never collapses the tile or steals the activation key.
  const stopMouse = (event: MouseEvent) => event.stopPropagation();
  const stopKey = (event: KeyboardEvent) => event.stopPropagation();

  const pickFile = () => inputRef.current?.click();

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset so re-selecting the same file fires onChange again.
    event.target.value = "";
    if (!file) return;
    setStatus({ kind: "uploading" });
    uploadTranscriptForGpa(file)
      .then((res) => setStatus({ kind: "review", gpa: res.gpa }))
      .catch((err) =>
        setStatus({
          kind: "error",
          message: err instanceof Error ? err.message : "Upload failed.",
        }),
      );
  };

  const apply = (gpa: string) => {
    onApply(gpa);
    setStatus({ kind: "idle" });
  };

  return (
    <div
      className="transcript-upload"
      onClick={stopMouse}
      onKeyDown={stopKey}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf,text/plain,.txt"
        style={{ display: "none" }}
        onChange={handleFile}
      />

      {status.kind === "idle" || status.kind === "error" ? (
        <button
          type="button"
          className="transcript-upload-btn"
          onClick={pickFile}
        >
          <Icon icon={FileUp} /> Upload Transcript
        </button>
      ) : null}

      {status.kind === "uploading" ? (
        <div className="transcript-upload-status" aria-live="polite">
          <Icon icon={LoaderCircle} className="animate-spin" /> Reading your transcript…
        </div>
      ) : null}

      {status.kind === "review" ? (
        <div className="transcript-upload-review" aria-live="polite">
          <p className="transcript-upload-found">
            Found GPA <strong>{status.gpa}</strong>
            {currentGpa && currentGpa !== status.gpa ? (
              <span className="transcript-upload-delta"> (was {currentGpa})</span>
            ) : null}
          </p>
          <div className="transcript-upload-actions">
            <button
              type="button"
              className="btn-primary transcript-upload-apply"
              onClick={() => apply(status.gpa)}
            >
              <Icon icon={Check} /> Update GPA
            </button>
            <button
              type="button"
              className="btn-ghost transcript-upload-cancel"
              onClick={() => setStatus({ kind: "idle" })}
            >
              Discard
            </button>
          </div>
        </div>
      ) : null}

      {status.kind === "error" ? (
        <p className="transcript-upload-error" role="alert">
          <Icon icon={TriangleAlert} /> {status.message}
        </p>
      ) : null}

      <p className="transcript-upload-hint">
        PDF or .txt, max 5&nbsp;MB. We read your cumulative GPA and discard the
        file — it&rsquo;s never stored.
      </p>
    </div>
  );
}
