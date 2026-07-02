// Pure helpers for employer company onboarding (no IO — unit-testable).
// The server action validates with these before touching Supabase; the DB
// check constraints (0013/0014) are the backstop, not the front line.

export const COMPANY_NAME_MAX = 120;
export const COMPANY_WEBSITE_MAX = 200;
export const MEMBER_TITLE_MAX = 120;
export const COMPANY_INDUSTRY_MAX = 120;
export const COMPANY_LOGO_URL_MAX = 500;
export const COMPANY_DESCRIPTION_MAX = 2000;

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

// ── Company Profile (the editable post-onboarding page) ─────────────────────
// Onboarding captures name + website; the profile page edits the full record.
// Same pure-validation contract as validateCompanyInput — the action runs this
// before any IO, and the 0014/0016 DB constraints are the backstop.

/** The company shape the profile page reads and the form edits. */
export interface CompanyProfile {
  id: string;
  name: string;
  industry: string;
  /** Normalized absolute http(s) URL, or null. */
  website: string | null;
  /** Normalized absolute http(s) URL, or null. */
  logoUrl: string | null;
  description: string;
}

export interface CompanyProfileInput {
  name?: unknown;
  industry?: unknown;
  website?: unknown;
  logoUrl?: unknown;
  description?: unknown;
}

export interface ValidatedCompanyProfile {
  name: string;
  industry: string;
  website: string | null;
  logoUrl: string | null;
  description: string;
}

export type CompanyProfileField =
  | "name"
  | "industry"
  | "website"
  | "logoUrl"
  | "description";

export type CompanyProfileValidation =
  | { ok: true; value: ValidatedCompanyProfile }
  | { ok: false; error: string; field: CompanyProfileField };

export function validateCompanyProfileInput(
  input: CompanyProfileInput,
): CompanyProfileValidation {
  const name = asTrimmedString(input.name);
  const industry = asTrimmedString(input.industry);
  const websiteRaw = asTrimmedString(input.website);
  const logoRaw = asTrimmedString(input.logoUrl);
  const description = asTrimmedString(input.description);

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

  if (industry.length > COMPANY_INDUSTRY_MAX) {
    return {
      ok: false,
      field: "industry",
      error: `Industry must be ${COMPANY_INDUSTRY_MAX} characters or fewer.`,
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
    if (website.length > COMPANY_WEBSITE_MAX) {
      return {
        ok: false,
        field: "website",
        error: `Website must be ${COMPANY_WEBSITE_MAX} characters or fewer.`,
      };
    }
  }

  let logoUrl: string | null = null;
  if (logoRaw) {
    logoUrl = normalizeWebsite(logoRaw);
    if (!logoUrl) {
      return {
        ok: false,
        field: "logoUrl",
        error: "Enter a valid image URL like https://acme.com/logo.png.",
      };
    }
    if (logoUrl.length > COMPANY_LOGO_URL_MAX) {
      return {
        ok: false,
        field: "logoUrl",
        error: `Logo URL must be ${COMPANY_LOGO_URL_MAX} characters or fewer.`,
      };
    }
  }

  if (description.length > COMPANY_DESCRIPTION_MAX) {
    return {
      ok: false,
      field: "description",
      error: `Description must be ${COMPANY_DESCRIPTION_MAX} characters or fewer.`,
    };
  }

  return {
    ok: true,
    value: { name, industry, website, logoUrl, description },
  };
}
