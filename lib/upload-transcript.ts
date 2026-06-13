// Client-side helper for the transcript → GPA upload flow.
//
// POSTs the file to /api/stella/upload-transcript and returns the validated
// GPA the server extracted. Throws a friendly Error on any failure so the
// caller can surface the message directly. The transcript is parsed and
// discarded server-side — nothing is stored.

const ACCEPTED_MIME = new Set(["application/pdf", "text/plain"]);
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB — matches the route handler.

export interface TranscriptResult {
  gpa: string;
}

export async function uploadTranscriptForGpa(
  file: File,
): Promise<TranscriptResult> {
  // Pre-flight validation so we fail fast without a round-trip. The route
  // re-validates server-side — this is purely for a snappier UX.
  if (!ACCEPTED_MIME.has(file.type)) {
    throw new Error("Unsupported file type. Upload a PDF or .txt transcript.");
  }
  if (file.size === 0) throw new Error("That file is empty.");
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("File is too large (5 MB limit).");
  }

  const body = new FormData();
  body.set("file", file);

  let res: Response;
  try {
    res = await fetch("/api/stella/upload-transcript", {
      method: "POST",
      body,
    });
  } catch {
    throw new Error("Network error. Check your connection and try again.");
  }

  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    // Non-JSON body — fall through to the status check below.
  }

  if (!res.ok) {
    const message =
      json &&
      typeof json === "object" &&
      "error" in json &&
      typeof (json as { error: unknown }).error === "string"
        ? (json as { error: string }).error
        : "Upload failed. Please try again.";
    throw new Error(message);
  }

  const gpa =
    json &&
    typeof json === "object" &&
    "gpa" in json &&
    typeof (json as { gpa: unknown }).gpa === "string"
      ? (json as { gpa: string }).gpa
      : "";
  if (!gpa) throw new Error("We couldn't read a GPA from that transcript.");
  return { gpa };
}
