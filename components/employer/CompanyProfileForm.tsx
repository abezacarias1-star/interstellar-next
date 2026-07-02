"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import { updateCompanyProfileAction } from "@/app/employer/actions";
import Button from "@/components/ui/Button";
import {
  COMPANY_DESCRIPTION_MAX,
  COMPANY_INDUSTRY_MAX,
  COMPANY_LOGO_URL_MAX,
  COMPANY_NAME_MAX,
  COMPANY_WEBSITE_MAX,
  type CompanyProfile,
  type CompanyProfileField,
} from "@/lib/company";

const MESSAGE_ID = "companyProfileMessage";

interface CompanyProfileFormProps {
  company: CompanyProfile;
}

// Level 6 company profile editor. Pre-filled from the server-fetched company;
// updateCompanyProfileAction re-validates server-side, resolves the company id
// from the session, and writes through RLS (companies_update_admin). Feedback
// is the shared .auth-message region (success/error), the same affordance the
// onboarding wizard uses — no toast library in this app.
//
// While pending, inputs go readOnly (not disabled) so keyboard focus isn't
// dropped to <body>; on error, focus moves to the alert region and the failing
// field is flagged via aria-invalid + aria-describedby.
export default function CompanyProfileForm({
  company,
}: CompanyProfileFormProps) {
  const [name, setName] = useState(company.name);
  const [industry, setIndustry] = useState(company.industry);
  const [website, setWebsite] = useState(company.website ?? "");
  const [logoUrl, setLogoUrl] = useState(company.logoUrl ?? "");
  const [description, setDescription] = useState(company.description);

  const [message, setMessage] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorField, setErrorField] = useState<CompanyProfileField | null>(null);
  const [logoBroken, setLogoBroken] = useState(false);
  const [isPending, startTransition] = useTransition();
  const messageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (message) messageRef.current?.focus();
  }, [message]);

  // Any edit clears stale feedback so a "Saved" banner never lingers over
  // freshly-changed, not-yet-saved input.
  const onEdit =
    (setter: (value: string) => void) =>
    (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      setter(event.target.value);
      if (message) {
        setMessage("");
        setErrorField(null);
        setIsSuccess(false);
      }
    };

  const fieldProps = (field: CompanyProfileField) => ({
    readOnly: isPending,
    "aria-invalid": errorField === field || undefined,
    "aria-describedby":
      errorField === field && message ? MESSAGE_ID : undefined,
  });

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending) return;
    setMessage("");
    setErrorField(null);
    setIsSuccess(false);

    // Instant feedback for the one required field; the action re-validates
    // everything server-side regardless.
    if (!name.trim()) {
      setErrorField("name");
      setMessage("Company name is required.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await updateCompanyProfileAction({
          name,
          industry,
          website,
          logoUrl,
          description,
        });
        if ("error" in result) {
          setErrorField(result.field ?? null);
          setMessage(result.error);
          return;
        }
        setIsSuccess(true);
        setMessage("Company profile saved.");
      } catch {
        // Network failure / dropped connection — the action never answered.
        setMessage("Something went wrong. Please try again.");
      }
    });
  };

  const trimmedLogo = logoUrl.trim();
  const showLogoPreview = trimmedLogo.length > 0 && !logoBroken;

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <div className="wizard-field">
        <label htmlFor="companyName">Company name</label>
        <input
          id="companyName"
          type="text"
          placeholder="Acme Aerospace"
          required
          maxLength={COMPANY_NAME_MAX}
          value={name}
          onChange={onEdit(setName)}
          {...fieldProps("name")}
        />
      </div>

      <div className="wizard-field">
        <label htmlFor="companyIndustry">
          Industry / Sector <span className="wizard-optional">optional</span>
        </label>
        <input
          id="companyIndustry"
          type="text"
          placeholder="Aerospace & Defense"
          maxLength={COMPANY_INDUSTRY_MAX}
          value={industry}
          onChange={onEdit(setIndustry)}
          {...fieldProps("industry")}
        />
      </div>

      <div className="wizard-field">
        <label htmlFor="companyWebsite">
          Website <span className="wizard-optional">optional</span>
        </label>
        <input
          id="companyWebsite"
          type="text"
          inputMode="url"
          placeholder="acme.com"
          maxLength={COMPANY_WEBSITE_MAX}
          value={website}
          onChange={onEdit(setWebsite)}
          {...fieldProps("website")}
        />
      </div>

      <div className="wizard-field">
        <label htmlFor="companyLogoUrl">
          Logo URL <span className="wizard-optional">optional</span>
        </label>
        <input
          id="companyLogoUrl"
          type="text"
          inputMode="url"
          placeholder="https://acme.com/logo.png"
          maxLength={COMPANY_LOGO_URL_MAX}
          value={logoUrl}
          onChange={(event) => {
            setLogoBroken(false);
            onEdit(setLogoUrl)(event);
          }}
          {...fieldProps("logoUrl")}
        />
        {showLogoPreview ? (
          // next/image needs pre-configured remote domains, but a logo URL is
          // an arbitrary user-supplied remote — a plain img is correct here.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={trimmedLogo}
            alt={`${name || "Company"} logo preview`}
            className="company-logo-preview"
            onError={() => setLogoBroken(true)}
          />
        ) : null}
      </div>

      <div className="wizard-field">
        <label htmlFor="companyDescription">
          About us <span className="wizard-optional">optional</span>
        </label>
        <textarea
          id="companyDescription"
          rows={5}
          placeholder="Tell candidates what your company builds and what it's like to work there."
          maxLength={COMPANY_DESCRIPTION_MAX}
          value={description}
          onChange={onEdit(setDescription)}
          {...fieldProps("description")}
        />
      </div>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        fullWidth
        isLoading={isPending}
        loadingText="Saving changes…"
        className="mt-1"
      >
        Save Changes
      </Button>

      <div
        id={MESSAGE_ID}
        ref={messageRef}
        className={`auth-message${isSuccess ? " success" : ""}`}
        role={isSuccess ? "status" : "alert"}
        tabIndex={-1}
      >
        {message}
      </div>
    </form>
  );
}
