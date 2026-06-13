// Pure helpers for employer company onboarding (no IO — unit-testable).
// The server action validates with these before touching Supabase; the DB
// check constraints (0013/0014) are the backstop, not the front line.

export const COMPANY_NAME_MAX = 120;
export const COMPANY_WEBSITE_MAX = 200;
export const MEMBER_TITLE_MAX = 120;

export interface CompanyInput {
  name?: unknown;
  website?: unknown;
  title?: unknown;
}

export interface ValidatedCompany {
  name: string;
  /** Normalized absolute http(s) URL, or null when not provided. */
  website: string | null;
  /** The creator's job title ("Director of Recruiting"); '' when omitted. */
  title: string;
}

/** Which wizard input a validation failure belongs to (a11y association). */
export type CompanyField = "name" | "website" | "title";

export type CompanyValidation =
  | { ok: true; value: ValidatedCompany }
  | { ok: false; error: string; field: CompanyField };

function asTrimmedString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Normalize a user-typed website to an absolute http(s) URL.
 * "acme.com" -> "https://acme.com"; rejects other schemes (javascript:,
 * ftp:) and hostnames without a dot. Returns null when invalid.
 */
export function normalizeWebsite(raw: string): string | null {
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw)
    ? raw
    : `https://${raw}`;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!url.hostname.includes(".")) return null;

  return url.toString();
}

export function validateCompanyInput(input: CompanyInput): CompanyValidation {
  const name = asTrimmedString(input.name);
  const websiteRaw = asTrimmedString(input.website);
  const title = asTrimmedString(input.title);

  if (!name) {
    return { ok: false, field: "name", error: "Company name is required." };
  }
  if (name.length > COMPANY_NAME_MAX) {
    return {
      ok: false,
      field: "name",
      error: `Company name must be ${COMPANY_NAME_MAX} characters or fewer.`,
    };
  }

  let website: string | null = null;
  if (websiteRaw) {
    website = normalizeWebsite(websiteRaw);
    if (!website) {
      return {
        ok: false,
        field: "website",
        error: "Enter a valid website like acme.com or https://acme.com.",
      };
    }
    // Checked after normalization — prepending "https://" and URL
    // serialization can lengthen the input, and the stored value is what
    // must satisfy the 0014 DB constraint.
    if (website.length > COMPANY_WEBSITE_MAX) {
      return {
        ok: false,
        field: "website",
        error: `Website must be ${COMPANY_WEBSITE_MAX} characters or fewer.`,
      };
    }
  }

  if (title.length > MEMBER_TITLE_MAX) {
    return {
      ok: false,
      field: "title",
      error: `Job title must be ${MEMBER_TITLE_MAX} characters or fewer.`,
    };
  }

  return { ok: true, value: { name, website, title } };
}
