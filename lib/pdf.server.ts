import "server-only";

import { extractText, getDocumentProxy } from "unpdf";

// Server-side PDF text extraction. Wraps `unpdf` with size guards and a
// merged-text return shape so the upload route doesn't have to know about
// page-array semantics.
//
// Limitations (intentional, MVP):
//   - Only extracts the *text layer* — image-only / scanned PDFs return
//     empty text. The upload route surfaces a friendly error in that case.
//   - Caps merged text at MAX_TEXT_BYTES so a 200-page PDF can't blow up
//     the OpenAI prompt. Truncation is marked with [...truncated...].

/** Hard cap on extracted text fed to the model. ~30 KB ≈ 7-8K tokens. */
export const MAX_TEXT_BYTES = 30_000;

export interface PdfExtractionResult {
  text: string;
  pageCount: number;
  /** True when the merged text was truncated to fit MAX_TEXT_BYTES. */
  truncated: boolean;
}

/**
 * Extract a PDF's text layer into a single string. Pages are joined with
 * a double newline so paragraph boundaries survive.
 *
 * @throws If `unpdf` can't parse the bytes (e.g. corrupt or encrypted PDF).
 */
export async function extractPdfText(
  data: ArrayBuffer | Uint8Array,
): Promise<PdfExtractionResult> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);

  const pdf = await getDocumentProxy(bytes);
  const { totalPages, text } = await extractText(pdf, { mergePages: true });

  // `text` is a string when mergePages is true; the type union is a quirk
  // of unpdf's overloads. Defensive coercion either way.
  const merged = Array.isArray(text) ? text.join("\n\n") : text;
  const cleaned = collapseWhitespace(merged);

  if (cleaned.length <= MAX_TEXT_BYTES) {
    return { text: cleaned, pageCount: totalPages, truncated: false };
  }

  // Truncate at MAX_TEXT_BYTES, then back up to the previous newline so we
  // don't slice mid-bullet. Append a marker so the model knows context is
  // incomplete.
  const slice = cleaned.slice(0, MAX_TEXT_BYTES);
  const lastNewline = slice.lastIndexOf("\n");
  const truncatedAt = lastNewline > MAX_TEXT_BYTES * 0.8 ? lastNewline : MAX_TEXT_BYTES;
  return {
    text: cleaned.slice(0, truncatedAt) + "\n\n[...truncated...]",
    pageCount: totalPages,
    truncated: true,
  };
}

/**
 * Collapse runs of 3+ blank lines into 2 and trim trailing whitespace per
 * line. PDF text extractors love to insert excess vertical space, which
 * inflates the token bill without adding signal.
 */
function collapseWhitespace(input: string): string {
  return input
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
