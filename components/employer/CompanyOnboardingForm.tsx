"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import { createCompanyAction } from "@/app/employer/actions";
import Button from "@/components/ui/Button";
import {
  COMPANY_NAME_MAX,
  COMPANY_WEBSITE_MAX,
  MEMBER_TITLE_MAX,
  type CompanyField,
} from "@/lib/company";

const MESSAGE_ID = "companyWizardMessage";

// Level 3 onboarding wizard. One panel, three fields; createCompanyAction
// validates server-side, inserts the company (RLS + the on_company_created
// trigger seat the creator as admin), and redirects to /employer/dashboard —
// so a successful submit never resolves back here, it navigates.
//
// While pending, inputs go readOnly (not disabled) so keyboard focus isn't
// dropped to <body>; on error, focus moves to the alert region and the
// failing field is flagged via aria-invalid + aria-describedby.
export default function CompanyOnboardingForm() {
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [errorField, setErrorField] = useState<CompanyField | null>(null);
  const [isPending, startTransition] = useTransition();
  const messageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (message) messageRef.current?.focus();
  }, [message]);

  const fieldProps = (field: CompanyField) => ({
    readOnly: isPending,
    "aria-invalid": errorField === field || undefined,
    "aria-describedby": errorField === field && message ? MESSAGE_ID : undefined,
  });

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending) return;
    setMessage("");
    setErrorField(null);

    // Instant feedback for the one required field; the action re-validates
    // everything server-side regardless.
    if (!name.trim()) {
      setErrorField("name");
      setMessage("Company name is required.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await createCompanyAction({ name, website, title });
        if (result && "error" in result) {
          setErrorField(result.field ?? null);
          setMessage(result.error);
        }
      } catch {
        // Network failure / dropped connection — the action never answered.
        setMessage("Something went wrong. Please try again.");
      }
    });
  };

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
          onChange={(e) => setName(e.target.value)}
          {...fieldProps("name")}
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
          onChange={(e) => setWebsite(e.target.value)}
          {...fieldProps("website")}
        />
      </div>

      <div className="wizard-field">
        <label htmlFor="memberTitle">
          Your job title <span className="wizard-optional">optional</span>
        </label>
        <input
          id="memberTitle"
          type="text"
          placeholder="Director of Recruiting"
          maxLength={MEMBER_TITLE_MAX}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          {...fieldProps("title")}
        />
      </div>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        fullWidth
        isLoading={isPending}
        loadingText="Creating your company…"
        className="mt-1"
      >
        Create Company
      </Button>

      <div
        id={MESSAGE_ID}
        ref={messageRef}
        className="auth-message"
        role="alert"
        tabIndex={-1}
      >
        {message}
      </div>
    </form>
  );
}
